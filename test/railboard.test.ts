import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app.ts";
import { rateLimit } from "../src/limit.ts";
import { openDb } from "../src/db.ts";
import { importFeed } from "../src/import.ts";
import { departures, searchStations, tripDetail } from "../src/queries.ts";
import { serviceOrigin, toIso } from "../src/time.ts";
import { badgeSvg, inkOn } from "../web/badges.js";
import { fromInstant, loadDay, saveDay } from "../web/cache.js";
import { livePlatforms, parsePlatforms } from "../src/platforms.ts";
import { progress, progressText } from "../web/timeline.js";
import { eta, trainNumber } from "../web/rows.js";
import { solariFrame, solariPlace, solariRows } from "../web/solari/board.js";
import { goingTo, nearest, search } from "../web/search.js";
import { stationIndex } from "../src/queries.ts";
import { liveArrivals, parseArrivals } from "../src/arrivals.ts";
import { mergeArrivals } from "../web/live.js";
import { liveDelays, parseDelays } from "../src/delays.ts";
import { fetchStation, parseAdif } from "../web/adif.js";
import { adifOnly, withStation } from "../web/live.js";
import { feedKind, feedState } from "../web/status.js";
import { withDelays } from "../web/live.js";
import { platformOf } from "../web/platforms.js";
import { lineColor, NEUTRAL } from "../src/line-colors.ts";

import { liveAlerts, parseAlerts } from "../src/alerts.ts";
import { health } from "../src/health.ts";
import { nextImport } from "../src/schedule.ts";

import { DICTIONARIES, LANGS, longDate, setLang, t } from "../web/i18n.js";

import { SOURCES } from "../src/config.ts";
import { OPERATORS } from "../web/operators.js";

const FIXTURE = fileURLToPath(new URL("./fixtures/gtfs", import.meta.url));
const NOW = Date.parse("2026-12-28T10:00:00+01:00");
const OPTS = { source: "renfe", operator: "Renfe Cercanías", now: NOW };
const dir = mkdtempSync(join(tmpdir(), "rb-test-"));
const path = join(dir, "t.db");
const writer = openDb(path), db = openDb(path);
before(() => importFeed(writer, FIXTURE, OPTS));

const at = (s: string) => Date.parse(s);
const times = (from: string) => departures(db, "renfe:VAL", at(from), 50)!.departures.map((d) => `${d.time.slice(11, 16)} ${d.destination}`);

test("la importación deja hecho el índice de estaciones", () => {
  assert.equal((db.prepare("SELECT count(*) AS n FROM station_index i JOIN sources s ON s.version = i.version").get() as { n: number }).n, 1);
});

test("busca sin tildes y por palabras sueltas", () => {
  assert.deepEqual(searchStations(db, "Valencia Nord"), [{ id: "renfe:VAL", name: "València-Estació del Nord", operator: "Renfe Cercanías" }]);
  assert.equal(searchStations(db, "bunol")[0].name, "Buñol");
  assert.deepEqual(searchStations(db, "  "), []);
});

test("calendario base: día laborable, ordenado y con la vía del andén", () => {
  assert.deepEqual(times("2026-12-28T00:00:00+01:00"), ["08:00 Buñol"]);
  const d = departures(db, "renfe:VAL", at("2026-12-28T00:00:00+01:00"), 50)!.departures[0];
  assert.equal(d.platform, "1");
  assert.equal(d.stopSequence, 1);
});

test("excepciones que quitan y añaden servicio; 25:10 es la 01:10 del día siguiente", () => {
  // El 29 no circula LAB, pero la noche del 28 llega a las 01:10 del 29.
  assert.deepEqual(times("2026-12-29T00:00:00+01:00"), ["01:10 Buñol"]);
  assert.deepEqual(times("2026-12-30T00:00:00+01:00"), ["08:00 Buñol", "09:00 Buñol"]);
  assert.deepEqual(times("2027-01-02T00:00:00+01:00"), ["01:10 Buñol", "08:00 Buñol"]);
  const night = departures(db, "renfe:VAL", at("2026-12-29T00:00:00+01:00"), 50)!.departures[0];
  assert.equal(night.serviceDate, "2026-12-28");
});

