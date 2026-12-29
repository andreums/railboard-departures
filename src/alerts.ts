/** Avisos de Renfe (GTFS-RT «alerts»): de la estación y de las líneas que pasan por ella. */
import type { DatabaseSync } from "node:sqlite";

const TTL = 60000;
const MAX_AGE = 3600000;

export interface Alert { text: string; lines: string[] }
/** `ok: false` es que no se sabe, no que no haya incidencias. */
export type Alerts = (stationId: string) => Promise<{ alerts: Alert[]; ok: boolean }>;

export interface AlertFeed {
  header?: { timestamp?: string };
  entity?: { alert?: {
    activePeriod?: { start?: string; end?: string }[];
    informedEntity?: { stopId?: string; routeId?: string }[];
    descriptionText?: { translation?: { text?: string; language?: string }[] };
  } }[];
}

/**
 * Los que valen ahora en una estación. `lines` va vacío en los de la propia estación, que salen primero;
 * los de línea dicen a cuáles afectan.
 */
export function parseAlerts(feed: AlertFeed, code: string, routes: Map<string, string>, now: number): Alert[] {
  const found = new Map<string, Set<string>>(), here = new Set<string>();
  for (const { alert } of feed.entity ?? []) {
    if (!alert) continue;
    const periods = alert.activePeriod ?? [];
    if (periods.length && !periods.some((p) => Number(p.start ?? 0) * 1000 <= now && (!p.end || Number(p.end) * 1000 > now))) continue;
    const entities = alert.informedEntity ?? [];
    const station = entities.some((e) => e.stopId === code);
    const lines = entities.flatMap((e) => (e.routeId && routes.get(e.routeId.trim())) || []);
    if (!station && !lines.length) continue;
    const translations = alert.descriptionText?.translation ?? [];
    // Sin la etiqueta de red social con la que empiezan muchos («#MadC9»).
    const text = (translations.find((t) => t.language === "es") ?? translations[0])?.text?.replace(/^(#\S+\s+)+/, "").trim();
    if (!text) continue;
    const list = found.get(text) ?? new Set<string>();
    for (const line of lines) list.add(line);
    found.set(text, list);
    if (station) here.add(text);
  }
  return [...found].map(([text, lines]) => ({ text, lines: here.has(text) ? [] : [...lines].sort((a, b) => a.localeCompare(b, "es", { numeric: true })) }))
    .sort((a, b) => Number(a.lines.length > 0) - Number(b.lines.length > 0));
}

/** Las rutas que paran en la estación, con el nombre de su línea. */
function routesOf(db: DatabaseSync, source: string, code: string): Map<string, string> {
  const rows = db.prepare(`SELECT DISTINCT r.id, r.line FROM sources s
      JOIN stops p ON p.version = s.version AND p.station = ?
      CROSS JOIN stop_times st ON st.version = p.version AND st.stop = p.id
      JOIN trips t ON t.version = st.version AND t.id = st.trip
      JOIN routes r ON r.version = t.version AND r.id = t.route WHERE s.source = ?`).all(code, source) as unknown as { id: string; line: string }[];
  return new Map(rows.map((r) => [r.id.trim(), r.line]));
}

/** Una descarga compartida por minuto como mucho, y solo cuando alguien consulta. */
export function liveAlerts(db: DatabaseSync, url: string, fetcher: typeof fetch = fetch, clock = Date.now): Alerts {
  let at = -Infinity, feed: AlertFeed | null = null, pending: Promise<void> | null = null;
  const routes = new Map<string, Map<string, string>>();
  const refresh = async () => {
    try {
      const res = await fetcher(url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      feed = await res.json() as AlertFeed;
      if (clock() - Number(feed.header?.timestamp) * 1000 > MAX_AGE) feed = null;
    } catch (e) {
      console.error(`Avisos de Renfe no disponibles: ${(e as Error).message}`);
      feed = null;
    }
    at = clock();
    routes.clear(); // una importación puede haberlas cambiado
    pending = null;
  };
  return async (stationId) => {
    const [, source, code] = /^(renfe|renfeld):(\d+)$/.exec(stationId) ?? [];
    if (!source || !url) return { alerts: [], ok: false };
    if (clock() - at > TTL) await (pending ??= refresh());
    if (!feed) return { alerts: [], ok: false };
    let served = routes.get(stationId);
    if (!served) routes.set(stationId, served = routesOf(db, source, code));
    return { alerts: parseAlerts(feed, code, served, clock()), ok: true };
  };
}
