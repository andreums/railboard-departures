/** Próximos trenes de Metrovalencia en tiempo real, de la consulta que usa su propia web. No es una API publicada. */
import { toIso } from "./time.ts";

const TTL = 30000;

export interface Arrival { line: string; destination: string; time: string }
/** null: no hay tiempo real ahora, que no es lo mismo que no haber trenes. */
export type Arrivals = (stationId: string) => Promise<Arrival[] | null>;

const entity = (s: string) => s.replace(/&#0?39;|&#8217;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();

/** Cada tren trae línea, destino y la espera en «min», con las horas aparte si pasa de una. */
export function parseArrivals(html: string, now: number): Arrival[] {
  return html.split("item--proximos").slice(1).flatMap((item) => {
    const line = /alt="L[ií]nea\s+(\w{1,3})"/.exec(item)?.[1];
    const destination = /class="nombre-estacion">([^<]+)</.exec(item)?.[1];
    const waits = [...item.matchAll(/class="minutos[^"]*">\s*(\d{1,3})\s*(h|min)\s*</g)];
    if (!line || !destination || !waits.length) return [];
    const minutes = waits.reduce((sum, [, n, unit]) => sum + Number(n) * (unit === "h" ? 60 : 1), 0);
    return [{ line, destination: entity(destination), time: toIso(now + minutes * 60000) }];
  }).sort((a, b) => a.time.localeCompare(b.time));
}

/**
 * Una consulta por estación cada 30 s como mucho, y solo cuando alguien la mira.
 * `known` evita que se pidan a FGV identificadores inventados. Si algo falla, no hay tiempo real.
 */
export function liveArrivals(url: string, known: (stationId: string) => boolean, fetcher: typeof fetch = fetch, clock = Date.now): Arrivals {
  const cache = new Map<string, { at: number; value: Promise<Arrival[] | null> }>();
  return (stationId) => {
    const id = /^metrovalencia:(\d{1,4})$/.exec(stationId)?.[1];
    if (!url) return Promise.resolve(null);
    if (!id || !known(stationId)) return Promise.resolve([]);
    const cached = cache.get(id);
    if (cached && clock() - cached.at <= TTL) return cached.value;
    const value = (async () => {
      try {
        const res = await fetcher(url, { method: "POST", signal: AbortSignal.timeout(5000),
          body: new URLSearchParams({ action: "formularios_ajax", data: `action=info-estacion&id=${id}` }) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return parseArrivals(((await res.json()) as { html?: string }).html ?? "", clock());
      } catch (e) {
        console.error(`Tiempo real de Metrovalencia no disponible: ${(e as Error).message}`);
        return null;
      }
    })();
    cache.set(id, { at: clock(), value });
    return value;
  };
}
