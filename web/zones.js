/** Huso de cada operador, por el prefijo de sus identificadores. Lo usan el servidor y el móvil. */
export const zoneOf = (id) => (String(id).startsWith("metrolisboa") ? "Europe/Lisbon" : "Europe/Madrid");
