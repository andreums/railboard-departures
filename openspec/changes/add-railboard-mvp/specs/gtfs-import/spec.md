## ADDED Requirements

### Requirement: Publicación atómica del horario

Railboard SHALL importar estaciones, líneas, viajes, pasos por parada y calendarios GTFS y activar cada versión únicamente tras validar sus referencias y cobertura.

#### Scenario: Renovación del horario
- **WHEN** una importación completa supera la validación
- **THEN** la API sirve la nueva versión con su fecha de importación

#### Scenario: Fallo de actualización
- **WHEN** una descarga o validación falla
- **THEN** la última versión válida sigue activa con su cobertura original
