# Contribuir

```sh
npm test
```

- Sin dependencias ni paso de compilación.
- Comentarios e interfaz en castellano; los comentarios explican el porqué.
- Un fichero nuevo en `web/` se añade a `FILES` (`src/app.ts`) y a `SHELL` (`web/sw.js`); una prueba lo comprueba.
- Cualquier cambio en `web/` sube `CACHE` en `web/sw.js`.

## Añadir un operador

1. Comprobar la licencia del GTFS y anotarla en `docs/fuentes.md`.
2. Añadirlo a `SOURCES` (`src/config.ts`).
3. Si no está en hora de Madrid, a `web/zones.js`.
4. Citar la fuente en `CREDITS` (`web/app.js`); icono de metro o tranvía en `MODE` (`web/status.js`).
5. Importar y revisar nombres, líneas y colores.
6. Activarlo en `despliegue/compose.yaml`.

## Añadir una fuente en tiempo real

Debe consultarse solo bajo demanda, compartir la respuesta en caché, tener tiempo límite, distinguir «no hay datos» de «no hay trenes» y poder desactivarse con una variable vacía.
