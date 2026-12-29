# Fuentes GTFS y API ferroviarias

Inventario del 28/12/2026. Los enlaces del inventario original no venían en el texto pegado; aquí solo figura como URL lo comprobado.

## Fuente en uso

| Dato | Valor |
|---|---|
| Fuente | Renfe Cercanías, horarios programados |
| Ficha | https://data.renfe.com/dataset/horarios-cercanias (actualizada el 23/12/2026) |
| ZIP | https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip |
| Licencia | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |

Comprobado el 28/12/2026: cobertura del 28/12/2026 al 26/01/2027, sin vías ni andenes, `trip_headsign` solo dice «CIVIS». El 29/12, las salidas Nord → Xirivella (2) y Xirivella → Buñol (24) coinciden con horarios.renfe.com.

## Para el MVP

| Fuente | Programado | Tiempo real |
|---|---|---|
| Renfe Cercanías | Transitland, Renfe Data, NAP | Previsiones por parada, posiciones GPS, alertas |
| Metrovalencia (FGV) | NAP, Mobility Database | Catálogo municipal de próximas llegadas; API reutilizable para Empalme por verificar |

Primero Cercanías (València Nord y una segunda estación). Empalme, cuando se confirme que está en el GTFS de FGV con servicio. En el MVP las salidas se identifican como programadas.

## Para ampliar cobertura

| Operador | Programado | Tiempo real y observaciones |
|---|---|---|
| Renfe AV, Media y Larga Distancia | NAP | Posiciones GPS en JSON |
| FGC | ZIP oficial | Actualizaciones de viaje y posiciones |
| Metro Bilbao | NAP | GTFS-RT y SIRI: actualizaciones y alertas |
| Euskotren | NAP | GTFS-RT y SIRI: actualizaciones, posiciones y alertas |
| TMB | GTFS y portal de desarrolladores | Servicios en directo; acceso a iMetro por confirmar |
| Metro de Madrid | NAP, catálogo CRTM | API pública de previsiones por localizar |
| OUIGO España | NAP | Feed de retrasos o posiciones por localizar |

## Ficheros GTFS

`stops`, `routes`, `trips`, `stop_times`, `calendar` y/o `calendar_dates`; `shapes` queda para una futura vista de mapa. En tiempo real: Trip Updates (previsiones), Vehicle Positions (mapa) y Service Alerts (incidencias).

## Antes de automatizar la ingesta

- [ ] Comprobar que cada ZIP es del operador y la fecha esperados (algunas descargas del NAP piden sesión). Hecho para Cercanías.
- [ ] Confirmar València Nord y la segunda estación en Renfe (hecho: `65000` y `66214`, Xirivella-Alqueries); Empalme al incorporar FGV.
- [x] Validar con el feed real vigencia, calendarios y paso de medianoche (no trae excepciones; se prueban con datos propios).
- [ ] Registrar URL y licencia de cada feed (hecho para Cercanías).
- [ ] Con tiempo real: cruzar identificadores con el GTFS estático y comprobar cobertura.

## Vías en tiempo real (en uso)

- Página: https://data.renfe.com/dataset/ubicacion-vehiculos
- Fichero: https://gtfsrt.renfe.com/vehicle_positions.json
- Licencia: CC BY 4.0. Se actualiza cada 20 segundos.
- La vía va en la etiqueta del tren («C1-23537-PLATF.(3)»), solo para parte de los trenes y referida a su parada actual o siguiente.

## FGC (en uso)

- Ficha: https://dadesobertes.fgc.cat/explore/dataset/gtfs_zip/
- ZIP: https://www.fgc.cat/google/google_transit.zip (1,49 MB, modificado el 28/12/2026). Comprobado: cobertura declarada 2024-01-01 a 2027-12-31, colores de línea y vía por andén en `platform_code`.
- Licencia: CC BY 4.0, atribución «Ferrocarrils de la Generalitat de Catalunya».
- El mismo portal publica GTFS-Realtime (posiciones, actualizaciones de viaje y alertas). Sin integrar; no está comprobado que den la vía.

## En uso desde el 2026-12-28

| Fuente | Fichero | Licencia |
|---|---|---|
| Renfe AVE, Larga y Media Distancia | ssl.renfe.com/gtransit/Fichero_AV_LD/google_transit.zip | CC BY 4.0 (data.renfe.com) |
| Euskotren | opendata.euskadi.eus/transport/moveuskadi/euskotren/gtfs_euskotren.zip | CC BY 4.0 (ficha Moveuskadi en Open Data Euskadi) |
| Metro Bilbao | opendata.euskadi.eus/transport/moveuskadi/metro_bilbao/gtfs_metro_bilbao.zip | CC BY 4.0 (ficha Moveuskadi en Open Data Euskadi) |
| Metro Ligero de Madrid | arcgis.com, elemento «GTFS Red de Metro Ligero» del CRTM | Licencia CRTM: citar «Powered by CRTM», conservar fecha y compartir igual |
| Metro de Lisboa | dados.gov.pt, gtfs-do-metropolitano-de-lisboa (la URL cambia con cada publicación) | CC BY 4.0 |
| SNCF TGV, Intercités y TER | eu.ftp.opendatasoft.com/sncf/plandata | ODbL y condiciones de transport.data.gouv.fr |
| Metrovalencia | www.metrovalencia.es/google_transit_feed/google_transit.zip | Open Data de FGV (fgv.es/transparencia): citar fecha de actualización, sin desnaturalizar ni exclusividad |
| TRAM d'Alacant | www.tramalacant.es/google_transit_feed/google_transit.zip | Igual que Metrovalencia |

Sin activar: Metro de Madrid (CRTM): la descarga probada respondió 403.

Avisos de incidencias: gtfsrt.renfe.com/alerts.json (CC BY 4.0).

Retrasos y supresiones de Renfe: gtfsrt.renfe.com/trip_updates.json (Cercanías) y trip_updates_LD.json (AVE y Larga Distancia), CC BY 4.0.

Llegadas en directo de Metrovalencia: www.metrovalencia.es/wp-admin/admin-ajax.php (acción info-estacion). Es la consulta interna de su web, sin condiciones publicadas; como mucho una petición por estación cada 30 s. `RAILBOARD_ARRIVALS=""` la desactiva.

Colores de línea: los del GTFS de cada operador; Cercanías, la tabla del Railboard anterior; Metrovalencia, los iconos de su web; larga distancia y SNCF, paleta propia (src/line-colors.ts).

Panel de Adif (vías, retrasos y supresiones por estación): `wss://info.adif.es/InfoStation`, el canal SignalR de sus propias pantallas. No es una API publicada y sus condiciones de reutilización no están confirmadas. Conecta el navegador de quien mira (desde el servidor responde 403), como mucho cada 60 s por estación; `ADIF_URL = ""` en `web/adif.js` la desactiva.
