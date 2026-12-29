import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";
import { ALERTS_URL, ARRIVALS_URL, DB_PATH, DELAY_FEEDS, ENABLED, IMPORT_HOURS, PORT, REALTIME_URL, SOURCES } from "./config.ts";
import { openDb } from "./db.ts";
import { liveArrivals } from "./arrivals.ts";
import { liveDelays } from "./delays.ts";
import { liveAlerts } from "./alerts.ts";
import { health } from "./health.ts";
import { nextImport } from "./schedule.ts";
import { livePlatforms } from "./platforms.ts";
import { isStation, stationIndex } from "./queries.ts";

const db = openDb(DB_PATH);
/** El índice del buscador tarda unos segundos: que no los pague el primero que entre. */
const warm = () => { try { stationIndex(db); } catch (e) { console.error(`Índice de estaciones: ${(e as Error).message}`); } };
const delays = liveDelays(db, DELAY_FEEDS), alerts = liveAlerts(db, ALERTS_URL), arrivals = liveArrivals(ARRIVALS_URL, (id) => isStation(db, id));
/** Una estación cualquiera de Metrovalencia, para saber si responden sus próximos trenes. */
const probe = () => stationIndex(db).find((s) => s.id.startsWith("metrovalencia:"))?.id;
const FIXED = SOURCES.filter((s) => "fixed" in s).map((s) => s.source);
const check = () => health(db, {
  sources: ENABLED, fixed: FIXED, delays, delayed: DELAY_FEEDS.filter((f) => f.url && ENABLED.includes(f.source)).map((f) => f.source),
  ...(ARRIVALS_URL && ENABLED.includes("metrovalencia") ? { arrivals: async () => { const id = probe(); return !id || (await arrivals(id)) !== null; } } : {}),
  ...(ALERTS_URL && ENABLED.includes("renfe") ? { alerts: async () => (await alerts("renfe:65000")).ok } : {}),
});
createApp(db, livePlatforms(REALTIME_URL), delays, arrivals, alerts, check).listen(PORT, () => { console.log(`Railboard Departures en http://localhost:${PORT}`); warm(); });

// La importación va en otro proceso: no bloquea las consultas y usa su propia transacción.
if (IMPORT_HOURS > 0) {
  const cli = fileURLToPath(new URL("./import-cli.ts", import.meta.url));
  const run = () => spawn(process.execPath, [...process.execArgv, cli], { stdio: "inherit" }).on("exit", warm);
  // Al reiniciar con datos recientes no se importa: tarda más de un minuto y frena las consultas.
  setTimeout(() => { run(); setInterval(run, IMPORT_HOURS * 3600000); }, nextImport(db, ENABLED, IMPORT_HOURS, Date.now(), FIXED));
}