test("días de cambio de hora", () => {
  assert.equal(toIso(serviceOrigin("2027-03-28") + 8 * 3600000), "2027-03-28T08:00:00+02:00");
  assert.equal(toIso(serviceOrigin("2027-03-28")), "2027-03-27T23:00:00+01:00");
});

test("la última parada no es una salida y el destino sale de ella, no del rótulo CIVIS", () => {
  assert.equal(tripDetail(db, "renfe:T1", "2026-12-28")!.destination, "Buñol");
  assert.deepEqual(times("2026-12-28T00:00:00+01:00").length, 1);
  const bunol = departures(db, "renfe:BUN", at("2026-12-28T00:00:00+01:00"), 50)!.departures;
  assert.deepEqual(bunol.map((d) => d.destination), ["València-Estació del Nord"]);
});

test("distingue sin más salidas de fecha no publicada, e indica recortes", () => {
  assert.equal(departures(db, "renfe:VAL", at("2026-12-28T20:00:00+01:00"), 50)!.status, "no_more");
  assert.equal(departures(db, "renfe:VAL", at("2027-06-01T00:00:00+02:00"), 50)!.status, "out_of_coverage");
  assert.equal(departures(db, "renfe:VAL", at("2026-12-30T00:00:00+01:00"), 1)!.truncated, true);
  assert.equal(departures(db, "renfe:NOEXISTE", NOW, 5), null);
});

test("ficha del servicio fechado", () => {
  const t = tripDetail(db, "renfe:T1", "2026-12-28")!;
  assert.deepEqual(t.stops.map((s) => s.name), ["València-Estació del Nord", "Xirivella-Alqueries", "Buñol"]);
  assert.equal(t.stops[1].departure, "2026-12-28T08:11:00+01:00");
  assert.equal(tripDetail(db, "renfe:T1", "2026-12-29"), null);
});

test("una importación fallida conserva la versión anterior", async () => {
  const before = departures(db, "renfe:VAL", NOW, 50)!.coverage;
  const broken = join(dir, "broken");
  cpSync(FIXTURE, broken, { recursive: true });
  appendFileSync(join(broken, "stop_times.txt"), "T1,10:00:00,10:00:00,FANTASMA,4,\n");
  await assert.rejects(importFeed(writer, broken, OPTS), /parada inexistente/);
  writeFileSync(join(broken, "stops.txt"), "stop_id,stop_name\n");
  await assert.rejects(importFeed(writer, broken, OPTS));
  await assert.rejects(importFeed(writer, FIXTURE, { ...OPTS, now: at("2028-01-01T00:00:00Z") }), /caducó/);
  assert.deepEqual(departures(db, "renfe:VAL", NOW, 50)!.coverage, before);
});

test("importa desde un zip y sustituye la versión", async () => {
  const zip = join(dir, "feed.zip");
  execFileSync("zip", ["-q", zip, ...readdirSync(FIXTURE)], { cwd: FIXTURE });
  const r = await importFeed(writer, zip, OPTS);
  assert.ok(r.version > 1);
  assert.equal((db.prepare("SELECT count(DISTINCT version) AS n FROM stops").get() as { n: number }).n, 1);
  assert.deepEqual(times("2026-12-28T00:00:00+01:00"), ["08:00 Buñol"]);
});

test("caché: compatible, ausente y de otro día", () => {
  const map = new Map<string, string>();
  const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
  const data = departures(db, "renfe:VAL", at("2026-12-30T00:00:00+01:00"), 2000)!;
  saveDay(store, "renfe:VAL", "2026-12-30", data, 1);
  const saved = loadDay(store, "renfe:VAL", "2026-12-30")!;
  assert.equal(fromInstant(saved.data, at("2026-12-30T08:30:00+01:00")).departures.length, 1);
  assert.equal(fromInstant(saved.data, at("2026-12-30T12:00:00+01:00")).status, "no_more");
  assert.equal(loadDay(store, "renfe:VAL", "2026-12-31"), null);
  assert.equal(loadDay(store, "renfe:BUN", "2026-12-30"), null);
  for (let i = 0; i < 30; i++) saveDay(store, `renfe:${i}`, "2026-12-30", data);
  assert.equal([...map.keys()].filter((k) => k.startsWith("rb:day:")).length, 20);
});

