# Arquitectura

Railboard Departures es un servidor Node sin dependencias que importa horarios GTFS a SQLite y sirve una PWA escrita en JavaScript sin paso de compilación.

```mermaid
flowchart LR
  subgraph Fuentes
    GTFS[GTFS de cada operador]
    RT[GTFS-RT de Renfe]
    MV[metrovalencia.es]
    ADIF[Panel de Adif · SignalR]
  end
  subgraph Servidor
    IMP[import-cli · proceso aparte] --> DB[(SQLite)]
    DB --> API[app.ts · HTTP]
    LIVE[delays · platforms · arrivals] --> API
  end
  GTFS --> IMP
  RT --> LIVE
  MV --> LIVE
  ADIF -- conecta el navegador --> PWA
  API --> PWA[PWA en el móvil]
```

## Principios

- **Sin dependencias.** `node:http`, `node:sqlite`, `WebSocket` y `fetch` de Node 22; TypeScript con `--experimental-strip-types`.
- **El horario manda; el tiempo real lo corrige.** Si una fuente en directo falla, se ve el horario programado y la pantalla lo dice.
- **Tiempo real bajo demanda.** Nada se consulta si nadie está mirando; las respuestas se guardan en memoria entre 20 y 60 segundos.
- **La ubicación no sale del móvil.** El buscador y «cerca de mí» trabajan sobre un índice descargado.

## Servidor (`src/`)

| Módulo | Qué hace |
|---|---|
| `server.ts` | Arranque; lanza el importador cada `RAILBOARD_IMPORT_HOURS` en otro proceso |
| `app.ts` | Rutas de la API y ficheros de `web/` (lista cerrada en `FILES`) |
| `config.ts` | Operadores, direcciones de las fuentes y variables de entorno |
| `import.ts`, `gtfs-files.ts`, `import-cli.ts` | Lectura del ZIP, validación y activación |
| `db.ts` | Esquema |
| `queries.ts` | Salidas, recorrido, índice de estaciones |
| `time.ts`, `text.ts` | Horas GTFS y husos; normalización de nombres |
| `line-colors.ts` | Color de cada línea |
| `delays.ts` | Retrasos y supresiones (GTFS-RT «trip updates») |
| `platforms.ts` | Vías (GTFS-RT «vehicle positions») |
| `arrivals.ts` | Próximos trenes de Metrovalencia |
| `alerts.ts` | Avisos de Renfe por estación y línea (GTFS-RT «alerts») |
| `health.ts`, `schedule.ts` | Estado para la vigilancia; cuándo toca importar |

### Importación

Cada operador es una **versión** completa en la base. `importFeed` carga la candidata dentro de una transacción, comprueba referencias y vigencia y solo entonces mueve el puntero de `sources`; las consultas siguen viendo la anterior hasta el `COMMIT`. Si algo no valida, no cambia nada.

Tablas: `sources` (versión activa), `versions`, `stops`, `routes`, `trips`, `stop_times`, `calendar`, `calendar_dates`, `station_index`.

### Identificadores y horas

- Los identificadores públicos son `operador:id` (`renfe:65000`, `metrovalencia:70`).
- Las horas GTFS cuentan desde «mediodía menos 12 h» de la fecha de servicio, así que un tren puede salir a las 25:10.
- La API devuelve ISO 8601 con el desfase del operador. Solo Lisboa difiere de Madrid (`web/zones.js`).

## Cliente (`web/`)

| Módulo | Qué hace |
|---|---|
| `app.js` | Rutas y pantallas: portada, buscador, estación, recorrido y panel |
| `panel.js` | Panel a pantalla completa; refresco y fusión de fuentes |
| `tft.js`, `solari/` | Las dos presentaciones del panel |
| `rows.js`, `badges.js`, `icons.js` | Filas de tren, insignias de línea, iconos |
| `live.js` | Tiempo real sobre el horario |
| `adif.js` | Panel de Adif: el navegador conecta directamente (el servidor recibe un 403) |
| `status.js` | Qué tiempo real hay y cómo está |
| `alerts.js` | Avisos de Renfe: pestaña con número y pantalla `/avisos/{estación}` |
| `i18n.js` | Castellano, catalán, valenciano, gallego, euskera y aranés. La clave es el texto en castellano |
| `operators.js` | Operadores y sus rótulos (propios, no los logotipos); el operador solo se enseña en el buscador y en `/operador/{fuente}` |
| `splash.js` | Arranque: `splash.webp`, generado en `splash/` |
| `search.js`, `cache.js`, `timeline.js`, `platforms.js`, `zones.js` | Búsqueda, copia sin conexión, posición en el recorrido, vías y husos |
| `install.js`, `sw.js` | Instalación como app y carcasa sin conexión |

### Cómo se mezcla el tiempo real

1. `withDelays`: retrasos de GTFS-RT (`+N min`, «en hora», «Suprimido»).
2. `withStation`: lo que dice Adif en esa estación **manda** (vía, retraso, supresión). Se cruza por número de tren y solo si la hora programada difiere menos de 30 minutos.
3. `adifOnly`: los trenes del panel que no están en el horario de la estación (AVE, Iryo, Ouigo, Regionales…) se añaden con su destino, paradas y vía. Su recorrido (`/tren/adif:N?estacion=…`) va desde esa estación, con las horas de Adif.
4. `mergeArrivals`: en Metrovalencia, los próximos trenes sustituyen a los programados de su línea y destino.

### Sin conexión

El service worker guarda la carcasa (`SHELL` en `sw.js`; **hay que subir `CACHE` al cambiar cualquier fichero de `web/`**). Los horarios consultados se guardan en `localStorage` (20 días-estación como máximo).

## Decisiones y límites

- Las llegadas de Metrovalencia y el panel de Adif son consultas internas de sus webs, no APIs publicadas: pueden cambiar sin aviso y sus condiciones no están confirmadas. Cada una se desactiva con una variable vacía.
- El panel de Adif envía todos los trenes de la estación (cientos de KB); el navegador se queda con hora, retraso, vía y supresión, y pregunta como mucho cada 60 s. Adif ve la IP de quien mira. Las supresiones llegan como `status: "cancelled"`; aún no se ha visto ninguna en real. La forma de conectar y los campos se han contrastado con la fuente `adif` de [destinoteca](https://github.com/oierlauzi/destinoteca).
- El recorrido de un tren del horario no usa Adif. El de un tren que solo está en Adif empieza en la estación consultada y desaparece cuando el panel deja de darlo.
- Si un aviso de Renfe no llega, no se enseña nada: nunca «sin incidencias».
- El índice de estaciones lo calcula la importación, una vez por versión (tabla `station_index`): el servidor solo lo lee.
- Al arrancar no se importa si los datos tienen menos de `RAILBOARD_IMPORT_HOURS`.

Las especificaciones por cambio están en `openspec/changes/`.
