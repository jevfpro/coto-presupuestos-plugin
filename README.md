# Plugin Antigravity — Presupuestos Coto Ingeniería

Este plugin conecta el chat de **Google Antigravity** (incluida la app móvil en Android / Samsung Galaxy S26 e iOS / iPhone 16) directamente con el Sistema de Presupuestos PHP de **Coto Ingeniería Eléctrica**, sin necesidad de VPS ni servidores adicionales.

## Contenido del plugin

- `plugin.json`: manifiesto del plugin y 3 prompts sugeridos.
- `skills/presupuestos-coto/SKILL.md`: flujo operativo completo para cotizar con precios reales, tasa BCV oficial y enlaces de descarga temporales.
- `agents/alcance.md`: Agente de Alcance Eléctrico (normativa COVENIN 200 / CEN, entregables, exclusiones).
- `agents/costos.md`: Agente de Costos y Proveedores (búsqueda real de materiales, márgenes, USD/VES).
- `agents/revisor.md`: Agente Revisor Comercial y Técnico (auditoría de cantidades, totales, IVA 16%, vigencia).
- `agents/documental.md`: Agente Documental (guardado en el sistema y enlaces firmados PDF / `.xlsx` / `.xls`).
- `scripts/coto_cli.mjs`: utilitario ligero sin dependencias externas (Node.js 18+) que se comunica por HTTPS usando variables de entorno.

## 1. Generar una clave de acceso en el sistema web

1. Inicia sesión como **Administrador Principal** en el Sistema de Presupuestos.
2. Ve a **Configuración → Usuarios**.
3. En la sección **Accesos para Asistente desde Chat / Móvil**, presiona **+ Generar Clave**.
4. Escribe una etiqueta descriptiva (por ejemplo, `S26 Carlos` o `iPhone 16`) y selecciona el usuario responsable.
5. Copia la clave generada (`coto_...`). Solo se muestra una vez y puedes revocarla en cualquier momento.

> Por seguridad, las claves del asistente **no permiten** gestionar usuarios, cambiar contraseñas, crear/revocar claves, descargar/restaurar respaldos, modificar configuración general ni eliminar registros.

## 2. Variables de entorno requeridas

Configura estas dos variables en el entorno donde se ejecute Antigravity (nunca las escribas dentro del código ni en este repositorio):

- `COTO_API_URL`: dirección HTTPS del API del sistema (por ejemplo: `https://tu-dominio.com/coto/public/api/index.php`)
- `COTO_API_TOKEN`: la clave revocable generada en el paso 1 (`coto_...`)

### Ejemplo rápido de verificación (PowerShell)

```powershell
$env:COTO_API_URL="https://tu-dominio.com/coto/public/api/index.php"
$env:COTO_API_TOKEN="coto_TU_CLAVE_AQUI"
node scripts/coto_cli.mjs dashboard
```

### Ejemplo rápido de verificación (bash)

```bash
export COTO_API_URL="https://tu-dominio.com/coto/public/api/index.php"
export COTO_API_TOKEN="coto_TU_CLAVE_AQUI"
node scripts/coto_cli.mjs dashboard
```

## 3. Uso desde el teléfono (Samsung Galaxy S26 / iPhone 16)

1. Instala la app móvil oficial de **Google Antigravity** e inicia sesión con tu cuenta.
2. Selecciona tu proyecto **Remote** conectado al repositorio privado `jevfpro/coto-presupuestos-plugin` con las variables `COTO_API_URL` y `COTO_API_TOKEN` configuradas en **Settings → Environments**.
3. Conversa naturalmente por chat, por ejemplo:
   - *"Hazme un presupuesto para Industrias Metalúrgicas del Sur: un tablero TGBT 400A con analizador de redes y puesta en marcha, y pásame el PDF."*
   - *"¿Qué artículos de cables tienen precios desactualizados?"*
   - *"Cambia el presupuesto PRE-2026-0002 a estado En revisión y genera los enlaces de Excel y PDF."*

- **Carga segura de listas de precios desde chat:** el asistente puede desglosar listas enviadas en Excel, CSV, PDF, foto o texto, crear proveedores nuevos (`save-supplier`) y agregar/actualizar precios (`upsert-prices` / `save-price`) tras tu confirmación, manteniendo bloqueados el borrado y el reemplazo total de listas.

Los enlaces de descarga (`pdf_url`, `xlsx_url`, `xls_url`) están firmados temporalmente (24 horas por defecto), por lo que se abren directamente en el navegador del teléfono sin pedir inicio de sesión.

Consulta la guía completa paso a paso para ambos teléfonos en `../MANUAL_MOVIL_ANTIGRAVITY.md`.
