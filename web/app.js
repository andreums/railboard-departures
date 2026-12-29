import { badge } from "./badges.js";
import { dropDays, fromInstant, loadDay, saveDay } from "./cache.js";
import { mountPanel } from "./panel.js";
import { fetchPlatforms, platformOf } from "./platforms.js";
import { progress, progressText } from "./timeline.js";
import { refreshRows, rowContent } from "./rows.js";
import { icon } from "./icons.js";
import { installButton } from "./install.js";
import { zoneOf } from "./zones.js";
import { fetchArrivals, fetchDelays, liveOf, mergeArrivals, withDelays, withStation, adifOnly, byTime } from "./live.js";
import { fetchStation } from "./adif.js";
import { counter, fetchAlerts } from "./alerts.js";
import { OPERATORS, operatorMark, sourceOf } from "./operators.js";
import { LANGS, getLang, setLang, longDate, stamp as stampIn, t } from "./i18n.js";
import { feedBadge, feedKind, feedState } from "./status.js";
import { goingTo, nearest, recent, search, stationList, visited } from "./search.js";

const app = document.getElementById("app");
const ZONE = "Europe/Madrid";
let render = 0; // descarta respuestas de pantallas que ya no se ven
let leave = null; // desmonta la pantalla actual si tiene temporizadores

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const link = (href, attrs, ...children) => h("a", { ...attrs, href, "data-nav": true }, ...children);

// ── Hora del operador ────────────────────────────────────────────────
const nowParts = (zone = ZONE) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
  timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
}).formatToParts(new Date()).map((p) => [p.type, p.value]));
const today = (zone) => { const p = nowParts(zone); return `${p.year}-${p.month}-${p.day}`; };
const clock = (iso) => iso.slice(11, 16);
const timeNow = (zone) => { const p = nowParts(zone); return `${p.hour}:${p.minute}`; };
const stamp = (ms) => stampIn(ms, ZONE);

/** Instante de una fecha y hora civiles del operador: prueba los dos desfases posibles. */
function instant(date, time, zone = ZONE) {
  for (const offset of ["+02:00", "+01:00", "+00:00"]) {
    const ms = Date.parse(`${date}T${time}:00${offset}`);
    const s = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(ms);
    if (s === time) return ms;
  }
  return Date.parse(`${date}T${time}:00+01:00`); // hora inexistente por el cambio
}
const startOfDay = (date, zone) => new Date(instant(date, "00:00", zone)).toISOString();

// ── Datos ────────────────────────────────────────────────────────────
async function api(path) {
  const res = await fetch(path, { signal: AbortSignal.timeout(10000) });
  const body = await res.json();
  if (!res.ok) throw Object.assign(new Error(body.error), { code: body.error });
  return body;
}

/** Red primero; si falla, la respuesta guardada del mismo día. */
async function dayTimetable(id, date) {
  try {
    const data = await api(`/api/stations/${encodeURIComponent(id)}/departures?from=${encodeURIComponent(startOfDay(date, zoneOf(id)))}&limit=2000`);
    saveDay(localStorage, id, date, data);
    return { data, savedAt: null };
  } catch (e) {
    if (e.code === "station_not_found") throw e;
    const saved = loadDay(localStorage, id, date);
    if (!saved) throw e;
    return { data: saved.data, savedAt: saved.at };
  }
}

// ── Favoritas ────────────────────────────────────────────────────────
const favorites = () => { try { return JSON.parse(localStorage.getItem("rb:favorites") ?? "[]"); } catch { return []; } };
const isFavorite = (id) => favorites().some((f) => f.id === id);
function setFavorite(station, on) {
  const rest = favorites().filter((f) => f.id !== station.id);
  const value = JSON.stringify(on ? [...rest, { id: station.id, name: station.name }] : rest);
  try { localStorage.setItem("rb:favorites", value); }
  catch { dropDays(localStorage); localStorage.setItem("rb:favorites", value); } // las guardadas mandan sobre la caché
}

// ── Piezas comunes ───────────────────────────────────────────────────
/** Filas en hueco mientras llegan los horarios: la pantalla no salta al rellenarse. */
const loading = () => h("div", { class: "skeleton", role: "status", "aria-label": t("Cargando horarios") }, Array.from({ length: 5 }, () => h("div", {}, h("i"), h("i"), h("i"))));
const failure = (text, retry) => h("div", { class: "notice", role: "alert" }, h("p", {}, text), h("button", { onclick: retry }, t("Reintentar")));
const errorText = (e) => (e.code === "no_data" ? t("Todavía no hay ningún horario importado.") : t("No se ha podido consultar el horario."));
const gone = (id) => h("div", { class: "notice" },
  h("p", {}, t("Esta estación ya no está disponible.")),
  isFavorite(id) ? h("button", { onclick: () => { setFavorite({ id }, false); go("/?inicio=1", true); } }, t("Quitar de guardadas")) : link("/?inicio=1", { class: "button" }, t("Buscar otra")));

const trainPath = (d, context) => `/tren/${encodeURIComponent(d.tripId)}?${new URLSearchParams({ fecha: d.serviceDate, parada: d.stopSequence, volver: context })}`;

