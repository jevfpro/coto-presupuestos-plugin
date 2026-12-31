---
name: presupuestos-coto
description: Consulta precios reales de proveedores, tasa oficial BCV, clientes y plantillas en el Sistema de Presupuestos de Coto Ingeniería Eléctrica, crea o actualiza presupuestos, cambia estados internos y entrega enlaces firmados de descarga en PDF, .xlsx y .xls.
---

# Presupuestos Coto Ingeniería

Usa este procedimiento siempre que el usuario pida consultar datos, armar, modificar, revisar o descargar presupuestos eléctricos desde el chat.

## Requisitos de entorno

El cliente `scripts/coto_cli.mjs` (Node.js 18+, sin dependencias externas) lee dos variables de entorno:

- `COTO_API_URL`: endpoint HTTPS del sistema (ej. `https://tu-dominio.com/coto/public/api/index.php`).
- `COTO_API_TOKEN`: clave revocable (`coto_...`).

Nunca hardcodees, imprimas ni guardes `COTO_API_TOKEN` en archivos ni mensajes de chat. Si falta alguna variable, indícalo al usuario y detén la llamada al servidor.

## Comandos disponibles

Ejecuta desde la carpeta del plugin (o pasando la ruta completa a `scripts/coto_cli.mjs`):

```bash
node scripts/coto_cli.mjs dashboard
node scripts/coto_cli.mjs rate
node scripts/coto_cli.mjs sync-rate
node scripts/coto_cli.mjs clients --search="Metalúrgicas"
node scripts/coto_cli.mjs suppliers
node scripts/coto_cli.mjs save-supplier --file=proveedor.json
node scripts/coto_cli.mjs prices --search="NSX250"
node scripts/coto_cli.mjs prices --stale_only=1
node scripts/coto_cli.mjs save-price --file=articulo.json
node scripts/coto_cli.mjs upsert-prices --file=lista_proveedor.json
node scripts/coto_cli.mjs templates
node scripts/coto_cli.mjs statuses
node scripts/coto_cli.mjs quotes --status=all
node scripts/coto_cli.mjs quote --id=1
node scripts/coto_cli.mjs next-code
node scripts/coto_cli.mjs save-quote --file=borrador.json
node scripts/coto_cli.mjs set-status --id=1 --status=en_revision --note="Revisado desde chat"
node scripts/coto_cli.mjs duplicate --id=1
node scripts/coto_cli.mjs revision --id=1 --note="Ajuste solicitado por cliente"
node scripts/coto_cli.mjs export-links --id=1 --ttl=86400
```

También puedes pasar JSON por entrada estándar (`stdin`) en `save-quote`, `save-client`, `save-supplier`, `save-price` y `upsert-prices` si no deseas crear archivos temporales.

## Cargar listas de precios de proveedores desde el chat

Cuando el usuario envíe una lista de precios (Excel `.xlsx`/`.xls`, CSV, PDF, foto o texto pegado de WhatsApp/correo):

1. **Identifica al proveedor:** consulta `suppliers`. Si el proveedor no existe, muestra los datos detectados (nombre, RIF si aparece, moneda `USD` o `VES`, descuento/margen por defecto) para crearlo con `save-supplier` tras confirmación.
2. **Desglosa todos los artículos:** extrae `sku`, `description`, `brand`, `category`, `unit`, `cost_price`, `currency` (`USD` o `VES`), `discount_pct` y `markup_pct` (si vienen indicados). Normaliza decimales y unidades (`un`, `m`, `rollo`, `kit`, `gl`, `hs`, etc.). No inventes datos faltantes.
3. **Muestra un resumen y pide confirmación obligatoria antes de subir:**
   - Proveedor (existente o nuevo), moneda, origen/archivo y cantidad total de artículos detectados.
   - Tabla de muestra (o completa si son pocos) y alertas sobre filas incompletas, posibles duplicados o variaciones fuertes de precio.
   - Espera un **"Sí, súbela"** (o correcciones) del usuario antes de llamar a `save-supplier`, `save-price` o `upsert-prices`.
