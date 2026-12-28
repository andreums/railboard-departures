/** De las salidas de Railboard a las siete filas del tablero LED. La vía solo si se conoce; sin estado del tren. */
import { mpElectronicsAdif as font } from "./led/font.js";
import { CELLS, ROWS } from "./led/geometry.js";

/** Mayúsculas sin tildes, como escriben los teleindicadores. */
export const plain = (s) => font.fold(String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase()).replace(/\s+/g, " ").trim();

// Se aplican en orden y solo mientras el nombre no quepa.
const ABBREVIATIONS = [
  [/^VALENCIA-ESTACIO DEL /, "VALENCIA "], [/^VALENCIA-/, "VAL. "], [/^MADRID-/, "M. "], [/^BARCELONA[- ]/, "BCN "], [/^BILBAO-/, "BIL. "],
  [/^MONTCADA I REIXAC-/, "MONTCADA-"], [/^SANTA PERPETUA DE MOGODA/, "STA.PERPETUA"], [/\bL'HOSPITALET DE /, "L'HOSP. "],
  [/\bSANTA\b/, "STA."], [/\bSANT?O?\b/, "S."], [/\bUNIVERSIDAD\b/, "UNIV."], [/\bESTACION( DE TREN)?\b/, "EST."], [/\bAPEADERO\b/, "APD."],
  [/ (DE LA|DE LOS|DE LAS|DEL|DE|D')\b/, ""],
];

/** Destino en 18 celdas. Si no cabe ni abreviado, conserva el principio y la última palabra, que es la que distingue. */
export function placeText(name) {
  let value = plain(name);
  for (const [from, to] of ABBREVIATIONS) if (value.length > CELLS.place) value = value.replace(from, to).replace(/\s+/g, " ").trim();
  if (value.length <= CELLS.place) return value;
  const last = value.slice(value.search(/[^\s\-/]+$/)).slice(0, 9);
  return `${value.slice(0, CELLS.place - last.length - 2).replace(/[\s\-/.]+$/, "")}. ${last}`;
}

const EMPTY = { time: "", place: "", train: "", platform: "", remarks: "" };

export function boardFrame(departures, notice) {
  const rows = departures.slice(0, ROWS).map((d) => ({ ...EMPTY, time: d.time.slice(11, 16), place: placeText(d.destination), train: plain(`CERCANIAS ${d.line}`).slice(0, CELLS.train), platform: String(d.platform ?? "").slice(0, CELLS.platform) }));
  while (rows.length < ROWS) rows.push(EMPTY);
  return { rows, wide: plain(notice) };
}
