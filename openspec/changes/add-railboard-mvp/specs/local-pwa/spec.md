## ADDED Requirements

### Requirement: Estaciones favoritas locales

Railboard SHALL permitir guardar y quitar estaciones en el dispositivo y consultarlas sin cuenta.

#### Scenario: Una estación guardada
- **WHEN** el usuario vuelve a abrir Railboard con una estación guardada
- **THEN** se abre su horario

#### Scenario: Varias estaciones guardadas
- **WHEN** el usuario vuelve a abrir Railboard con varias estaciones guardadas
- **THEN** ve hasta tres salidas agrupadas por estación y puede abrir cada horario completo

### Requirement: Instalación y fallo de red

Railboard SHALL ser instalable en navegadores compatibles y distinguir una consulta guardada de una respuesta disponible por red.

#### Scenario: Abrir la app instalada
- **WHEN** el usuario abre la PWA en el mismo perfil del navegador
- **THEN** recupera sus estaciones guardadas en ese dispositivo

#### Scenario: Fallo con consulta guardada
- **WHEN** falla la red y existe una respuesta guardada para la estación y fecha solicitadas
- **THEN** la app muestra esa respuesta con la hora de última consulta y la indicación de datos guardados

#### Scenario: Fallo sin consulta guardada
- **WHEN** no se puede consultar el horario y no existe una respuesta guardada compatible
- **THEN** la app muestra un error de consulta y ofrece reintentar
