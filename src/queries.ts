/** Consultas sobre la versión activa. Los identificadores públicos son «fuente:id». */
import type { DatabaseSync } from "node:sqlite";
import { zoneOf } from "../web/zones.js";
import { routeColor } from "./line-colors.ts";
import { normalize } from "./text.ts";
import { addDays, civilDate, serviceOrigin, toIso, weekday } from "./time.ts";

interface Version { id: number; source: string; operator: string; imported_at: string; cover_start: string; cover_end: string; max_seconds: number }

/** Todas las lecturas de una consulta ven la misma versión aunque un importador publique otra entretanto. */
function snapshot<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN");
  try { return fn(); } finally { db.exec("COMMIT"); }
}

const versionOf = (db: DatabaseSync, source: string) =>
  db.prepare("SELECT v.* FROM sources s JOIN versions v ON v.id = s.version WHERE s.source = ?").get(source) as unknown as Version | undefined;

function resolve(db: DatabaseSync, publicId: string): { v: Version; id: string } | null {
  const i = publicId.indexOf(":");
  if (i < 0) return null;
  const v = versionOf(db, publicId.slice(0, i));
  return v ? { v, id: publicId.slice(i + 1) } : null;
}

/** Operadores cargados, para citar sus fuentes. */
export const loadedSources = (db: DatabaseSync) => (db.prepare("SELECT source FROM sources ORDER BY source").all() as unknown as { source: string }[]).map((r) => r.source);
/** Fecha de los datos de cada operador; FGV pide mostrarla. */
export const updatedDates = (db: DatabaseSync) => Object.fromEntries((db.prepare("SELECT s.source, v.updated FROM sources s JOIN versions v ON v.id = s.version WHERE v.updated IS NOT NULL")
  .all() as unknown as { source: string; updated: string }[]).map((r) => [r.source, r.updated]));
export function isStation(db: DatabaseSync, stationId: string): boolean {
  const r = resolve(db, stationId);
  return Boolean(r && db.prepare("SELECT 1 FROM stops WHERE version = ? AND id = ? AND station = id").get(r.v.id, r.id));
}
export const hasData = (db: DatabaseSync) => Boolean(db.prepare("SELECT 1 FROM sources LIMIT 1").get());

export function searchStations(db: DatabaseSync, q: string, limit = 20) {
  const words = normalize(q).split(" ").filter(Boolean);
  if (!words.join("")) return [];
  return snapshot(db, () => {
    const where = words.map(() => "instr(s.norm, ?) > 0").join(" AND ");
    const rows = db.prepare(`SELECT v.source, v.operator, s.id, s.name FROM sources x
        JOIN versions v ON v.id = x.version JOIN stops s ON s.version = v.id
        WHERE s.station = s.id AND ${where}
        ORDER BY instr(s.norm, ?) <> 1, s.name LIMIT ?`).all(...words, words[0], limit) as Record<string, string>[];
    return rows.map((r) => ({ id: `${r.source}:${r.id}`, name: r.name, operator: r.operator }));
  });
}

function activeServices(db: DatabaseSync, v: Version, date: string): Set<string> {
  const active = new Set((db.prepare("SELECT service FROM calendar WHERE version = ? AND start <= ? AND end >= ? AND substr(days, ?, 1) = '1'")
    .all(v.id, date, date, weekday(date) + 1) as { service: string }[]).map((r) => r.service));
  for (const e of db.prepare("SELECT service, type FROM calendar_dates WHERE version = ? AND date = ?").all(v.id, date) as { service: string; type: number }[]) {
    if (e.type === 1) active.add(e.service);
    else if (e.type === 2) active.delete(e.service);
  }
  return active;
}

const coverageOf = (v: Version) => ({ start: v.cover_start, end: v.cover_end, importedAt: v.imported_at });

