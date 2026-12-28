/** Tablero LED para el móvil en vertical: todo el ancho y cada salida en dos líneas grandes. */
import { mpElectronicsAdif as font, MP_ADVANCE } from "./led/font.js";
import { PANEL_ROWS } from "./led/geometry.js";
import { columnLegend, TITLES } from "./led/labels.js";
import { scrollWindow } from "./led/marquee.js";
import { textStrip } from "./led/proportional.js";
import { BEZEL, BODY, GREEN, PANEL, UNLIT, ledPattern, panelBits, runsPath } from "./led/render.js";
import { h, toDom } from "./led/svg.js";

const CHARS = 18, SIDE = 4, HEADER = 20, LEGENDS = 18, TOP = HEADER + LEGENDS, LINE = PANEL_ROWS + 3, BLOCK = LINE * 2 + 3;
export const WIDTH = CHARS * MP_ADVANCE + SIDE * 2;
/** Salida (0, 1, …) que hay en la altura «y» del dibujo, o -1. */
export const mobileRowAt = (y) => (y < TOP + 1 ? -1 : Math.floor((y - TOP - 1) / BLOCK));
export const heightFor = (rows) => TOP + 3 + rows * BLOCK + LINE + 2;
/** Cuántas salidas caben sin encoger el ancho. */
export const rowsFor = (width, height) => Math.max(3, Math.min(7, Math.floor((height / (width / WIDTH) - heightFor(0)) / BLOCK)));

/** Ventanas de una salida: [columna inicial, caracteres, texto]. */
export function fields(row) {
  const platform = row.platform ? `VIA ${row.platform}` : "";
  return [[0, 5, row.time], [6, 4, row.train.replace(/^CERCANIAS /, "")], [12, 6, platform.padStart(6)], [0, CHARS, row.place]];
}

let instances = 0;

export function mountMobile(host, initial, { ticker }) {
  const ids = `movil${++instances}`;
  let options = initial, frame = { rows: [], wide: "" }, rows = 7, clips = [], wide = null, offset = 0;

  const bitsOf = (text, chars) => panelBits(font.fold(text), chars * MP_ADVANCE);
  const paths = () => Array.from({ length: rows }, (_, r) => fields(frame.rows[r] ?? { time: "", train: "", place: "", platform: "" })
    .map(([col, chars, text], f) => runsPath(bitsOf(text, chars), SIDE + col * MP_ADVANCE, TOP + 3 + r * BLOCK + (f === 3 ? LINE : 0)))).flat();
  const widePath = () => runsPath(scrollWindow(textStrip(font.fold(frame.wide), font), CHARS * MP_ADVANCE, offset), SIDE, TOP + 3 + rows * BLOCK);

  /** Los rótulos impresos de ADIF sobre cada campo: castellano, lengua propia e inglés. */
  function legends() {
    const last = SIDE + CHARS * MP_ADVANCE;
    return [["time", SIDE], ["train", SIDE + 6 * MP_ADVANCE], ["place", SIDE + 8.7 * MP_ADVANCE], ["platform", last]].flatMap(([column, x]) => {
      const l = columnLegend(column, options.mode, options.remarksEn), own = options.regional ? l.regional[options.regional] : null;
      const text = (value, y, size, weight) => h("text", { x, y: HEADER + y, "font-size": size, "font-weight": weight, fill: weight === 700 ? "#ffffff" : "#c9ccd0", "text-anchor": column === "platform" ? "end" : "start" }, [value]);
      return [text(l.es, own ? 6 : 9, 5, own ? 400 : 700), own && text(own, 11.5, 5, 700), text(l.en, 16, 3.4, 700)].filter(Boolean);
    });
  }

  function build() {
    rows = rowsFor(host.clientWidth || WIDTH, host.clientHeight || heightFor(7));
    clips = [];
    const color = options.color;
    const window = (id, x, y, cols, lit, d, ref) => [
      h("clipPath", { id }, [h("path", { d }, [], ref)]),
      h("rect", { x: x - 0.8, y: y - 0.8, width: cols + 1.6, height: PANEL_ROWS + 1.6, rx: 1, fill: BEZEL }),
      h("rect", { x, y, width: cols, height: PANEL_ROWS, fill: PANEL }),
      h("rect", { x, y, width: cols, height: PANEL_ROWS, fill: `url(#${ids}-off)` }),
      h("rect", { x, y, width: cols, height: PANEL_ROWS, fill: `url(#${lit})`, "clip-path": `url(#${id})` }),
    ];
    const all = paths();
    const cells = Array.from({ length: rows }, (_, r) => fields({ time: "", train: "", place: "", platform: "" })
      .map(([col, chars], f) => window(`${ids}-${r}-${f}`, SIDE + col * MP_ADVANCE, TOP + 3 + r * BLOCK + (f === 3 ? LINE : 0), chars * MP_ADVANCE, `${ids}-on`,
        all[r * 4 + f], (el) => (clips[r * 4 + f] = el)))).flat(2);
    const t = TITLES[options.mode];
    const title = [t.es, options.regional ? t.regional[options.regional] : null].filter(Boolean).join(" | ");
    const svg = toDom(h("svg", { viewBox: `0 0 ${WIDTH} ${heightFor(rows)}`, width: "100%", height: "100%", preserveAspectRatio: "xMidYMin meet", role: "img",
      "font-family": "Myriad Pro, Frutiger, Segoe UI, Helvetica Neue, Arial, sans-serif" }, [
      h("title", {}, [[title, ...frame.rows.filter((r) => r.time).slice(0, rows).map((r) => [r.time, r.place, r.train, r.platform && `vía ${r.platform}`].filter(Boolean).join(" ")), frame.wide].join(" · ")]),
      h("defs", {}, [ledPattern(`${ids}-off`, UNLIT, false), ledPattern(`${ids}-on`, color, true), ledPattern(`${ids}-wide`, options.wideColor, true)]),
      h("rect", { x: 0, y: 0, width: WIDTH, height: heightFor(rows), fill: BODY }),
      h("rect", { x: 0, y: 0, width: WIDTH, height: HEADER, fill: GREEN }),
      h("text", { x: SIDE, y: 14, fill: "#ffffff", "font-size": 12, "font-weight": 700 }, [title]),
      h("text", { x: WIDTH - SIDE, y: 14, fill: "#ffffff", "font-size": 7, "font-weight": 700, "text-anchor": "end" }, [t.en]),
      ...legends(),
      ...cells,
      ...window(`${ids}-wide-clip`, SIDE, TOP + 3 + rows * BLOCK, CHARS * MP_ADVANCE, `${ids}-wide`, widePath(), (el) => (wide = el)),
    ]), host.ownerDocument);
    svg.style.display = "block";
    host.replaceChildren(svg);
  }

  let start = null, shown = "";
  const unsubscribe = ticker.subscribe((now) => {
    start ??= now;
    const next = options.wideScroll ? Math.floor(((now - start) * options.wideSpeed) / 1000) : 0;
    if (next === offset) return;
    offset = next;
    wide?.setAttribute("d", widePath());
  });
  const resize = new ResizeObserver(() => build());
  resize.observe(host);
  build();

  return {
    setFrame(next) {
      const key = JSON.stringify(next);
      if (key === shown) return;
      if (next.wide !== frame.wide) start = null;
      shown = key;
      frame = next;
      build();
    },
    setOptions(next) { options = next; build(); },
    destroy() { unsubscribe(); resize.disconnect(); host.replaceChildren(); },
  };
}
