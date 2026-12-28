/** El panel de paletas de Solari con las salidas de la estación. Las filas cambian una tras otra. */
import { DEFAULT_OPTIONS } from "./def.js";
import { boardBox, layout, ROW_PITCH } from "./geometry.js";
import { mount } from "./render.js";
import { cp437 } from "./svg.js";
import { FrameTicker } from "./ticker.js";

const PLACE = 12;
/** Más rápido que el original (9 paletas/s): con doce filas, esperar un minuto no sirve. */
const SPEED = 30;

/** Un destino en doce paletas: sin artículos; si no cabe, el principio y la última palabra. */
export function solariPlace(name) {
  let value = cp437.fold(String(name ?? "")).trim().replace(/\s+/g, " ");
  for (const [from, to] of [[/^(VALENCIA|MADRID|BARCELONA)( - |-| )(?=.{4})/, ""], [/ (DE LA|DE LOS|DE LAS|DEL|DE|D')(?= )/, ""], [/\bSANTA\b/, "STA."], [/\bSANT?O?\b/, "S."]])
    if (value.length > PLACE) value = value.replace(from, to).trim();
  if (value.length <= PLACE) return value;
  const last = value.slice(value.search(/[^\s\-/]+$/)).slice(0, 6);
  return `${value.slice(0, PLACE - last.length - 2).replace(/[\s\-/.]+$/, "")}. ${last}`;
}

/** Filas que llenan un hueco sin estrechar el panel. */
export function solariRows(width, height) {
  const { width: w, height: h } = boardBox("salidas", 1);
  return Math.max(3, Math.min(16, 1 + Math.floor((height * (w / width) - h) / ROW_PITCH)));
}

export function solariFrame(list, rows, now = Date.now()) {
  const out = list.slice(0, rows).map((d) => {
    const left = (Date.parse(d.time) - now) / 60000;
    return { s: new Date(d.time).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }), t: d.line.slice(0, 3),
      d: solariPlace(d.destination), v: String(d.platform ?? "").slice(0, 2), l: left <= 3 && left >= -1 ? "*" : "" };
  });
  while (out.length < rows) out.push({});
  return { rows: out };
}

export function mountSolari(host, _initial, { pick }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ticker = new FrameTicker();
  let board = null, rows = 0, list = [], note = "";

  function build() {
    const next = solariRows(host.clientWidth || 390, host.clientHeight || 700);
    if (next === rows) return;
    rows = next;
    board?.destroy();
    board = mount("salidas", host, { ...DEFAULT_OPTIONS, rows, animate: !still, speed: SPEED }, { ticker }, {});
    board.setFrame(solariFrame(list, rows));
  }

  const tap = (e) => {
    const svg = host.querySelector("svg"), matrix = svg?.getScreenCTM();
    if (!matrix) return;
    const { y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const row = Math.floor((y - layout("salidas", rows).rowY(0) + 1.4) / ROW_PITCH);
    if (row >= 0 && row < rows && list[row]) pick(list[row]);
  };
  host.addEventListener("click", tap);
  const resize = new ResizeObserver(build);
  resize.observe(host);
  build();

  return {
    setFrame(_led, data) {
      list = data.list;
      note = data.warning;
      host.setAttribute("aria-description", note);
      board.setFrame(solariFrame(list, rows));
    },
    setOptions() {},
    destroy() { resize.disconnect(); host.removeEventListener("click", tap); board?.destroy(); host.replaceChildren(); },
  };
}

