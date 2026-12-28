#!/bin/sh
# Publica la versión actual en https://horarios.andresmartinezsoto.eu (contenedor propio).
set -e
cd "$(dirname "$0")/.."
npm test
rsync -azR --delete --exclude .DS_Store package.json src web despliegue ubuntu@andresmartinezsoto.eu:railboard-horarios/
ssh ubuntu@andresmartinezsoto.eu 'sudo docker compose -f railboard-horarios/despliegue/compose.yaml up -d --build'
sleep 5
curl -sf -o /dev/null https://horarios.andresmartinezsoto.eu/ && echo "Publicado"
