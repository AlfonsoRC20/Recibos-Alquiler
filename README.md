# Recibos de alquiler

Aplicación web **instalable** (PWA) para gestionar propiedades en alquiler
(casas con habitaciones y plazas de garaje) y generar en PDF recibos, contratos
y resúmenes de suministros (agua, luz, gas, internet y comunidad). Incluye tabla
de pagos con deuda acumulada e IPC para los garajes y una pestaña de rendimiento
(ingresos − gastos) por propiedad.

**Todos los datos se guardan solo en tu dispositivo** (IndexedDB del navegador).
No hay servidor, ni cuentas, ni base de datos en internet: funciona sin conexión,
no se pausa nunca y nadie más ve tus datos.

> **Estado:** app local instalable (PWA). Ver [ROADMAP.md](ROADMAP.md).

## Qué hace

- Varias propiedades (casas y garajes); dentro de cada una se elige qué gestionar.
  El orden del menú es siempre **Contrato → Pagos (y suministros) → Rendimiento → Editar**.
- **Casas:** **Pagos y suministros** (pestañas Recibos, Pagos, Suministros, Historial y
  Habitaciones), **Contrato** (Datos, Inventario y Contratos guardados) y **Rendimiento**.
- **Garajes:** menú propio con **Contrato**, **Pagos y recibos** (Emitir recibo, Tabla de
  pagos y Recibos emitidos), **Comunidad**, **Rendimiento** y Editar. La ficha de la plaza
  guarda inquilino/a (nombre, DNI/NIE, dirección y teléfono, sin matrícula), precio
  mensual, IPC y deuda inicial.
- **Tabla de pagos del garaje** (solo consulta): Mes, € alquiler, Fecha del ingreso,
  Del mes de, Inquilino/a, Cantidad ingresada €, Falta y Debe Total. El IPC actualiza la
  renta y la deuda se arrastra mes a mes; los meses ya transcurridos sin recibo cuentan
  como pendientes a la última renta conocida y los futuros no suman deuda. Navegación por
  años. Al emitir un recibo con fecha de pago el mes queda pagado; se puede ingresar una
  cantidad parcial, deshacer el pago, marcarlo como completo o eliminar el recibo. Los
  recibos guardan el inquilino de ese mes, así que el histórico se conserva al cambiar de
  inquilino.
- Historial de recibos con numeración correlativa por año (`2026-0001`), un solo recibo
  emitido por habitación y mes, anulación, «quitados» y borrado definitivo.
- **Cuadrícula de pagos** dentro de «Pagos y suministros → Pagos»: pagado/pendiente por
  habitación y mes, con acceso a los recibos del mes elegido, y **tabla de pagos del piso**
  (solo lectura) con esperado, recibido y pendiente por mes. La tabla de pagos del piso
  también se ve en «Contrato».
- **Contrato de arrendamiento** para casa (habitación) y para plaza de garaje, con campos
  editables y validación. Al descargar el PDF se guarda una instantánea en **Contratos
  guardados**: se puede volver a descargar, cargar para corregir, actualizar o eliminar, y
  se conserva aunque cambie el inquilino.
- **Suministros:** agua, luz, gas, internet y comunidad (la comunidad está también
  disponible en garajes). Cada factura registra fecha de cargo en la cuenta del
  propietario, fecha de notificación al inquilino y fecha de pago del inquilino; hasta que
  hay fecha de pago el estado es **«Debe»**. En viviendas con un solo inquilino pagador
  (reparto «único») se repercute el importe de cada factura y se da por recibido al
  marcarlo pagado; en viviendas con reparto por habitaciones se compara con la parte fija
  de cada recibo. El **Resumen mensual** muestra facturas,
  cobrado, recibido y la diferencia (recibido − pagado), con PDF mensual. Los recibos de
  alquiler van aparte de los suministros.
- **Rendimiento** por propiedad y año: ingresos (recibos de alquiler, suministros cobrados
  y, en garajes, cantidades ingresadas) menos gastos apuntados (IBI, cuotas de comunidad
  incluidas extraordinarias, reparaciones y arreglos, máquinas o útiles nuevos, seguros y
  otros), con totales por concepto y edición/borrado de gastos.
- Recibo, recibo de garaje, contrato y resumen de suministros en PDF generados en el
  navegador, con el importe en letras.
- **PIN opcional** que se pide al abrir la app y botón «Bloquear».
- **Copias de seguridad**: exportar e importar todos los datos en un archivo JSON y aviso
  si llevas más de 30 días sin hacer copia. Las copias de la versión anterior (sin
  contratos ni gastos) se importan sin problema.
- **Instalable** en móvil, tablet y ordenador y utilizable **sin conexión**; diseño
  adaptable para usarla en el móvil.
- Datos de ejemplo (para la demo pública) si la app está vacía.

## Cómo usarla

### En tu dispositivo (recomendado)

1. Abre la URL publicada (por ejemplo, la de Vercel) en Chrome/Edge (PC o Android)
   o en Safari (iPhone/iPad).
2. Instálala como app: icono de instalar en la barra de direcciones, o
   «Añadir a pantalla de inicio» en el móvil.
