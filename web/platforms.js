/** La vía en tiempo real solo vale para el tren que está por llegar: el mismo código se repite otros días. */
export const NEAR = 3600000;

export async function fetchPlatforms(stationId) {
  try {
    const res = await fetch(`/api/stations/${encodeURIComponent(stationId)}/platforms`, { signal: AbortSignal.timeout(8000) });
    return res.ok ? (await res.json()).platforms : {};
  } catch { return {}; }
}

export function platformOf(platforms, departure, now = Date.now()) {
  return Math.abs(Date.parse(departure.time) - now) <= NEAR ? platforms[departure.tripId] ?? null : null;
}
