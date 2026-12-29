# Operación y despliegue

## Variables de entorno

| Variable | Por defecto |
|---|---|
| `PORT` | 5180 |
| `RAILBOARD_DB` | `data/railboard.db` |
| `RAILBOARD_SOURCES` | `renfe` (lista separada por comas) |
| `RAILBOARD_IMPORT_HOURS` | 0: sin importación automática |
| `RAILBOARD_FEED` | ZIP de Cercanías en `ssl.renfe.com` |
| `RAILBOARD_REALTIME` | Posiciones de Renfe (vías); vacía las desactiva |
| `RAILBOARD_DELAYS`, `RAILBOARD_DELAYS_LD` | Retrasos de Renfe; vacías los desactivan |
| `RAILBOARD_ARRIVALS` | Consulta de Metrovalencia; vacía la desactiva |

Para instalar la app en un móvil hay que servirla por HTTPS.

El panel de Adif lo consulta el navegador: se desactiva dejando `ADIF_URL` vacía en `web/adif.js`. La cabecera `Content-Security-Policy` debe permitir `connect-src wss://info.adif.es`.

## Publicar

```sh
./despliegue/subir.sh
```

Pasa las pruebas, copia `package.json`, `src/`, `web/` y `despliegue/` por `rsync` y reconstruye el contenedor `railboard-horarios` (puerto local 8090, importación cada 24 h, datos en el volumen `datos`). El sitio Apache (`despliegue/apache.conf`) y el certificado se instalan una vez.

Si cambia `despliegue/apache.conf`, aplicar antes el cambio en el sitio HTTPS del servidor (`horarios-le-ssl.conf`), validar con `apache2ctl configtest`, recargar y solo entonces publicar: el service worker guarda la página con las cabeceras que tenía.

Después de publicar, comprobar que `/sw.js` sirve la versión nueva de la caché.

## Cuando algo falla

| Síntoma | Qué mirar |
|---|---|
| «Sin tiempo real ahora» | `docker logs` del contenedor: cada fuente escribe «… no disponible» |
| Un operador no se actualiza | Salida del importador: el feed caducado o con referencias rotas no se activa |
| El móvil muestra la versión anterior | Falta subir `CACHE` en `web/sw.js`, o cerrar y abrir la app |
| Metro de Lisboa caducado | Su URL cambia con cada publicación: actualizarla en `src/config.ts` |
