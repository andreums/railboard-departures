import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";
import { ADIF_URL, ARRIVALS_URL, DB_PATH, DELAY_FEEDS, IMPORT_HOURS, PORT, REALTIME_URL } from "./config.ts";
import { openDb } from "./db.ts";
import { liveAdif } from "./adif.ts";
import { liveArrivals } from "./arrivals.ts";
import { liveDelays } from "./delays.ts";
import { livePlatforms } from "./platforms.ts";
import { isStation, stationIndex } from "./queries.ts";

const db = openDb(DB_PATH);
/** El índice del buscador tarda unos segundos: que no los pague el primero que entre. */
const warm = () => { try { stationIndex(db); } catch (e) { console.error(`Índice de estaciones: ${(e as Error).message}`); } };
createApp(db, livePlatforms(REALTIME_URL), liveDelays(db, DELAY_FEEDS), liveArrivals(ARRIVALS_URL, (id) => isStation(db, id)), liveAdif(ADIF_URL, (id) => isStation(db, id))).listen(PORT, () => { console.log(`Railboard en http://localhost:${PORT}`); warm(); });

// La importación va en otro proceso: no bloquea las consultas y usa su propia transacción.
if (IMPORT_HOURS > 0) {
  const cli = fileURLToPath(new URL("./import-cli.ts", import.meta.url));
  const run = () => spawn(process.execPath, [...process.execArgv, cli], { stdio: "inherit" }).on("exit", warm);
  run();
  setInterval(run, IMPORT_HOURS * 3600000);
}
