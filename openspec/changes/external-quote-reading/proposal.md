## Why

Electricidad y fontanería las hacen empresas externas que mandan un PDF. Hoy hay que copiar cada partida a mano. Además, la función que lee facturas no comprueba quién la llama y usa un modelo ya retirado.

## What Changes

- Se sube el PDF, la IA saca las partidas y el usuario las revisa antes de guardar.
- Margen por apartado: 10 % en fontanería y 0 % en electricidad, editable. IVA del 21 %, editable.
- Avisos si la suma no cuadra con el documento o si el presupuesto está caducado.
- El cliente no ve la empresa, el coste ni el margen.
- El original queda guardado en la obra.
- La función pasa a llamarse `analyzeDocument`, exige sesión y usa `gemini-3.6-flash`. Sirve también para los gastos.

## Impact

- `firestore.rules`: colección `source_pdfs`. **Hay que desplegar las reglas antes que la web.**
- `functions/`: nueva dependencia `firebase-admin`.
- `analyzeReceipt` sigue viva para la web publicada; se borra al publicar.