/** Recorrido de un tren que solo está en el panel de Adif: se vuelve a pedir el de esa estación. */
const adifPath = (d, stationId, context) => `/tren/${d.tripId}?${new URLSearchParams({ estacion: stationId, volver: context })}`;

function departureRows(list, context, stationId) {
  const ul = h("ul", {}, list.map((d) => h("li", { class: "row train" }, d.live ? h("div", {}, rowContent(d))
    : link(d.external ? adifPath(d, stationId, context) : trainPath(d, context), {}, rowContent(d)))));
  requestAnimationFrame(() => refreshRows(ul));
  return ul;
}

function emptyText(status, date) {
  return status === "out_of_coverage" ? t("No hay horarios publicados para el {fecha}.", { fecha: longDate(date) }) : t("No quedan salidas programadas para ese día.");
}

const savedNotice = (savedAt) => savedAt && h("p", { class: "notice", role: "status" }, t("Sin conexión: datos guardados, consultados el {fecha}.", { fecha: stamp(savedAt) }));

/** Rellena las vías que se conozcan ahora en las filas ya pintadas. */
async function paintPlatforms(container, stationId) {
  const platforms = await fetchPlatforms(stationId);
  for (const el of container.querySelectorAll(".via")) {
    const p = el.dataset.confirmed ? el.dataset.planned : platformOf(platforms, { tripId: el.dataset.trip, time: el.dataset.time }) ?? el.dataset.planned;
    el.textContent = !p ? "" : el.classList.contains("bare") ? p : t("Vía {via}", { via: p });
  }
}

