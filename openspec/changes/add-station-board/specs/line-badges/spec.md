## ADDED Requirements

### Requirement: Insignia por núcleo y línea

Railboard SHALL identificar cada línea con una insignia propia cuyo color depende del núcleo y del código, con texto legible sobre ese color.

#### Scenario: Mismo código en dos núcleos
- **WHEN** se muestran la C3 de València y la C3 de Madrid
- **THEN** cada una usa el color de su núcleo

#### Scenario: Línea sin color conocido
- **WHEN** no hay color para una línea
- **THEN** se usa un color neutro
