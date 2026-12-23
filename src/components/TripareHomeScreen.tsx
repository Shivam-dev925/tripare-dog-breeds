import { router } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { memo, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Button, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PAGE_SIZE } from '../db/breedRepository';
import type { Breed } from '../models/breedModel';
import { useCatalog } from '../store/Catalog';
import { matches, tags, type Category, type Filters } from '../store/search';
import { Photo } from './Photo';

const Row = memo(function Row({ item, offline }: { item: Breed; offline: boolean }) {
  const { name, life, description, images } = item.attributes;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={'Details for ' + name}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
      onPress={() => router.navigate({ pathname: '/breeds/[id]', params: { id: item.id } })}>
      <Photo photo={images[0]} size="thumb" name={name} offline={offline} style={s.thumb} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.name}>{name}</Text>
        {life && <Text style={s.accent}>Lifespan {life.min}–{life.max} years</Text>}
        <Text numberOfLines={2} style={s.copy}>{description}</Text>
      </View>
    </Pressable>
  );
});

function age(time: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  if (!minutes) return 'just now';
  if (minutes < 60) return minutes + ' min ago';
  if (minutes < 1440) return Math.floor(minutes / 60) + ' h ago';
  return Math.floor(minutes / 1440) + ' d ago';
}

export default function TripareHomeScreen() {
  const { byId, ready, synced, error, progress, refresh, offline, photos, page, cached, total, loadMore, loadingMore } = useCatalog();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>({});
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick(n => n + 1), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(input.trim().toLowerCase()), 250);
    return () => clearTimeout(timer);
  }, [input]);
  const all = useMemo(() => Array.from(byId.values()), [byId]);
  const rows = useMemo(() => all.filter(b => matches(b, query, filters)), [all, query, filters]);
  const options = useMemo(() => {
    const result = new Map<Category, Set<string>>();
    for (const item of all) {
      const values = tags(item);
      for (const key of Object.keys(values) as Category[]) {
        const set = result.get(key) ?? new Set<string>();
        for (const option of values[key]) if (option) set.add(option);
        result.set(key, set);
      }
    }
    return [...result];
  }, [all]);
  const count = Object.values(filters).flat().length;
  const hasMore = page * PAGE_SIZE < (total ?? cached);
  const needsNetwork = offline && page * PAGE_SIZE >= cached;
  const status = [offline ? 'Offline' : '', synced ? 'First page synced ' + age(synced) : all.length ? 'Saved locally' : '',
    !offline && (progress || photos)].filter(Boolean).join(' · ');
  return (
    <View style={s.screen}>
      <View style={s.heading}>
        <Text style={s.title} accessibilityRole="header">Dog breeds</Text>
        {!!status && <Text style={[s.copy, offline && s.warning]}>{status}</Text>}
        {!!error && !!all.length && <Text accessibilityRole="alert" style={s.warning}>{error}</Text>}
        <View style={s.line}>
          <TextInput placeholder="Search breeds or other names" placeholderTextColor="#69758B" value={input}
            accessibilityLabel="Search breeds" onChangeText={setInput} style={s.search} />
          <Button title={'Filters' + (count ? ' (' + count + ')' : '')} onPress={() => setOpen(true)} />
        </View>
        <Text style={s.copy}>
          {query || count ? rows.length + ' matches · ' : ''}
          {all.length}{total ? ' of ' + total : ''} breeds loaded
        </Text>
      </View>
      <FlashList data={rows} keyExtractor={item => item.id} extraData={offline}
        renderItem={({ item }) => <Row item={item} offline={offline} />}
        refreshing={!!progress && !offline && !!all.length} onRefresh={refresh}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        ListFooterComponent={hasMore ? (
          <View style={s.heading}>
            {loadingMore ? <ActivityIndicator accessibilityLabel="Loading more breeds" /> :
              <Button title="Load more breeds" disabled={needsNetwork || !!progress} onPress={loadMore} />}
            {needsNetwork && <Text style={s.copy}>Connect to download the next page.</Text>}
            {!!error && <Text accessibilityRole="alert" style={s.warning}>{error}</Text>}
          </View>
        ) : null}
        ListEmptyComponent={
          !ready || (!offline && progress && !all.length) ? <ActivityIndicator accessibilityLabel="Loading breeds" /> :
          <View style={s.heading}>
            <Text style={s.copy}>{all.length ? 'No matches in loaded breeds.' : offline
              ? 'Connect once to download breeds for offline use.' : error || 'No saved breeds. Connect and retry the download.'}</Text>
            {all.length ? <Button title="Clear search and filters" onPress={() => { setInput(''); setFilters({}); }} />
              : <Button title="Retry" disabled={offline} onPress={refresh} />}
          </View>
        } />
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={s.screen}>
          <View style={[s.heading, s.line]}>
            <Button title="Clear" onPress={() => setFilters({})} />
            <Button title={'Show ' + rows.length + ' breeds'} onPress={() => setOpen(false)} />
          </View>
          <ScrollView contentContainerStyle={s.heading}>
            {options.map(([key, values]) => !values.size ? null : (
              <View key={key} style={{ gap: 10 }}>
                <Text style={s.name}>{key}</Text>
                <View style={s.wrap}>
                  {[...values].sort().map(value => {
                    const selected = filters[key] ?? [];
                    const checked = selected.includes(value);
                    return <Pressable key={value} accessibilityRole="checkbox" accessibilityState={{ checked }}
                      style={[s.chip, checked && { backgroundColor: '#2355B5' }]}
                      onPress={() => setFilters({ ...filters, [key]: checked ? selected.filter(x => x !== value) : selected.concat(value) })}>
                      <Text style={{ color: checked ? '#FFF' : '#17233B' }}>{value}</Text>
                    </Pressable>;
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6FA' },
  heading: { padding: 16, gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontWeight: '700', color: '#17233B', fontSize: 26 },
  name: { fontWeight: '700', color: '#17233B', fontSize: 18 },
  search: { backgroundColor: 'white', color: '#17233B', flex: 1, borderRadius: 12, padding: 12, minHeight: 46 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'white', padding: 12, borderRadius: 16, marginBottom: 12 },
  thumb: { width: 84, height: 88, borderRadius: 12, backgroundColor: '#E9EFF8' },
  copy: { color: '#465570', fontSize: 14, lineHeight: 20 },
  accent: { color: '#2355B5', fontSize: 14, fontWeight: '600' },
  warning: { color: '#914410' },
  wrap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 14 },
  chip: { backgroundColor: 'white', borderRadius: 16, padding: 13 },
});