// ── Pantallas ────────────────────────────────────────────────────────
/** Una estación en una lista: nombre, operador, sus líneas y, si se sabe, a qué distancia. */
function stationRow(s, km, { operator = false } = {}) {
  const lines = (s.lines ?? []).slice(0, 8);
  return h("li", { class: "row" }, link(`/estacion/${encodeURIComponent(s.id)}`, { class: "station" },
    h("span", { class: "name" }, s.name),
    h("span", { class: "dim by" }, operator ? operatorMark(sourceOf(s.id)) : null, km === undefined ? null : h("span", {}, km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`),
      feedKind(s.id) ? h("span", { class: "rt" }, icon("radio"), t("Tiempo real")) : null),
    lines.length ? h("span", { class: "lines" }, lines.map(([line, color]) => badge(line, color))) : null));
}

const heading = (text) => h("h2", { class: "section" }, text);

/** Los operadores con estaciones cargadas, para entrar por el suyo. */
function operatorGrid() {
  const box = h("div");
  stationList().then((stations) => {
    const loaded = new Set(stations.map((s) => sourceOf(s.id)));
    box.replaceChildren(heading(t("Operadores")), h("div", { class: "operators" },
      Object.keys(OPERATORS).filter((source) => loaded.has(source)).map((source) => link(`/operador/${source}`, {}, operatorMark(source)))));
  }).catch(() => {}); // sin índice queda el buscador
  return box;
}

/** Las estaciones de un operador, filtrables. Algunos tienen miles: se pintan las primeras. */
function operatorScreen(source) {
  const n = render, SHOWN = 100;
  const operator = OPERATORS[source];
  if (!operator) return go("/?inicio=1", true);
  const results = h("ul", { class: "plain" });
  const status = h("p", { class: "dim", role: "status" });
  const input = h("input", { type: "search", "aria-label": t("Buscar estación"), placeholder: t("Buscar estación"), autocomplete: "off", enterkeyhint: "search",
    oninput: () => update(), onkeydown: (e) => { if (e.key === "Enter") results.querySelector("a")?.click(); } });
  async function update() {
    const q = input.value.trim();
    try {
      const own = (await stationList()).filter((s) => sourceOf(s.id) === source);
      if (n !== render || q !== input.value.trim()) return;
      const found = q ? search(own, q) : [...own].sort((a, b) => a.name.localeCompare(b.name, "es"));
      status.textContent = !found.length ? t("Ninguna estación coincide.")
        : found.length > SHOWN ? t("Se muestran {n} de {total}. Escribe para acotar.", { n: SHOWN, total: found.length }) : "";
      results.replaceChildren(...found.slice(0, SHOWN).map((s) => stationRow(s)));
    } catch {
      status.textContent = t("No se han podido cargar las estaciones. Revisa la conexión.");
    }
  }
  app.replaceChildren(h("div", { class: "head" }, h("h1", {}, operator.name), operatorMark(source)), h("div", { class: "find" }, input), status, results);
  update();
}

/** «Acerca de»: qué es, de quién son los datos y qué sale del móvil. */
function about() {
  const out = (href, text) => h("a", { href, rel: "noopener" }, text);
  app.replaceChildren(h("div", { class: "acerca" },
    h("h1", {}, t("Acerca de Railboard Departures")),
    h("label", { class: "language" }, h("span", {}, t("Idioma")),
      h("select", { onchange: (e) => { setLang(e.target.value); paintStatic(); route(); } },
        Object.entries(LANGS).map(([code, name]) => h("option", { value: code, lang: code === "va" ? "ca" : code, selected: code === getLang() }, name)))),
    h("p", {}, t("Horarios de tren, metro y tranvía en el móvil, con tiempo real donde lo hay.")),
    heading(t("Proyecto educativo")),
    h("p", {}, t("No es oficial ni tiene relación con Renfe, Adif ni ningún otro operador. Para decidir un viaje, confirma en sus canales.")),
    heading(t("Datos")),
    h("p", {}, t("Los horarios son los que publica cada operador. El tiempo real de Renfe llega de sus datos abiertos y de los paneles de Adif, y el de Metrovalencia, de su web. El detalle está en «Fuentes y licencias», al pie.")),
    heading(t("Privacidad")),
    h("p", {}, t("Tus estaciones guardadas y recientes se quedan en este móvil, y la ubicación de «cerca de mí» no sale de él.")),
    h("p", {}, t("Al mirar una estación de Renfe, tu navegador se conecta directamente con Adif, que ve tu dirección IP. El servidor de Railboard Departures guarda registros de acceso habituales.")),
    heading(t("Autor")),
    h("p", {}, "Andrés Martínez Soto · ", out("https://www.andresmartinezsoto.eu", "andresmartinezsoto.eu")),
    h("p", {}, t("Código abierto con licencia MIT en"), " ", out("https://github.com/andreums/railboard-departures", "GitHub"), ".")));
}

/** Botón y resultados de «cerca de mí». La ubicación no sale del móvil. */
function nearby(options) {
  const out = h("div");
  const button = h("button", { class: "wide", onclick: () => {
    if (!navigator.geolocation) return out.replaceChildren(h("p", { class: "notice" }, t("Este navegador no da la ubicación.")));
    out.replaceChildren(loading());
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const found = nearest(await stationList(), { lat: coords.latitude, lon: coords.longitude });
        out.replaceChildren(h("ul", { class: "plain" }, found.map((f) => stationRow(f.station, f.km, options))));
      } catch { out.replaceChildren(h("p", { class: "notice" }, t("No se han podido cargar las estaciones."))); }
    }, () => out.replaceChildren(h("p", { class: "notice" }, t("No se ha podido saber dónde estás. Revisa el permiso de ubicación."))),
    { maximumAge: 60000, timeout: 10000 });
  } }, icon("pin"), t("Estaciones cerca de mí"));
  return [button, out];
}

function home() {
  const favs = favorites(), last = recent().filter((r) => !favs.some((f) => f.id === r.id));
  if (location.pathname === "/" && !location.search && favs.length === 1) return go(`/estacion/${encodeURIComponent(favs[0].id)}`, true);
  app.replaceChildren(
    link("/buscar", { class: "searchbox" }, icon("search"), t("¿Desde qué estación sales?")),
    ...nearby(),
    installButton(),
    ...(favs.length ? [heading(t("Guardadas")), ...favs.map(favoriteBlock)] : []),
    ...(last.length ? [heading(t("Recientes")), h("ul", { class: "plain" }, last.map((s) => stationRow(s, undefined, { operator: true })))] : []),
    ...(favs.length || last.length ? [] : [h("p", { class: "dim hint" }, t("Las estaciones que mires aparecerán aquí. Con la estrella de una estación la tendrás siempre a mano, con sus próximos trenes."))]));
  stationList().catch(() => {}); // deja el buscador listo
}

function finder(params) {
  const n = render;
  const results = h("ul", { class: "plain" });
  const status = h("p", { class: "dim", role: "status" });
  const before = h("div");
  async function update() {
    const q = input.value.trim();
    history.replaceState(history.state, "", q ? `/buscar?${new URLSearchParams({ q })}` : "/buscar");
    before.hidden = Boolean(q);
    if (!q) { results.replaceChildren(); status.textContent = ""; return; }
    try {
      const found = search(await stationList(), q);
      if (n !== render || q !== input.value.trim()) return;
      status.textContent = found.length ? "" : t("Ninguna estación coincide.");
      results.replaceChildren(...found.map((s) => stationRow(s, undefined, { operator: true })));
    } catch (e) {
      status.textContent = e.message === "no_data" ? t("Todavía no hay horarios importados en el servidor.") : t("No se han podido cargar las estaciones. Revisa la conexión.");
    }
  }
  const input = h("input", { type: "search", "aria-label": t("Buscar estación"), placeholder: t("Buscar estación"), autocomplete: "off", enterkeyhint: "search",
    value: params.get("q") ?? "", oninput: update,
    onkeydown: (e) => { if (e.key === "Enter") results.querySelector("a")?.click(); } });
  const last = recent();
  before.append(...nearby({ operator: true }), operatorGrid(), ...(last.length ? [heading(t("Recientes")), h("ul", { class: "plain" }, last.map((s) => stationRow(s, undefined, { operator: true })))] : []));
  app.replaceChildren(h("div", { class: "find" }, input), status, results, before);
  input.focus();
  update();
}

/** No se retrasa la pantalla por Adif: si tarda, entra en el siguiente refresco (queda en caché). */
const promptly = (found) => Promise.race([found, new Promise((done) => setTimeout(done, 1500, null))]);

function favoriteBlock(fav) {
  const body = h("div", {}, loading());
  const href = `/panel/${encodeURIComponent(fav.id)}`;
  async function load() {
    body.replaceChildren(loading());
    try {
      const date = today(zoneOf(fav.id));
      const { data, savedAt } = await dayTimetable(fav.id, date);
      const kind = feedKind(fav.id);
      const [delays, adif] = kind === "delays" && !savedAt ? await Promise.all([fetchDelays(fav.id), promptly(fetchStation(fav.id))]) : [null, null];
      const found = fromInstant({ ...data, departures: [...withStation(withDelays(data.departures, delays ?? {}), adif), ...adifOnly(data.departures, adif)].sort(byTime) }, Date.now());
      const arrivals = kind === "arrivals" && !savedAt ? await fetchArrivals(fav.id) : null;
      const departures = mergeArrivals(found.departures, arrivals);
      const state = feedState(kind, kind === "arrivals" ? arrivals : delays, { saved: Boolean(savedAt), adif });
      const status = departures.length ? "ok" : found.status;
      body.replaceChildren(...[feedBadge(state, timeNow(zoneOf(fav.id))), savedNotice(savedAt), departures.length ? departureRows(departures.slice(0, 3), "/?inicio=1", fav.id) : h("p", { class: "dim" }, emptyText(status, date))].filter(Boolean));
      paintPlatforms(body, fav.id);
    } catch (e) {
      body.replaceChildren(e.code === "station_not_found" ? gone(fav.id) : failure(errorText(e), load));
    }
  }
  load();
  return h("section", { class: "block" }, h("div", { class: "head" }, h("div", {}, h("h2", {}, link(`/estacion/${encodeURIComponent(fav.id)}`, { class: "plain-link" }, fav.name)), operatorMark(sourceOf(fav.id))), link(href, { class: "button" }, t("Abrir panel"))),
    body);
}

let picking = ""; // estación con el selector de día y hora abierto: sobrevive a repintar

function station(id, params) {
  const n = render;
  const chosen = params.has("dia") || params.has("hora");
  const zone = zoneOf(id), p = nowParts(zone);
  const date = params.get("dia") || today(zone);
  const time = params.get("hora") || (date === today(zone) ? `${p.hour}:${p.minute}` : "00:00");
  const here = location.pathname + location.search;

  const day = h("input", { type: "date", "aria-label": "Día", value: date });
  const hour = h("input", { type: "time", "aria-label": "Hora", value: time });
  const change = () => { if (day.value && hour.value) go(`${location.pathname}?${new URLSearchParams({ dia: day.value, hora: hour.value })}`, true); };
  day.addEventListener("change", change);
  hour.addEventListener("change", change);
  const title = h("h1", {}, t("Estación"));
  const save = h("button", { class: "iconic", hidden: true });
  const body = h("div", {}, loading());
  // El nombre pasa a la cabecera cuando el título queda fuera de la vista.
  const bar = document.querySelector("header");
  const watch = new IntersectionObserver(([entry]) => bar.classList.toggle("scrolled", !entry.isIntersecting),
    { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` });
  watch.observe(title);
  const list = h("div"), chips = h("div", { class: "chips" });
  let departures = [], line = "";
  const where = h("input", { type: "search", class: "where-to", "aria-label": t("Filtrar por destino o parada"), placeholder: t("¿A dónde vas?"), autocomplete: "off", hidden: true,
    oninput: () => filter() });
  function filter() {
    const shown = goingTo(departures, where.value, line);
    list.replaceChildren(shown.length ? departureRows(shown, here, id) : h("p", { class: "notice" }, t("Ningún tren de los que quedan pasa por ahí.")));
    paintPlatforms(list, id);
  }
  // Día y hora en un solo botón; los dos campos solo se ven al cambiarlos.
  const when = h("div", { class: "when", id: "when", hidden: picking !== id }, day, hour,
    chosen ? link(location.pathname, { class: "button" }, t("Ahora")) : null);
  const moment = chosen ? `${new Intl.DateTimeFormat(document.documentElement.lang, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))} · ${time}` : t("Ahora");
  const pick = h("button", { class: "moment", "aria-controls": "when", "aria-expanded": String(picking === id),
    "aria-label": `${t("Cambiar día y hora")}: ${moment}`, onclick: () => {
      picking = when.hidden ? id : "";
      when.hidden = !when.hidden;
      pick.setAttribute("aria-expanded", String(!when.hidden));
    } }, icon("clock"), moment);
  app.replaceChildren(h("div", { class: "head station-head" }, h("div", {}, title, h("div", { class: "station-meta" }, operatorMark(sourceOf(id)), pick)), save),
    when, where, chips, body);

  /** `quiet` refresca sin vaciar la pantalla. */
  async function load(quiet) {
    if (quiet !== true) body.replaceChildren(loading()); // «Reintentar» pasa el evento
    try {
      const { data, savedAt } = await dayTimetable(id, date);
      if (n !== render) return;
      title.textContent = data.station.name;
      document.querySelector("#here").textContent = data.station.name;
      const paint = () => {
        const on = isFavorite(id);
        save.replaceChildren(icon("star"));
        save.setAttribute("aria-label", on ? t("Quitar de guardadas") : t("Guardar estación"));
        save.setAttribute("aria-pressed", on);
      };
      remember(id);
      save.hidden = false;
      save.onclick = () => { setFavorite(data.station, !isFavorite(id)); paint(); };
      paint();
      const kind = feedKind(id);
      visited({ ...data.station, id });
      /** `pending`: aún no se sabe nada del tiempo real; se ve el horario sin decir que ha fallado. */
      const draw = (delays, adif, arrivals, pending) => {
        const found = fromInstant({ ...data, departures: [...withStation(withDelays(data.departures, delays ?? {}), adif), ...adifOnly(data.departures, adif)].sort(byTime) }, chosen ? instant(date, time, zoneOf(id)) : Date.now());
        departures = mergeArrivals(found.departures, arrivals);
        const status = departures.length ? "ok" : found.status;
        where.hidden = !departures.length;
        const lines = new Map(departures.map((d) => [d.line, d.color]));
        chips.replaceChildren(...(lines.size > 1 ? [...lines].sort(([a], [b]) => a.localeCompare(b, "es", { numeric: true })) : []).map(([name, color]) =>
          h("button", { class: "chip", "aria-pressed": String(line === name), onclick: (e) => {
            line = line === name ? "" : name;
            for (const chip of chips.children) chip.setAttribute("aria-pressed", String(chip === e.currentTarget && line !== ""));
            filter();
          } }, badge(name, color))));
        body.replaceChildren(...[
          pending ? null : feedBadge(feedState(kind, kind === "arrivals" ? arrivals : delays, { saved: Boolean(savedAt), later: chosen, adif }), timeNow(zone)),
          chosen ? h("p", { class: "dim" }, longDate(date)) : null,
          savedNotice(savedAt),
          departures.length ? list : h("p", { class: "notice" }, emptyText(status, date)),
        ].filter(Boolean));
        if (departures.length) filter();
      };
      if (quiet !== true) draw(null, null, null, true); // el horario no espera al tiempo real
      const [delays, adif] = kind === "delays" && !savedAt ? await Promise.all([fetchDelays(id), chosen ? null : promptly(fetchStation(id))]) : [null, null];
      const arrivals = kind === "arrivals" && !chosen && !savedAt ? await fetchArrivals(id) : null;
      if (n !== render) return;
      draw(delays, adif, arrivals, false);
    } catch (e) {
      if (n !== render) return;
      body.replaceChildren(e.code === "station_not_found" ? gone(id) : failure(errorText(e), load));
    }
  }
  load();
  const timer = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    if (feedKind(id) && !chosen) return load(true); // retrasos y llegadas al día
    paintPlatforms(body, id);
    refreshRows(body);
  }, 30000);
  return () => {
    clearInterval(timer);
    watch.disconnect();
    bar.classList.remove("scrolled");
  };
}

