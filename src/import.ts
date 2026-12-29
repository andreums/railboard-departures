/** Carga una versión candidata y la activa en la misma transacción solo si valida. */
import type { DatabaseSync } from "node:sqlite";
import { openFeed, type Feed, type Row } from "./gtfs-files.ts";
import { saveStations } from "./queries.ts";
import { normalize } from "./text.ts";
import { civilDate, gtfsSeconds, isDate } from "./time.ts";

const TABLES = ["stops", "routes", "trips", "stop_times", "calendar", "calendar_dates", "station_index"];
const REQUIRED = ["stops.txt", "routes.txt", "trips.txt", "stop_times.txt"];

/** Algunos feeds gritan los nombres («PINAR DE CHAMARTIN»). */
const calm = (name: string) => (name !== name.toUpperCase() || !/\p{L}{3}/u.test(name) ? name
  : name.toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|El|Y)(?= )/g, (w) => w.toLowerCase()));

export interface ImportOptions { source: string; operator: string; now?: number }

function need(row: Row, key: string, file: string): string {
  if (!row[key]) throw new Error(`${file}: falta ${key}`);
  return row[key];
}

function date(s: string, file: string): string {
  const d = s.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
  if (!isDate(d)) throw new Error(`${file}: fecha no válida «${s}»`);
  return d;
}

async function load(db: DatabaseSync, feed: Feed, v: number) {
  const each = async (file: string, fn: (r: Row) => void) => {
    if (feed.has(file)) for await (const r of feed.rows(file)) fn(r);
  };
  const ins = (sql: string) => db.prepare(sql);

  const stopIds = new Set<string>();
  /** Metro Bilbao numera las paradas «1» y en los pasos las escribe «1.0». */
  const stopId = (id: string) => (stopIds.has(id) || !id.endsWith(".0") ? id : id.slice(0, -2));
  const stop = ins("INSERT INTO stops VALUES (?,?,?,?,?,?,?,?)");
  await each("stops.txt", (r) => {
    const id = need(r, "stop_id", "stops.txt"), type = r.location_type || "0";
    if (type !== "0" && type !== "1") return; // accesos y nodos interiores
    const name = calm(need(r, "stop_name", "stops.txt"));
    stopIds.add(id);
    stop.run(v, id, name, normalize(name), r.parent_station || id, Number(r.stop_lat) || null, Number(r.stop_lon) || null, r.platform_code || null);
  });
  const route = ins("INSERT INTO routes (version, id, line, color) VALUES (?,?,?,?)");
  await each("routes.txt", (r) => route.run(v, need(r, "route_id", "routes.txt"),
    // Sin nombre corto, un identificador breve («MB») se lee mejor en la insignia que el nombre largo.
    r.route_short_name || (r.route_id.length <= 4 && (r.route_long_name?.length ?? 0) > 6 ? r.route_id : r.route_long_name || r.route_id),
    /^[0-9a-f]{6}$/i.test(r.route_color ?? "") ? `#${r.route_color}` : null));
  const trip = ins("INSERT INTO trips VALUES (?,?,?,?,?)");
  await each("trips.txt", (r) =>
    trip.run(v, need(r, "trip_id", "trips.txt"), need(r, "route_id", "trips.txt"), need(r, "service_id", "trips.txt"), r.trip_headsign || null));
  const time = ins("INSERT INTO stop_times VALUES (?,?,?,?,?,?,?)");
  await each("stop_times.txt", (r) => {
    const arr = gtfsSeconds(r.arrival_time), dep = gtfsSeconds(r.departure_time);
    time.run(v, need(r, "trip_id", "stop_times.txt"), Number(need(r, "stop_sequence", "stop_times.txt")), stopId(need(r, "stop_id", "stop_times.txt")),
      arr ?? dep, dep ?? arr, Number(r.pickup_type || 0));
  });
  const cal = ins("INSERT INTO calendar VALUES (?,?,?,?,?)");
  const WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  await each("calendar.txt", (r) =>
    cal.run(v, need(r, "service_id", "calendar.txt"), WEEK.map((d) => (r[d] === "1" ? "1" : "0")).join(""),
      date(r.start_date, "calendar.txt"), date(r.end_date, "calendar.txt")));
  const exc = ins("INSERT INTO calendar_dates VALUES (?,?,?,?)");
  await each("calendar_dates.txt", (r) =>
    exc.run(v, need(r, "service_id", "calendar_dates.txt"), date(r.date, "calendar_dates.txt"), Number(r.exception_type)));
}

async function coverage(db: DatabaseSync, feed: Feed, v: number): Promise<{ start: string; end: string }> {
  if (feed.has("feed_info.txt")) {
    for await (const r of feed.rows("feed_info.txt")) {
      if (r.feed_start_date && r.feed_end_date)
        return { start: date(r.feed_start_date, "feed_info.txt"), end: date(r.feed_end_date, "feed_info.txt") };
    }
  }
  const row = db.prepare(`SELECT min(a) AS start, max(b) AS end FROM (
      SELECT start AS a, end AS b FROM calendar WHERE version = ?
      UNION ALL SELECT date, date FROM calendar_dates WHERE version = ? AND type = 1)`).get(v, v) as { start: string | null; end: string | null };
  if (!row.start || !row.end) throw new Error("El feed no declara ningún día de servicio");
  return { start: row.start, end: row.end };
}

