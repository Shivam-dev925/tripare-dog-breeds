export interface BreedRange { min: number; max: number }
export interface BreedImage {
  thumb: string;
  medium: string;
  large: string;
  url: string;
  attribution: { author: string; license: string; source: string; source_url: string; license_url: string };
}
export interface Breed {
  id: string;
  type: 'breed';
  attributes: {
    name: string;
    description: string;
    hypoallergenic: boolean | null;
    life: BreedRange | null;
    male_weight: BreedRange | null;
    female_weight: BreedRange | null;
    male_height: BreedRange | null;
    female_height: BreedRange | null;
    images: BreedImage[];
    other_names: string[];
    recognized_by: string[];
    origin: { country: string; region: string; era: string };
    coat: { length: string; type: string };
    traits: { scores: Record<string, number>; temperament: string[] };
  };
}

function object(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
}
const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const strings = (v: unknown): string[] => Array.isArray(v) ? v.map(text).filter(Boolean) : [];
const url = (v: unknown) => /^https:\/\//i.test(text(v)) ? text(v) : '';
function range(value: unknown): BreedRange | null {
  const { min, max } = object(value);
  return typeof min === 'number' && typeof max === 'number' && min >= 0 && max >= min &&
    Number.isFinite(max) ? { min, max } : null;
}

function photos(value: unknown): BreedImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw: unknown) => {
    const photo = object(raw);
    const a = object(photo.attribution);
    const original = url(photo.url) || url(photo.large) || url(photo.medium) || url(photo.thumb);
    if (!original) return [];
    return [{
      thumb: url(photo.thumb) || url(photo.medium) || original,
      medium: url(photo.medium) || original, large: url(photo.large) || original, url: original,
      attribution: { author: text(a.author), license: text(a.license), source: text(a.source),
        source_url: url(a.source_url), license_url: url(a.license_url) },
    }];
  });
}

export function decodeBreed(value: unknown): Breed {
  const row = object(value);
  const a = object(row.attributes);
  const id = text(row.id);
  const name = text(a.name);
  if (!id || row.type !== 'breed' || !name) throw new Error('Invalid breed identity');
  const origin = object(a.origin);
  const coat = object(a.coat);
  const traits = object(a.traits);
  const scores: Record<string, number> = {};
  for (const [key, score] of Object.entries(traits.scores ? object(traits.scores) : traits)) {
    if (typeof score === 'number' && Number.isFinite(score)) scores[key] = score;
  }
  return { id, type: 'breed', attributes: {
    name, description: text(a.description),
    hypoallergenic: typeof a.hypoallergenic === 'boolean' ? a.hypoallergenic : null,
    life: range(a.life), male_weight: range(a.male_weight), female_weight: range(a.female_weight),
    male_height: range(a.male_height), female_height: range(a.female_height),
    images: photos(a.images), other_names: strings(a.other_names), recognized_by: strings(a.recognized_by),
    origin: { country: text(origin.country), region: text(origin.region), era: text(origin.era) },
    coat: { length: text(coat.length), type: text(coat.type) },
    traits: { scores, temperament: strings(traits.temperament) },
  }};
}

export function parseBreedResponse(raw: unknown) {
  return decodeBreed(object(raw).data);
}

export function parseBreedsResponse(raw: unknown) {
  const body = object(raw);
  const { current, last: reportedLast, next, records } = object(object(body.meta).pagination);
  // JSONAPI::Pagination only emits last and next before the final page.
  // syncService also verifies the initial page count and unique record count.
  const last = reportedLast ?? (next == null ? current : undefined);
  if (!Array.isArray(body.data) || !body.data.length ||
      typeof current !== 'number' || typeof last !== 'number' || typeof records !== 'number' ||
      ![current, last, records].every(Number.isSafeInteger) ||
      current < 1 || current > last || last > records) throw new Error('Invalid page metadata');
  return { data: body.data.map(decodeBreed), current, last, records };
}