function train(id, params) {
  const n = render;
  const date = params.get("fecha") ?? "";
  const selected = Number(params.get("parada"));
  // Solo rutas internas: «volver» llega en la dirección.
  const back = /^\/((estacion|panel)\/|\?)/.test(params.get("volver") ?? "") ? params.get("volver") : "/?inicio=1";
  const body = h("div", {}, loading());
  setBack(back);
  app.replaceChildren(body);
  if (id.startsWith("adif:")) return adifTrain(id.slice(5), params.get("estacion") ?? "", back, body);

  let stops = null, delay = 0, cancelled = false;
  async function follow() {
    if (!stops) return;
    const kind = feedKind(id) === "delays" ? "delays" : null; // las llegadas en directo son por estación, no por tren
    const delays = kind ? await fetchDelays(id) : null;
    const live = liveOf(delays, { tripId: id, time: stops[0].departure ?? stops[0].arrival });
    if (n !== render) return;
    const state = kind && delays && !live ? "unknown" : feedState(kind, delays);
    body.querySelector(".feed")?.replaceWith(feedBadge(state, timeNow(zoneOf(id))));
    delay = live?.delay ?? 0;
    cancelled = Boolean(live?.cancelled);
    mark();
  }
  /** Atenúa lo ya recorrido y sitúa el tren. */
  function mark() {
    if (!stops) return;
    const p = progress(stops, Date.now() - delay * 1000);
    const where = body.querySelector(".where");
    const late = Math.round(delay / 60);
    if (where) {
      where.textContent = cancelled ? t("Tren suprimido") : `${progressText(stops, p, clock)}${late >= 2 ? ` · ${t("{min} min de retraso", { min: late })}` : ""}`;
      where.classList.toggle("late", cancelled || late >= 2);
    }
    body.querySelectorAll(".stop").forEach((el, i) => {
      el.classList.toggle("past", p.state === "arrived" ? i < p.at : i < (p.state === "stopped" ? p.at : p.next));
      el.classList.toggle("here", i === p.at);
      el.classList.toggle("coming", p.state === "moving" && i === p.next);
    });
  }

  async function load() {
    body.replaceChildren(loading());
    try {
      const trip = await api(`/api/trips/${encodeURIComponent(id)}?serviceDate=${date}`);
      if (n !== render) return;
      body.replaceChildren(
        h("h1", { class: "journey" }, badge(trip.line, trip.color), h("span", {}, trip.origin, " ", icon("arrow-right"), h("span", { class: "sr" }, " a "), " ", trip.destination)),
        feedBadge(feedState(feedKind(id) === "delays" ? "delays" : null)),
        h("p", { class: "dim" }, `${trip.operator} · ${t("servicio del {fecha}", { fecha: longDate(trip.serviceDate) })}`),
        h("p", { class: "where", role: "status" }),
        h("ol", { class: "timeline", style: `--route:${trip.color}` }, trip.stops.map((s) => h("li", { class: `stop${s.sequence === selected ? " selected" : ""}`, "aria-current": s.sequence === selected ? "true" : null },
          link(`/estacion/${encodeURIComponent(s.stationId)}`, {},
            h("span", { class: "time" }, s.departure || s.arrival ? clock(s.departure ?? s.arrival) : "—"),
            h("span", { class: "rail", "aria-hidden": "true" }, icon("train-front")),
            h("span", {}, s.name),
            s.sequence === selected
              ? h("span", { class: "via", "data-trip": trip.tripId, "data-time": s.departure ?? s.arrival, "data-planned": s.platform }, s.platform ? t("Vía {via}", { via: s.platform }) : "")
              : h("span", { class: "dim" }, s.platform ? t("Vía {via}", { via: s.platform }) : ""))))));
      stops = trip.stops;
      follow();
      const here = trip.stops.find((s) => s.sequence === selected);
      if (here) paintPlatforms(body, here.stationId);
      body.querySelector(".selected")?.scrollIntoView({ block: "center" });
    } catch (e) {
      if (n !== render) return;
      body.replaceChildren(e.code === "trip_not_found"
        ? h("div", { class: "notice" }, h("p", {}, t("Este tren ya no está disponible.")), link(back, { class: "button" }, t("Volver a los horarios")))
        : failure(errorText(e), load));
    }
  }
  load();
  const timer = setInterval(follow, 20000);
  return () => clearInterval(timer);
}

