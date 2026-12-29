/** Retrasos y supresiones en tiempo real de Renfe (GTFS-RT «trip updates»). */
import type { DatabaseSync } from "node:sqlite";
import { addDays, civilDate, serviceOrigin } from "./time.ts";

const MAX_AGE = 180000;
const TTL = 20000;

export interface Live { delay?: number; cancelled?: boolean }
/** `live`: los operadores cuya fuente ha respondido con datos recientes. */
export type Delays = () => Promise<{ trips: Record<string, Live>; live: string[] }>;

interface Update {
  trip?: { tripId?: string; scheduleRelationship?: string };
  delay?: number;
  stopTimeUpdate?: { stopId?: string; arrival?: { time?: string; delay?: number } }[];
}
export interface Feed { header?: { timestamp?: string }; entity?: { tripUpdate?: Update }[] }

/** Cercanías no da el retraso, solo la hora prevista en la próxima parada: se compara con el horario. */
function against(db: DatabaseSync, source: string, trip: string, stop: string, predicted: number): number | undefined {
  const row = db.prepare(`SELECT st.arr FROM sources s JOIN stop_times st ON st.version = s.version
      WHERE s.source = ? AND st.trip = ? AND st.stop = ? AND st.arr IS NOT NULL`).get(source, trip, stop) as { arr: number } | undefined;
  if (!row) return undefined;
  const today = civilDate(predicted);
  // El viaje puede ser de ayer (pasada la medianoche): vale la fecha de servicio que deje menos diferencia.
  const late = [-1, 0].map((d) => (predicted - serviceOrigin(addDays(today, d)) - row.arr * 1000) / 1000)
    .sort((a, b) => Math.abs(a) - Math.abs(b))[0];
  return Math.abs(late) < 6 * 3600 ? Math.round(late) : undefined;
}

export function parseDelays(db: DatabaseSync, source: string, feed: Feed, now: number): Record<string, Live> {
  const out: Record<string, Live> = {};
  if (now - Number(feed.header?.timestamp) * 1000 > MAX_AGE) return out;
  for (const { tripUpdate: u } of feed.entity ?? []) {
    const trip = u?.trip?.tripId;
    if (!u || !trip) continue;
    if (u.trip!.scheduleRelationship === "CANCELED") { out[`${source}:${trip}`] = { cancelled: true }; continue; }
    const next = u.stopTimeUpdate?.[0];
    const delay = u.delay ?? next?.arrival?.delay
      ?? (next?.stopId && next.arrival?.time ? against(db, source, trip, next.stopId, Number(next.arrival.time) * 1000) : undefined);
    if (delay !== undefined) out[`${source}:${trip}`] = { delay };
  }
  return out;
}

/** Una descarga compartida cada 20 s como mucho, y solo cuando alguien consulta. Si falla, no hay retrasos. */
export function liveDelays(db: DatabaseSync, feeds: { source: string; url: string }[], fetcher: typeof fetch = fetch, clock = Date.now): Delays {
  let at = -Infinity, trips: Record<string, Live> = {}, live: string[] = [], pending: Promise<void> | null = null;
  const refresh = async () => {
    const read = await Promise.all(feeds.filter((f) => f.url).map(async ({ source, url }) => {
      try {
        const res = await fetcher(url, { signal: AbortSignal.timeout(4000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const feed = await res.json() as Feed;
        const fresh = clock() - Number(feed.header?.timestamp) * 1000 <= MAX_AGE;
        return { source: fresh ? source : null, trips: parseDelays(db, source, feed, clock()) };
      } catch (e) {
        console.error(`Retrasos de ${source} no disponibles: ${(e as Error).message}`);
        return { source: null, trips: {} };
      }
    }));
    trips = Object.assign({}, ...read.map((r) => r.trips));
    live = read.flatMap((r) => r.source ?? []);
    at = clock();
    pending = null;
  };
  return async () => {
    if (clock() - at > TTL) await (pending ??= refresh());
    return { trips, live };
  };
}
