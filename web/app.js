import { badge } from "./badges.js";
import { dropDays, fromInstant, loadDay, saveDay } from "./cache.js";
import { mountPanel } from "./panel.js";
import { fetchPlatforms, platformOf } from "./platforms.js";
import { progress, progressText } from "./timeline.js";
import { refreshRows, rowContent } from "./rows.js";
import { icon } from "./icons.js";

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
const nowParts = () => Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
}).formatToParts(new Date()).map((p) => [p.type, p.value]));
const today = () => { const p = nowParts(); return `${p.year}-${p.month}-${p.day}`; };
const clock = (iso) => iso.slice(11, 16);
const longDate = (d) => new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const stamp = (ms) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: ZONE }).format(ms);

/** Instante de una fecha y hora civiles del operador: prueba los dos desfases posibles. */
function instant(date, time) {
  for (const offset of ["+02:00", "+01:00"]) {
    const ms = Date.parse(`${date}T${time}:00${offset}`);
    const s = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(ms);
    if (s === time) return ms;
  }
  return Date.parse(`${date}T${time}:00+01:00`); // hora inexistente por el cambio
}
const startOfDay = (date) => new Date(instant(date, "00:00")).toISOString();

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
    const data = await api(`/api/stations/${encodeURIComponent(id)}/departures?from=${encodeURIComponent(startOfDay(date))}&limit=2000`);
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
const loading = () => h("p", { class: "dim", role: "status" }, "Cargando…");
const failure = (text, retry) => h("div", { class: "notice", role: "alert" }, h("p", {}, text), h("button", { onclick: retry }, "Reintentar"));
const errorText = (e) => (e.code === "no_data" ? "Todavía no hay ningún horario importado." : "No se ha podido consultar el horario.");
const gone = (id) => h("div", { class: "notice" },
  h("p", {}, "Esta estación ya no está disponible."),
  isFavorite(id) ? h("button", { onclick: () => { setFavorite({ id }, false); go("/?buscar=1", true); } }, "Quitar de guardadas") : link("/?buscar=1", { class: "button" }, "Buscar otra"));

const trainPath = (d, context) => `/tren/${encodeURIComponent(d.tripId)}?${new URLSearchParams({ fecha: d.serviceDate, parada: d.stopSequence, volver: context })}`;

function departureRows(list, context) {
  const ul = h("ul", {}, list.map((d) => h("li", { class: "row train" }, link(trainPath(d, context), {}, rowContent(d)))));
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
    const p = platformOf(platforms, { tripId: el.dataset.trip, time: el.dataset.time }) ?? el.dataset.planned;
    el.textContent = !p ? "" : el.classList.contains("bare") ? p : `Vía ${p}`;
  }
}

// ── Pantallas ────────────────────────────────────────────────────────
function home(params) {
  const favs = favorites();
  if (!params.has("buscar") && favs.length === 1) return go(`/estacion/${encodeURIComponent(favs[0].id)}`, true);
  const results = h("ul", { class: "plain" });
  const status = h("p", { class: "dim", role: "status" });
  let asked = 0, timer;
  async function search(q) {
    const n = ++asked;
    if (q.trim().length < 2) { results.replaceChildren(); status.textContent = ""; return; }
    try {
      const list = await api(`/api/stations?q=${encodeURIComponent(q)}`);
      if (n !== asked) return;
      status.textContent = list.length ? "" : "Ninguna estación coincide.";
      results.replaceChildren(...list.map((s) => h("li", { class: "row" },
        link(`/estacion/${encodeURIComponent(s.id)}`, {}, h("div", {}, s.name), h("div", { class: "dim" }, s.operator)))));
    } catch (e) {
      if (n !== asked) return;
      results.replaceChildren();
      status.textContent = e.code === "no_data" ? errorText(e) : "No se ha podido buscar. Vuelve a escribir para reintentar.";
    }
  }
  const input = h("input", { type: "search", "aria-label": "Buscar estación", placeholder: "Buscar estación", autocomplete: "off", value: params.get("q") ?? "",
    oninput: () => {
      clearTimeout(timer);
      history.replaceState(null, "", `/?${new URLSearchParams({ buscar: 1, q: input.value })}`);
      timer = setTimeout(() => search(input.value), 200);
    } });
  app.replaceChildren(input, status, results);
  if (input.value) search(input.value);
  if (params.has("foco")) input.focus();
  if (favs.length) app.append(h("h1", {}, "Guardadas"), ...favs.map(favoriteBlock));
}

