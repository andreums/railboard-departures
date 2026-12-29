# Railboard

Horarios de tren, metro y tranvía en el móvil, con tiempo real donde lo hay. Publicado en https://horarios.andresmartinezsoto.eu.

- Buscador local, estaciones cercanas y favoritas.
- Panel a pantalla completa estilo monitor actual (TFT) o de paletas (Solari).
- Recorrido de cada tren como línea de tiempo.
- Indica si hay tiempo real, si ha fallado o si es solo horario.
- Instalable como app y usable sin conexión con lo ya consultado.

## Cobertura

| Operador | Código | Tiempo real |
|---|---|---|
| Renfe Cercanías | `renfe` | Retrasos, supresiones y vías |
| Renfe AVE y Larga Distancia | `renfeld` | Retrasos, supresiones y vías |
| Metrovalencia | `metrovalencia` | Próximos trenes |
| FGC, TRAM d'Alacant, Euskotren, Metro Bilbao | `fgc`, `tramalacant`, `euskotren`, `metrobilbao` | — |
| Metro Ligero de Madrid, Metro de Lisboa, SNCF | `metroligero`, `metrolisboa`, `sncf` | — |

## Puesta en marcha

Requiere Node 22.13 o posterior. No hay nada que instalar.

```sh
npm run import                 # descarga e importa los operadores activos
npm run import -- ruta.zip     # o desde un zip o directorio local
npm start                      # http://localhost:5180
npm test
```

Datos de prueba: `npm run import -- test/fixtures/gtfs`. Para probar varios operadores: `RAILBOARD_SOURCES=renfe,metrovalencia npm run import`.

## Documentación

- [Arquitectura](ARCHITECTURE.md)
- [API](docs/API.md)
- [Operación y despliegue](docs/OPERACION.md)
- [Contribuir](CONTRIBUTING.md)
- [Fuentes y condiciones de los datos](docs/fuentes.md)

## Licencia

Código bajo [MIT](LICENSE). `web/solari/` deriva de [destinoteca](https://github.com/oierlauzi/destinoteca) y conserva su [licencia](web/solari/LICENSE). Los iconos son de [Lucide](https://lucide.dev), ISC ([texto](web/icons.LICENSE)).

Los datos no forman parte del repositorio ni de su licencia: cada uno es de su operador, con las condiciones de [docs/fuentes.md](docs/fuentes.md). Proyecto no oficial, sin relación con ningún operador.
