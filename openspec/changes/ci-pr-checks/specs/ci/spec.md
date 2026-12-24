## ADDED Requirements

### Requirement: Comprobación de cada PR
Cada PR a `main` SHALL ejecutar tipos, tests unitarios, build, pruebas de reglas y auditoría de seguridad.

#### Scenario: Un test falla
- **WHEN** un PR rompe un test, los tipos o el build
- **THEN** el check sale en rojo

#### Scenario: Una regla abre los datos
- **WHEN** un cambio en `firestore.rules` deja leer o escribir a una cuenta ajena
- **THEN** el check de reglas sale en rojo

### Requirement: Sin contacto con producción
Los checks SHALL NOT leer ni escribir en el proyecto real de Firebase.

#### Scenario: Pruebas de reglas
- **WHEN** se ejecutan las pruebas de reglas
- **THEN** usan el emulador con un proyecto `demo-`
