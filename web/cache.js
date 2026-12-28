/** Una respuesta correcta del día completo por estación y fecha civil, acotada a las más recientes. */
const PREFIX = "rb:day:";
const INDEX = "rb:days";
const MAX = 20;

function days(store) {
  try { return JSON.parse(store.getItem(INDEX) ?? "[]"); } catch { return []; }
}

export function dropDays(store) {
  for (const key of days(store)) store.removeItem(key);
  store.removeItem(INDEX);
}

export function saveDay(store, stationId, date, data, at = Date.now()) {
  const key = `${PREFIX}${stationId}:${date}`;
  const keys = [key, ...days(store).filter((k) => k !== key)];
  for (const old of keys.splice(MAX)) store.removeItem(old);
  // Si no cabe, se van borrando las consultas más antiguas.
  while (keys.length) {
    try {
      store.setItem(key, JSON.stringify({ at, data }));
      store.setItem(INDEX, JSON.stringify(keys));
      return;
    } catch {
      if (keys.length === 1) return;
      store.removeItem(keys.pop());
    }
  }
}

export function loadDay(store, stationId, date) {
  try {
    const v = JSON.parse(store.getItem(`${PREFIX}${stationId}:${date}`) ?? "null");
    return v && v.data?.date === date ? v : null;
  } catch { return null; }
}

/** Salidas desde el instante pedido. Con la lista vacía distingue «no quedan» de «fecha no publicada». */
export function fromInstant(data, fromMs) {
  // Un tren retrasado sigue en la lista hasta su hora prevista.
  const list = data.departures.filter((d) => Date.parse(d.expected ?? d.time) >= fromMs);
  const status = list.length ? "ok" : data.status === "out_of_coverage" ? "out_of_coverage" : "no_more";
  return { status, departures: list };
}
