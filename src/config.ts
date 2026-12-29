import { fileURLToPath } from "node:url";

export const DB_PATH = process.env.RAILBOARD_DB ?? fileURLToPath(new URL("../data/railboard.db", import.meta.url));
/** Operadores conocidos. Se importan los de RAILBOARD_SOURCES (separados por comas). */
export const SOURCES = [
  { source: "renfe", operator: "Renfe Cercanías", url: process.env.RAILBOARD_FEED ?? "https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip" },
  { source: "fgc", operator: "FGC", url: "https://www.fgc.cat/google/google_transit.zip" },
  { source: "renfeld", operator: "Renfe AVE y Larga Distancia", url: "https://ssl.renfe.com/gtransit/Fichero_AV_LD/google_transit.zip" },
  { source: "euskotren", operator: "Euskotren", url: "https://opendata.euskadi.eus/transport/moveuskadi/euskotren/gtfs_euskotren.zip" },
  { source: "metroligero", operator: "Metro Ligero de Madrid", url: "https://www.arcgis.com/sharing/rest/content/items/aaed26cc0ff64b0c947ac0bc3e033196/data" },
  { source: "metrolisboa", operator: "Metro de Lisboa", url: "https://dados.gov.pt/s/resources/gtfs-do-metropolitano-de-lisboa/20261026-150924-d399cedf/googletransit.zip" },
  { source: "sncf", operator: "SNCF", url: "https://eu.ftp.opendatasoft.com/sncf/plandata/Export_OpenData_SNCF_GTFS_NewTripId.zip" },
  { source: "metrovalencia", operator: "Metrovalencia", url: "https://www.metrovalencia.es/google_transit_feed/google_transit.zip" },
  { source: "tramalacant", operator: "TRAM d'Alacant", url: "https://www.tramalacant.es/google_transit_feed/google_transit.zip" },
  { source: "metrobilbao", operator: "Metro Bilbao", url: "https://opendata.euskadi.eus/transport/moveuskadi/metro_bilbao/gtfs_metro_bilbao.zip" },
];
export const ENABLED = (process.env.RAILBOARD_SOURCES ?? "renfe").split(",").map((s) => s.trim());
export const PORT = Number(process.env.PORT ?? 5180);
/** Horas entre importaciones automáticas; 0 (por defecto) las desactiva. */
export const IMPORT_HOURS = Number(process.env.RAILBOARD_IMPORT_HOURS ?? 0);
/** Posiciones de trenes, de donde sale la vía. Vacía la variable para desactivarlo. */
export const REALTIME_URL = process.env.RAILBOARD_REALTIME ?? "https://gtfsrt.renfe.com/vehicle_positions.json";
/** Retrasos por operador; una variable vacía los desactiva. */
export const DELAY_FEEDS = [
  { source: "renfe", url: process.env.RAILBOARD_DELAYS ?? "https://gtfsrt.renfe.com/trip_updates.json" },
  { source: "renfeld", url: process.env.RAILBOARD_DELAYS_LD ?? "https://gtfsrt.renfe.com/trip_updates_LD.json" },
];
/** Próximos trenes de Metrovalencia; vacía la variable para desactivarlo. */
export const ARRIVALS_URL = process.env.RAILBOARD_ARRIVALS ?? "https://www.metrovalencia.es/wp-admin/admin-ajax.php";
/** Panel en directo de Adif (vías y retrasos en la estación); vacía la variable para desactivarlo. */
export const ADIF_URL = process.env.RAILBOARD_ADIF ?? "wss://info.adif.es/InfoStation";
