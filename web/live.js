/** Aplica al horario los retrasos en tiempo real. */
import { trainNumber } from "./rows.js";
/** Los retrasos del operador de esta estación o viaje; null si su fuente no responde. */
export async function fetchDelays(id) {
  try {
    const res = await fetch("/api/delays", { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const { trips, live } = await res.json();
    return live.includes(id.split(":")[0]) ? trips : null;
  } catch { return null; }
}

/** El código de un tren de Cercanías se repite cada día: su retraso solo vale cerca de su hora. */
const NEAR = 3 * 3600000;
export function liveOf(delays, departure, now = Date.now()) {
  const live = delays?.[departure.tripId];
  if (!live) return null;
  const dated = departure.tripId.startsWith("renfeld:"); // el código ya lleva la fecha
  return dated || Math.abs(Date.parse(departure.time) - now) <= NEAR ? live : null;
}

/** Suma segundos a una hora ISO conservando su huso. */
export function shift(iso, seconds) {
  const zone = iso.slice(19);
  const minutes = zone === "Z" ? 0 : (zone[0] === "-" ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4, 6)));
  return new Date(Date.parse(iso) + seconds * 1000 + minutes * 60000).toISOString().slice(0, 19) + zone;
}

/** Cada salida con su retraso en minutos (a partir de 2) o marcada como suprimida. */
export function withDelays(departures, delays, now = Date.now()) {
  return departures.map((d) => {
    const live = liveOf(delays, d, now);
    const late = Math.round((live?.delay ?? 0) / 60);
    return live?.cancelled ? { ...d, cancelled: true } : late >= 2 ? { ...d, late, expected: shift(d.time, live.delay) } : live ? { ...d, ontime: true } : d;
  });
}

export async function fetchArrivals(stationId) {
  if (!stationId.startsWith("metrovalencia:")) return null;
  try {
    const res = await fetch(`/api/stations/${encodeURIComponent(stationId)}/arrivals`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const { arrivals, ok } = await res.json();
    return ok ? arrivals : null;
  } catch { return null; }
}

const same = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const pair = (d) => `${d.line}|${same(d.destination)}`;
const TOLERANCE = 4 * 60000;

/**
 * Los trenes en directo sustituyen a los programados de su misma línea y destino hasta donde llegan;
 * de cada uno se toman el color y las paradas del horario.
 */
export function mergeArrivals(scheduled, arrivals) {
  if (!arrivals?.length) return scheduled;
  const until = new Map();
  const live = arrivals.map((a, i) => {
    const like = scheduled.find((d) => pair(d) === pair(a));
    const line = like ?? scheduled.find((d) => d.line === a.line);
    until.set(pair(a), Math.max(until.get(pair(a)) ?? 0, Date.parse(a.time) + TOLERANCE));
    return { ...a, color: line?.color, stops: like?.stops ?? [], tripId: `metrovalencia:live:${i}`, live: true };
  });
  const rest = scheduled.filter((d) => !(Date.parse(d.time) <= (until.get(pair(d)) ?? -1)));
  return [...live, ...rest].sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
}

/** Lo que dice Adif en la estación (vía, retraso, supresión) manda sobre lo demás. */
export function withStation(departures, trains) {
  if (!trains) return departures;
  return departures.map((d) => {
    const train = trains[trainNumber(d.tripId).replace(/^0+/, "")];
    // El mismo número se repite cada día: solo vale si la hora programada coincide.
    if (!train || Math.abs(Date.parse(train.time) - Date.parse(d.time)) > 30 * 60000) return d;
    const platform = train.platform ? { platform: train.platform, confirmed: true } : {};
    // Sin estimación de Adif se queda lo que ya se supiera del tren.
    if (!train.cancelled && !train.running && !train.delay) return { ...d, ...platform };
    const { late: _late, expected: _expected, ontime: _ontime, ...base } = d;
    Object.assign(base, platform);
    const late = Math.round(train.delay / 60);
    return train.cancelled ? { ...base, cancelled: true } : late >= 2 ? { ...base, late, expected: shift(d.time, train.delay) } : { ...base, ontime: true };
  });
}

/** Los trenes del panel de Adif que no están en el horario: otros tipos y otros operadores. */
export function adifOnly(departures, trains) {
  if (!trains) return [];
  const known = new Set(departures.map((d) => trainNumber(d.tripId).replace(/^0+/, "")));
  const colors = new Map(departures.map((d) => [d.line, d.color]));
  return Object.entries(trains).filter(([number, t]) => t.to && !known.has(number)).map(([number, t]) => {
    const late = Math.round(t.delay / 60);
    return { tripId: `adif:${number}`, external: true, time: t.time, destination: t.to, stops: t.stops, line: t.line, color: colors.get(t.line) ?? t.color,
      ...(t.platform ? { platform: t.platform, confirmed: true } : {}),
      ...(t.cancelled ? { cancelled: true } : late >= 2 ? { late, expected: shift(t.time, t.delay) } : t.running ? { ontime: true } : {}) };
  });
}

/** Ordena por la hora programada. */
export const byTime = (a, b) => Date.parse(a.time) - Date.parse(b.time);