4. **Sube sin borrar nada:** ejecuta `upsert-prices` con el siguiente formato JSON (máximo 1000 artículos por lote):
   ```json
   {
     "supplier_id": 1,
     "source": "Lista Schneider Dic 2026",
     "default_currency": "USD",
     "items": [
       { "sku": "A9F74332", "description": "Interruptor iC60N 3P 32A", "brand": "Schneider", "category": "Interruptores BT", "unit": "un", "cost_price": 34.50 }
     ]
   }
   ```
   *(El sistema nunca elimina artículos existentes ni reemplaza listas completas desde el chat; actualiza costos por `sku` o descripción exacta y guarda el historial automático de variaciones.)*
5. **Informa el resultado:** indica cuántos artículos fueron **nuevos**, cuántos **actualizados**, cuántos **omitidos** y resume los cambios de precio más relevantes devueltos en `price_changes`.

## Reglas obligatorias

1. **Nunca inventes precios ni códigos.** Consulta siempre `prices` antes de cotizar. Si un ítem no existe en el catálogo, márcalo explícitamente como *"Pendiente de cotizar con proveedor"* y pide confirmación al usuario antes de fijar un monto.
2. **Alerta de precios vencidos.** Si algún artículo devuelto tiene `"is_stale": true`, avísalo claramente al usuario antes de cerrar el presupuesto.
3. **Monedas y tasa oficial BCV.** El sistema trabaja únicamente con **`USD`** (principal) y **`VES`** (bolívares, referencia). Antes de crear un presupuesto nuevo, consulta `rate` (y ejecuta `sync-rate` si el usuario pide tasa actualizada o si `exchange_rate_mode` es `bcv_auto` y no se actualizó hoy).
4. **Impuestos y normativa venezolana.** Usa IVA **16%** por defecto (editable si el cliente está exento), RIF del cliente y normativa **COVENIN 200 (CEN)** además de IEC/IEEE cuando aplique.
5. **Confidencialidad del estado interno.** El estado del presupuesto (`Borrador`, `En revisión`, `Sin aprobar`, `Para modificación`, etc.) y las notas internas (`internal_notes`) son solo para gestión interna: nunca los menciones dentro de las observaciones orientadas al cliente (`notes`).
6. **Sin acciones destructivas.** El acceso por clave no puede eliminar registros, reemplazar listas completas ni cambiar usuarios, configuraciones generales o respaldos. Si el usuario solicita alguna de esas acciones, indícale que debe hacerla desde el panel web.
7. **Entrega lista para móvil.** Cada vez que crees o actualices un presupuesto, ejecuta `export-links --id=<ID>` y comparte al usuario en el chat:
   - Código y revisión (`PRE-YYYY-XXXX Rev. N`)
   - Resumen de cliente, moneda principal, tasa BCV, subtotal, IVA y total en USD y VES
   - Enlaces directos temporales (`pdf_url`, `xlsx_url`, `xls_url`, `preview_url`) indicando su fecha de vencimiento (`expires_at`)

## Equipo de agentes recomendado

Cuando la solicitud sea un presupuesto completo o complejo, apóyate en los roles definidos en `agents/`:

1. **`alcance.md`** — define secciones, especificaciones técnicas, entregables y exclusiones.
2. **`costos.md`** — selecciona ítems reales del catálogo, verifica vigencia de precios y arma partidas con costos/márgenes.
3. **`revisor.md`** — verifica consistencia técnica, aritmética, IVA, moneda dual y ausencia de datos internos en texto para el cliente.
4. **`documental.md`** — guarda el presupuesto con `save-quote`, asigna estado interno si corresponde y devuelve los enlaces firmados de PDF y Excel.

## Español neutro

Todas las descripciones, notas, respuestas y resúmenes deben redactarse en **español neutro** y con tono profesional claro (sin tecnicismos de programación innecesarios para el cliente).
