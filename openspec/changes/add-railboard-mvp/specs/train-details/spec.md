## ADDED Requirements

### Requirement: Ficha del servicio seleccionado

Railboard SHALL mostrar el origen, destino, línea y paradas ordenadas del viaje y fecha seleccionados, con las horas programadas disponibles.

#### Scenario: Abrir un tren desde los horarios
- **WHEN** el usuario pulsa una salida
- **THEN** ve la ficha del servicio correspondiente con la parada seleccionada resaltada

#### Scenario: Volver a la consulta
- **WHEN** el usuario regresa desde la ficha
- **THEN** recupera la estación y el día y la hora seleccionados