/** Recorrido desde esta estación, con las horas y el retraso que da Adif. */
function adifTrain(number, stationId, back, body) {
  const n = render;
  async function load() {
    const [trains, stations] = await Promise.all([fetchStation(stationId), stationList().catch(() => [])]);
    if (n !== render) return;
    const train = trains?.[number];
    if (!train?.route) {
      return body.replaceChildren(h("div", { class: "notice" },
        h("p", {}, trains ? t("Este tren ya no está en el panel de Adif.") : t("El panel de Adif no responde.")),
        link(back, { class: "button" }, t("Volver a los horarios"))));
    }
    const known = new Map(stations.map((s) => [s.id, s.name]));
    const idOf = (code) => [`renfe:${code}`, `renfeld:${code}`].find((key) => known.has(key));
    const here = known.get(stationId) ?? t("Esta estación");
    const stops = [{ name: here, id: stationId, time: train.time }, ...train.route.map((s) => ({ ...s, id: idOf(s.code) }))];
    const late = Math.round(train.delay / 60);
    body.replaceChildren(
      h("h1", { class: "journey" }, badge(train.line, train.color), h("span", {}, here, " ", icon("arrow-right"), h("span", { class: "sr" }, " a "), " ", train.to)),
      h("p", { class: "dim" }, t("Tren {numero} · recorrido y horas según Adif", { numero: number })),
      h("p", { class: `where${train.cancelled || late >= 2 ? " late" : ""}`, role: "status" }, train.cancelled ? t("Tren suprimido") : late >= 2 ? t("{min} min de retraso", { min: late }) : ""),
      h("ol", { class: "timeline", style: `--route:${train.color ?? "var(--line)"}` }, stops.map((s, i) => {
        const content = [h("span", { class: "time" }, s.time ? clock(s.time) : "—"), h("span", { class: "rail", "aria-hidden": "true" }), h("span", {}, s.name),
          h("span", { class: i ? "dim" : "via" }, !i && train.platform ? t("Vía {via}", { via: train.platform }) : "")];
        return h("li", { class: `stop${i ? "" : " selected"}` }, s.id ? link(`/estacion/${encodeURIComponent(s.id)}`, {}, ...content) : h("div", {}, ...content));
      })));
  }
  body.replaceChildren(loading());
  load();
  const timer = setInterval(() => { if (!document.hidden) load(); }, 60000);
  return () => clearInterval(timer);
}