test("caché llena: descarta lo más antiguo en vez de dejar de guardar", () => {
  const map = new Map<string, string>();
  const store = { getItem: (k: string) => map.get(k) ?? null, removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => { if (k.startsWith("rb:day:") && !map.has(k) && [...map.keys()].filter((x) => x.startsWith("rb:day:")).length >= 2) throw new Error("quota"); map.set(k, v); } };
  for (const s of ["a", "b", "c"]) saveDay(store, s, "2026-12-30", { date: "2026-12-30", departures: [] });
  assert.ok(loadDay(store, "c", "2026-12-30"));
  assert.equal(loadDay(store, "a", "2026-12-30"), null);
});

test("color por núcleo y línea, con texto legible", () => {
  assert.equal(lineColor("40T0008C3", "C3"), "#7A2780");
  assert.equal(lineColor("10T0001C3", "C3"), "#952585");
  assert.equal(lineColor("10T0001C4", "C-4a"), "#2C2A86");
  assert.equal(lineColor("99T0001Z9", "Z9"), NEUTRAL);
  assert.equal(inkOn("#FECB00"), "#111111");
  assert.equal(inkOn("#7A2780"), "#ffffff");
  assert.match(badgeSvg("C4a", "#2C2A86"), />4a<\/text>/);
  assert.match(badgeSvg("<x>", "rojo"), /&lt;x&gt;/);
});

test("los módulos de web se sirven y están en la carcasa del service worker", async () => {
  const sw = readFileSync(new URL("../web/sw.js", import.meta.url), "utf8");
  const names = readdirSync(new URL("../web", import.meta.url)).filter((f) => f.endsWith(".js") && f !== "sw.js");
  for (const n of names) {
    assert.equal((await fetch(`${base}/${n}`)).status, 200, n);
    assert.ok(sw.includes(`"/${n}"`), `${n} falta en SHELL`);
  }
});

test("vías en tiempo real: por parada y viaje, y solo si el dato es reciente", async () => {
  const now = at("2026-12-28T10:00:00+01:00"), ts = String(now / 1000);
  const v = (tripId: string, label: string, timestamp = ts) => ({ vehicle: { trip: { tripId }, stopId: "VAL", timestamp, vehicle: { label } } });
  const feed = { entity: [v("T1", "C3-1-PLATF.(4B)"), v("T3", "C3-2"), v("VIEJO", "C3-3-PLATF.(1)", String(now / 1000 - 600))] };
  assert.deepEqual(parsePlatforms(feed, now).get("VAL"), { "renfe:T1": "4B" });
  let calls = 0;
  const live = livePlatforms("x", (async () => { calls++; return new Response(JSON.stringify(feed)); }) as typeof fetch, () => now);
  assert.deepEqual(await Promise.all([live("renfe:VAL"), live("renfe:BUN")]), [{ "renfe:T1": "4B" }, {}]);
  assert.equal(calls, 1);
  assert.deepEqual(await livePlatforms("x", (async () => { throw new Error("caída"); }) as typeof fetch)("renfe:VAL"), {});
  assert.equal(platformOf({ "renfe:T1": "4" }, { tripId: "renfe:T1", time: "2026-12-28T10:20:00+01:00" }, now), "4");
  assert.equal(platformOf({ "renfe:T1": "4" }, { tripId: "renfe:T1", time: "2026-12-29T10:00:00+01:00" }, now), null);
});

test("línea de tiempo: dónde está el tren según el horario", () => {
  const s = (name: string, hm: string) => ({ name, arrival: `2026-12-28T${hm}:00+01:00`, departure: `2026-12-28T${hm}:00+01:00` });
  const stops = [s("A", "10:00"), s("B", "10:10"), s("C", "10:20")];
  const state = (hm: string) => progress(stops, at(`2026-12-28T${hm}:00+01:00`));
  assert.deepEqual(state("09:50"), { state: "waiting", at: -1, next: 0 });
  assert.deepEqual(state("10:05"), { state: "moving", at: -1, next: 1 });
  assert.deepEqual(state("10:10"), { state: "stopped", at: 1, next: 1 });
  assert.deepEqual(state("10:30"), { state: "arrived", at: 2, next: 3 });
  assert.equal(progressText(stops, state("10:05"), () => ""), "Según horario, entre A y B");
});

