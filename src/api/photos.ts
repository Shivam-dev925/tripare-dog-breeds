import { Directory, File, Paths } from 'expo-file-system';
import { getDatabase } from '../db/db';

const folder = new Directory(Paths.document, 'tripare-photos');
const pending = new Map<string, Promise<string>>();
const MiB = 1024 ** 2;
interface Entry { url: string; local_path: string; size_bytes: number }
let ready: Promise<void> | undefined;
let serial = Promise.resolve();

async function prepare() {
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const db = await getDatabase();
  const entries = await db.getAllAsync<Entry>('SELECT * FROM image_cache');
  const names = new Set(entries.map(entry => entry.local_path));
  for (const file of folder.list()) {
    if (file instanceof File && !names.has(file.name)) file.delete();
  }
}

function init() {
  ready ??= prepare().catch(error => { ready = undefined; throw error; });
  return ready;
}

export async function localPhoto(url: string) {
  await init();
  const db = await getDatabase();
  const row = await db.getFirstAsync<Entry>('SELECT * FROM image_cache WHERE url=?', url);
  if (!row || !/^(thumb|detail)-[a-z0-9-]+$/.test(row.local_path)) return;
  const file = new File(folder, row.local_path);
  if (!file.exists || file.size !== row.size_bytes) {
    await db.runAsync('DELETE FROM image_cache WHERE url=?', url);
    return;
  }
  await db.runAsync('UPDATE image_cache SET last_accessed=? WHERE url=?', Date.now(), url);
  return file.uri;
}

async function store(url: string, bytes: Uint8Array, thumb: boolean) {
  const db = await getDatabase();
  const prefix = thumb ? 'thumb-' : 'detail-';
  const budget = (thumb ? 24 : 64) * MiB;
  const entries = await db.getAllAsync<Entry>(
    'SELECT * FROM image_cache WHERE local_path LIKE ? ORDER BY last_accessed', prefix + '%');
  let used = entries.reduce((sum, entry) => sum + entry.size_bytes, 0);
  for (const entry of entries) {
    if (used + bytes.length <= budget) break;
    if (/^(thumb|detail)-[a-z0-9-]+$/.test(entry.local_path)) {
      const old = new File(folder, entry.local_path);
      if (old.exists) old.delete();
    }
    await db.runAsync('DELETE FROM image_cache WHERE url=?', entry.url);
    used -= entry.size_bytes;
  }
  const file = new File(folder, prefix + Date.now() + '-' + Math.random().toString(36).slice(2));
  try {
    file.create();
    file.write(bytes);
    await db.runAsync('INSERT OR REPLACE INTO image_cache VALUES(?,?,?,?)',
      url, file.name, bytes.length, Date.now());
    return file.uri;
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
}

async function download(url: string, thumb: boolean) {
  const existing = await localPhoto(url);
  if (existing) return existing;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    const limit = (thumb ? 1 : 6) * MiB;
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/') ||
        Number(response.headers.get('content-length')) > limit) throw new Error('Photo unavailable');
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length || bytes.length > limit) throw new Error('Invalid image size');
    const write = serial.then(() => store(url, bytes, thumb));
    serial = write.then(() => undefined, () => undefined);
    return await write;
  } finally {
    clearTimeout(timer);
  }
}

// Keep foreground requests ahead of prefetch and cap concurrent downloads.
let running = 0;
const queue: Array<() => void> = [];
function pump() {
  while (running < 3 && queue.length) queue.shift()?.();
}
export function getPhoto(url: string, thumb: boolean, background = false) {
  const hit = pending.get(url);
  if (hit) return hit;
  const task = new Promise<string>((resolve, reject) => {
    const start = () => {
      running++;
      void download(url, thumb).then(resolve, reject).finally(() => {
        pending.delete(url);
        running--;
        pump();
      });
    };
    if (background) queue.push(start);
    else queue.unshift(start);
    pump();
  });
  pending.set(url, task);
  return task;
}
