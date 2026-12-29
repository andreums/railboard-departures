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
import { feedBadge, feedKind, feedState, modeIcon } from "./status.js";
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
const longDate = (d) => new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const stamp = (ms) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: ZONE }).format(ms);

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
const loading = () => h("div", { class: "skeleton", role: "status", "aria-label": "Cargando horarios" }, Array.from({ length: 5 }, () => h("div", {}, h("i"), h("i"), h("i"))));
const failure = (text, retry) => h("div", { class: "notice", role: "alert" }, h("p", {}, text), h("button", { onclick: retry }, "Reintentar"));
const errorText = (e) => (e.code === "no_data" ? "Todavía no hay ningún horario importado." : "No se ha podido consultar el horario.");
const gone = (id) => h("div", { class: "notice" },
  h("p", {}, "Esta estación ya no está disponible."),
  isFavorite(id) ? h("button", { onclick: () => { setFavorite({ id }, false); go("/?inicio=1", true); } }, "Quitar de guardadas") : link("/?inicio=1", { class: "button" }, "Buscar otra"));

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
  return status === "out_of_coverage" ? `No hay horarios publicados para el ${longDate(date)}.` : "No quedan salidas programadas para ese día.";
}

const savedNotice = (savedAt) => savedAt && h("p", { class: "notice", role: "status" }, `Sin conexión: datos guardados, consultados el ${stamp(savedAt)}.`);

/** Rellena las vías que se conozcan ahora en las filas ya pintadas. */
async function paintPlatforms(container, stationId) {
  const platforms = await fetchPlatforms(stationId);
  for (const el of container.querySelectorAll(".via")) {
    const p = el.dataset.confirmed ? el.dataset.planned : platformOf(platforms, { tripId: el.dataset.trip, time: el.dataset.time }) ?? el.dataset.planned;
    el.textContent = !p ? "" : el.classList.contains("bare") ? p : `Vía ${p}`;
  }
}