test("fila de tren: número y cuenta atrás", () => {
  assert.equal(trainNumber("renfe:4061L24277C1"), "24277");
  assert.equal(trainNumber("renfe:T1"), "");
  const now = at("2026-12-28T10:00:00+01:00");
  assert.equal(eta("2026-12-28T10:03:00+01:00", now), "3 min");
  assert.equal(eta("2026-12-28T10:00:00+01:00", now), "1 min");
  assert.match(eta("2026-12-28T10:30:00+01:00", now), /^\d\d:\d\d$/);
});

test("varios operadores: conviven, cada uno con sus colores", async () => {
  const feed = join(dir, "fgc");
  cpSync(FIXTURE, feed, { recursive: true });
  writeFileSync(join(feed, "routes.txt"), "route_id,route_short_name,route_color\nR3,S1,E2001A\n");
  const both = openDb(join(dir, "multi.db"));
  await importFeed(both, FIXTURE, OPTS);
  await importFeed(both, feed, { source: "fgc", operator: "FGC", now: NOW });
  const found = searchStations(both, "nord").map((s) => s.operator).sort();
  assert.deepEqual(found, ["FGC", "Renfe Cercanías"]);
  const id = searchStations(both, "nord").find((s) => s.operator === "FGC")!.id;
  const first = departures(both, id, at("2026-12-28T00:00:00+01:00"), 1)!.departures[0];
  assert.deepEqual([first.line, first.color, first.tripId.startsWith("fgc:")], ["S1", "#E2001A", true]);
});

test("panel Solari: doce paletas, filas según el hueco y luces", () => {
  assert.equal(solariPlace("Valencia-Estació del Nord"), "ESTACIO NORD");
  assert.ok(solariPlace("Barcelona - Plaça Catalunya").length <= 12);
  assert.ok(solariRows(390, 660) > solariRows(844, 340));
  const frame = solariFrame([{ time: "2026-12-28T10:02:00+01:00", line: "C1", destination: "Gandia", platform: "4" }], 3, at("2026-12-28T10:00:00+01:00"));
  assert.deepEqual([frame.rows.length, frame.rows[0].d, frame.rows[0].v, frame.rows[0].l], [3, "GANDIA", "4", "*"]);
});

test("buscador: sin tildes, en cualquier orden, cercanas y filtro por parada", () => {
  const list = stationIndex(db);
  assert.ok(list.every((s) => s.lines.length > 0));
  assert.equal(search(list, "nord valencia")[0].id, "renfe:VAL");
  assert.equal(search(list, "bunol")[0].id, "renfe:BUN");
  assert.deepEqual(search(list, "  "), []);
  assert.equal(nearest(list, { lat: 39.42, lon: -0.79 })[0].station.id, "renfe:BUN");
  const trains = [{ line: "C3", destination: "Buñol", stops: ["Xirivella-Alqueries"] }, { line: "C1", destination: "Gandia", stops: ["Silla"] }];
  assert.equal(goingTo(trains, "xirivella", "").length, 1);
  assert.equal(goingTo(trains, "", "C1")[0].destination, "Gandia");
  assert.equal(goingTo(trains, "silla", "C3").length, 0);
});