const alertsPath = (stationId) => `/avisos/${encodeURIComponent(stationId)}`;

/** Los avisos de una estación: primero los suyos y después los de sus líneas. */
function alertsScreen(id) {
  const n = render;
  const body = h("div", {}, loading());
  app.replaceChildren(h("div", { class: "head" }, h("h1", {}, t("Avisos"))), body);
  async function load() {
    body.replaceChildren(loading());
    const [alerts, stations] = await Promise.all([fetchAlerts(id), stationList().catch(() => [])]);
    if (n !== render) return;
    if (!alerts) return body.replaceChildren(failure(t("No se han podido consultar los avisos de Renfe."), load));
    body.replaceChildren(
      h("p", { class: "dim" }, `${stations.find((s) => s.id === id)?.name ?? t("Esta estación")} · ${t("publicados por Renfe")}`),
      alerts.length
        ? h("ul", { class: "notices" }, alerts.map((a) => h("li", {}, h("strong", {}, a.lines.length ? a.lines.join(", ") : t("En la estación")), h("p", { lang: "es" }, a.text))))
        : h("p", { class: "notice" }, t("Renfe no publica ahora ningún aviso para esta estación.")));
  }
  load();
}

function panel(id) {
  const host = h("div", { class: "board" });
  const full = document.documentElement.requestFullscreen &&
    h("button", { onclick: () => document.documentElement.requestFullscreen().catch(() => {}) }, icon("maximize"), t("Completa"));
  // TFT por defecto; el Solari se recuerda si se elige.
  const STYLES = { tft: "TFT", solari: "Solari" }, names = Object.keys(STYLES);
  let style = "tft";
  try { if (names.includes(localStorage.getItem("panel"))) style = localStorage.getItem("panel"); } catch { /* sin almacenamiento */ }
  const following = names[(names.indexOf(style) + 1) % names.length];
  const other = h("button", { onclick: () => {
    try { localStorage.setItem("panel", following); } catch { return; }
    route();
  } }, icon("repeat"), STYLES[following]);
  other.setAttribute("aria-label", t("Ver panel {estilo}", { estilo: STYLES[following] }));
  // Solo aparece si hay avisos.
  const notices = link(alertsPath(id), { class: "button", hidden: true }, icon("alert"), t("Avisos"));
  app.replaceChildren(h("div", { class: "panel" },
    h("div", { class: "tools" }, link("/?inicio=1", { class: "button", "data-back": "" }, icon("arrow-left"), t("Salir")),
      link(`/estacion/${encodeURIComponent(id)}`, { class: "button" }, icon("clock"), t("Horario")), notices, other, full || null),
    host));
  async function count() {
    const found = await fetchAlerts(id);
    if (!found) return; // sin respuesta se queda como estaba
    notices.querySelector(".count")?.remove();
    notices.hidden = !found.length;
    if (found.length) notices.append(counter(found.length));
    notices.setAttribute("aria-label", t("Avisos: {n}", { n: found.length }));
  }
  count();
  const counting = setInterval(() => { if (!document.hidden) count(); }, 300000);
  const unmount = mountPanel(host, { id, load: dayTimetable, today: () => today(zoneOf(id)), stamp, style,
    // Los del tiempo real de Metrovalencia no tienen recorrido.
    pick: (d) => {
      const here = `/panel/${encodeURIComponent(id)}`;
      if (!d.live) go(d.external ? adifPath(d, id, here) : trainPath(d, here));
    },
    seen: (s) => visited({ ...s, id }),
    addDay: (d) => new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10) });
  document.body.classList.add("on-panel");
  remember(id);
  return () => {
    unmount();
    clearInterval(counting);
    document.body.classList.remove("on-panel");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
}

