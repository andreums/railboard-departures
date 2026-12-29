/** Fila de tren como en los monitores de ADIF; la usan las listas y el panel. */
import { badge } from "./badges.js";
import { t } from "./i18n.js";

/** El número de tren va en el código del viaje: «4061L24277C1» → 24277. */
export const trainNumber = (tripId) => (/^adif:(\d+)/.exec(tripId) ?? /^renfe:\d{4}[A-Z](\d{5})/.exec(tripId) ?? /^renfeld:(\d{5})\d?\d{4}-/.exec(tripId))?.[1] ?? "";

/** «3 min» para lo que sale ya; la hora para el resto (y para lo que ya pasó). */
export function eta(time, now = Date.now()) {
  const left = Date.parse(time) - now, minutes = Math.max(1, Math.ceil(left / 60000));
  return left > -60000 && minutes <= 9 ? `${minutes} min`
    : time.slice(11, 16);
}

const el = (tag, cls, ...children) => {
  const node = document.createElement(tag);
  node.className = cls;
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== ""));
  return node;
};

/** El contenido de una fila: cuenta atrás, línea y destino, paradas intermedias, vía y número. */
export function rowContent(d) {
  const real = d.expected ?? d.time;
  const time = el("span", "eta", d.cancelled ? d.time.slice(11, 16) : eta(real));
  if (!d.cancelled) time.dataset.time = real;
  const when = el("span", `slot${d.cancelled ? " gone" : d.late ? " late" : d.live || d.ontime ? " on" : ""}`, time,
    el("span", "delay", d.cancelled ? t("Suprimido") : d.late ? `+${d.late} min` : d.live ? t("en directo") : d.ontime ? t("en hora") : ""));
  const via = el("span", "via bare", String(d.platform ?? ""));
  Object.assign(via.dataset, { trip: d.tripId, time: d.time, planned: d.platform ?? "", confirmed: d.confirmed ? "1" : "" });
  return [when,
    el("span", "main",
      el("span", "dest", badge(d.line, d.color), el("span", "", d.destination)),
      el("span", "stops", el("span", "", (d.stops ?? []).join(" · ")))),
    el("span", "side", via, el("span", "num", trainNumber(d.tripId)))];
}

/** Pone al día las cuentas atrás y desplaza las listas de paradas que no caben. */
export function refreshRows(container) {
  for (const node of container.querySelectorAll(".eta[data-time]")) node.textContent = eta(node.dataset.time);
  for (const node of container.querySelectorAll(".stops")) {
    const shift = node.clientWidth - node.firstElementChild.scrollWidth;
    node.classList.toggle("run", shift < 0);
    if (shift < 0) node.style.cssText = `--shift:${shift}px;--t:${Math.max(8, -shift / 25)}s`;
  }
}
