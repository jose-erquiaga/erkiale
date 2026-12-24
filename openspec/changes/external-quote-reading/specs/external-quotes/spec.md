## ADDED Requirements

### Requirement: Lectura de documentos externos
El sistema SHALL extraer las partidas de un PDF o foto y permitir corregirlas antes de guardar.

#### Scenario: Presupuesto con tabla
- **WHEN** se sube un PDF con cantidades y precios
- **THEN** cada fila es una partida con su cantidad y su precio

#### Scenario: Factura con texto libre
- **WHEN** el documento tiene un texto y un importe
- **THEN** sale una sola partida con el texto completo y el importe sin IVA

#### Scenario: Fallo de lectura
- **WHEN** la IA no responde
- **THEN** el documento queda adjunto y las partidas se pueden escribir a mano

### Requirement: Comprobación de importes
El sistema SHALL avisar si las partidas no suman la base del documento.

#### Scenario: Falta una partida
- **WHEN** la suma difiere del total sin IVA impreso
- **THEN** se muestran los dos importes y se puede guardar igualmente

### Requirement: Datos internos
El documento del cliente SHALL NOT mostrar la empresa externa, el coste ni el margen.

#### Scenario: Fontanería con margen
- **WHEN** el coste es 93,00 € y el margen 10 %
- **THEN** el cliente ve 102,30 € sin IVA

### Requirement: Acceso a la lectura
La función SHALL responder solo a las cuentas autorizadas.

#### Scenario: Petición sin sesión
- **WHEN** llega una petición sin token válido
- **THEN** responde 401 y no llama a la IA
