## ADDED Requirements

### Requirement: Búsqueda de estación

Railboard SHALL buscar estaciones por coincidencia parcial, ignorando mayúsculas y acentos, e identificar su operador.

#### Scenario: Búsqueda sin tilde
- **WHEN** el usuario busca «Valencia Nord»
- **THEN** el resultado incluye «València Nord» y su operador

### Requirement: Horarios de una estación

Railboard SHALL mostrar salidas programadas por orden cronológico para el día y hora seleccionados. Cada salida SHALL incluir línea, destino y hora de salida, con vía cuando esté disponible y sea fiable.

#### Scenario: Consultar ahora o más tarde
- **WHEN** el usuario abre una estación o cambia el día y la hora
- **THEN** ve las salidas desde el instante correspondiente y su carácter programado

#### Scenario: Excepción y cambio de día
- **WHEN** una consulta cruza medianoche y el servicio de la víspera contiene una hora GTFS de 25:10:00
- **THEN** esa salida se asigna a la 01:10 civil del día siguiente si el calendario y sus excepciones mantienen el servicio activo

#### Scenario: Día cubierto sin trenes
- **WHEN** el horario cubre el día pero ya no hay salidas
- **THEN** se indica que no quedan salidas programadas para ese día

#### Scenario: Fecha fuera de cobertura
- **WHEN** el horario no cubre el día solicitado
- **THEN** se indica que no hay horarios publicados para esa fecha
