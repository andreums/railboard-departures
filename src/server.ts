import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";
import { DB_PATH, IMPORT_HOURS, PORT, REALTIME_URL } from "./config.ts";
import { openDb } from "./db.ts";
import { livePlatforms } from "./platforms.ts";

createApp(openDb(DB_PATH), livePlatforms(REALTIME_URL)).listen(PORT, () => console.log(`Railboard en http://localhost:${PORT}`));

// La importación va en otro proceso: no bloquea las consultas y usa su propia transacción.
if (IMPORT_HOURS > 0) {
  const cli = fileURLToPath(new URL("./import-cli.ts", import.meta.url));
  const run = () => spawn(process.execPath, [...process.execArgv, cli], { stdio: "inherit" });
  run();
  setInterval(run, IMPORT_HOURS * 3600000);
}
