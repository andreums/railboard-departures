/** Búsqueda de estaciones en el propio móvil: instantánea, sin tildes y sin enviar la ubicación a nadie. */
export const fold = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Grafías equivalentes en castellano, catalán y valenciano. */
const ALIKE = { plaza: "placa", pl: "placa", estacion: "estacio", san: "sant", santa: "santa", norte: "nord", cataluna: "catalunya", espana: "espanya" };
const words = (s) => fold(s).split(" ").map((w) => ALIKE[w] ?? w);

/** Todas las palabras deben aparecer, en cualquier orden; antes, las que empiezan por lo escrito. */
export function search(stations, query, limit = 30) {
  const wanted = words(query).filter(Boolean);
  if (!wanted.length) return [];
  const found = [];
  for (const station of stations) {
    const parts = words(station.name), whole = parts.join(" ");
    if (!wanted.every((w) => whole.includes(w))) continue;
    const starts = wanted.filter((w) => parts.some((p) => p.startsWith(w))).length;
    found.push({ station, score: (whole.startsWith(wanted.join(" ")) ? 100 : 0) + starts * 10 + station.lines.length / 10 });
  }
  return found.sort((a, b) => b.score - a.score || a.station.name.localeCompare(b.station.name, "es")).slice(0, limit).map((f) => f.station);
}

export function kilometres(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export const nearest = (stations, here, limit = 8) => stations.filter((s) => s.lat && s.lon)
  .map((station) => ({ station, km: kilometres(here, station) })).sort((a, b) => a.km - b.km).slice(0, limit);

/** Salidas que pasan por donde se quiere ir, y de la línea elegida. */
export function goingTo(departures, where, line) {
  const wanted = words(where).filter(Boolean);
  return departures.filter((d) => (!line || d.line === line) &&
    (!wanted.length || [...(d.stops ?? []), d.destination].some((name) => { const n = words(name).join(" "); return wanted.every((w) => n.includes(w)); })));
}

const INDEX = "rb:index", RECENT = "rb:recent";
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) ?? []; } catch { return []; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin espacio */ } };

let loading = null;
/** El índice de estaciones; la copia guardada sirve sin conexión. */
export function stationList() {
  return (loading ??= fetch("/api/index", { signal: AbortSignal.timeout(20000) })
    .then(async (res) => { if (!res.ok) throw new Error(res.status === 503 ? "no_data" : "http"); const { stations } = await res.json(); write(INDEX, stations); return stations; })
    .catch((e) => { loading = null; const saved = read(INDEX); if (saved.length) return saved; throw e; }));
}

export const recent = () => read(RECENT);
export function visited(station) {
  write(RECENT, [{ id: station.id, name: station.name, operator: station.operator }, ...recent().filter((s) => s.id !== station.id)].slice(0, 5));
}
