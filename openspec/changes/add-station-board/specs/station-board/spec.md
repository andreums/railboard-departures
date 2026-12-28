## ADDED Requirements

### Requirement: Panel de salidas programadas

Railboard SHALL mostrar las próximas salidas de una estación en un panel de estación, TFT por defecto, LED o paletas Solari a elección, indicando que son horarios programados y sin inventar vía ni estado del tren.

#### Scenario: Abrir el panel
- **WHEN** el usuario pulsa «Panel» en una estación
- **THEN** ve hora, destino y línea de las próximas salidas, y puede volver a la estación

#### Scenario: Sin red
- **WHEN** falla la red y hay un horario guardado
- **THEN** el panel lo muestra e indica que son datos guardados

#### Scenario: Sin salidas
- **WHEN** no quedan salidas o la fecha no está publicada
- **THEN** el panel distingue un caso del otro

### Requirement: Vía en tiempo real

Railboard SHALL mostrar la vía de una salida cuando la fuente en tiempo real de Renfe la publica para ese viaje en esa estación, y dejarla en blanco en cualquier otro caso.

#### Scenario: Tren llegando a la estación
- **WHEN** la fuente informa la vía de un viaje que sale en la próxima hora
- **THEN** se ve en el panel y en la lista

#### Scenario: Dato ausente o antiguo
- **WHEN** no hay dato reciente o la fuente no responde
- **THEN** la salida se muestra sin vía

### Requirement: Recorrido desde cualquier salida

Railboard SHALL abrir el recorrido del tren al tocar una salida, en la lista o en el panel, y las salidas de una estación al tocar una parada.

#### Scenario: Tocar el tren en el panel
- **WHEN** el usuario toca una fila del panel
- **THEN** ve todas sus paradas, con la de partida marcada
