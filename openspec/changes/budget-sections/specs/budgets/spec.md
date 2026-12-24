## ADDED Requirements

### Requirement: Presupuesto por apartados
El sistema SHALL permitir rellenar cada apartado marcando trabajos de una lista.

#### Scenario: Trabajo con medidas
- **WHEN** se marca un trabajo en m² y una estancia con medidas
- **THEN** la medida se rellena sola y el importe es cantidad × precio, redondeado a céntimos

#### Scenario: Precio total por estancia
- **WHEN** se eligen dos baños y se pone un precio total a cada uno
- **THEN** el documento muestra cada baño con su total, sin medidas

#### Scenario: Precio total sin estancia
- **WHEN** se pone solo el precio total de un trabajo
- **THEN** el documento muestra la descripción y el total

#### Scenario: Precio único del apartado
- **WHEN** se elige precio único
- **THEN** el documento muestra los trabajos marcados y un solo importe

### Requirement: Solo sale lo rellenado
El documento del cliente SHALL omitir las columnas sin datos.

#### Scenario: Presupuesto sin medidas
- **WHEN** ningún trabajo tiene medidas
- **THEN** no aparecen las columnas de unidades, dimensiones, cantidad ni precio

### Requirement: Aviso de cobro doble
El sistema SHALL avisar, sin bloquear, si se marca un trabajo general junto con alguno detallado de su grupo.

#### Scenario: Demoliciones general y detallada
- **WHEN** se marcan «Demoliciones (general)» y «Demolición de suelo»
- **THEN** aparece el aviso y se puede guardar
