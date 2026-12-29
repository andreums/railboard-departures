import { t } from "./i18n.js";

/** Dónde debería estar el tren según el horario: parado en `at`, o camino de la parada `next`. */
export function progress(stops, now) {
  const when = (iso, fallback) => Date.parse(iso ?? fallback);
  // Un minuto de margen: el horario da minutos enteros y llegada y salida suelen coincidir.
  const next = stops.findIndex((s) => when(s.departure, s.arrival) + 60000 > now);
  if (next < 0) return { state: "arrived", at: stops.length - 1, next: stops.length };
  const arrival = when(stops[next].arrival, stops[next].departure);
  if (next === 0) return now >= arrival ? { state: "stopped", at: 0, next: 0 } : { state: "waiting", at: -1, next: 0 };
  return now >= arrival ? { state: "stopped", at: next, next } : { state: "moving", at: -1, next };
}

export function progressText(stops, p, clock) {
  const first = stops[0], last = stops.at(-1);
  if (p.state === "waiting") return t("Sale de {estacion} a las {hora}", { estacion: first.name, hora: clock(first.departure ?? first.arrival) });
  if (p.state === "arrived") return t("Recorrido terminado en {estacion}", { estacion: last.name });
  if (p.state === "stopped") return t("Según horario, en {estacion}", { estacion: stops[p.at].name });
  return t("Según horario, entre {desde} y {hasta}", { desde: stops[p.next - 1].name, hasta: stops[p.next].name });
}
