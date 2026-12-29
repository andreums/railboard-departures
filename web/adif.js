/**
 * Panel en directo de Adif (SignalR): vías asignadas, retrasos y supresiones por estación.
 * Conecta el navegador de quien mira, como en las pantallas de Adif. Es su canal interno, no una API
 * publicada: se pide lo mínimo y con `ADIF_URL` vacía se desactiva.
 */
export const ADIF_URL = "wss://info.adif.es/InfoStation";
/** Cada respuesta trae todos los trenes de la estación (cientos de KB): no se pide más a menudo. */
const TTL = 60000;
const TIMEOUT = 8000;
const RS = "\x1e";
const cache = new Map();

/** Productos de Adif que no son líneas, con los colores de la app (src/line-colors.ts). */
const PRODUCTS = { AVE: ["AVE", "#6E1F7A"], EUROMED: ["AVE Euromed", "#6E1F7A"], AVLO: ["AVLO", "#B0006D"], AVANT: ["AVANT", "#D9730D"],
  ICITY: ["Intercity", "#2F5D8C"], REG: ["Regional", "#830065"], OUIGO: ["OUIGO", "#E2007A"], IRYO: ["IRYO", "#C4122F"], ALVIA: ["Alvia", "#6E1F7A"] };

/** «C04CERMAD» → C4, «C4BCERMAD» → C4b; los de larga distancia, por su nombre. */
function lineOf(product = "") {
  const m = /^([CRT])(\d[\dA-Z])(?:CER|ROD|CIV)/.exec(product);
  if (m) return [`${m[1]}${m[2].replace(/^0/, "").toLowerCase()}`];
  return PRODUCTS[product] ?? [product || "Tren"];
}

/** Las salidas del panel, por número de tren sin ceros a la izquierda. */
export function parseAdif(message) {
  const out = {};
  const name = (stop) => message.stations?.[String(stop?.code ?? "").replace(/^0+/, "")]?.name?.[0];
  /** Paradas a partir de esta estación, con su código como el de los horarios (5 cifras) y la llegada. */
  const routeOf = (t, to) => {
    const list = (t.journey_stops_destination ?? []).map((s) => ({ name: name(s), code: String(s.code ?? "").padStart(5, "0"), ...(s.arrival_time ? { time: s.arrival_time } : {}) })).filter((s) => s.name);
    return list.at(-1)?.name === to ? list : [...list, { name: to, code: String(t.destinations[0].code).padStart(5, "0") }];
  };
  for (const t of message.trains ?? []) {
    const number = t.technical_number_out?.replace(/^0+/, "");
    if (!number || !t.departure_time) continue;
    // Con destino y sin acabar aquí, el tren se puede enseñar aunque no esté en nuestro horario.
    const to = t.class_stop === "destination" ? undefined : name(t.destinations?.[0]);
    const [line, color] = lineOf(t.commercial_id?.[0]?.product);
    out[number] = { time: t.departure_time, delay: Math.round(Number(t.delay_out) || 0) * 60,
      ...(/^[0-9A-Z]{1,4}$/.test(t.platform ?? "") ? { platform: t.platform } : {}),
      // «scheduled»: aún no circula, así que un retraso cero no quiere decir que vaya en hora.
      ...(t.status === "running" ? { running: true } : {}),
      ...(/cancel|suppress/i.test(t.status ?? "") ? { cancelled: true } : {}),
      ...(to ? { to, line, ...(color ? { color } : {}), stops: (t.journey_stops_destination ?? []).map(name).filter((s) => s && s !== to), route: routeOf(t, to) } : {}) };
  }
  return out;
}

/** Conecta, se apunta a la estación, espera su primer panel y cuelga. */
function ask(code, Socket) {
  return new Promise((resolve, reject) => {
    const socket = new Socket(ADIF_URL);
    let buffer = "", settled = false;
    const end = (error, message) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      if (error) reject(error); else resolve(message);
    };
    const timer = setTimeout(() => end(new Error("sin respuesta")), TIMEOUT);
    const send = (m) => socket.send(JSON.stringify(m) + RS);
    socket.onopen = () => send({ protocol: "json", version: 1 });
    socket.onerror = () => end(new Error("conexión rechazada"));
    socket.onclose = () => end(new Error("conexión cerrada"));
    socket.onmessage = (event) => {
      buffer += event.data;
      const parts = buffer.split(RS);
      buffer = parts.pop();
      try {
        for (const part of parts) {
          const m = JSON.parse(part);
          if (m.error) return end(new Error(m.error));
          if (!m.type) {
            const group = `PRO-ECM-${code}`;
            send({ type: 1, invocationId: "1", target: "JoinInfo", arguments: [group] });
            send({ type: 1, invocationId: "2", target: "GetLastMessage", arguments: [group] });
          } else if (m.type === 1 && m.target === "ReceiveMessage") return end(null, JSON.parse(m.arguments[0]));
        }
      } catch (e) {
        end(e);
      }
    };
  });
}

/** El panel de esta estación, por número de tren; null si no lo hay ahora. */
export function fetchStation(stationId, Socket = globalThis.WebSocket, now = Date.now()) {
  const code = /^renfe(?:ld)?:(\d{5})$/.exec(stationId)?.[1];
  if (!ADIF_URL || !code) return Promise.resolve(null);
  const cached = cache.get(code);
  if (cached && now - cached.at < TTL) return cached.value;
  const value = ask(code, Socket).then(parseAdif).catch(() => null);
  cache.set(code, { at: now, value });
  return value;
}
