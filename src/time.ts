/** Horario civil del operador. Las horas GTFS cuentan desde «mediodía menos 12 h» de la fecha de servicio. */
export const ZONE = "Europe/Madrid";

const formats = new Map<string, Intl.DateTimeFormat>();
function formatter(zone: string) {
  if (!formats.has(zone)) formats.set(zone, new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }));
  return formats.get(zone)!;
}

function parts(ms: number, zone: string): Record<string, number> {
  return Object.fromEntries(formatter(zone).formatToParts(ms).filter((p) => p.type !== "literal").map((p) => [p.type, Number(p.value)]));
}

function offsetMinutes(ms: number, zone: string): number {
  const p = parts(ms, zone);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60000);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Fecha civil (AAAA-MM-DD) de un instante en la zona del operador. */
export function civilDate(ms: number, zone = ZONE): string {
  const p = parts(ms, zone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function toIso(ms: number, zone = ZONE): string {
  const p = parts(ms, zone), off = offsetMinutes(ms, zone), a = Math.abs(off);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${off < 0 ? "-" : "+"}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

export function isDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && addDays(s, 0) === s;
}

export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = domingo
}

/** Instante de las 00:00:00 GTFS de una fecha de servicio (difiere de la medianoche los días de cambio de hora). */
export function serviceOrigin(date: string, zone = ZONE): number {
  const noonUtc = Date.parse(`${date}T12:00:00Z`);
  return noonUtc - offsetMinutes(noonUtc, zone) * 60000 - 12 * 3600000;
}

export function gtfsSeconds(s: string): number | null {
  if (!s) return null;
  const m = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(s);
  if (!m) throw new Error(`Hora GTFS no válida: ${s}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}