function favoriteBlock(fav) {
  const body = h("div", {}, loading());
  const href = `/estacion/${encodeURIComponent(fav.id)}`;
  async function load() {
    body.replaceChildren(loading());
    try {
      const date = today();
      const { data, savedAt } = await dayTimetable(fav.id, date);
      const { status, departures } = fromInstant(data, Date.now());
      body.replaceChildren(...[savedNotice(savedAt), departures.length ? departureRows(departures.slice(0, 3), "/?buscar=1") : h("p", { class: "dim" }, emptyText(status, date))].filter(Boolean));
      paintPlatforms(body, fav.id);
    } catch (e) {
      body.replaceChildren(e.code === "station_not_found" ? gone(fav.id) : failure(errorText(e), load));
    }
  }
  load();
  return h("section", { class: "block" }, h("div", { class: "head" }, h("h2", {}, fav.name), link(href, { class: "button" }, "Ver horario")), body);
}

function station(id, params) {
  const n = render;
  const chosen = params.has("dia") || params.has("hora");
  const p = nowParts();
  const date = params.get("dia") || today();
  const time = params.get("hora") || (date === today() ? `${p.hour}:${p.minute}` : "00:00");
  const here = location.pathname + location.search;

  const day = h("input", { type: "date", "aria-label": "Día", value: date });
  const hour = h("input", { type: "time", "aria-label": "Hora", value: time });
  const change = () => { if (day.value && hour.value) go(`${location.pathname}?${new URLSearchParams({ dia: day.value, hora: hour.value })}`, true); };
  day.addEventListener("change", change);
  hour.addEventListener("change", change);
  const title = h("h1", {}, "Estación");
  const save = h("button", { class: "iconic", hidden: true });
  const body = h("div", {}, loading());
  app.replaceChildren(h("div", { class: "head" }, title, save),
    h("div", { class: "when" }, day, hour, chosen ? link(location.pathname, { class: "button" }, icon("clock"), "Ahora") : null), body);

  async function load() {
    body.replaceChildren(loading());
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
      const { status, departures } = fromInstant(data, chosen ? instant(date, time) : Date.now());
      body.replaceChildren(...[
        h("p", { class: "dim" }, `${data.station.operator} · Horario programado · ${longDate(date)}`),
        savedNotice(savedAt),
        departures.length ? departureRows(departures, here) : h("p", { class: "notice" }, emptyText(status, date)),
      ].filter(Boolean));
      paintPlatforms(body, id);
    } catch (e) {
      if (n !== render) return;
      body.replaceChildren(e.code === "station_not_found" ? gone(id) : failure(errorText(e), load));
    }
  }
  load();
  const timer = setInterval(() => { if (document.visibilityState === "visible") { paintPlatforms(body, id); refreshRows(body); } }, 30000);
  return () => clearInterval(timer);
}

function train(id, params) {
  const n = render;
  const date = params.get("fecha") ?? "";
  const selected = Number(params.get("parada"));
  // Solo rutas internas: «volver» llega en la dirección.
  const back = /^\/((estacion|panel)\/|\?)/.test(params.get("volver") ?? "") ? params.get("volver") : "/?buscar=1";
  const body = h("div", {}, loading());
  setBack(back);
  app.replaceChildren(body);

  let stops = null;
  /** Atenúa lo ya recorrido y sitúa el tren. */
  function mark() {
    if (!stops) return;
    const p = progress(stops, Date.now());
    const where = body.querySelector(".where");
    if (where) where.textContent = progressText(stops, p, clock);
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
        h("h1", {}, badge(t.line, t.color), ` ${t.origin} → ${t.destination}`),
        h("p", { class: "dim" }, `${t.operator} · Horario programado · servicio del ${longDate(t.serviceDate)}`),
        h("p", { class: "where", role: "status" }),
        h("ol", { class: "timeline", style: `--route:${t.color}` }, t.stops.map((s) => h("li", { class: `stop${s.sequence === selected ? " selected" : ""}`, "aria-current": s.sequence === selected ? "true" : null },
          link(`/estacion/${encodeURIComponent(s.stationId)}`, {},
            h("span", { class: "time" }, s.departure || s.arrival ? clock(s.departure ?? s.arrival) : "—"),
            h("span", { class: "rail", "aria-hidden": "true" }),
            h("span", {}, s.name),
            s.sequence === selected
              ? h("span", { class: "via", "data-trip": t.tripId, "data-time": s.departure ?? s.arrival, "data-planned": s.platform }, s.platform ? `Vía ${s.platform}` : "")
              : h("span", { class: "dim" }, s.platform ? `Vía ${s.platform}` : ""))))));
      stops = t.stops;
      mark();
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
  const timer = setInterval(mark, 15000);
  return () => clearInterval(timer);
}

