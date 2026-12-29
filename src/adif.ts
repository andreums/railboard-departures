/**
 * Panel en directo de Adif (SignalR): vías asignadas, retrasos y supresiones por estación.
 * Es el canal de sus propias pantallas, no una API publicada: se pide lo mínimo y se puede desactivar.
 */
const TTL = 30000;
const TIMEOUT = 8000;
const RS = "\x1e";

export interface AdifTrain { time: string; delay: number; platform?: string; cancelled?: boolean }
export type AdifTrains = Record<string, AdifTrain>;
/** null: no hay datos ahora. */
export type Adif = (stationId: string) => Promise<AdifTrains | null>;

interface Message {
  station_settings?: { code?: string };
  trains?: { technical_number_out?: string; departure_time?: string; delay_out?: number; platform?: string; status?: string }[];
}

/** Las salidas del panel, por número de tren sin ceros a la izquierda. */
export function parseAdif(message: Message): AdifTrains {
  const out: AdifTrains = {};
  for (const t of message.trains ?? []) {
    const number = t.technical_number_out?.replace(/^0+/, "");
    if (!number || !t.departure_time) continue;
    const platform = /^[0-9A-Z]{1,4}$/.test(t.platform ?? "") ? t.platform : undefined;
    out[number] = { time: t.departure_time, delay: Math.round(Number(t.delay_out) || 0) * 60,
      ...(platform ? { platform } : {}), ...(/cancel|suppress/i.test(t.status ?? "") ? { cancelled: true } : {}) };
  }
  return out;
}

/** Conecta, se apunta a la estación, espera su primer panel y cuelga. */
function ask(url: string, code: string, Socket: typeof WebSocket): Promise<Message> {
  return new Promise((resolve, reject) => {
    const socket = new Socket(url);
    let buffer = "", settled = false;
    const end = (error: Error | null, message?: Message) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      if (error) reject(error); else resolve(message!);
    };
    const timer = setTimeout(() => end(new Error("sin respuesta")), TIMEOUT);
    const send = (m: unknown) => socket.send(JSON.stringify(m) + RS);
    socket.onopen = () => send({ protocol: "json", version: 1 });
    socket.onerror = () => end(new Error("conexión rechazada"));
    socket.onclose = () => end(new Error("conexión cerrada"));
    socket.onmessage = (event) => {
      buffer += event.data;
      const parts = buffer.split(RS);
      buffer = parts.pop()!;
      try {
        for (const part of parts) {
          const m = JSON.parse(part) as { type?: number; target?: string; error?: string; arguments?: string[] };
          if (m.error) return end(new Error(m.error));
          if (!m.type) {
            const group = `PRO-ECM-${code}`;
            send({ type: 1, invocationId: "1", target: "JoinInfo", arguments: [group] });
            send({ type: 1, invocationId: "2", target: "GetLastMessage", arguments: [group] });
          } else if (m.type === 1 && m.target === "ReceiveMessage") return end(null, JSON.parse(m.arguments![0]) as Message);
        }
      } catch (e) {
        end(e as Error);
      }
    };
  });
}

/** Una consulta por estación cada 30 s como mucho, y solo cuando alguien la mira. */
export function liveAdif(url: string, known: (stationId: string) => boolean, Socket: typeof WebSocket = WebSocket, clock = Date.now): Adif {
  const cache = new Map<string, { at: number; value: Promise<AdifTrains | null> }>();
  return (stationId) => {
    const code = /^renfe(?:ld)?:(\d{5})$/.exec(stationId)?.[1];
    if (!url || !code || !known(stationId)) return Promise.resolve(null);
    const cached = cache.get(code);
    if (cached && clock() - cached.at <= TTL) return cached.value;
    const value = ask(url, code, Socket).then(parseAdif).catch((e: Error) => {
      console.error(`Panel de Adif ${code} no disponible: ${e.message}`);
      return null;
    });
    cache.set(code, { at: clock(), value });
    return value;
  };
}