test("paradas «1.0» y línea sin nombre corto (Metro Bilbao)", async () => {
  const odd = mkdtempSync(join(tmpdir(), "rb-odd-"));
  const files: Record<string, string> = {
    "stops.txt": "stop_id,stop_name\n1,Basauri\n2,Ariz\n",
    "routes.txt": "route_id,route_short_name,route_long_name\nMB,,Línea de metro\n",
    "trips.txt": "trip_id,route_id,service_id\nt,MB,s\n",
    "stop_times.txt": "trip_id,stop_sequence,arrival_time,departure_time,stop_id\nt,1,08:00:00,08:00:00,1.0\nt,2,08:05:00,08:05:00,2.0\n",
    "calendar_dates.txt": "service_id,date,exception_type\ns,20991231,1\n",
  };
  for (const [name, text] of Object.entries(files)) writeFileSync(join(odd, name), text);
  const other = openDb(join(odd, "odd.db"));
  await importFeed(other, odd, { source: "metrobilbao", operator: "Metro Bilbao" });
  assert.deepEqual(stationIndex(other).map((s) => [s.name, s.lines[0][0]]).sort(), [["Ariz", "MB"], ["Basauri", "MB"]]);
});

test("Lisboa va en su hora y los nombres en mayúsculas se calman", async () => {
  const lis = mkdtempSync(join(tmpdir(), "rb-lis-"));
  const files: Record<string, string> = {
    "stops.txt": "stop_id,stop_name\n1,SANTA APOLONIA\n2,REBOLEIRA\n",
    "routes.txt": "route_id,route_short_name\nA,Az\n",
    "trips.txt": "trip_id,route_id,service_id\nt,A,s\n",
    "stop_times.txt": "trip_id,stop_sequence,arrival_time,departure_time,stop_id\nt,1,08:00:00,08:00:00,1\nt,2,08:20:00,08:20:00,2\n",
    "calendar_dates.txt": "service_id,date,exception_type\ns,20991231,1\n",
  };
  for (const [name, text] of Object.entries(files)) writeFileSync(join(lis, name), text);
  const other = openDb(join(lis, "lis.db"));
  await importFeed(other, lis, { source: "metrolisboa", operator: "Metro de Lisboa" });
  const out = departures(other, "metrolisboa:1", Date.parse("2099-12-31T07:00:00+00:00"), 5)!;
  assert.equal(out.station.name, "Santa Apolonia");
  assert.equal(out.departures[0].time, "2099-12-31T08:00:00+00:00");
});

test("retrasos de Renfe: calculados contra el horario, supresiones y tren que sigue en la lista", () => {
  const now = Date.parse("2099-12-31T08:30:00+01:00");
  const rl = mkdtempSync(join(tmpdir(), "rb-late-"));
  const files: Record<string, string> = {
    "stops.txt": "stop_id,stop_name\n1,Uno\n2,Dos\n",
    "routes.txt": "route_id,route_short_name\nR,C1\n",
    "trips.txt": "trip_id,route_id,service_id\nt,R,s\n",
    "stop_times.txt": "trip_id,stop_sequence,arrival_time,departure_time,stop_id\nt,1,08:00:00,08:00:00,1\nt,2,08:20:00,08:20:00,2\n",
    "calendar_dates.txt": "service_id,date,exception_type\ns,20991231,1\n",
  };
  for (const [name, text] of Object.entries(files)) writeFileSync(join(rl, name), text);
  const other = openDb(join(rl, "late.db"));
  return importFeed(other, rl, { source: "renfe", operator: "Renfe" }).then(() => {
    const header = { timestamp: String(now / 1000) };
    const predicted = String(Date.parse("2099-12-31T08:32:00+01:00") / 1000);
    const out = parseDelays(other, "renfe", { header, entity: [
      { tripUpdate: { trip: { tripId: "t" }, stopTimeUpdate: [{ stopId: "2", arrival: { time: predicted } }] } },
      { tripUpdate: { trip: { tripId: "x", scheduleRelationship: "CANCELED" } } },
    ] }, now);
    assert.deepEqual(out, { "renfe:t": { delay: 720 }, "renfe:x": { cancelled: true } });
    assert.deepEqual(parseDelays(other, "renfe", { header: { timestamp: "1" }, entity: [] }, now), {});
    const list = withDelays([{ tripId: "renfe:t", time: "2099-12-31T08:25:00+01:00" }], out, now);
    assert.equal(list[0].late, 12);
    assert.equal(list[0].expected, "2099-12-31T08:37:00+01:00");
    assert.equal(fromInstant({ departures: list, status: "ok" }, now).departures.length, 1);
  });
});