// ── Navegación ───────────────────────────────────────────────────────
const LAST = "rb:last";
/** La última estación vista, para abrir su panel desde la barra. */
function remember(id) {
  try { localStorage.setItem(LAST, id); } catch { /* sin almacenamiento */ }
  paintTabs();
}

function setBack(href) {
  const back = document.querySelector("#back");
  back.hidden = !href;
  if (href) back.setAttribute("href", href);
}

function paintTabs() {
  let last = null;
  try { last = localStorage.getItem(LAST); } catch { /* sin almacenamiento */ }
  const path = location.pathname;
  const tab = (href, name, text, active) => link(href, { "aria-current": active ? "page" : null }, icon(name), h("span", {}, text));
  const tabs = document.querySelector("#tabs");
  tabs.replaceChildren(...[
    tab("/?inicio=1", "house", t("Inicio"), path === "/"),
    tab("/buscar", "search", t("Buscar"), path === "/buscar"),
    last ? tab(`/panel/${encodeURIComponent(last)}`, "monitor", t("Panel"), path.startsWith("/panel/")) : null,
    tab("/acerca", "info", t("Acerca de"), path === "/acerca"),
  ].filter(Boolean));
  const station = last;
  if (!station) return;
  fetchAlerts(station).then((alerts) => {
    // Puede haberse repintado mientras llegaban.
    if (!alerts?.length || tabs.querySelector(".alerts-tab") || localStorage.getItem(LAST) !== station) return;
    const item = tab(alertsPath(station), "alert", t("Avisos"), location.pathname.startsWith("/avisos/"));
    item.classList.add("alerts-tab");
    item.append(counter(alerts.length));
    item.setAttribute("aria-label", t("Avisos: {n}", { n: alerts.length }));
    tabs.lastElementChild.before(item);
  });
}

function route() {
  render++;
  leave?.();
  leave = null;
  const url = new URL(location.href);
  const [, kind, raw] = url.pathname.split("/");
  setBack(kind === "estacion" || kind === "buscar" || kind === "acerca" ? "/?inicio=1" : kind === "operador" ? "/buscar" : kind === "avisos" && raw ? `/estacion/${raw}` : null);
  paintTabs();
  scrollTo(0, 0);
  if (kind === "estacion" && raw) leave = station(decodeURIComponent(raw), url.searchParams);
  else if (kind === "panel" && raw) leave = panel(decodeURIComponent(raw));
  else if (kind === "tren" && raw) leave = train(decodeURIComponent(raw), url.searchParams);
  else if (kind === "buscar") finder(url.searchParams);
  else if (kind === "acerca") about();
  else if (kind === "operador" && raw) operatorScreen(decodeURIComponent(raw));
  else if (kind === "avisos" && raw) alertsScreen(decodeURIComponent(raw));
  else home();
}

