/** Los operadores y su rótulo: propio, el nombre sobre su color. No son sus logotipos. */
export const OPERATORS = {
  renfe: { name: "Renfe Cercanías", mark: "CERCANÍAS", color: "#c0114f" },
  renfeld: { name: "Renfe AVE y Larga Distancia", mark: "AVE · LD", color: "#6e1f7a" },
  metrovalencia: { name: "Metrovalencia", mark: "METROVALENCIA", color: "#c4001a" },
  fgc: { name: "FGC", mark: "FGC", color: "#b85c00" },
  tramalacant: { name: "TRAM d'Alacant", mark: "TRAM", color: "#8a1538" },
  euskotren: { name: "Euskotren", mark: "EUSKOTREN", color: "#00689e" },
  metrobilbao: { name: "Metro Bilbao", mark: "METRO BILBAO", color: "#c23a12" },
  metroligero: { name: "Metro Ligero de Madrid", mark: "METRO LIGERO", color: "#1c7c3c" },
  metrolisboa: { name: "Metro de Lisboa", mark: "METRO LISBOA", color: "#2d5aa7" },
  sncf: { name: "SNCF", mark: "SNCF", color: "#2e3a87" },
};

export const sourceOf = (id) => id.split(":")[0];

const NS = "http://www.w3.org/2000/svg";
const shape = (tag, attrs) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

export function operatorMark(source) {
  const { name, mark, color } = OPERATORS[source] ?? { name: source, mark: source.toUpperCase(), color: "#44506b" };
  const svg = shape("svg", { viewBox: "0 0 120 40", class: "mark", role: "img", "aria-label": name });
  const text = shape("text", { x: 60, y: 21, "text-anchor": "middle", "dominant-baseline": "central", fill: "#fff", "font-weight": 800,
    "font-size": mark.length > 8 ? 15 : 19, ...(mark.length > 8 ? { textLength: 106, lengthAdjust: "spacingAndGlyphs" } : {}) });
  text.textContent = mark;
  svg.append(shape("rect", { width: 120, height: 40, rx: 8, fill: color }), text);
  return svg;
}