function panel(id) {
  const host = h("div", { class: "board" });
  const full = document.documentElement.requestFullscreen &&
    h("button", { onclick: () => document.documentElement.requestFullscreen().catch(() => {}) }, icon("maximize"), "Completa");
  // TFT por defecto; el LED se recuerda si se elige.
  const STYLES = { tft: "TFT", led: "LED", solari: "Solari" }, names = Object.keys(STYLES);
  let style = "tft";
  try { if (names.includes(localStorage.getItem("panel"))) style = localStorage.getItem("panel"); } catch { /* sin almacenamiento */ }
  const following = names[(names.indexOf(style) + 1) % names.length];
  const other = h("button", { onclick: () => {
    try { localStorage.setItem("panel", following); } catch { return; }
    route();
  } }, icon("repeat"), STYLES[following]);
  other.setAttribute("aria-label", `Ver panel ${STYLES[following]}`);
  app.replaceChildren(h("div", { class: "panel" },
    h("div", { class: "tools" }, link(`/estacion/${encodeURIComponent(id)}`, { class: "button" }, icon("arrow-left"), "Salir"), other, full || null),
    host));
  const unmount = mountPanel(host, { id, load: dayTimetable, today, stamp, style,
    pick: (d) => go(trainPath(d, `/panel/${encodeURIComponent(id)}`)),
    addDay: (d) => new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10) });
  document.body.classList.add("on-panel");
  return () => {
    unmount();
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
  const q = new URLSearchParams(location.search), path = location.pathname;
  const tab = (href, name, text, active) => link(href, { "aria-current": active ? "page" : null }, icon(name), h("span", {}, text));
  document.querySelector("#tabs").replaceChildren(...[
    tab("/?buscar=1", "house", "Inicio", path === "/" && !q.has("foco")),
    tab("/?buscar=1&foco=1", "search", "Buscar", q.has("foco")),
    last ? tab(`/panel/${encodeURIComponent(last)}`, "monitor", "Panel", path.startsWith("/panel/")) : null,
  ].filter(Boolean));
}

function route() {
  render++;
  leave?.();
  leave = null;
  const url = new URL(location.href);
  const [, kind, raw] = url.pathname.split("/");
  setBack(kind === "estacion" ? "/?buscar=1" : null);
  paintTabs();
  scrollTo(0, 0);
  if (kind === "estacion" && raw) leave = station(decodeURIComponent(raw), url.searchParams);
  else if (kind === "panel" && raw) leave = panel(decodeURIComponent(raw));
  else if (kind === "tren" && raw) leave = train(decodeURIComponent(raw), url.searchParams);
  else home(url.searchParams);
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
// Al volver a la app, «Ahora» tiene que ser la hora actual.
document.addEventListener("visibilitychange", () => {
  const q = new URLSearchParams(location.search);
  if (document.visibilityState === "visible" && !q.has("dia") && !q.has("hora") && !/^\/(tren|panel)\//.test(location.pathname)) route();
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
route();

document.querySelector("#back").append(icon("arrow-left"));

// CC BY pide citar la fuente: se añade la de cada operador que esté cargado.
const CREDITS = { fgc: " Horarios de Ferrocarrils de la Generalitat de Catalunya (FGC), CC BY 4.0." };
fetch("/api/sources").then((r) => r.json())
  .then(({ sources }) => { document.querySelector("#credits").textContent = sources.map((s) => CREDITS[s] ?? "").join(""); })
  .catch(() => {});
