/** Lee un GTFS desde un directorio o un .zip, fila a fila. */
import { closeSync, createReadStream, existsSync, openSync, readSync, statSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type { Readable } from "node:stream";
import { createInflateRaw } from "node:zlib";

export type Row = Record<string, string>;
export interface Feed { has(name: string): boolean; rows(name: string): AsyncGenerator<Row>; updated: string | null }

function read(path: string, position: number, length: number): Buffer {
  const fd = openSync(path, "r");
  try {
    const b = Buffer.alloc(length);
    readSync(fd, b, 0, length, position);
    return b;
  } finally {
    closeSync(fd);
  }
}

function zipEntries(path: string) {
  const size = statSync(path).size;
  const tail = read(path, Math.max(0, size - 65557), Math.min(size, 65557));
  const end = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error("El fichero no es un zip");
  const count = tail.readUInt16LE(end + 10), length = tail.readUInt32LE(end + 12), start = tail.readUInt32LE(end + 16);
  const dir = read(path, start, length);
  const entries = new Map<string, { method: number; packed: number; offset: number; date: string }>();
  for (let i = 0, p = 0; i < count; i++) {
    const nameLen = dir.readUInt16LE(p + 28), d = dir.readUInt16LE(p + 14);
    const date = `${1980 + (d >> 9)}-${String((d >> 5) & 15).padStart(2, "0")}-${String(d & 31).padStart(2, "0")}`;
    entries.set(dir.toString("utf8", p + 46, p + 46 + nameLen), {
      method: dir.readUInt16LE(p + 10), packed: dir.readUInt32LE(p + 20), offset: dir.readUInt32LE(p + 42), date,
    });
    p += 46 + nameLen + dir.readUInt16LE(p + 30) + dir.readUInt16LE(p + 32);
  }
  return entries;
}

function splitCsv(line: string): string[] {
  if (!line.includes('"')) return line.split(",").map((s) => s.trim());
  const out: string[] = [];
  let field = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (line[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { out.push(field.trim()); field = ""; }
    else field += c;
  }
  out.push(field.trim());
  return out;
}

async function* parse(input: Readable): AsyncGenerator<Row> {
  let header: string[] | null = null, pending = "";
  for await (const chunk of createInterface({ input, crlfDelay: Infinity })) {
    const line = pending ? `${pending}\n${chunk}` : chunk;
    if ((line.split('"').length - 1) % 2) { pending = line; continue; } // salto de línea entre comillas
    pending = "";
    if (!line.trim()) continue;
    const cells = splitCsv(header ? line : line.replace(/^\uFEFF/, ""));
    if (!header) { header = cells; continue; }
    yield Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""]));
  }
  if (pending) throw new Error("CSV incompleto: comillas sin cerrar");
}

export function openFeed(path: string): Feed {
  if (statSync(path).isDirectory()) {
    return {
      updated: null,
      has: (n) => existsSync(join(path, n)),
      rows: (n) => parse(createReadStream(join(path, n))),
    };
  }
  const entries = zipEntries(path);
  return {
    /** La fecha más reciente de los ficheros del zip: cuándo se generó la información. */
    updated: [...entries.values()].map((e) => e.date).sort().at(-1) ?? null,
    has: (n) => entries.has(n),
    rows(n) {
      const e = entries.get(n);
      if (!e) throw new Error(`Falta ${n}`);
      const h = read(path, e.offset, 30);
      const start = e.offset + 30 + h.readUInt16LE(26) + h.readUInt16LE(28);
      const raw = createReadStream(path, { start, end: start + e.packed - 1 });
      if (e.method === 0) return parse(raw);
      const inflate = createInflateRaw();
      raw.on("error", (err) => inflate.destroy(err));
      return parse(raw.pipe(inflate));
    },
  };
}
