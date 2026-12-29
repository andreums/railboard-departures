/** Avisos de Renfe de una estación: una franja plegada que solo aparece si hay alguno. */
import { icon } from "./icons.js";

const REFRESH = 5 * 60000;

const el = (tag, cls, ...children) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...children);
  return node;
};

/** Mantiene los avisos al día dentro de `slot`; devuelve la función que deja de hacerlo. */
export function mountAlerts(slot, stationId) {
  if (!/^renfe(ld)?:/.test(stationId)) return () => {};
  let drawn = "", alive = true;
  async function load() {
    let alerts;
    try {
      const res = await fetch(`/api/stations/${encodeURIComponent(stationId)}/alerts`, { signal: AbortSignal.timeout(8000) });
      const body = await res.json();
      if (!res.ok || !body.ok) return; // sin respuesta se queda lo que hubiera
      alerts = body.alerts;
    } catch { return; }
    const key = JSON.stringify(alerts);
    if (!alive || key === drawn) return; // sin cambios no se repinta: seguiría desplegado
    drawn = key;
    if (!alerts.length) return slot.replaceChildren();
    const open = slot.querySelector("details")?.open;
    const box = el("details", "alerts",
      el("summary", "", icon("alert"), el("span", "", alerts.length === 1 ? "1 aviso de Renfe" : `${alerts.length} avisos de Renfe`)),
      el("ul", "", ...alerts.map((a) => el("li", "", ...(a.lines.length ? [el("strong", "", `${a.lines.join(", ")}: `)] : []), a.text))));
    box.open = Boolean(open);
    slot.replaceChildren(box);
  }
  load();
  const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH);
  return () => { alive = false; clearInterval(timer); };
}
