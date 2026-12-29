import { readFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import { gzipSync } from "node:zlib";
import { departures, hasData, loadedSources, searchStations, stationIndex, tripDetail, updatedDates } from "./queries.ts";
import { isDate } from "./time.ts";
import { rateLimit } from "./limit.ts";
import type { Platforms } from "./platforms.ts";
import type { Delays } from "./delays.ts";
import type { Arrivals } from "./arrivals.ts";
import type { Alerts } from "./alerts.ts";

const WEB = new URL("../web/", import.meta.url);
const FILES: Record<string, string> = {
  "index.html": "text/html; charset=utf-8", "app.js": "text/javascript; charset=utf-8", "cache.js": "text/javascript; charset=utf-8",
  "styles.css": "text/css; charset=utf-8", "badges.js": "text/javascript; charset=utf-8", "panel.js": "text/javascript; charset=utf-8",
  "platforms.js": "text/javascript; charset=utf-8", "tft.js": "text/javascript; charset=utf-8", "rows.js": "text/javascript; charset=utf-8", "icons.js": "text/javascript; charset=utf-8", "search.js": "text/javascript; charset=utf-8", "zones.js": "text/javascript; charset=utf-8", "live.js": "text/javascript; charset=utf-8", "alerts.js": "text/javascript; charset=utf-8", "i18n.js": "text/javascript; charset=utf-8", "operators.js": "text/javascript; charset=utf-8", "splash.js": "text/javascript; charset=utf-8", "splash.webp": "image/webp", "adif.js": "text/javascript; charset=utf-8", "status.js": "text/javascript; charset=utf-8", "install.js": "text/javascript; charset=utf-8",
  ...Object.fromEntries(["board", "def", "drum", "geometry", "render", "svg", "ticker", "words"].map((n) => [`solari/${n}.js`, "text/javascript; charset=utf-8"])), "timeline.js": "text/javascript; charset=utf-8", "sw.js": "text/javascript; charset=utf-8",
  "manifest.webmanifest": "application/manifest+json", "icon-192.png": "image/png", "icon-512.png": "image/png",
};

function json(res: ServerResponse, status: number, body: unknown) {
  const text = JSON.stringify(body);
  // El índice de estaciones pesa casi 1 MB sin comprimir.
  const gzip = text.length > 4096 && /\bgzip\b/.test(String(res.req.headers["accept-encoding"] ?? ""));
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "accept-encoding",
    ...(gzip ? { "content-encoding": "gzip" } : {}) });
  res.end(gzip ? gzipSync(text) : text);
}

export function createApp(db: DatabaseSync, platforms: Platforms = async () => ({}), delays: Delays = async () => ({ trips: {}, live: [] }), arrivals: Arrivals = async () => null,
  alerts: Alerts = async () => ({ alerts: [], ok: false }), health: () => Promise<{ ok: boolean; problems: string[] }> = async () => ({ ok: true, problems: [] })) {
  // Una pantalla pide unas diez cosas y el panel refresca cada 20 s: de sobra para varios móviles tras la misma IP.
  const allowed = rateLimit(240);
  return createServer(async (req, res) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "method_not_allowed" });
      const url = new URL(req.url ?? "/", "http://local");
      const path = url.pathname;
      if (path.startsWith("/api/")) {
        // Antes que nada: sin datos también tiene que contestar.
        if (path === "/api/health") { const state = await health(); return json(res, state.ok ? 200 : 503, state); }
        // El puerto solo lo alcanza el proxy, que añade la IP real al final de X-Forwarded-For.
        const client = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "").split(",").at(-1)!.trim();
        if (!allowed(client)) { res.setHeader("retry-after", "60"); return json(res, 429, { error: "too_many_requests" }); }
        if (!hasData(db)) return json(res, 503, { error: "no_data" });
        if (path === "/api/sources") return json(res, 200, { sources: loadedSources(db), updated: updatedDates(db) });
        if (path === "/api/delays") return json(res, 200, await delays());
        if (path === "/api/index") return json(res, 200, { stations: stationIndex(db) });
        if (path === "/api/stations") return json(res, 200, searchStations(db, (url.searchParams.get("q") ?? "").slice(0, 80)));
        let m = /^\/api\/stations\/([^/]+)\/departures$/.exec(path);
        if (m) {
          const raw = url.searchParams.get("from");
          // Exige offset explícito. Un «+» sin codificar llega como espacio.
          const from = raw === null ? Date.now() : /(Z|[+-]\d\d:\d\d)$/.test(raw.replace(" ", "+")) ? Date.parse(raw.replace(" ", "+")) : NaN;
          const limit = Number(url.searchParams.get("limit") ?? 50);
          if (Number.isNaN(from) || !Number.isInteger(limit) || limit < 1 || limit > 2000) return json(res, 400, { error: "bad_request" });
          const out = departures(db, decodeURIComponent(m[1]), from, limit);
          return out ? json(res, 200, out) : json(res, 404, { error: "station_not_found" });
        }
        m = /^\/api\/stations\/([^/]+)\/platforms$/.exec(path);
        if (m) return json(res, 200, { platforms: await platforms(decodeURIComponent(m[1])) });
        m = /^\/api\/stations\/([^/]+)\/arrivals$/.exec(path);
        if (m) {
          const found = await arrivals(decodeURIComponent(m[1]));
          return json(res, 200, { arrivals: found ?? [], ok: found !== null });
        }
        m = /^\/api\/stations\/([^/]+)\/alerts$/.exec(path);
        if (m) return json(res, 200, await alerts(decodeURIComponent(m[1])));
        m = /^\/api\/trips\/([^/]+)$/.exec(path);
        if (m) {
          const date = url.searchParams.get("serviceDate") ?? "";
          if (!isDate(date)) return json(res, 400, { error: "bad_request" });
          const out = tripDetail(db, decodeURIComponent(m[1]), date);
          return out ? json(res, 200, out) : json(res, 404, { error: "trip_not_found" });
        }
        return json(res, 404, { error: "not_found" });
      }
      // Las rutas de la aplicación (/estacion/…, /tren/…) devuelven la misma página.
      const name = path.slice(1);
      const file = Object.hasOwn(FILES, name) ? name : /\.[a-z0-9]+$/i.test(name) ? null : "index.html";
      if (!file) return json(res, 404, { error: "not_found" });
      const body = await readFile(new URL(file, WEB));
      res.writeHead(200, { "content-type": FILES[file], "cache-control": "no-cache" });
      res.end(body);
    } catch (e) {
      if (e instanceof URIError) return json(res, 400, { error: "bad_request" });
      console.error(e);
      json(res, 500, { error: "internal" });
    }
  });
}
