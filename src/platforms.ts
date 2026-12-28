/** Vías en tiempo real: Renfe las publica en la etiqueta de cada tren, «C3-76643-PLATF.(2)», para su parada actual o siguiente. */
const MAX_AGE = 180000;
const TTL = 20000;

interface Entity { vehicle?: { trip?: { tripId?: string }; stopId?: string; timestamp?: string; vehicle?: { label?: string } } }

export function parsePlatforms(feed: { entity?: Entity[] }, now: number): Map<string, Record<string, string>> {
  const stops = new Map<string, Record<string, string>>();
  for (const { vehicle: v } of feed.entity ?? []) {
    const platform = /PLATF\.\(([0-9A-Z]{1,4})\)/.exec(v?.vehicle?.label ?? "")?.[1];
    if (!platform || !v?.trip?.tripId || !v.stopId || now - Number(v.timestamp) * 1000 > MAX_AGE) continue;
    const trips = stops.get(v.stopId) ?? {};
    trips[`renfe:${v.trip.tripId}`] = platform;
    stops.set(v.stopId, trips);
  }
  return stops;
}

export type Platforms = (stationId: string) => Promise<Record<string, string>>;

/** Una sola descarga compartida cada 20 s como mucho, y solo cuando alguien consulta. Sin fuente, no hay vías. */
export function livePlatforms(url: string, fetcher: typeof fetch = fetch, clock = Date.now): Platforms {
  let at = -Infinity, stops = new Map<string, Record<string, string>>(), pending: Promise<void> | null = null;
  const refresh = async () => {
    try {
      const res = await fetcher(url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      stops = parsePlatforms(await res.json() as { entity?: Entity[] }, clock());
    } catch (e) {
      stops = new Map();
      console.error(`Vías en tiempo real no disponibles: ${(e as Error).message}`);
    } finally {
      at = clock();
      pending = null;
    }
  };
  return async (stationId) => {
    if (!url || !stationId.startsWith("renfe:")) return {};
    if (clock() - at > TTL) await (pending ??= refresh());
    return stops.get(stationId.slice(6)) ?? {};
  };
}
