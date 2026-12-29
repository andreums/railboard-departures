import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function openDb(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA journal_size_limit = 67108864;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS sources (source TEXT PRIMARY KEY, version INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS versions (id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT, operator TEXT,
      imported_at TEXT, cover_start TEXT, cover_end TEXT, max_seconds INTEGER);
    CREATE TABLE IF NOT EXISTS stops (version INTEGER, id TEXT, name TEXT, norm TEXT, station TEXT,
      lat REAL, lon REAL, platform TEXT, PRIMARY KEY (version, id));
    CREATE TABLE IF NOT EXISTS routes (version INTEGER, id TEXT, line TEXT, color TEXT, PRIMARY KEY (version, id));
    CREATE TABLE IF NOT EXISTS trips (version INTEGER, id TEXT, route TEXT, service TEXT, headsign TEXT,
      PRIMARY KEY (version, id));
    CREATE TABLE IF NOT EXISTS stop_times (version INTEGER, trip TEXT, seq INTEGER, stop TEXT,
      arr INTEGER, dep INTEGER, pickup INTEGER, PRIMARY KEY (version, trip, seq));
    CREATE INDEX IF NOT EXISTS stop_times_stop ON stop_times (version, stop);
    CREATE INDEX IF NOT EXISTS stops_station ON stops (version, station);
    CREATE TABLE IF NOT EXISTS station_index (version INTEGER PRIMARY KEY, json TEXT);
    CREATE TABLE IF NOT EXISTS calendar (version INTEGER, service TEXT, days TEXT, start TEXT, end TEXT,
      PRIMARY KEY (version, service));
    CREATE TABLE IF NOT EXISTS calendar_dates (version INTEGER, service TEXT, date TEXT, type INTEGER,
      PRIMARY KEY (version, date, service));
    CREATE INDEX IF NOT EXISTS calendar_dates_service ON calendar_dates (version, service);
  `);
  if (!db.prepare("SELECT 1 FROM pragma_table_info('versions') WHERE name = 'updated'").get()) db.exec("ALTER TABLE versions ADD COLUMN updated TEXT");
  // Bases creadas antes de guardar el color de la línea.
  if (!db.prepare("SELECT 1 FROM pragma_table_info('routes') WHERE name = 'color'").get()) db.exec("ALTER TABLE routes ADD COLUMN color TEXT");
  return db;
}
