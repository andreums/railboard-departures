/** Insignias de línea dibujadas con SVG propio (adaptado de typeIcons.js del Railboard anterior). */
const NEUTRAL = "#5B6875";

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Blanco o casi negro, el que más contraste dé. */
export const inkOn = (hex) => ((1.05) / (luminance(hex) + 0.05) >= (luminance(hex) + 0.05) / 0.06 ? "#ffffff" : "#111111");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function badgeSvg(line, color) {
  const fill = /^#[0-9a-f]{6}$/i.test(color ?? "") ? color : NEUTRAL;
  const ink = inkOn(fill);
  const code = String(line).trim();
  // Una insignia casi negra se perdería en el fondo oscuro: lleva borde.
  const edge = luminance(fill) < 0.02 ? ' stroke="#8fa0bd" stroke-width="5"' : "";
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 183 100" class="badge" role="img" aria-label="${esc(code)}">`;
  const text = (x, size, value, anchor = "middle") =>
    `<text${String(value).length > 4 ? ' textLength="160" lengthAdjust="spacingAndGlyphs"' : ""} x="${x}" y="53" dominant-baseline="central" text-anchor="${anchor}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="800" fill="${ink}">${esc(value)}</text>`;
  const m = /^C-?(\d+[a-z]?)$/i.exec(code);
  if (m) { // Cercanías: «C» abierta, guion y número
    const number = m[1].toLowerCase();
    return `${open}<rect width="183" height="100" rx="50" fill="${fill}"${edge}/>
      <path d="M62.4 34.6A24 24 0 1 0 62.4 65.4" fill="none" stroke="${ink}" stroke-width="13"/><rect x="74" y="44" width="18" height="12" fill="${ink}"/>
      ${text(132, number.length > 2 ? 46 : number.length > 1 ? 56 : 70, number)}</svg>`;
  }
  const square = /^R/.test(code); // Rodalies
  return `${open}<rect width="183" height="100" rx="${square ? 8 : 50}" fill="${fill}"${edge}/>${text(91.5, code.length > 3 ? 46 : 56, code)}</svg>`;
}

export function badge(line, color) {
  const t = document.createElement("template");
  t.innerHTML = badgeSvg(line, color);
  return t.content.firstElementChild;
}
