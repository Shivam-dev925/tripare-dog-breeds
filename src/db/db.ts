import * as SQLite from 'expo-sqlite';

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;

export function getDatabase() {
  if (!databasePromise) {
    databasePromise = initializeDatabase().catch(error => {
      databasePromise = undefined;
      throw error;
    });
  }

  return databasePromise;
}

async function initializeDatabase() {
  const db = await SQLite.openDatabaseAsync('tripare.db');

  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS breeds (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      breed_data TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_metadata (
      resource TEXT PRIMARY KEY NOT NULL,
      last_synced_at INTEGER NOT NULL,
      total_records INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS image_cache (
      url TEXT PRIMARY KEY NOT NULL,
      local_path TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      last_accessed INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_breed_name
    ON breeds(name);

    CREATE INDEX IF NOT EXISTS idx_image_access ON image_cache(last_accessed);
  `);

  return db;
}
