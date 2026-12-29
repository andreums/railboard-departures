import type { DatabaseSync } from "node:sqlite";

/**
 * Milisegundos hasta que toca importar: ya, si falta algún operador o los datos de alguno son viejos.
 * Los de dirección fija caducan y no se pueden renovar: su antigüedad no cuenta.
 */
export function nextImport(db: DatabaseSync, sources: string[], hours: number, now = Date.now(), fixed: string[] = []): number {
  const rows = db.prepare("SELECT s.source, v.imported_at FROM sources s JOIN versions v ON v.id = s.version")
    .all() as unknown as { source: string; imported_at: string }[];
  const waits = sources.map((source) => {
    const at = Date.parse(rows.find((r) => r.source === source)?.imported_at ?? "");
    if (Number.isNaN(at)) return 0;
    return fixed.includes(source) ? hours * 3600000 : at + hours * 3600000 - now;
  });
  return Math.max(0, Math.min(hours * 3600000, ...waits));
}
