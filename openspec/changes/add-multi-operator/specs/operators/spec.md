## ADDED Requirements

### Requirement: Varios operadores

Railboard SHALL importar cada operador activado por separado y mostrar sus estaciones con su nombre, sus colores y su atribución.

#### Scenario: Falla un operador
- **WHEN** falla la importación de uno
- **THEN** los demás se importan y el que falla conserva su versión anterior