// ── Pantallas ────────────────────────────────────────────────────────
/** Una estación en una lista: nombre, operador, sus líneas y, si se sabe, a qué distancia. */
function stationRow(s, km) {
  const lines = (s.lines ?? []).slice(0, 8);
  return h("li", { class: "row" }, link(`/panel/${encodeURIComponent(s.id)}`, { class: "station" },
    h("span", { class: "name" }, s.name),
    h("span", { class: "dim by" }, icon(modeIcon(s.id)), h("span", {}, km === undefined ? s.operator : `${s.operator} · ${km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`}`),
      feedKind(s.id) ? h("span", { class: "rt" }, icon("radio"), "Tiempo real") : null),
    lines.length ? h("span", { class: "lines" }, lines.map(([line, color]) => badge(line, color))) : null));
}

const heading = (text) => h("h2", { class: "section" }, text);

/** «Acerca de»: qué es, de quién son los datos y qué sale del móvil. */
function about() {
  const out = (href, text) => h("a", { href, rel: "noopener" }, text);
  app.replaceChildren(h("div", { class: "acerca" },
    h("h1", {}, "Acerca de Railboard"),
    h("p", {}, "Horarios de tren, metro y tranvía en el móvil, con tiempo real donde lo hay."),
    heading("Proyecto educativo"),
    h("p", {}, "No es oficial ni tiene relación con Renfe, Adif ni ningún otro operador. Para decidir un viaje, confirma en sus canales."),
    heading("Datos"),
    h("p", {}, "Los horarios son los que publica cada operador. El tiempo real de Renfe llega de sus datos abiertos y de los paneles de Adif, y el de Metrovalencia, de su web. El detalle está en «Fuentes y licencias», al pie."),
    heading("Privacidad"),
    h("p", {}, "Tus estaciones guardadas y recientes se quedan en este móvil, y la ubicación de «cerca de mí» no sale de él."),
    h("p", {}, "Al mirar una estación de Renfe, tu navegador se conecta directamente con Adif, que ve tu dirección IP. El servidor de Railboard guarda registros de acceso habituales."),
    heading("Autor"),
    h("p", {}, "Andrés Martínez Soto · ", out("https://www.andresmartinezsoto.eu", "andresmartinezsoto.eu")),
    h("p", {}, "Código abierto con licencia MIT en ", out("https://github.com/andreums/railboard-departures", "GitHub"), ".")));
}

/** Botón y resultados de «cerca de mí». La ubicación no sale del móvil. */
function nearby() {
  const out = h("div");
  const button = h("button", { class: "wide", onclick: () => {
    if (!navigator.geolocation) return out.replaceChildren(h("p", { class: "notice" }, "Este navegador no da la ubicación."));
    out.replaceChildren(loading());
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const found = nearest(await stationList(), { lat: coords.latitude, lon: coords.longitude });
        out.replaceChildren(h("ul", { class: "plain" }, found.map((f) => stationRow(f.station, f.km))));
      } catch { out.replaceChildren(h("p", { class: "notice" }, "No se han podido cargar las estaciones.")); }
    }, () => out.replaceChildren(h("p", { class: "notice" }, "No se ha podido saber dónde estás. Revisa el permiso de ubicación.")),
    { maximumAge: 60000, timeout: 10000 });
  } }, icon("pin"), "Estaciones cerca de mí");
  return [button, out];
}

function home() {
  const favs = favorites(), last = recent().filter((r) => !favs.some((f) => f.id === r.id));
  if (location.pathname === "/" && !location.search && favs.length === 1) return go(`/panel/${encodeURIComponent(favs[0].id)}`, true);
  app.replaceChildren(
    link("/buscar", { class: "searchbox" }, icon("search"), "¿Desde qué estación sales?"),
    ...nearby(),
    installButton(),
    ...(favs.length ? [heading("Guardadas"), ...favs.map(favoriteBlock)] : []),
    ...(last.length ? [heading("Recientes"), h("ul", { class: "plain" }, last.map((s) => stationRow(s)))] : []),
    ...(favs.length || last.length ? [] : [h("p", { class: "dim hint" }, "Las estaciones que mires aparecerán aquí. Con la estrella de una estación la tendrás siempre a mano, con sus próximos trenes.")]));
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
      status.textContent = found.length ? "" : "Ninguna estación coincide.";
      results.replaceChildren(...found.map((s) => stationRow(s)));
    } catch (e) {
      status.textContent = e.message === "no_data" ? "Todavía no hay horarios importados en el servidor." : "No se han podido cargar las estaciones. Revisa la conexión.";
    }
  }
  const input = h("input", { type: "search", "aria-label": "Buscar estación", placeholder: "Buscar estación", autocomplete: "off", enterkeyhint: "search",
    value: params.get("q") ?? "", oninput: update,
    onkeydown: (e) => { if (e.key === "Enter") results.querySelector("a")?.click(); } });
  const last = recent();
  before.append(...nearby(), ...(last.length ? [heading("Recientes"), h("ul", { class: "plain" }, last.map((s) => stationRow(s)))] : []));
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
  return h("section", { class: "block" }, h("div", { class: "head" }, h("h2", {}, fav.name), link(href, { class: "button" }, "Abrir panel")), body);
}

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
  const title = h("h1", {}, "Estación");
  const save = h("button", { class: "iconic", hidden: true });
  const body = h("div", {}, loading());
  const list = h("div"), chips = h("div", { class: "chips" });
  let departures = [], line = "";
  const where = h("input", { type: "search", class: "where-to", "aria-label": "Filtrar por destino o parada", placeholder: "¿A dónde vas?", autocomplete: "off", hidden: true,
    oninput: () => filter() });
  function filter() {
    const shown = goingTo(departures, where.value, line);
    list.replaceChildren(shown.length ? departureRows(shown, here, id) : h("p", { class: "notice" }, "Ningún tren de los que quedan pasa por ahí."));
    paintPlatforms(list, id);
  }
  app.replaceChildren(h("div", { class: "head" }, title, save),
    h("div", { class: "when" }, day, hour, chosen ? link(location.pathname, { class: "button" }, icon("clock"), "Ahora") : null), where, chips, body);

  /** `quiet` refresca sin vaciar la pantalla. */
  async function load(quiet) {
    if (quiet !== true) body.replaceChildren(loading()); // «Reintentar» pasa el evento
    try {
      const { data, savedAt } = await dayTimetable(id, date);
      if (n !== render) return;
      title.textContent = data.station.name;
      const paint = () => {
        const on = isFavorite(id);
        save.replaceChildren(icon("star"));
        save.setAttribute("aria-label", on ? "Quitar de guardadas" : "Guardar estación");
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
          h("p", { class: "dim" }, `${data.station.operator} · ${longDate(date)}`),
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
  return () => clearInterval(timer);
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
      where.textContent = cancelled ? "Tren suprimido" : `${progressText(stops, p, clock)}${late >= 2 ? ` · ${late} min de retraso` : ""}`;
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
      const t = await api(`/api/trips/${encodeURIComponent(id)}?serviceDate=${date}`);
      if (n !== render) return;
      body.replaceChildren(
        h("h1", { class: "journey" }, badge(t.line, t.color), h("span", {}, t.origin, " ", icon("arrow-right"), h("span", { class: "sr" }, " a "), " ", t.destination)),
        feedBadge(feedState(feedKind(id) === "delays" ? "delays" : null)),
        h("p", { class: "dim" }, `${t.operator} · servicio del ${longDate(t.serviceDate)}`),
        h("p", { class: "where", role: "status" }),
        h("ol", { class: "timeline", style: `--route:${t.color}` }, t.stops.map((s) => h("li", { class: `stop${s.sequence === selected ? " selected" : ""}`, "aria-current": s.sequence === selected ? "true" : null },
          link(`/panel/${encodeURIComponent(s.stationId)}`, {},
            h("span", { class: "time" }, s.departure || s.arrival ? clock(s.departure ?? s.arrival) : "—"),
            h("span", { class: "rail", "aria-hidden": "true" }, icon("train-front")),
            h("span", {}, s.name),
            s.sequence === selected
              ? h("span", { class: "via", "data-trip": t.tripId, "data-time": s.departure ?? s.arrival, "data-planned": s.platform }, s.platform ? `Vía ${s.platform}` : "")
              : h("span", { class: "dim" }, s.platform ? `Vía ${s.platform}` : ""))))));
      stops = t.stops;
      follow();
      const here = t.stops.find((s) => s.sequence === selected);
      if (here) paintPlatforms(body, here.stationId);
      body.querySelector(".selected")?.scrollIntoView({ block: "center" });
    } catch (e) {
      if (n !== render) return;
      body.replaceChildren(e.code === "trip_not_found"
        ? h("div", { class: "notice" }, h("p", {}, "Este tren ya no está disponible."), link(back, { class: "button" }, "Volver a los horarios"))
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
    const t = trains?.[number];
    if (!t?.route) {
      return body.replaceChildren(h("div", { class: "notice" },
        h("p", {}, trains ? "Este tren ya no está en el panel de Adif." : "El panel de Adif no responde."),
        link(back, { class: "button" }, "Volver a los horarios")));
    }
    const known = new Map(stations.map((s) => [s.id, s.name]));
    const idOf = (code) => [`renfe:${code}`, `renfeld:${code}`].find((key) => known.has(key));
    const here = known.get(stationId) ?? "Esta estación";
    const stops = [{ name: here, id: stationId, time: t.time }, ...t.route.map((s) => ({ ...s, id: idOf(s.code) }))];
    const late = Math.round(t.delay / 60);
    body.replaceChildren(
      h("h1", { class: "journey" }, badge(t.line, t.color), h("span", {}, here, " ", icon("arrow-right"), h("span", { class: "sr" }, " a "), " ", t.to)),
      h("p", { class: "dim" }, `Tren ${number} · recorrido y horas según Adif`),
      h("p", { class: `where${t.cancelled || late >= 2 ? " late" : ""}`, role: "status" }, t.cancelled ? "Tren suprimido" : late >= 2 ? `${late} min de retraso` : ""),
      h("ol", { class: "timeline", style: `--route:${t.color ?? "var(--line)"}` }, stops.map((s, i) => {
        const content = [h("span", { class: "time" }, s.time ? clock(s.time) : "—"), h("span", { class: "rail", "aria-hidden": "true" }), h("span", {}, s.name),
          h("span", { class: i ? "dim" : "via" }, !i && t.platform ? `Vía ${t.platform}` : "")];
        return h("li", { class: `stop${i ? "" : " selected"}` }, s.id ? link(`/panel/${encodeURIComponent(s.id)}`, {}, ...content) : h("div", {}, ...content));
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
  app.replaceChildren(h("div", { class: "head" }, h("h1", {}, "Avisos")), body);
  async function load() {
    body.replaceChildren(loading());
    const [alerts, stations] = await Promise.all([fetchAlerts(id), stationList().catch(() => [])]);
    if (n !== render) return;
    if (!alerts) return body.replaceChildren(failure("No se han podido consultar los avisos de Renfe.", load));
    body.replaceChildren(
      h("p", { class: "dim" }, `${stations.find((s) => s.id === id)?.name ?? "Esta estación"} · publicados por Renfe`),
      alerts.length
        ? h("ul", { class: "notices" }, alerts.map((a) => h("li", {}, h("strong", {}, a.lines.length ? a.lines.join(", ") : "En la estación"), h("p", {}, a.text))))
        : h("p", { class: "notice" }, "Renfe no publica ahora ningún aviso para esta estación."));
  }
  load();
}

function panel(id) {
  const host = h("div", { class: "board" });
  const full = document.documentElement.requestFullscreen &&
    h("button", { onclick: () => document.documentElement.requestFullscreen().catch(() => {}) }, icon("maximize"), "Completa");
  // TFT por defecto; el Solari se recuerda si se elige.
  const STYLES = { tft: "TFT", solari: "Solari" }, names = Object.keys(STYLES);
  let style = "tft";
  try { if (names.includes(localStorage.getItem("panel"))) style = localStorage.getItem("panel"); } catch { /* sin almacenamiento */ }
  const following = names[(names.indexOf(style) + 1) % names.length];
  const other = h("button", { onclick: () => {
    try { localStorage.setItem("panel", following); } catch { return; }
    route();
  } }, icon("repeat"), STYLES[following]);
  other.setAttribute("aria-label", `Ver panel ${STYLES[following]}`);
  // Solo aparece si hay avisos.
  const notices = link(alertsPath(id), { class: "button", hidden: true }, icon("alert"), "Avisos");
  app.replaceChildren(h("div", { class: "panel" },
    h("div", { class: "tools" }, link("/?inicio=1", { class: "button", "data-back": "" }, icon("arrow-left"), "Salir"),
      link(`/estacion/${encodeURIComponent(id)}`, { class: "button" }, icon("clock"), "Horario"), notices, other, full || null),
    host));
  async function count() {
    const found = await fetchAlerts(id);
    if (!found) return; // sin respuesta se queda como estaba
    notices.querySelector(".count")?.remove();
    notices.hidden = !found.length;
    if (found.length) notices.append(counter(found.length));
    notices.setAttribute("aria-label", `Avisos: ${found.length}`);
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
    tab("/?inicio=1", "house", "Inicio", path === "/"),
    tab("/buscar", "search", "Buscar", path === "/buscar"),
    last ? tab(`/panel/${encodeURIComponent(last)}`, "monitor", "Panel", path.startsWith("/panel/")) : null,
    tab("/acerca", "info", "Acerca de", path === "/acerca"),
  ].filter(Boolean));
  const station = last;
  if (!station) return;
  fetchAlerts(station).then((alerts) => {
    // Puede haberse repintado mientras llegaban.
    if (!alerts?.length || tabs.querySelector(".alerts-tab") || localStorage.getItem(LAST) !== station) return;
    const item = tab(alertsPath(station), "alert", "Avisos", location.pathname.startsWith("/avisos/"));
    item.classList.add("alerts-tab");
    item.append(counter(alerts.length));
    item.setAttribute("aria-label", `Avisos: ${alerts.length}`);
    tabs.lastElementChild.before(item);
  });
}

function route() {
  render++;
  leave?.();
  leave = null;
  const url = new URL(location.href);
  const [, kind, raw] = url.pathname.split("/");
  setBack(kind === "estacion" || kind === "buscar" || kind === "acerca" ? "/?inicio=1" : kind === "avisos" && raw ? `/panel/${raw}` : null);
  paintTabs();
  scrollTo(0, 0);
  if (kind === "estacion" && raw) leave = station(decodeURIComponent(raw), url.searchParams);
  else if (kind === "panel" && raw) leave = panel(decodeURIComponent(raw));
  else if (kind === "tren" && raw) leave = train(decodeURIComponent(raw), url.searchParams);
  else if (kind === "buscar") finder(url.searchParams);
  else if (kind === "acerca") about();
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
const day = (iso) => (iso ? iso.split("-").reverse().join("-") : "sin fecha");
const FGV = () => source("https://www.fgv.es/transparencia/#open-data", "Open Data de FGV");
const CREDITS = {
  metrovalencia: (date) => ["Metrovalencia: ", FGV(), ", datos actualizados el ", day(date), ". Llegadas en directo: ", source("https://www.metrovalencia.es", "metrovalencia.es"), "."],
  tramalacant: (date) => ["TRAM d'Alacant: ", FGV(), ", datos actualizados el ", day(date), "."],
  fgc: () => ["Ferrocarrils de la Generalitat de Catalunya (FGC), ", BY(), "."],
  euskotren: () => ["Euskotren: Open Data Euskadi (Moveuskadi), ", BY(), ", actualizado a diario."],
  metrobilbao: () => ["Metro Bilbao: Open Data Euskadi (Moveuskadi), ", BY(), ", actualizado a diario."],
  metroligero: () => ["Metro Ligero: datos del CRTM (versión del 10-12-2026), compartidos bajo su ", source("https://www.crtm.es/licencia-de-uso", "licencia de uso"), "."],
  metrolisboa: () => ["Metropolitano de Lisboa, dados.gov.pt, ", BY(), "."],
  sncf: () => ["SNCF Voyageurs, en ", source("https://transport.data.gouv.fr/datasets/horaires-sncf", "transport.data.gouv.fr"), ", licencia ", source("https://opendatacommons.org/licenses/odbl/1-0/", "ODbL"), ", actualizado a diario."],
};
fetch("/api/sources").then((r) => r.json())
  .then(({ sources, updated = {} }) => {
    document.querySelector("#credits").replaceChildren(...sources.filter((s) => CREDITS[s]).map((s) => h("p", {}, CREDITS[s](updated[s]))));
    // El CRTM pide que se vea sin desplegar nada.
    document.querySelector("#powered").replaceChildren(...(sources.includes("metroligero") ? [" ", source("https://www.crtm.es", "Powered by CRTM")] : []));
  })
  .catch(() => {});
