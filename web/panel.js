/** Panel de salidas a pantalla completa. Devuelve la función que lo desmonta. */
import { fromInstant } from "./cache.js";
import { fetchPlatforms, platformOf } from "./platforms.js";
import { mountTft } from "./tft.js";
import { zoneOf } from "./zones.js";
import { fetchArrivals, fetchDelays, mergeArrivals, withDelays } from "./live.js";
import { mountSolari } from "./solari/board.js";

export function mountPanel(host, { id, load, today, addDay, stamp, pick, style = "tft" }) {
  const board = style === "solari" ? mountSolari(host, { pick }) : mountTft(host, { pick, zone: zoneOf(id) });
  let days = [], station = "", savedAt = null, failed = "", fetched = 0, date = "", alive = true, busy = false, platforms = {}, delays = {}, arrivals = [], asked = 0;

  function paint() {
    const list = [], now = Date.now() - 30000;
    for (const data of days) list.push(...fromInstant({ ...data, departures: withDelays(data.departures, savedAt ? {} : delays) }, now).departures);
    const direct = savedAt ? [] : arrivals.filter((a) => Date.parse(a.time) >= now);
    list.splice(0, list.length, ...mergeArrivals(list, direct));
    const known = list.map((d) => ({ ...d, platform: platformOf(platforms, d) ?? d.platform }));
    // El Solari enseña la hora prevista; el TFT mantiene la programada y dice cuánto se retrasa.
    const ordered = [...known].sort((a, b) => Date.parse(a.expected ?? a.time) - Date.parse(b.expected ?? b.time));
    const shown = ordered.map((d) => (d.cancelled ? { ...d, destination: `SUPRIMIDO ${d.destination}` } : d.expected ? { ...d, time: d.expected } : d));
    // El monitor solo avisa de lo anómalo; lo de siempre va en la cabecera.
    const warning = failed ? "Sin conexión" : !days.length ? "Cargando…"
      : !list.length ? (days[0].status === "out_of_coverage" ? "Sin horario publicado" : "No quedan salidas")
      : savedAt ? `Sin conexión: datos guardados del ${stamp(savedAt)}` : "";
    board.setFrame({ list: style === "tft" ? known : shown, station, warning, live: !savedAt && Object.keys(delays).length > 0, direct: direct.length > 0 });
  }

  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      date = today();
      const first = await load(id, date);
      const next = await load(id, addDay(date)).catch(() => null); // para cuando se acaban las de hoy
      if (!alive) return;
      days = [first.data, ...(next ? [next.data] : [])];
      station = first.data.station.name;
      savedAt = first.savedAt;
      failed = "";
    } catch (e) {
      if (!alive) return;
      failed = e.code === "station_not_found" ? "ESTACION NO DISPONIBLE" : "SIN CONEXION";
      days = [];
    } finally {
      busy = false;
      fetched = Date.now();
    }
    paint();
  }

  async function refreshPlatforms() {
    asked = Date.now();
    const [next, late, soon] = await Promise.all([fetchPlatforms(id), /^renfe(ld)?:/.test(id) ? fetchDelays() : {}, fetchArrivals(id)]);
    if (!alive) return;
    platforms = next;
    delays = late;
    arrivals = soon;
    paint();
  }

  const timer = setInterval(() => {
    if (Date.now() - asked >= 20000) refreshPlatforms();
    if (today() !== date || Date.now() - fetched > (failed || savedAt ? 30000 : 600000)) refresh();
    else paint();
  }, 5000);
  paint();
  refresh();
  refreshPlatforms();
  return () => { alive = false; clearInterval(timer); board.destroy(); };
}
