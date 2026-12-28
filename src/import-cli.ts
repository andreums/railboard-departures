/** npm run import -- [operador] [ruta.zip | directorio | URL]. Sin argumentos, todos los activados. */
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DB_PATH, ENABLED, SOURCES } from "./config.ts";
import { openDb } from "./db.ts";
import { importFeed } from "./import.ts";

const args = process.argv.slice(2);
const named = SOURCES.find((s) => s.source === args[0]);
if (named) args.shift();
const targets = named ? [named] : args.length ? [SOURCES[0]] : SOURCES.filter((s) => ENABLED.includes(s.source));
const db = openDb(DB_PATH);

// Uno detrás de otro: si uno falla, los demás se importan igual.
for (const { source, operator, url } of targets) {
  const from = args[0] ?? url;
  let path = from, tmp: string | null = null;
  try {
    if (/^https?:\/\//.test(from)) {
      const res = await fetch(from, { signal: AbortSignal.timeout(300000) });
      if (!res.ok) throw new Error(`Descarga fallida: HTTP ${res.status}`);
      tmp = await mkdtemp(join(tmpdir(), "railboard-"));
      path = join(tmp, "gtfs.zip");
      await writeFile(path, Buffer.from(await res.arrayBuffer()));
    }
    const r = await importFeed(db, path, { source, operator });
    console.log(`${operator}: versión ${r.version} activa. Cobertura ${r.coverage.start} a ${r.coverage.end}.`);
  } catch (e) {
    console.error(`${operator}: importación fallida; se conserva la versión anterior. ${(e as Error).message}`);
    process.exitCode = 1;
  } finally {
    if (tmp) await rm(tmp, { recursive: true, force: true });
  }
}
