# Railboard Departures

Horarios de tren, metro y tranvía en el móvil, con tiempo real donde lo hay. Publicado en https://horarios.andresmartinezsoto.eu.

> **Proyecto educativo y no oficial.** No tiene relación con Renfe, Adif ni ningún otro operador, y no es una fuente válida para decidir un viaje: confirma siempre en sus canales. Las marcas y los datos son de sus propietarios.

- Buscador local, estaciones cercanas y favoritas.
- Panel a pantalla completa estilo monitor actual (TFT) o de paletas (Solari).
- Recorrido de cada tren como línea de tiempo.
- Indica si hay tiempo real, si ha fallado o si es solo horario.
- Instalable como app y usable sin conexión con lo ya consultado.
- En castellano, catalán, valenciano, gallego, euskera y aranés.

## Cobertura

| Operador | Código | Tiempo real |
|---|---|---|
| Renfe Cercanías | `renfe` | Retrasos, supresiones, vías y avisos |
| Renfe AVE y Larga Distancia | `renfeld` | Retrasos, supresiones y vías |
| Metrovalencia | `metrovalencia` | Próximos trenes |
| FGC, TRAM d'Alacant, Euskotren, Metro Bilbao | `fgc`, `tramalacant`, `euskotren`, `metrobilbao` | — |
| Metro Ligero de Madrid, Metro de Lisboa, SNCF | `metroligero`, `metrolisboa`, `sncf` | — |

## Fuentes de datos

| Dato | Fuente | Condiciones |
|---|---|---|
| Renfe: horarios, retrasos y posiciones | [Renfe Data](https://data.renfe.com) | CC BY 4.0 |
| Vías y retrasos en la estación | Paneles de [Adif](https://www.adif.es) | Canal interno; reutilización sin confirmar |
| Metrovalencia y TRAM d'Alacant: horarios | [Open Data de FGV](https://www.fgv.es/transparencia/) | Citar fecha de actualización |
| Metrovalencia: próximos trenes | [metrovalencia.es](https://www.metrovalencia.es) | Consulta interna, sin condiciones publicadas |
| FGC | [Dades obertes FGC](https://dadesobertes.fgc.cat) | CC BY 4.0 |
| Euskotren y Metro Bilbao | Moveuskadi, [Open Data Euskadi](https://opendata.euskadi.eus) | CC BY 4.0 |
| Metro Ligero de Madrid | [CRTM](https://www.crtm.es/licencia-de-uso) · Powered by CRTM | Licencia CRTM |
| Metro de Lisboa | [dados.gov.pt](https://dados.gov.pt) | CC BY 4.0 |
| SNCF | [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/horaires-sncf) | ODbL |

El detalle está en [docs/fuentes.md](docs/fuentes.md).

## Puesta en marcha

Requiere Node 22.13 o posterior. No hay nada que instalar.

```sh
npm run import                 # descarga e importa los operadores activos
npm run import -- ruta.zip     # o desde un zip o directorio local
npm start                      # http://localhost:5180
npm test
```

Datos de prueba: `npm run import -- test/fixtures/gtfs`. Para probar varios operadores: `RAILBOARD_SOURCES=renfe,metrovalencia npm run import`.

## Animación de arranque

`web/splash.webp` se genera con [Remotion](https://www.remotion.dev) desde `splash/`, que tiene sus propias dependencias; la app no las necesita. Remotion es gratuito para particulares y equipos de hasta 3 personas ([licencia](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md)).

```sh
cd splash && npm install && npm run build   # necesita img2webp; CHROME=/ruta usa un Chrome ya instalado
```

## Documentación

- [Arquitectura](ARCHITECTURE.md)
- [API](docs/API.md)
- [Operación y despliegue](docs/OPERACION.md)
- [Contribuir](CONTRIBUTING.md)
- [Fuentes y condiciones de los datos](docs/fuentes.md)

## Licencia

Código bajo [MIT](LICENSE). `web/solari/` deriva de [destinoteca](https://github.com/oierlauzi/destinoteca) y conserva su [licencia](web/solari/LICENSE). Los iconos son de [Lucide](https://lucide.dev), ISC ([texto](web/icons.LICENSE)).

Los datos no forman parte del repositorio ni de su licencia: cada uno es de su operador, con las condiciones de [docs/fuentes.md](docs/fuentes.md). Proyecto no oficial, sin relación con ningún operador.