// El destino es siempre la última parada: en Renfe `trip_headsign` indica el tipo de tren (CIVIS), no el destino.
/** Salidas desde `from` hasta el final de su día civil. Devuelve null si la estación no existe. */
export function departures(db: DatabaseSync, stationId: string, from: number, limit: number) {
  return snapshot(db, () => {
    const r = resolve(db, stationId);
    if (!r) return null;
    const { v, id } = r;
    const station = db.prepare("SELECT name FROM stops WHERE version = ? AND id = ? AND station = id").get(v.id, id) as { name: string } | undefined;
    if (!station) return null;
    const rows = db.prepare(`SELECT st.trip, st.seq, st.dep, p.platform, t.service, r.line, r.id AS route, r.color,
          (SELECT g.name FROM stop_times z JOIN stops d ON d.version = z.version AND d.id = z.stop
            JOIN stops g ON g.version = d.version AND g.id = d.station
            WHERE z.version = st.version AND z.trip = st.trip ORDER BY z.seq DESC LIMIT 1) AS destination
        FROM stops p -- CROSS JOIN fija el orden: primero las paradas de la estación
        CROSS JOIN stop_times st ON st.version = p.version AND st.stop = p.id
        JOIN trips t ON t.version = st.version AND t.id = st.trip
        JOIN routes r ON r.version = t.version AND r.id = t.route
        WHERE p.version = ? AND p.station = ? AND st.pickup <> 1 AND st.dep IS NOT NULL
          AND st.seq < (SELECT max(seq) FROM stop_times m WHERE m.version = st.version AND m.trip = st.trip)`)
      .all(v.id, id) as unknown as { trip: string; seq: number; dep: number; platform: string | null; service: string; line: string; route: string; color: string | null; destination: string }[];

    const zone = zoneOf(v.source), day = civilDate(from, zone);
    const found: { at: number; serviceDate: string; row: (typeof rows)[number] }[] = [];
    // Días anteriores que aún pueden llegar a hoy, y el siguiente por el desfase del cambio de hora.
    for (let back = Math.ceil(v.max_seconds / 86400); back >= -1; back--) {
      const serviceDate = addDays(day, -back);
      if (serviceDate < v.cover_start || serviceDate > v.cover_end) continue;
      const active = activeServices(db, v, serviceDate), origin = serviceOrigin(serviceDate, zone);
      for (const row of rows) {
        const at = origin + row.dep * 1000;
        if (active.has(row.service) && at >= from && civilDate(at, zone) === day) found.push({ at, serviceDate, row });
      }
    }
    found.sort((a, b) => a.at - b.at || a.row.line.localeCompare(b.row.line));
    const covered = day >= v.cover_start && day <= v.cover_end;
    const after = db.prepare(`SELECT g.name FROM stop_times z JOIN stops d ON d.version = z.version AND d.id = z.stop
        JOIN stops g ON g.version = d.version AND g.id = d.station WHERE z.version = ? AND z.trip = ? AND z.seq > ? ORDER BY z.seq`);
    /** Paradas entre esta estación y el destino. */
    const between = (row: (typeof rows)[number]) => (after.all(v.id, row.trip, row.seq) as { name: string }[]).slice(0, -1).map((s) => s.name);
    return {
      station: { id: stationId, name: station.name, operator: v.operator },
      date: day,
      status: found.length ? "ok" : covered ? "no_more" : "out_of_coverage",
      coverage: coverageOf(v),
      truncated: found.length > limit,
      departures: found.slice(0, limit).map(({ at, serviceDate, row }) => ({
        line: row.line, color: routeColor(v.source, row.route, row.line, row.color), destination: row.destination, time: toIso(at, zone), serviceDate,
        tripId: `${v.source}:${row.trip}`, stopSequence: row.seq, stops: between(row),
        ...(row.platform ? { platform: row.platform } : {}),
      })),
    };
  });
}

