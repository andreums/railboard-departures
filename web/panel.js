/** Panel de salidas a pantalla completa. Devuelve la función que lo desmonta. */
import { fromInstant } from "./cache.js";
import { mobileRowAt, mountMobile, rowsFor } from "./board-mobile.js";
import { rowAt } from "./led/geometry.js";
import { boardFrame } from "./frame.js";
import { AMBER, DEFAULT_ADIF_OPTIONS } from "./led/def.js";
import { mount } from "./led/render.js";
import { FrameTicker } from "./led/ticker.js";
import { fetchPlatforms, platformOf } from "./platforms.js";
import { mountTft } from "./tft.js";
import { zoneOf } from "./zones.js";
import { fetchArrivals, fetchDelays, mergeArrivals, withDelays } from "./live.js";
import { mountSolari } from "./solari/board.js";

const ORANGE = "#ff6a1c"; // València Estació del Nord
const LANGUAGE = { "40": "va", "41": "va", "51": "ca", "60": "eu", "61": "eu", "46": "gl" };

export function mountPanel(host, { id, load, today, addDay, stamp, pick, style = "tft" }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const orange = id === "renfe:65000";
  const options = { ...DEFAULT_ADIF_OPTIONS, mode: "departures", color: orange ? ORANGE : AMBER,
    wideColor: orange ? ORANGE : DEFAULT_ADIF_OPTIONS.wideColor, regional: "", wideScroll: !still };
  // En vertical, el tablero de móvil; apaisado, el de estación. Al girar se cambia uno por otro.
  const upright = matchMedia("(orientation: portrait)");
  let current = options, last = null, data = null, board;
  const build = () => {
    board?.destroy();
    board = style === "tft" ? mountTft(host, current, { pick, zone: zoneOf(id) })
      : style === "solari" ? mountSolari(host, current, { pick })
      : (upright.matches ? mountMobile : mount)(host, current, { ticker: new FrameTicker() });
    if (last) board.setFrame(last, data);
  };
  build();
  // El TFT se adapta solo al girar; el LED cambia de tablero.
  if (style === "led") upright.addEventListener("change", build);
  // Tocar una salida del tablero abre su recorrido.
  let onBoard = [];
  const tap = (e) => {
    const svg = host.querySelector("svg"), matrix = svg?.getScreenCTM();
    if (!matrix) return;
    const { y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const row = (upright.matches ? mobileRowAt : rowAt)(y);
    // En pantallas bajas el tablero móvil pinta menos de siete filas: debajo ya son los avisos.
    if (upright.matches && row >= rowsFor(host.clientWidth, host.clientHeight)) return;
    const departure = onBoard[row];
    if (departure) pick(departure);
  };
  if (style === "led") host.addEventListener("click", tap);
  let days = [], station = "", savedAt = null, failed = "", fetched = 0, date = "", alive = true, busy = false, platforms = {}, delays = {}, arrivals = [], asked = 0;

  function paint() {
    const list = [], now = Date.now() - 30000;
    for (const data of days) list.push(...fromInstant({ ...data, departures: withDelays(data.departures, savedAt ? {} : delays) }, now).departures);
    const direct = savedAt ? [] : arrivals.filter((a) => Date.parse(a.time) >= now);
    list.splice(0, list.length, ...mergeArrivals(list, direct));
    let notice;
    if (failed) notice = failed;
    else if (!days.length) notice = "CARGANDO";
    else if (!list.length) notice = days[0].status === "out_of_coverage" ? "SIN HORARIO PUBLICADO" : "NO QUEDAN SALIDAS";
    else if (savedAt) notice = still ? "DATOS GUARDADOS" : `${station} - HORARIO PROGRAMADO - DATOS GUARDADOS DEL ${stamp(savedAt)}`;
    else notice = still ? "HORARIO PROGRAMADO" : `${station} - HORARIO PROGRAMADO / SCHEDULED TIMETABLE`;
    const known = list.map((d) => ({ ...d, platform: platformOf(platforms, d) ?? d.platform }));
    // Los paneles de letras y LED enseñan la hora prevista; el TFT, además, cuánto se retrasa.
    const ordered = [...known].sort((a, b) => Date.parse(a.expected ?? a.time) - Date.parse(b.expected ?? b.time));
    const shown = ordered.map((d) => (d.cancelled ? { ...d, destination: `SUPRIMIDO ${d.destination}` } : d.expected ? { ...d, time: d.expected } : d));
    last = boardFrame(shown, notice);
    // El monitor solo avisa de lo anómalo; lo de siempre va en la cabecera.
    const warning = failed ? "Sin conexión" : !days.length ? "Cargando…"
      : !list.length ? (days[0].status === "out_of_coverage" ? "Sin horario publicado" : "No quedan salidas")
      : savedAt ? `Sin conexión: datos guardados del ${stamp(savedAt)}` : "";
    data = { list: style === "tft" ? known : shown, station, warning, live: !savedAt && Object.keys(delays).length > 0, direct: direct.length > 0 };
    board.setFrame(last, data);
    onBoard = ordered.slice(0, 7);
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
      // El núcleo (y con él la segunda lengua) va en el código de los viajes, no en el de la estación.
      const [source, trip] = days.flatMap((d) => d.departures)[0]?.tripId.split(":") ?? [];
      if (trip) board.setOptions((current = { ...options, regional: source === "fgc" ? "ca" : LANGUAGE[trip.slice(0, 2)] ?? "" }));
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
  return () => { alive = false; clearInterval(timer); upright.removeEventListener("change", build); host.removeEventListener("click", tap); board.destroy(); };
}