test("Metrovalencia en directo: se lee la espera y sustituye al programado del mismo destino", async () => {
  const item = (line: string, to: string, waits: string) => `<div class="item--proximos"><img alt="Línea ${line}"><div class="nombre-estacion">${to}</div>${waits}</div>`;
  const now = Date.parse("2099-12-31T08:00:00+01:00");
  const html = item("3", "Machado", '<span class="minutos c-negro">1 h</span><span class="minutos c-negro">5 min</span>') + item("5", "Aeroport", '<span class="minutos c-negro">2 min</span>');
  const list = parseArrivals(html, now);
  assert.deepEqual(list.map((a) => [a.line, a.destination, a.time.slice(11, 16)]), [["5", "Aeroport", "08:02"], ["3", "Machado", "09:05"]]);
  const merged = mergeArrivals([
    { line: "5", destination: "Aeroport", time: "2099-12-31T08:00:00+01:00", color: "#00f", stops: ["Colón"] },
    { line: "5", destination: "Aeroport", time: "2099-12-31T08:20:00+01:00", color: "#00f", stops: [] },
  ], [list[0]]);
  assert.deepEqual(merged.map((d) => [d.time.slice(11, 16), Boolean(d.live), d.stops.length]), [["08:02", true, 1], ["08:20", false, 0]]);
  let calls = 0;
  const ask = liveArrivals("http://x", (id) => id === "metrovalencia:1", (async () => { calls++; return new Response(JSON.stringify({ html })); }) as typeof fetch, () => now);
  assert.equal((await ask("metrovalencia:1"))!.length, 2);
  await ask("metrovalencia:1");
  assert.deepEqual(await ask("metrovalencia:999"), []);
  assert.deepEqual(await ask("renfe:1"), []);
  assert.equal(calls, 1);
});