/** Ficha de un viaje en una fecha de servicio. Devuelve null si ese día no circula. */
export function tripDetail(db: DatabaseSync, tripId: string, serviceDate: string) {
  return snapshot(db, () => {
    const r = resolve(db, tripId);
    if (!r) return null;
    const { v, id } = r;
    const trip = db.prepare("SELECT t.service, r.line, r.id AS route, r.color FROM trips t JOIN routes r ON r.version = t.version AND r.id = t.route WHERE t.version = ? AND t.id = ?")
      .get(v.id, id) as { service: string; line: string; route: string; color: string | null } | undefined;
    if (!trip || serviceDate < v.cover_start || serviceDate > v.cover_end || !activeServices(db, v, serviceDate).has(trip.service)) return null;
    const zone = zoneOf(v.source), origin = serviceOrigin(serviceDate, zone);
    const at = (s: number | null) => (s === null ? null : toIso(origin + s * 1000, zone));
    const stops = (db.prepare(`SELECT st.seq, st.arr, st.dep, g.name, p.lat, p.lon, p.platform, p.station FROM stop_times st
        JOIN stops p ON p.version = st.version AND p.id = st.stop
        JOIN stops g ON g.version = p.version AND g.id = p.station WHERE st.version = ? AND st.trip = ? ORDER BY st.seq`)
      .all(v.id, id) as unknown as { seq: number; arr: number | null; dep: number | null; name: string; lat: number | null; lon: number | null; platform: string | null; station: string }[])
      .map((s) => ({ sequence: s.seq, stationId: `${v.source}:${s.station}`, name: s.name, lat: s.lat, lon: s.lon,
        arrival: at(s.arr), departure: at(s.dep), ...(s.platform ? { platform: s.platform } : {}) }));
    return { tripId, serviceDate, line: trip.line, color: routeColor(v.source, trip.route, trip.line, trip.color), operator: v.operator, origin: stops[0]?.name,
      destination: stops.at(-1)?.name, coverage: coverageOf(v), stops };
  });
}

export interface StationEntry { id: string; name: string; operator: string; lat: number | null; lon: number | null; lines: [string, string][] }
const indexCache = new WeakMap<DatabaseSync, { key: string; stations: StationEntry[] }>();

/**
 * Las estaciones de una versión, con sus líneas, ya guardadas: recorrer todas sus horas lleva segundos,
 * así que lo hace la importación y no quien está consultando.
 */
export function saveStations(db: DatabaseSync, v: { id: number; source: string; operator: string }): StationEntry[] {
  const lines = new Map<string, Map<string, string>>();
  const served = db.prepare(`SELECT DISTINCT p.station, r.id AS route, r.line, r.color FROM stop_times st
      JOIN stops p ON p.version = st.version AND p.id = st.stop
      JOIN trips t ON t.version = st.version AND t.id = st.trip
      JOIN routes r ON r.version = t.version AND r.id = t.route WHERE st.version = ?`)
    .all(v.id) as unknown as { station: string; route: string; line: string; color: string | null }[];
  for (const s of served) {
    if (!lines.has(s.station)) lines.set(s.station, new Map());
    lines.get(s.station)!.set(s.line, routeColor(v.source, s.route, s.line, s.color));
  }
  const stations = (db.prepare("SELECT id, name, lat, lon FROM stops WHERE version = ? AND station = id").all(v.id) as unknown as { id: string; name: string; lat: number | null; lon: number | null }[])
    .filter((s) => lines.has(s.id))
    .map((s) => ({ id: `${v.source}:${s.id}`, name: s.name, operator: v.operator, lat: s.lat, lon: s.lon,
      lines: [...lines.get(s.id)!].sort(([a], [b]) => a.localeCompare(b, "es", { numeric: true })) }));
  // Si otro proceso está escribiendo, se guardará la próxima vez.
  try { db.prepare("INSERT OR REPLACE INTO station_index (version, json) VALUES (?, ?)").run(v.id, JSON.stringify(stations)); } catch { /* ocupada */ }
  return stations;
}

/** Todas las estaciones con sus líneas, para buscar en el propio móvil. Se recalcula solo tras una importación. */
export function stationIndex(db: DatabaseSync): StationEntry[] {
  return snapshot(db, () => {
    const versions = db.prepare("SELECT v.* FROM sources s JOIN versions v ON v.id = s.version ORDER BY v.id").all() as unknown as Version[];
    const key = versions.map((v) => v.id).join();
    const cached = indexCache.get(db);
    if (cached?.key === key) return cached.stations;
    const saved = db.prepare("SELECT json FROM station_index WHERE version = ?");
    const stations = versions.flatMap((v) => {
      const row = saved.get(v.id) as { json: string } | undefined;
      return row ? JSON.parse(row.json) as StationEntry[] : saveStations(db, v);
    });
    indexCache.set(db, { key, stations });
    return stations;
  });
}
