## Why

Railboard debe permitir consultar horarios ferroviarios desde el móvil en pocos pasos. El recorrido principal va de la búsqueda de una estación al detalle de las paradas de un tren.

## What Changes

- Incorporar búsqueda de estaciones, horarios programados y fichas de tren.
- Permitir guardar varias estaciones localmente y consultar sus próximas salidas en una sola vista.
- Ofrecer una web adaptable e instalable como PWA sin cuenta.
- Cargar un GTFS estático validado de Renfe Cercanías y probar València Nord y una segunda estación de la misma fuente.

## Capabilities

### New Capabilities

- `gtfs-import`: Importación periódica y activación atómica de horarios GTFS.
- `station-timetables`: Búsqueda y consulta de salidas por estación e instante.
- `train-details`: Ficha de un servicio fechado con sus paradas y horas.
- `local-pwa`: Instalación, favoritos locales y consulta de la última respuesta disponible sin conexión.

### Modified Capabilities

Ninguna.

## Impact

Afecta a la web PWA, la API, el almacenamiento de horarios y la tarea de importación. Empalme se podrá añadir como segunda fuente cuando se confirme la disponibilidad y cobertura del GTFS de FGV. Registro, sincronización, tiempo real, mapa, avisos y panel dedicado quedan para cambios posteriores.
