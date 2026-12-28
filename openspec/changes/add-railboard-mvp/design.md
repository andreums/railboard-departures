## Context

El MVP usa el horario programado. La estación, el viaje y la fecha elegidos deben mantenerse coherentes aunque el feed cambie o el servicio continúe pasada medianoche.

## Goals / Non-Goals

- **Objetivos**. Abrir la app y consultar una o varias estaciones. Acceder a las paradas de un tren. Instalar la web en dispositivos compatibles.
- **Fuera de alcance**. Registro, sincronización, retrasos en directo, localización del tren, mapa, avisos y planificación de itinerarios.

## Decisions

1. **Un despliegue y un dominio.** La PWA usa una API del mismo origen. Una tarea periódica importa el GTFS en una versión candidata y cambia el puntero activo en una transacción. Las lecturas usan una versión activa coherente durante cada consulta. Se conserva la última versión válida si falla la descarga o validación.
2. **Identificadores por fuente.** Estaciones y viajes se referencian con identificadores que incluyen la fuente. Una estación agrupa sus paradas hijas cuando el GTFS informa la relación. Se conservan las coordenadas disponibles y se muestra la vía únicamente cuando el dato se puede interpretar con fiabilidad.
3. **Horario civil y fecha de servicio.** La API recibe instantes ISO 8601 con offset y presenta horas en la zona del operador. Aplica el calendario base y las excepciones. Extiende la búsqueda a las fechas de servicio anteriores que puedan alcanzar el día civil solicitado, según las horas máximas del feed. Ordena por instante y devuelve salidas hasta el final de ese día civil. La ficha se identifica por fuente, viaje y fecha de servicio. El contexto de origen se conserva mediante la secuencia de parada incluida en la salida.
4. **Tres pantallas.** Inicio con buscador y guardados, horario de estación y ficha del tren. Una favorita abre directamente su horario. Varias favoritas muestran hasta tres salidas por estación, con acceso al horario completo y estado de carga o error por bloque.
5. **Caché local acotada.** Priorizar la red y conservar una respuesta correcta por estación y fecha civil, con la hora de consulta. Si la red falla, indicar que se muestran datos guardados; para «Ahora», filtrar las horas anteriores al instante actual. Un fallo sin caché compatible ofrece reintentar. Los favoritos permanecen en almacenamiento local.

| Contrato | Respuesta |
|---|---|
| `GET /api/stations?q=valencia` | Identificador, nombre y operador. |
| `GET /api/stations/{id}/departures?from=...&limit=...` | Cobertura y actualización del horario. Salidas ordenadas con línea, destino, instante, fecha de servicio, referencia al viaje y secuencia. Vía opcional. |
| `GET /api/trips/{id}?serviceDate=YYYY-MM-DD` | Origen, destino, línea y paradas ordenadas con llegada y salida disponibles. |

## Risks / Trade-offs

- **Cobertura frente a ausencia de servicio.** Usar la cobertura declarada por el feed cuando esté disponible y derivarla del calendario en caso contrario. Resolver la cobertura antes de mostrar una lista vacía.
- **Cambios de identificador al renovar el feed.** Los favoritos deben poder mostrar que una estación guardada ya no está disponible y ofrecer quitarla. Una ficha que deje de estar disponible debe permitir regresar a los horarios.
- **Compatibilidad PWA.** Comprobar la instalación en un navegador compatible y mantener el flujo de consulta accesible desde navegador móvil y escritorio.
