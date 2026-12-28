# Railboard

Consulta de horarios programados de Renfe Cercanías desde el móvil. Especificación en `openspec/changes/add-railboard-mvp/`.

Fuentes y licencias en `docs/fuentes.md`. El panel LED (`web/led/`) deriva de [destinoteca](https://github.com/oierlauzi/destinoteca), MIT (`web/led/LICENSE`); los colores de línea vienen del Railboard anterior.

Requiere Node 22.13 o posterior. Sin dependencias que instalar.

```sh
npm run import                 # descarga el GTFS de Renfe e importa
npm run import -- ruta.zip     # o desde un zip o directorio local
npm start                      # http://localhost:5180
npm test
```

Datos de prueba (cubren del 1/12/2026 al 30/4/2027): `npm run import -- test/fixtures/gtfs`.

| Variable | Por defecto |
|---|---|
| `PORT` | 5180 |
| `RAILBOARD_DB` | `data/railboard.db` |
| `RAILBOARD_FEED` | zip de Cercanías en `ssl.renfe.com` |
| `RAILBOARD_IMPORT_HOURS` | 0 (sin importación automática) |
| `RAILBOARD_SOURCES` | `renfe`; operadores a importar, separados por comas (`renfe,fgc`) |
| `RAILBOARD_REALTIME` | posiciones de trenes de `gtfsrt.renfe.com`, para las vías; vacía las desactiva |

Para instalarla en un móvil hace falta servirla por HTTPS.

## Publicación

`./despliegue/subir.sh` publica en https://horarios.andresmartinezsoto.eu (contenedor `railboard-horarios`, puerto local 8090, importación cada 24 h). El sitio Apache (`despliegue/apache.conf`) y el certificado se instalan una vez.

## Licencia

Los iconos son de [Lucide](https://lucide.dev), licencia ISC ([texto](web/icons.LICENSE)).

El código está bajo licencia [MIT](LICENSE). `web/led/` y `web/solari/` derivan de destinoteca y conservan su licencia ([LED](web/led/LICENSE), [Solari](web/solari/LICENSE)). Los horarios no forman parte del repositorio: son de Renfe y de Ferrocarrils de la Generalitat de Catalunya, con licencia CC BY 4.0.