3. Opcional: **Mis datos → PIN de apertura** para activar el PIN.
4. Haz una **copia de seguridad** desde **Mis datos → Exportar copia**.

> Tus datos se guardan en el navegador de **ese** dispositivo y para **esa** dirección
> exacta. Si usas otro dispositivo, otro navegador o cambias de dominio, empiezas con la
> app vacía: exporta la copia en un sitio e impórtala en el otro. Evita las URLs de
> *preview* de Vercel para datos reales (cada dirección tiene su propio almacén).
> No uses el modo incógnito ni borres los datos del sitio.

### En local

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # comprueba tipos y genera dist/ (incluye sw.js para sin conexión)
npm run preview  # sirve dist/ para probar la PWA
```

## Copias de seguridad

- **Mis datos → Exportar copia** descarga `recibos-alquiler-copia-AAAA-MM-DD.json`.
  Incluye perfil, propiedades, habitaciones, recibos, pagos, garajes, facturas de
  suministros, contratos guardados y gastos. No incluye el PIN.
- **Mis datos → Importar copia** valida el archivo y reemplaza todos los datos actuales.
  Las copias antiguas (versión 1, sin contratos ni gastos) son compatibles y se completan
  con listas vacías. Las copias de una versión más nueva que la app se rechazan.
- Si nunca has exportado una copia o han pasado más de 30 días, la app muestra un aviso.
- Guarda las copias fuera de este dispositivo (OneDrive, Google Drive, pendrive…).
  **No las subas al repositorio**: contienen datos personales y `.gitignore` + CI lo bloquean.

## Migrar desde la versión con Supabase (solo una vez)

Si venías de la versión anterior, que guardaba los datos en Supabase:

1. `npm install`
2. `npm run exportar-supabase` — pide el correo y la contraseña de tu cuenta de Supabase
   y lee la URL y la clave `anon` de `.env.local` (o de las variables `VITE_SUPABASE_URL` y
   `VITE_SUPABASE_ANON_KEY`). También acepta `SUPABASE_EMAIL` / `SUPABASE_PASSWORD` y `--salida <ruta>`.
   Si el proyecto estaba pausado, el script avisa con `HTTP 521`: reanúdalo antes en
   <https://supabase.com/dashboard> (Restore/Resume), espera 1–2 minutos y reintenta.
3. Genera `recibos-alquiler-copia-AAAA-MM-DD.json` con todos tus datos.
4. Abre la app → **Mis datos → Importar copia** → elige ese archivo.
5. Comprueba propiedades, habitaciones, recibos, pagos, garajes, facturas, contratos y
   gastos. Después ya puedes borrar el proyecto de Supabase.

El script está en `scripts/exportar-supabase.mjs`. El archivo generado contiene datos
personales: no lo subas a GitHub y bórralo cuando ya no lo necesites.

## Datos de ejemplo

En una instalación vacía aparece el botón **Cargar datos de ejemplo** (útil para la demo
pública). Sustituye los datos actuales por unos de mentira; no metas datos reales en una
demo que uses para enseñar la app.

## Scripts

| Comando | Función |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas (datos locales, PIN, copias, letras, PDF, tabla de pagos de garaje, rendimiento y pantallas) |
| `npm run build` | Comprobación de tipos, compilación y service worker |
| `npm run preview` | Sirve la versión compilada |
| `npm run exportar-supabase` | Exporta los datos de la versión antigua de Supabase |

## Estructura

```
src/lib/db.ts        Apertura de IndexedDB y transacciones (versión 2: incluye contratos y gastos)
src/lib/datos.ts     Operaciones y reglas (propiedades, habitaciones, recibos, pagos, garajes, facturas, contratos, gastos)
src/lib/copias.ts    Exportar / importar copias JSON (v2, compatible con v1) y recordatorio
src/lib/pagosGaraje.ts  Tabla de pagos del garaje: renta con IPC, ingresos, falta y deuda acumulada
src/lib/rendimiento.ts  Cálculo de ingresos − gastos por propiedad y año
src/lib/pin.ts       PIN opcional (PBKDF2 con WebCrypto)
src/lib/ejemplo.ts   Datos de ejemplo
src/lib/             letras, PDF de recibo, garaje, suministros, contrato y garaje (cálculo total con IPC)
src/components/      Propiedades, PropiedadMenu, PropiedadForm, Recibos, Pagos, Historial, Habitaciones, Contrato, PlazaGaraje, Alg, Rendimiento, SeccionRecibos, Bloqueo, MisDatos, Copias, PinAjustes…
public/              manifest.webmanifest e iconos de la PWA
scripts/             exportar-supabase.mjs (migración desde la versión antigua)
legacy/fase0/        Versión inicial sin servidor (datos de ejemplo)
```

## Privacidad

Los datos (DNI, IBAN, direcciones, importes) se quedan en tu dispositivo y no se envían
a ningún servidor. El PIN es una barrera de acceso, no cifra el almacenamiento. Lee
[SECURITY.md](SECURITY.md). Nunca subas copias JSON, PDFs ni hojas de cálculo.

Consulta [MANTENIMIENTO.md](MANTENIMIENTO.md) para la rutina mensual, copias y solución
de problemas.

## Licencia

MIT.
