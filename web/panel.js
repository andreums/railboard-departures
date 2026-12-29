/** Panel de salidas a pantalla completa. Devuelve la función que lo desmonta. */
import { fromInstant } from "./cache.js";
import { fetchPlatforms, platformOf } from "./platforms.js";
import { mountTft } from "./tft.js";
import { zoneOf } from "./zones.js";
import { fetchArrivals, fetchDelays, mergeArrivals, withDelays, withStation, adifOnly, byTime } from "./live.js";
import { fetchStation } from "./adif.js";
import { mountSolari } from "./solari/board.js";
import { feedBadge, feedKind, feedState } from "./status.js";
import { t } from "./i18n.js";

export function mountPanel(host, { id, load, today, addDay, stamp, pick, seen, style = "tft" }) {
  // El Solari no tiene cabecera: el estado del tiempo real va en una franja encima.
  const solari = style === "solari", strip = document.createElement("div"), area = document.createElement("div");
  if (solari) { area.className = "solari-area"; strip.className = "solari-feed"; host.replaceChildren(strip, area); }
  const board = solari ? mountSolari(area, { pick }) : mountTft(host, { pick, zone: zoneOf(id) });
  const kind = feedKind(id);
  let days = [], station = "", savedAt = null, failed = "", fetched = 0, date = "", alive = true, busy = false, platforms = {}, delays, arrivals, adif = null, asked = 0, checked = "", badged = "";

  function paint() {
    const list = [], now = Date.now() - 30000;
    for (const data of days) list.push(...fromInstant({ ...data, departures: withStation(withDelays(data.departures, savedAt ? {} : delays ?? {}), savedAt ? null : adif) }, now).departures);
    if (!savedAt) list.push(...fromInstant({ departures: adifOnly(days.flatMap((d) => d.departures), adif) }, now).departures);
    const direct = savedAt ? [] : (arrivals ?? []).filter((a) => Date.parse(a.time) >= now);
    // Por hora: los que vienen solo de Adif se han añadido al final, y el monitor pinta las primeras filas.
    list.splice(0, list.length, ...mergeArrivals(list, direct).slice().sort(byTime));
    const known = list.map((d) => ({ ...d, platform: d.confirmed ? d.platform : platformOf(platforms, d) ?? d.platform }));
    // El Solari enseña la hora prevista; el TFT mantiene la programada y dice cuánto se retrasa.
    const ordered = [...known].sort((a, b) => Date.parse(a.expected ?? a.time) - Date.parse(b.expected ?? b.time));
    const shown = ordered.map((d) => (d.cancelled ? { ...d, destination: t("SUPRIMIDO {destino}", { destino: d.destination }) } : d.expected ? { ...d, time: d.expected } : d));
    // El monitor solo avisa de lo anómalo; lo de siempre va en la cabecera.
    const warning = failed ? t("Sin conexión") : !days.length ? t("Cargando…")
      : !list.length ? (days[0].status === "out_of_coverage" ? t("Sin horario publicado") : t("No quedan salidas"))
      : savedAt ? t("Sin conexión: datos guardados del {fecha}", { fecha: stamp(savedAt) }) : "";
    const state = feedState(kind, kind === "arrivals" ? arrivals : delays, { saved: Boolean(savedAt), adif });
    if (solari && `${state} ${checked}` !== badged) { badged = `${state} ${checked}`; strip.replaceChildren(feedBadge(state, checked)); }
    board.setFrame({ list: solari ? shown : known, station, warning, state, checked });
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
      seen?.(first.data.station);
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
    // Adif va por su cuenta: en las estaciones sin panel tarda 8 s en darse por vencido.
    fetchStation(id).then((found) => { if (alive) { adif = found; paint(); } });
    const [next, late, soon] = await Promise.all([fetchPlatforms(id), kind === "delays" ? fetchDelays(id) : null, fetchArrivals(id)]);
    if (!alive) return;
    platforms = next;
    delays = late;
    arrivals = soon;
    checked = new Date().toLocaleTimeString("es-ES", { timeZone: zoneOf(id), hour: "2-digit", minute: "2-digit" });
    paint();
  }

  const timer = setInterval(() => {
    if (document.hidden) return; // en segundo plano no se pide nada
    if (Date.now() - asked >= 20000) refreshPlatforms();
    if (today() !== date || Date.now() - fetched > (failed || savedAt ? 30000 : 600000)) refresh();
    else paint();
  }, 5000);
  paint();
  refresh();
  refreshPlatforms();
  return () => { alive = false; clearInterval(timer); board.destroy(); };
}
