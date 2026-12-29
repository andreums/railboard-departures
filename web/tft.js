/** Panel a pantalla completa con el aspecto de los monitores actuales de ADIF. Sin logotipos. */
import { refreshRows, rowContent } from "./rows.js";
import { feedBadge } from "./status.js";
import { t } from "./i18n.js";

const el = (tag, cls, ...children) => {
  const node = document.createElement(tag);
  node.className = cls;
  node.append(...children);
  return node;
};

export function mountTft(host, { pick, zone = "Europe/Madrid" }) {
  let drawn = "", badged = "";
  const where = el("div", "tft-where"), clock = el("div", "tft-clock"), note = el("div", "tft-note"), feed = el("div", "tft-feed"), rows = el("div", "tft-rows");
  host.replaceChildren(el("div", "tft", el("div", "tft-head", el("h1", "", t("Salidas")), where, clock), feed, note, rows));
  note.hidden = true;

  function tick() {
    const [h, m, s] = new Date().toLocaleTimeString("es-ES", { timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit" }).split(":");
    clock.replaceChildren(`${h}:${m}`, el("small", "", `:${s}`));
  }
  tick();
  const timer = setInterval(() => { tick(); if (new Date().getSeconds() % 15 === 0) refreshRows(rows); }, 1000);
  const resize = new ResizeObserver(() => refreshRows(rows));
  resize.observe(rows);

  return {
    setFrame({ list, station, warning, state, checked }) {
      where.textContent = station;
      if (`${state} ${checked}` !== badged) { badged = `${state} ${checked}`; feed.replaceChildren(feedBadge(state, checked)); }
      note.hidden = !warning;
      note.textContent = warning;
      const shown = list.slice(0, 30);
      const key = JSON.stringify(shown.map((d) => [d.tripId, d.time, d.platform, d.late, d.cancelled, d.ontime, d.live, d.destination]));
      if (key === drawn) return;
      drawn = key;
      const top = rows.scrollTop;
      rows.replaceChildren(...shown.map((d) => {
        const row = el("button", "train", ...rowContent(d));
        row.type = "button";
        if (!d.live) row.addEventListener("click", () => pick(d));
        return row;
      }));
      rows.scrollTop = top;
      refreshRows(rows);
    },
    destroy() { clearInterval(timer); resize.disconnect(); host.replaceChildren(); },
  };
}
