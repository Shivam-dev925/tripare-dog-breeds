import { useEffect, useState } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import type { BreedImage } from '../models/breedModel';
import { getPhoto, localPhoto } from '../api/photos';

interface Props {
  photo?: BreedImage;
  size: 'thumb' | 'medium' | 'large';
  name: string;
  offline: boolean;
  style: StyleProp<ViewStyle>;
}
export function Photo(props: Props) {
  return <Picture key={props.photo?.thumb + ':' + props.size} {...props} />;
}
function Picture({ photo, size, name, offline, style }: Props) {
  const [uri, setUri] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!photo) return;
    let active = true;
    async function load(image: BreedImage) {
      const choices = size === 'large' ? [image.large, image.medium, image.thumb]
        : size === 'medium' ? [image.medium, image.thumb] : [image.thumb];
      for (const candidate of new Set(choices)) {
        const saved = await localPhoto(candidate).catch(() => undefined);
        if (!active) return;
        if (saved) {
          setUri(saved);
          if (candidate === choices[0]) return;
          break;
        }
      }
      if (offline) return;
      for (const url of new Set(choices)) {
        if (!active) return;
        const cached = await getPhoto(url, url === image.thumb).catch(() => undefined);
        if (cached && active) { setUri(cached); return; }
      }
    }
    setDone(false);
    void load(photo).finally(() => { if (active) setDone(true); });
    return () => { active = false; };
  }, [photo, size, offline]);
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
      {uri ? <Image source={{ uri }} accessibilityLabel={name} contentFit={size === 'thumb' ? 'cover' : 'contain'}
        cachePolicy="none" style={{ width: '100%', height: '100%' }} onError={() => setUri('')} />
        : <Text style={{ color: '#73819B', textAlign: 'center' }}>
          {size === 'thumb' ? name.slice(0, 1) : !photo ? 'No photo' : done ? 'Photo unavailable' : 'Loading…'}
        </Text>}
    </View>
  );
}
