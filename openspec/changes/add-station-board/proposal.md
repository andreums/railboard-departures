## Why

El horario en lista no sirve como panel de estación, y todas las líneas se ven con la misma insignia.

## What Changes

- Insignias de línea con el color de cada núcleo y línea.
- Panel de salidas a pantalla completa con el aspecto de los monitores actuales de ADIF (o de paletas Solari), sin marcas.

## Capabilities

### New Capabilities

- `line-badges`: Insignia de línea por núcleo y código.
- `station-board`: Panel de salidas programadas de una estación.

### Modified Capabilities

Ninguna.

## Impact

Web y API (campo `color` en salidas y ficha, y vías en tiempo real desde las posiciones de Renfe). El panel Solari deriva de destinoteca (MIT). Los colores salen del Railboard anterior, no del feed.
