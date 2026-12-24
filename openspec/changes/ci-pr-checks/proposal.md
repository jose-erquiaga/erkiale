## Why

No hay ninguna comprobación automática: un cambio que no compila o que abre los datos de clientes puede llegar a `main`.

## What Changes

- Checks en cada PR a `main`: tipos, tests unitarios, build, reglas de Firestore, dependencias vulnerables, claves subidas por error y CodeQL.
- Dependabot semanal.

## Fuera de alcance

Desplegar en test y en producción. Necesita antes un proyecto de Firebase separado: hoy todo apunta a `erkiale-9459d`.

## Impact

- `.github/`, `.gitleaks.toml`, `tests/firestore.rules.test.mjs`, script `test:rules`. La app no cambia.