function go(href, replace = false) {
  history[replace ? "replaceState" : "pushState"]({ inside: !replace || history.state?.inside }, "", href);
  route();
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-nav]");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  if (a.hasAttribute("data-back") && history.state?.inside) history.back();
  else go(a.getAttribute("href"));
});
addEventListener("popstate", route);
// Respuesta háptica: un toque corto; doble al guardar o quitar una estación. Safari (iPhone) no la admite.
// En captura, antes de que la pulsación repinte la pantalla.
document.addEventListener("click", (e) => {
  const touched = e.target.closest("a[href], button, summary");
  if (touched) navigator.vibrate?.(touched.matches(".head .iconic") ? [15, 60, 15] : 10);
}, true);
// Al volver a la app, «Ahora» tiene que ser la hora actual.
document.addEventListener("visibilitychange", () => {
  const q = new URLSearchParams(location.search);
  if (document.visibilityState === "visible" && !q.has("dia") && !q.has("hora") && !/^\/(tren|panel)\//.test(location.pathname)) route();
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
route();

document.querySelector("#back").append(icon("arrow-left"));

// CC BY pide citar la fuente: se añade la de cada operador que esté cargado.
const source = (href, text) => h("a", { href, rel: "noopener" }, text);
const BY = () => source("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0");
const day = (iso) => (iso ? iso.split("-").reverse().join("-") : t("sin fecha"));
const FGV = () => source("https://www.fgv.es/transparencia/#open-data", "Open Data de FGV");
const CREDITS = {
  metrovalencia: (date) => ["Metrovalencia: ", FGV(), `, ${t("datos actualizados el")} `, day(date), `. ${t("Llegadas en directo:")} `, source("https://www.metrovalencia.es", "metrovalencia.es"), "."],
  tramalacant: (date) => ["TRAM d'Alacant: ", FGV(), `, ${t("datos actualizados el")} `, day(date), "."],
  fgc: () => ["Ferrocarrils de la Generalitat de Catalunya (FGC), ", BY(), "."],
  euskotren: () => ["Euskotren: Open Data Euskadi (Moveuskadi), ", BY(), `, ${t("actualizado a diario")}.`],
  metrobilbao: () => ["Metro Bilbao: Open Data Euskadi (Moveuskadi), ", BY(), `, ${t("actualizado a diario")}.`],
  metroligero: () => [`Metro Ligero: ${t("datos del CRTM (versión del 10-12-2026), compartidos bajo su")} `, source("https://www.crtm.es/licencia-de-uso", t("licencia de uso")), "."],
  metrolisboa: () => ["Metropolitano de Lisboa, dados.gov.pt, ", BY(), "."],
  sncf: () => [`SNCF Voyageurs, ${t("en")} `, source("https://transport.data.gouv.fr/datasets/horaires-sncf", "transport.data.gouv.fr"), `, ${t("licencia")} `, source("https://opendatacommons.org/licenses/odbl/1-0/", "ODbL"), `, ${t("actualizado a diario")}.`],
};
let loaded = null;
function paintCredits() {
  if (!loaded) return;
  const { sources, updated = {} } = loaded;
  document.querySelector("#credits").replaceChildren(...sources.filter((s) => CREDITS[s]).map((s) => h("p", {}, CREDITS[s](updated[s]))));
  // El CRTM pide que se vea sin desplegar nada.
  document.querySelector("#powered").replaceChildren(...(sources.includes("metroligero") ? [" ", source("https://www.crtm.es", "Powered by CRTM")] : []));
}

/** Lo que está fuera de las pantallas: pie, cabecera, barra y la palabra «Vía» que pone el CSS. */
function paintStatic() {
  document.documentElement.lang = getLang() === "va" ? "ca-valencia" : getLang();
  document.documentElement.style.setProperty("--via-label", JSON.stringify(t("Vía")));
  document.querySelector("#back").setAttribute("aria-label", t("Volver"));
  document.querySelector("#tabs").setAttribute("aria-label", t("Principal"));
  const part = (id) => document.querySelector(`#${id}`);
  part("foot-about").textContent = t("Proyecto educativo y no oficial, sin relación con ningún operador. Para viajar, confirma en los canales del operador.");
  part("foot-sources").textContent = t("Fuentes y licencias");
  part("foot-renfe").replaceChildren(`${t("Renfe (horarios, retrasos, supresiones y vías):")} `, source("https://data.renfe.com/dataset/horarios-cercanias", "Renfe Data"), ", ", BY(), ".");
  part("foot-adif").replaceChildren(`${t("Vías y retrasos en las estaciones de Renfe:")} `, source("https://www.adif.es", "Adif"),
    t(", de sus paneles de información al viajero. Tu navegador se conecta directamente con Adif al mirar una estación de Renfe."));
  part("foot-code").replaceChildren(`${t("Panel de paletas derivado de")} `, source("https://github.com/oierlauzi/destinoteca", "destinoteca"), ` (MIT). ${t("Iconos de")} `,
    source("https://lucide.dev", "Lucide"), " (ISC). ", source("https://github.com/andreums/railboard-departures", t("Código en GitHub")), ".");
  paintCredits();
}
paintStatic();
fetch("/api/sources").then((r) => r.json())
  .then((body) => { loaded = body; paintCredits(); })
  .catch(() => {});
