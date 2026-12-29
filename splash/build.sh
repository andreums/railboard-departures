#!/bin/sh
# Genera web/splash.webp: fotogramas con Remotion y animación de una sola pasada con img2webp.
set -e
cd "$(dirname "$0")"
rm -rf out
mkdir -p public && cp ../web/icon-512.png public/
npx remotion render src/index.jsx Splash out --sequence --image-format=png \
  ${CHROME:+--browser-executable="$CHROME"}
img2webp -loop 1 -d 42 -lossy -q 80 -m 6 out/*.png -o ../web/splash.webp
