## Why

El catálogo Gremio → Estancia → Tipo → Subcategoría → Ítem obliga a demasiados pasos para hacer un presupuesto. El gerente quiere marcar trabajos en una lista y poner medidas solo cuando le convenga.

## What Changes

- El presupuesto se divide en apartados: albañilería, pintura y carpintería (lista con checks); electricidad y fontanería (PDF externo, entrega 2).
- Estancias por obra con suelo, perímetro y altura, que rellenan las medidas de cada trabajo.
- Precio por medidas, por estancia, por trabajo o único para el apartado. En el PDF solo sale lo rellenado.
- IVA por apartado, 21 % por defecto.
- Lista de trabajos ampliable, para una obra o para siempre.
- El catálogo anterior sigue disponible hasta validar esta entrega.

Entregas siguientes: (2) lectura de PDF de electricidad y fontanería; (3) numeración, anticipos y factura final.

## Impact

- `budget_items` e `invoice_items`: campos nuevos opcionales. Una partida sin `section` es del catálogo anterior.
- `projects.rooms`: estancias de la obra.
- `settings/works`: cambios sobre la lista de `src/data/works.ts`.
- `firestore.rules` no cambia.
