/** Avisos de Renfe de una estación y el número que se pone sobre su icono. */
const TTL = 5 * 60000;
const cache = new Map();

/** Los avisos de ahora; null si no se sabe, que no es lo mismo que no haber ninguno. */
export function fetchAlerts(stationId, now = Date.now()) {
  if (!/^renfe(ld)?:/.test(stationId)) return Promise.resolve(null);
  const cached = cache.get(stationId);
  if (cached && now - cached.at < TTL) return cached.value;
  const value = fetch(`/api/stations/${encodeURIComponent(stationId)}/alerts`, { signal: AbortSignal.timeout(8000) })
    .then(async (res) => { const body = await res.json(); return res.ok && body.ok ? body.alerts : null; })
    .catch(() => null)
    .then((alerts) => { if (!alerts) cache.delete(stationId); return alerts; });
  cache.set(stationId, { at: now, value });
  return value;
}

/** El número sobre el icono de un botón o pestaña. */
export function counter(count) {
  const node = document.createElement("span");
  node.className = "count";
  node.textContent = count > 9 ? "9+" : String(count);
  return node;
}
