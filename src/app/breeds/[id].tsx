import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, FlatList, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchBreed } from '../../api/breedDetails';
import { Photo } from '../../components/Photo';
import { saveDetail } from '../../db/breedRepository';
import type { Breed, BreedRange } from '../../models/breedModel';
import { useCatalog } from '../../store/Catalog';

export default function BreedDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Details key={id} id={id} />;
}

const tabs = ['Overview', 'Traits', 'Gallery'] as const;
const range = (v: BreedRange | null, unit: string) => v ? v.min + '–' + v.max + ' ' + unit : 'Unknown';

function Details({ id }: { id: string }) {
  const { byId, offline, ready, progress, refresh } = useCatalog();
  const saved = byId.get(id);
  const [detail, setDetail] = useState<Breed>();
  const [tab, setTab] = useState<typeof tabs[number]>('Overview');
  const [image, setImage] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const width = Math.max(1, useWindowDimensions().width - 40);
  useEffect(() => {
    if (!ready || offline || progress) return;
    setFailed(false);
    let active = true;
    const started = Date.now();
    void fetchBreed(id).then(async fresh => {
      if (!active) return;
      // Preserve local images if the detail endpoint omits them.
      if (saved && !fresh.attributes.images.length) fresh.attributes.images = saved.attributes.images;
      if (!saved || await saveDetail(fresh, started)) {
        if (active) setDetail(fresh);
      }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id, ready, offline, progress, saved, attempt]);

  const breed = detail ?? saved;
  if (!breed) return (
    <View style={s.center}>
      {offline || failed ? <>
        <Text>{offline ? 'This breed has not been saved yet.' : 'Could not load breed.'}</Text>
        <Button disabled={offline} title="Retry" onPress={() => { setAttempt(n => n + 1); refresh(); }} />
      </> : <ActivityIndicator accessibilityLabel="Loading breed" />}
    </View>
  );
  const a = breed.attributes;
  const selected = image === null ? undefined : a.images[image];
  const facts = [
    ['Lifespan', range(a.life, 'years')],
    ['Male weight', range(a.male_weight, 'kg')], ['Female weight', range(a.female_weight, 'kg')],
    ['Male height', range(a.male_height, 'cm')], ['Female height', range(a.female_height, 'cm')],
    ['Hypoallergenic', a.hypoallergenic === null ? 'Unknown' : a.hypoallergenic ? 'Yes' : 'No'],
    ['Origin', [a.origin.region, a.origin.country, a.origin.era].filter(Boolean).join(', ')],
    ['Coat', [a.coat.length, a.coat.type].filter(Boolean).join(' ')],
    ['Other names', a.other_names.join(', ')], ['Recognized by', a.recognized_by.join(', ')],
  ];
  function picture(index: number) {
    const photo = a.images[index];
    if (!photo) return <Text style={s.label}>No photos available.</Text>;
    const credit = photo.attribution;
    return (
      <View style={{ width, gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Enlarge photo" onPress={() => setImage(index)}>
          <Photo name={a.name} size="medium" photo={photo} offline={offline} style={s.preview} />
        </Pressable>
        <Text style={s.label}>{[credit.author, credit.license, credit.source].filter(Boolean).join(' · ')}</Text>
        {tab === 'Gallery' && <View style={s.row}>
          <Text>{index + 1} / {a.images.length}</Text>
          {[[credit.source_url, 'Source'], [credit.license_url, 'License']].map(([url, title]) =>
            url ? <Button key={title} title={title} disabled={offline}
              onPress={() => { void Linking.openURL(url).catch(() => {}); }} /> : null)}
        </View>}
      </View>
    );
  }
  return (
    <SafeAreaView style={s.screen} edges={['bottom','left','right']}>
      <ScrollView contentContainerStyle={s.content}>
        <Text accessibilityRole="header" style={s.name}>{a.name}</Text>
        {(offline || failed) && <Text style={s.label}>{offline ? 'Offline · Saved details' : 'Refresh failed · Showing saved details'}</Text>}
        <View style={s.row}>
          {tabs.map(t => <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}
            style={[s.tab, tab === t && { backgroundColor: '#2355B5' }]} onPress={() => setTab(t)}>
            <Text style={{ color: tab === t ? '#FFF' : '#17233B', fontWeight: '600' }}>{t}</Text>
          </Pressable>)}
        </View>
        {tab === 'Overview' && <>
          {picture(0)}
          <Text style={s.description}>{a.description || 'No description available.'}</Text>
          <View style={s.card}>
            {facts.map(([label, value]) => value ? (
              <View key={label} style={s.row}><Text style={s.label}>{label}</Text><Text style={s.value}>{value}</Text></View>
            ) : null)}
          </View>
        </>}
        {tab === 'Traits' && <View style={s.card}>
          <Text style={s.value}>{a.traits.temperament.join(' · ') || 'Temperament unavailable'}</Text>
          {Object.entries(a.traits.scores).map(([key, score]) => {
            const minutes = key === 'exercise_minutes';
            const max = minutes ? 180 : 5;
            return <View key={key} style={{ gap: 6 }}>
              <Text style={s.label}>{key.replace(/_/g, ' ')} · {score}{minutes ? ' minutes / day' : ' / 5'}</Text>
              <View style={s.track}><View style={{ height: 8, backgroundColor: '#2355B5',
                width: (Math.min(100, Math.max(0, score * 100 / max)) + '%') as `${number}%` }} /></View>
            </View>;
          })}
        </View>}
        {tab === 'Gallery' && <FlatList key={width} horizontal pagingEnabled initialNumToRender={1}
          windowSize={3} data={a.images} keyExtractor={(item, index) => item.thumb + index}
          renderItem={({ index }) => picture(index)} ListEmptyComponent={<Text>No photos available.</Text>} />}
      </ScrollView>
      {selected && <Modal visible animationType="fade" onRequestClose={() => setImage(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#101824' }}>
          <Button title="Close" color="#5395D9" onPress={() => setImage(null)} />
          <Photo name={a.name} size="large" photo={selected} offline={offline} style={{ flex: 1 }} />
          <Text style={{ color: '#FFF', padding: 12 }}>{[selected.attribution.author, selected.attribution.license, selected.attribution.source].filter(Boolean).join(' · ')}</Text>
        </SafeAreaView>
      </Modal>}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6FA' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  content: { padding: 20, gap: 18 },
  name: { color: '#17233B', fontSize: 28, fontWeight: '700' },
  description: { fontSize: 16, lineHeight: 25, color: '#394961' },
  card: { backgroundColor: '#FFFFFF', padding: 18, borderRadius: 16, gap: 18 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  label: { fontSize: 15, color: '#394961' },
  value: { fontSize: 16, fontWeight: '600', color: '#2355B5', flexShrink: 1 },
  preview: { height: 250, borderRadius: 16, backgroundColor: '#E5E7EB' },
  tab: { paddingHorizontal: 12, paddingVertical: 14, borderRadius: 14, backgroundColor: 'white' },
  track: { backgroundColor: '#E5E7EB', borderRadius: 4, overflow: 'hidden' },
});
export { ScreenError as ErrorBoundary } from '../../components/ScreenError';
