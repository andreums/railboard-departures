# API

Solo lectura (`GET`), JSON. La usa la propia app; no hay compromiso de estabilidad. Sin horarios importados responde `503 no_data`. Errores: `{"error": "código"}`.

| Ruta | Devuelve |
|---|---|
| `/api/sources` | `sources` cargados y `updated` (fecha de los datos por operador) |
| `/api/index` | Todas las estaciones: id, nombre, operador, coordenadas y líneas |
| `/api/stations?q=` | Búsqueda por nombre (hasta 20) |
| `/api/stations/{id}/departures?from=&limit=` | Salidas desde `from` (ISO 8601 con desfase; por defecto, ahora) hasta el fin de ese día. `limit` de 1 a 2000 (50) |
| `/api/trips/{id}?serviceDate=AAAA-MM-DD` | Paradas de un tren |
| `/api/delays` | `trips` (retraso en segundos o `cancelled`) y `live` (operadores cuya fuente responde) |
| `/api/stations/{id}/platforms` | `platforms`: vía por viaje (Cercanías) |
| `/api/stations/{id}/arrivals` | `arrivals` de Metrovalencia y `ok` |
| `/api/stations/{id}/adif` | `trains` por número (hora, retraso en segundos, vía, `cancelled`) y `ok` |

`ok: false` significa que no hay tiempo real ahora, que no es lo mismo que una lista vacía.

```sh
curl 'http://localhost:5180/api/stations/renfe%3A65000/departures?limit=3'
```
