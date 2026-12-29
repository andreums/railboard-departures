/** Qué tiempo real tiene cada operador y cómo está ahora: siempre dicho con icono y palabras. */
import { icon } from "./icons.js";

export const feedKind = (id) => (/^renfe(ld)?:/.test(id) ? "delays" : id.startsWith("metrovalencia:") ? "arrivals" : null);

const MODE = { metrobilbao: "metro", metrolisboa: "metro", metrovalencia: "metro", metroligero: "tram", tramalacant: "tram" };
export const modeIcon = (id) => ({ metro: "train-front-tunnel", tram: "tram-front" })[MODE[id.split(":")[0]]] ?? "train-front";

const TEXT = {
  wait: ["radio", "Tiempo real", "consultando…"],
  delays: ["radio", "En tiempo real", "retrasos y supresiones"],
  arrivals: ["radio", "En tiempo real", "próximos trenes"],
  adif: ["radio", "En tiempo real", "vías y retrasos de Adif"],
  quiet: ["radio", "En tiempo real", "ningún tren en directo ahora"],
  down: ["wifi-off", "Sin tiempo real ahora", "la fuente no responde"],
  saved: ["wifi-off", "Sin conexión", "datos guardados"],
  later: ["calendar", "Horario programado", "el tiempo real es solo para «Ahora»"],
  none: ["calendar", "Solo horario programado", "sin datos en tiempo real"],
  unknown: ["calendar", "Horario programado", "sin datos en directo de este tren"],
};
const TONE = { adif: "on", delays: "on", arrivals: "on", quiet: "on", down: "off", saved: "off" };

/** `data` es lo que devolvió la fuente: undefined mientras se consulta y null si ha fallado. */
export function feedState(kind, data, { saved = false, later = false, adif = null } = {}) {
  if (saved) return "saved";
  if (!kind) return "none";
  if (later) return "later";
  if (adif) return "adif";
  if (data === undefined) return "wait";
  if (data === null) return "down";
  return kind === "arrivals" && !data.length ? "quiet" : kind;
}

export function feedBadge(state, at = "") {
  const [name, title, detail] = TEXT[state];
  const node = document.createElement("p"), strong = document.createElement("strong"), small = document.createElement("span");
  node.className = `feed ${TONE[state] ?? ""}`;
  node.setAttribute("role", "status");
  strong.textContent = title;
  small.textContent = at && TONE[state] === "on" ? `${detail} · ${at}` : detail;
  node.append(icon(name), strong, small);
  return node;
}
