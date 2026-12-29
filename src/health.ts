/** Estado del servicio, para la vigilancia: qué está fallando ahora. */
import type { DatabaseSync } from "node:sqlite";
import { addDays, civilDate } from "./time.ts";

/** Se importa cada 24 h: con dos fallos seguidos ya hay que mirarlo. */
const STALE = 50 * 3600000;
const WARN_DAYS = 2;

export interface Feeds {
  /** Operadores que deberían estar cargados. */
  sources: string[];
  /** Operadores con una dirección que apunta a una versión concreta: que caduquen se avisa, pero no es un fallo. */
  fixed?: string[];
  delays?: () => Promise<{ live: string[] }>;
  delayed?: string[];
  arrivals?: () => Promise<boolean>;
  alerts?: () => Promise<boolean>;
}

export async function health(db: DatabaseSync, feeds: Feeds, now = Date.now()) {
  const problems: string[] = [], warnings: string[] = [];
  const rows = db.prepare("SELECT s.source, v.imported_at, v.cover_end FROM sources s JOIN versions v ON v.id = s.version")
    .all() as unknown as { source: string; imported_at: string; cover_end: string }[];
  const limit = addDays(civilDate(now), WARN_DAYS);
  for (const source of feeds.sources) {
    const row = rows.find((r) => r.source === source);
    if (!row) { problems.push(`${source}: sin horarios`); continue; }
    const list = feeds.fixed?.includes(source) ? warnings : problems; // no hay nada que arreglar al momento
    if (now - Date.parse(row.imported_at) > STALE) list.push(`${source}: sin importar desde ${row.imported_at}`);
    if (row.cover_end <= limit) list.push(`${source}: los horarios acaban el ${row.cover_end}`);
  }
  if (feeds.delays) {
    const { live } = await feeds.delays();
    for (const source of feeds.delayed ?? []) if (!live.includes(source)) problems.push(`${source}: sin retrasos en tiempo real`);
  }
  if (feeds.arrivals && !(await feeds.arrivals())) problems.push("metrovalencia: no responden los próximos trenes");
  if (feeds.alerts && !(await feeds.alerts())) problems.push("renfe: no responden los avisos");
  return { ok: !problems.length, problems, warnings };
}
