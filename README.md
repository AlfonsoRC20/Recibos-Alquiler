# Recibos de alquiler

Aplicación web **instalable** (PWA) para gestionar propiedades en alquiler
(casas con habitaciones y plazas de garaje) y generar en PDF recibos, contratos
y resúmenes de agua, luz y gas.

**Todos los datos se guardan solo en tu dispositivo** (IndexedDB del navegador).
No hay servidor, ni cuentas, ni base de datos en internet: funciona sin conexión,
no se pausa nunca y nadie más ve tus datos.

> **Estado:** app local instalable (PWA). Ver [ROADMAP.md](ROADMAP.md).

## Qué hace

- Varias propiedades (casas y garajes); dentro de cada una se elige qué gestionar.
- **Casas:** Recibos de alquiler (pestañas Recibos, Pagos, Historial y Habitaciones),
  Contrato (Datos e Inventario) y Agua, luz y gas (Facturas, Resumen mensual y Configuración).
- **Garajes:** al abrir uno se entra directamente en su **Plaza de garaje**, con precio
  mensual, fecha de pago e IPC y pestañas Emitir recibo y Recibos emitidos.
- Historial de recibos con numeración correlativa por año (`2026-0001`), un solo recibo
  emitido por habitación y mes, anulación, «quitados» y borrado definitivo.
- **Cuadrícula de pagos** dentro de «Recibos de alquiler»: pagado/pendiente por
  habitación y mes, con acceso a los recibos del mes elegido.
- Contrato de arrendamiento en PDF a partir de un modelo con campos editables.
- Agua, luz y gas: facturas reales de cada compañía, comparación mensual con lo que se
  cobra a los inquilinos y resumen en PDF.
- Recibo, recibo de garaje y resumen en PDF generados en el navegador, con el importe en letras.
- **PIN opcional** que se pide al abrir la app y botón «Bloquear».
- **Copias de seguridad**: exportar e importar todos los datos en un archivo JSON y aviso
  si llevas más de 30 días sin hacer copia.
- **Instalable** en móvil, tablet y ordenador y utilizable **sin conexión**.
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
  Incluye perfil, propiedades, habitaciones, recibos, pagos, garajes y facturas. No incluye el PIN.
- **Mis datos → Importar copia** valida el archivo y reemplaza todos los datos actuales.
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
5. Comprueba propiedades, habitaciones, recibos, pagos, garajes y facturas. Después ya
   puedes borrar el proyecto de Supabase.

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
| `npm test` | Pruebas (datos locales, PIN, copias, letras, PDF) |
| `npm run build` | Comprobación de tipos, compilación y service worker |
| `npm run preview` | Sirve la versión compilada |
| `npm run exportar-supabase` | Exporta los datos de la versión antigua de Supabase |

## Estructura

```
src/lib/db.ts        Apertura de IndexedDB y transacciones
src/lib/datos.ts     Operaciones y reglas (propiedades, habitaciones, recibos, pagos, garajes, facturas)
src/lib/copias.ts    Exportar / importar copias JSON y recordatorio
src/lib/pin.ts       PIN opcional (PBKDF2 con WebCrypto)
src/lib/ejemplo.ts   Datos de ejemplo
src/lib/             letras, PDF de recibo, garaje, suministros y contrato
src/components/      Propiedades, Recibos, Pagos, Historial, Habitaciones, Contrato, PlazaGaraje, Agua-luz-gas, Bloqueo, MisDatos, Copias, PinAjustes…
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
