import { APIURLS } from '../constants/apiUrls';
import { parseBreedResponse } from '../models/breedModel';
import { fetchJsonWithRetry } from './client';

export async function fetchBreed(id: string) {
  const raw = await fetchJsonWithRetry(APIURLS.getAllBreeds + '/' + encodeURIComponent(id));
  const breed = parseBreedResponse(raw);
  if (breed.id !== id) throw new Error('Unexpected breed ID');
  return breed;
}