const server = createApp(db);
let base = "";
before(async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(() => server.close());

test("API: contratos, errores y ficheros", async () => {
  const get = async (p: string) => { const r = await fetch(base + p); return [r.status, r.headers.get("content-type")!.split(";")[0], await r.text()] as const; };
  assert.equal((await get("/api/stations?q=valencia"))[0], 200);
  assert.equal((await get("/api/stations/renfe%3AVAL/departures?from=2026-12-28T00:00:00%2B01:00&limit=5"))[0], 200);
  assert.equal((await get("/api/stations/renfe%3AVAL/departures?from=ayer"))[0], 400);
  assert.equal((await get("/api/stations/renfe%3AVAL/departures?from=2026-12-28T00:00:00"))[0], 400);
  assert.equal((await get("/api/stations/renfe%3ANO/departures"))[0], 404);
  assert.equal((await get("/api/trips/renfe%3AT1?serviceDate=2026-12-28"))[0], 200);
  assert.equal((await get("/api/trips/renfe%3AT1?serviceDate=mal"))[0], 400);
  assert.equal((await get("/estacion/renfe%3AVAL"))[1], "text/html");
  assert.equal((await get("/../package.json"))[0], 404);
  assert.equal((await get("/sw.js"))[1], "text/javascript");
});

test("tiempo real: se distingue en directo, caído, sin datos y solo horario", async () => {
  assert.equal(feedState(feedKind("renfe:65000"), {}), "delays");
  assert.equal(feedState(feedKind("renfe:65000"), null), "down");
  assert.equal(feedState(feedKind("metrovalencia:1"), []), "quiet");
  assert.equal(feedState(feedKind("fgc:PC"), null), "none");
  assert.equal(feedState(feedKind("renfe:65000"), {}, { later: true }), "later");
  const down = liveArrivals("http://x", () => true, (async () => new Response("", { status: 500 })) as typeof fetch);
  assert.equal(await down("metrovalencia:1"), null);
  const now = at("2026-12-28T10:00:00+01:00");
  const stale = liveDelays(db, [{ source: "renfe", url: "http://x" }], (async () => new Response(JSON.stringify({ header: { timestamp: "1" }, entity: [] }))) as typeof fetch, () => now);
  assert.deepEqual(await stale(), { trips: {}, live: [] });
  assert.equal(withDelays([{ tripId: "renfe:t", time: "2026-12-28T10:05:00+01:00" }], { "renfe:t": { delay: 0 } }, now)[0].ontime, true);
});

test("panel de Adif: se lee por SignalR y manda sobre el horario solo si la hora coincide", async () => {
  const trains = [{ technical_number_out: "019806", departure_time: "2026-12-28T10:05:00+01:00", delay_out: 4, platform: "9" },
    { technical_number_out: "20001", departure_time: "2026-12-28T10:10:00+01:00", delay_out: 0, platform: "" }];
  class Socket {
    onopen?: () => void; onmessage?: (e: { data: string }) => void; onerror?: () => void; onclose?: () => void;
    constructor() { queueMicrotask(() => this.onopen!()); }
    send(raw: string) {
      const m = JSON.parse(raw.slice(0, -1));
      if (m.protocol) this.onmessage!({ data: "{}\x1e" });
      if (m.target === "GetLastMessage") this.onmessage!({ data: JSON.stringify({ type: 1, target: "ReceiveMessage", arguments: [JSON.stringify({ trains })] }) + "\x1e" });
    }
    close() {}
  }
  const got = await fetchStation("renfe:65000", Socket as unknown as typeof WebSocket);
  assert.deepEqual(got!["19806"], { time: "2026-12-28T10:05:00+01:00", delay: 240, platform: "9" });
  assert.equal(await fetchStation("fgc:PC"), null);
  const [late, other] = withStation([{ tripId: "renfe:4061L19806C1", time: "2026-12-28T10:05:00+01:00", platform: "2" },
    { tripId: "renfe:4061L20001C1", time: "2026-12-29T10:10:00+01:00" }], got);
  assert.deepEqual([late.platform, late.late, late.confirmed, other.ontime], ["9", 4, true, undefined]);
  // Lo que no está en el horario se enseña con su producto y destino.
  const board = parseAdif({ stations: { "3216": { name: ["València J. Sorolla"] } }, trains: [{ technical_number_out: "05071", departure_time: "2026-12-28T10:20:00+01:00",
    class_stop: "origin", destinations: [{ code: "03216" }], commercial_id: [{ product: "IRYO" }], platform: "7" },
  { technical_number_out: "19806", departure_time: "2026-12-28T10:05:00+01:00", destinations: [{ code: "3216" }], commercial_id: [{ product: "C04CERMAD" }] }] });
  assert.equal(board["19806"].line, "C4");
  assert.deepEqual(board["5071"].route, [{ name: "València J. Sorolla", code: "03216" }]);
  const extra = adifOnly([{ tripId: "renfe:4061L19806C1", time: "2026-12-28T10:05:00+01:00" }], board);
  assert.deepEqual(extra.map((d) => [d.tripId, d.line, d.destination, d.platform]), [["adif:5071", "IRYO", "València J. Sorolla", "7"]]);
  assert.deepEqual(adifOnly([{ tripId: "renfeld:0507112026-12-28", time: "2026-12-28T10:20:00+01:00" }], board).map((d) => d.tripId), ["adif:19806"]);
  // Un tren que aún no circula y sin retraso no se anuncia como «en hora».
  const at = "2026-12-28T10:05:00+01:00", rows = [{ tripId: "renfe:4061L19806C1", time: at }];
  assert.equal(withStation(rows, { "19806": { time: at, delay: 0, platform: "3" } })[0].ontime, undefined);
  assert.equal(withStation(rows, { "19806": { time: at, delay: 0, running: true } })[0].ontime, true);
});

test("avisos de Renfe: los vigentes de la estación primero y los de sus líneas después", () => {
  const now = Date.parse("2026-12-29T10:00:00Z"), past = String(now / 1000 - 3600);
  const alert = (text: string, informedEntity: object[], period: object = { start: past }) =>
    ({ alert: { activePeriod: [period], informedEntity, descriptionText: { translation: [{ text, language: "es" }] } } });
  const feed = { entity: [
    alert("#MadC9 Autobús entre dos estaciones.", [{ routeId: "R9" }, { routeId: "R9b" }]),
    alert("Ascensor fuera de servicio.", [{ stopId: "65000" }]),
    alert("Ya pasó.", [{ stopId: "65000" }], { start: past, end: past }),
    alert("Aún no.", [{ stopId: "65000" }], { start: String(now / 1000 + 3600) }),
    alert("De otra estación.", [{ stopId: "12006" }, { routeId: "OTRA" }]),
  ] };
  assert.deepEqual(parseAlerts(feed, "65000", new Map([["R9", "C9"], ["R9b", "C9"]]), now),
    [{ text: "Ascensor fuera de servicio.", lines: [] }, { text: "Autobús entre dos estaciones.", lines: ["C9"] }]);
});

test("avisos: sin fuente no se dice que no hay incidencias", async () => {
  const down = liveAlerts(db, "https://avisos", (async () => new Response("", { status: 500 })) as typeof fetch);
  assert.deepEqual(await down("renfe:VAL"), { alerts: [], ok: false });
  const empty = liveAlerts(db, "https://avisos", (async () => Response.json({ header: { timestamp: String(Date.now() / 1000) } })) as typeof fetch);
  assert.deepEqual(await empty("renfe:65000"), { alerts: [], ok: true });
});

test("estado: falla lo caducado o sin importar, y lo de dirección fija solo avisa", async () => {
  const fine = await health(db, { sources: ["renfe"] }, NOW);
  assert.deepEqual([fine.ok, fine.problems], [true, []]);
  const later = await health(db, { sources: ["renfe", "fgc"] }, Date.parse("2028-01-01T00:00:00Z"));
  assert.equal(later.ok, false);
  assert.equal(later.problems.filter((p) => p.startsWith("renfe")).length, 2);
  assert.ok(later.problems.includes("fgc: sin horarios"));
  const fixed = await health(db, { sources: ["renfe"], fixed: ["renfe"] }, Date.parse("2028-01-01T00:00:00Z"));
  assert.deepEqual([fixed.ok, fixed.warnings.length], [true, 2]);
  assert.equal(nextImport(db, ["renfe"], 24, Date.parse("2028-01-01T00:00:00Z"), ["renfe"]), 24 * 3600000);
  assert.equal(nextImport(db, ["fgc"], 24, NOW, ["fgc"]), 0);
  assert.equal(nextImport(db, ["renfe"], 24, NOW + 3600000), 23 * 3600000);
  assert.equal(nextImport(db, ["renfe", "fgc"], 24, NOW), 0);
});

test("idiomas: todos tienen cada texto de la interfaz, con sus mismos huecos", () => {
  const web = new URL("../web/", import.meta.url);
  const used = readdirSync(web).filter((f) => f.endsWith(".js") && f !== "i18n.js")
    .flatMap((f) => [...readFileSync(new URL(f, web), "utf8").matchAll(/\b[tk]\("((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]));
  const keys = [...new Set([...used, ...Object.keys(DICTIONARIES.ca), "salida", "tren", "destino", "vía"])];
  assert.ok(used.length > 80);
  const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
  for (const lang of Object.keys(LANGS).filter((l) => l !== "es") as (keyof typeof DICTIONARIES)[]) {
    for (const key of keys) {
      assert.ok(DICTIONARIES[lang][key], `${lang}: falta «${key}»`);
      assert.equal(holes(DICTIONARIES[lang][key]), holes(key), `${lang}: ${key}`);
    }
  }
  assert.equal(t("Salidas"), "Salidas");
  setLang("eu");
  assert.equal(t("Vía {via}", { via: 3 }), "3. bidea");
  assert.equal(longDate("2026-12-29"), "asteartea, abenduak 29");
  setLang("es");
  assert.equal(longDate("2026-12-29"), "martes, 29 de diciembre");
});

test("cada operador tiene su rótulo", () => {
  assert.deepEqual(SOURCES.map((s) => s.source).filter((s) => !(s in OPERATORS)), []);
});

test("límite de peticiones: por cliente, y se renueva cada minuto", () => {
  let now = 0;
  const allowed = rateLimit(2, () => now);
  assert.deepEqual([allowed("a"), allowed("a"), allowed("a"), allowed("b")], [true, true, false, true]);
  now = 60000;
  assert.equal(allowed("a"), true);
});