function validate(db: DatabaseSync, v: number) {
  for (const t of ["stops", "trips", "stop_times"]) {
    if (!db.prepare(`SELECT 1 FROM ${t} WHERE version = ? LIMIT 1`).get(v)) throw new Error(`El feed no tiene ${t}`);
  }
  const checks: [string, string][] = [
    ["viajes con línea inexistente", "SELECT t.id FROM trips t LEFT JOIN routes r ON r.version = t.version AND r.id = t.route WHERE t.version = ? AND r.id IS NULL"],
    ["viajes sin calendario", `SELECT t.id FROM trips t WHERE t.version = ?
       AND NOT EXISTS (SELECT 1 FROM calendar c WHERE c.version = t.version AND c.service = t.service)
       AND NOT EXISTS (SELECT 1 FROM calendar_dates d WHERE d.version = t.version AND d.service = t.service)`],
    ["pasos con viaje inexistente", "SELECT s.trip FROM stop_times s LEFT JOIN trips t ON t.version = s.version AND t.id = s.trip WHERE s.version = ? AND t.id IS NULL"],
    ["pasos con parada inexistente", "SELECT s.stop FROM stop_times s LEFT JOIN stops p ON p.version = s.version AND p.id = s.stop WHERE s.version = ? AND p.id IS NULL"],
    ["paradas con estación inexistente", "SELECT s.id FROM stops s LEFT JOIN stops p ON p.version = s.version AND p.id = s.station WHERE s.version = ? AND p.id IS NULL"],
  ];
  for (const [what, sql] of checks) {
    const bad = db.prepare(`${sql} LIMIT 1`).get(v) as Record<string, string> | undefined;
    if (bad) throw new Error(`Referencias rotas: ${what} (p. ej. ${Object.values(bad)[0]})`);
  }
}

/** SNCF nombra sus líneas con códigos internos; el tipo de tren está en el identificador del andén. */
const SNCF = [["TGV INOUI", "TGV"], ["OUIGO", "OUIGO"], ["ICE", "ICE"], ["Lyria", "Lyria"], ["INTERCITES", "IC"], ["TramTrain", "Tram"], ["Train TER", "TER"], ["Car TER", "Bus"], ["Car à", "Bus"], ["Navette", "Bus"]];

function nameByTrain(db: DatabaseSync, v: number) {
  const rename = db.prepare(`UPDATE routes SET line = ? WHERE version = ? AND id IN (
      SELECT t.route FROM stop_times s JOIN trips t ON t.version = s.version AND t.id = s.trip
      WHERE s.version = ? AND s.stop LIKE ?)`);
  // De menos a más específico: si una línea mezcla trenes, manda el último.
  for (const [prefix, name] of [...SNCF].reverse()) rename.run(name, v, v, `StopPoint:OCE${prefix}%`);
}

/** `db` debe ser una conexión propia del importador: los lectores siguen viendo la versión anterior hasta el COMMIT. */
export async function importFeed(db: DatabaseSync, path: string, o: ImportOptions) {
  const feed = openFeed(path);
  for (const f of REQUIRED) if (!feed.has(f)) throw new Error(`Falta ${f}`);
  const now = o.now ?? Date.now();
  db.exec("BEGIN IMMEDIATE");
  try {
    const v = Number(db.prepare("INSERT INTO versions (source, operator, imported_at) VALUES (?,?,?)")
      .run(o.source, o.operator, new Date(now).toISOString()).lastInsertRowid);
    await load(db, feed, v);
    validate(db, v);
    if (o.source === "sncf") nameByTrain(db, v);
    const c = await coverage(db, feed, v);
    if (c.end < civilDate(now)) throw new Error(`El horario caducó el ${c.end}`);
    const max = (db.prepare("SELECT max(max(ifnull(arr,0), ifnull(dep,0))) AS m FROM stop_times WHERE version = ?").get(v) as { m: number }).m;
    db.prepare("UPDATE versions SET cover_start = ?, cover_end = ?, max_seconds = ?, updated = ? WHERE id = ?").run(c.start, c.end, max, feed.updated, v);
    saveStations(db, { id: v, source: o.source, operator: o.operator });
    db.prepare("INSERT INTO sources VALUES (?,?) ON CONFLICT (source) DO UPDATE SET version = excluded.version").run(o.source, v);
    for (const t of TABLES) db.prepare(`DELETE FROM ${t} WHERE version IN (SELECT id FROM versions WHERE source = ? AND id <> ?)`).run(o.source, v);
    db.prepare("DELETE FROM versions WHERE source = ? AND id <> ?").run(o.source, v);
    db.exec("COMMIT");
    // La importación reescribe la base entera: devolver al disco lo que ocupó el registro.
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    return { version: v, coverage: c };
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
