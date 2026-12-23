import { APIURLS } from '../constants/apiUrls';
import { ApiError, fetchJsonWithRetry } from './client';
import { parseBreedsResponse } from '../models/breedModel';
import { PAGE_SIZE, readCache, savePage, type Snapshot } from '../db/breedRepository';

export const stale = (time: number | null) =>
  !time || time > Date.now() || Date.now() - time >= 6 * 3600000;

function reason(error: unknown) {
  if (error instanceof ApiError) return 'HTTP ' + error.status;
  if (error instanceof TypeError) return 'network error';
  if (error instanceof Error && error.name === 'AbortError') return 'timeout';
  if (error instanceof SyntaxError) return 'invalid JSON';
  return error instanceof Error ? error.message.slice(0, 90) : 'unknown error';
}

async function load(page: number, offline: boolean): Promise<Snapshot> {
  try {
    if (page > 1 || offline) {
      const saved = await readCache(page);
      const offset = (page - 1) * PAGE_SIZE;
      if (saved.total && offset >= saved.total) throw new Error('All breeds loaded');
      if (saved.breeds.length && (offline ||
          saved.breeds.length === Math.min(PAGE_SIZE, (saved.total ?? 0) - offset))) return saved;
      if (offline) throw new Error('Connect to load more breeds.');
    }
    const raw = await fetchJsonWithRetry(APIURLS.getAllBreeds +
      '?page%5Bsize%5D=' + PAGE_SIZE + '&page%5Bnumber%5D=' + page);
    const { current, records, last, data } = parseBreedsResponse(raw);
    if (current !== page || last !== Math.ceil(records / PAGE_SIZE) ||
        data.length !== Math.min(PAGE_SIZE, records - (page - 1) * PAGE_SIZE) ||
        new Set(data.map(b => b.id)).size !== data.length) {
      throw new Error('Invalid page. Please retry.');
    }
    return await savePage(page, data, records);
  } catch (error) {
    throw new Error('Page ' + page + ': ' + reason(error));
  }
}

const pending = new Map<number, Promise<Snapshot>>();
export function loadPage(page: number, offline = false) {
  const active = pending.get(page);
  if (active) return active;
  const request = load(page, offline).finally(() => pending.delete(page));
  pending.set(page, request);
  return request;
}
