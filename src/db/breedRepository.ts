import type { SQLiteDatabase } from 'expo-sqlite';
import { decodeBreed, type Breed } from '../models/breedModel';
import { getDatabase } from './db';

export const PAGE_SIZE = 48;

export interface Snapshot {
  page: number;
  cached: number;
  total: number | null;
  breeds: Breed[];
  synced: number | null;
}

export async function readCache(page = 1): Promise<Snapshot> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: string; breed_data: string }>(
    'SELECT id, breed_data FROM breeds ORDER BY rowid LIMIT ? OFFSET ?', PAGE_SIZE, (page - 1) * PAGE_SIZE);
  const meta = await db.getFirstAsync<{ last_synced_at: number; total_records: number }>(
    "SELECT * FROM sync_metadata WHERE resource = 'breeds'");
  const breeds: Breed[] = [];
  for (const row of rows) {
    try {
      const breed = decodeBreed(JSON.parse(row.breed_data));
      if (row.id === breed.id) breeds.push(breed);
    } catch {
      // A damaged row should not hide the remaining offline records.
    }
  }
  const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM breeds');
  const valid = breeds.length === rows.length;
  return { page, breeds, cached: count?.n ?? 0, total: meta?.total_records ?? null,
    synced: valid && meta ? meta.last_synced_at : null };
}

export async function savePage(page: number, breeds: Breed[], total: number): Promise<Snapshot> {
  const db = await getDatabase();
  const now = Date.now();
  let cached = 0;
  let synced = now;
  await db.withExclusiveTransactionAsync(async tx => {
    const count = await tx.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM breeds');
    cached = count?.n ?? 0;
    const meta = await tx.getFirstAsync<{ last_synced_at: number; total_records: number }>(
      "SELECT * FROM sync_metadata WHERE resource='breeds'");
    const offset = (page - 1) * PAGE_SIZE;
    const previous = await tx.getAllAsync<{ id: string }>(
      'SELECT id FROM breeds ORDER BY rowid LIMIT ? OFFSET ?', PAGE_SIZE, offset);
    const same = previous.length === breeds.length && previous.every((row, i) => row.id === breeds[i].id);
    if (page === 1) {
      if (!same || meta?.total_records !== total) {
        // Changed boundaries invalidate later offsets. Only reset inside a validated write.
        await tx.runAsync('DELETE FROM breeds');
        cached = 0;
      }
      await tx.runAsync("INSERT OR REPLACE INTO sync_metadata(resource,last_synced_at,total_records) VALUES('breeds',?,?)",
        now, total);
    } else {
      if (meta?.total_records !== total || cached < offset || (cached > offset && !same)) {
        throw new Error('Catalog changed. Pull down to refresh.');
      }
      synced = meta.last_synced_at;
    }
    // Preserve insertion order for existing pages, including legacy offline catalogs.
    const updating = cached > offset;
    const statement = await tx.prepareAsync(updating
      ? 'UPDATE breeds SET name=?,breed_data=?,updated_at=? WHERE id=?'
      : 'INSERT INTO breeds(name,breed_data,updated_at,id) VALUES(?,?,?,?)');
    try {
      for (const breed of breeds) {
        await statement.executeAsync(breed.attributes.name, JSON.stringify(breed), now, breed.id);
      }
    } finally {
      await statement.finalizeAsync();
    }
    if (!updating) cached += breeds.length;
  });
  return { page, breeds, cached, total, synced };
}

// A detail refresh must not overwrite a newer catalog or change its freshness.
export async function saveDetail(breed: Breed, started: number) {
  const db = await getDatabase();
  const result = await db.runAsync(
    'UPDATE breeds SET breed_data=?, name=?, updated_at=? WHERE id=? AND updated_at<=?',
    JSON.stringify(breed), breed.attributes.name, Date.now(), breed.id, started);
  return result.changes > 0;
}
