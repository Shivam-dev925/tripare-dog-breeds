import type { Breed } from '../models/breedModel';

export function sizeBand(b: Breed) {
  const a = b.attributes;
  const weights = [a.male_weight, a.female_weight].flatMap(w => w ? [w.min, w.max] : []);
  if (!weights.length) return '';
  const kg = weights.reduce((x,y) => x+y, 0) / weights.length;
  return kg < 10 ? 'Small' : kg < 25 ? 'Medium' : kg < 45 ? 'Large' : 'Giant';
}

export function tags(b: Breed) {
  const a = b.attributes;
  return {
    Size: [sizeBand(b)],
    Coat: [a.coat.length, /wire/i.test(a.coat.type) ? 'wire' : ''],
    Hypoallergenic: [a.hypoallergenic === null ? '' : a.hypoallergenic ? 'Yes' : 'No'],
    Temperament: a.traits.temperament,
    'Score 4+': ['children', 'dogs', 'strangers'].filter(k => a.traits.scores['good_with_' + k] >= 4),
  };
}
export type Category = keyof ReturnType<typeof tags>;
export type Filters = Partial<Record<Category, string[]>>;
export function matches(b: Breed, query: string, filters: Filters) {
  const a = b.attributes;
  if (query && ![a.name, ...a.other_names].some(x => x.toLowerCase().includes(query))) return false;
  const values = tags(b);
  return (Object.keys(filters) as Category[]).every(k =>
    !filters[k]?.length || filters[k]?.some(option => values[k].includes(option)));
}
