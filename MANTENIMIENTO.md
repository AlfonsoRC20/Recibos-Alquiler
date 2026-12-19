# Mantenimiento

Guía para el uso real de la aplicación: **una sesión al mes**.

No hay servidores que administrar ni bases de datos que se pausen. Vercel sirve
archivos estáticos desde su CDN y tus datos viven únicamente en el navegador del
dispositivo donde usas la app. Lo único que hay que cuidar es **hacer copias de
seguridad**.

## Arquitectura

| Pieza | Dónde vive | ¿Se apaga sola? | Coste en reposo |
|---|---|---|---|
| App (React + Vite, PWA) | Vercel (CDN) | No | 0 € |
| Tus datos | IndexedDB del navegador de tu dispositivo | Si borras los datos del navegador, sí (por eso hay copias) | 0 € |
| PDFs | Se generan en el navegador | — | 0 € |
| Copias de seguridad | Archivo JSON donde tú lo guardes (OneDrive, pendrive…) | Depende de ti | 0 € |

Sin Supabase, sin login, sin pings y sin pausas.

## Rutina mensual

1. Abre la app (o el icono instalado). Si tienes PIN, introdúcelo.
2. Trabaja con normalidad: recibos, pagos, suministros…
3. Al terminar, entra en **Mis datos → Exportar copia** y guarda el archivo
   `recibos-alquiler-copia-AAAA-MM-DD.json` en tu nube o en un pendrive.
4. Si quieres usar los datos en otro dispositivo, lleva ese archivo y usa
   **Mis datos → Importar copia** en el otro.
5. Revisa de vez en cuando que la copia abre y que los datos están.

La app avisa con un recuadro si nunca has exportado una copia o si han pasado
más de 30 días desde la última.

## Copias de seguridad

Los datos solo están en el almacenamiento local del navegador (IndexedDB). Se
pierden si:

- borras los datos de navegación / «datos de sitios» de ese dominio,
- usas el modo incógnito (no guarda nada al cerrarlo),
- desinstalas o restableces el navegador o el dispositivo,
- en iPhone/iPad, si usas Safari sin instalar la app y pasas mucho tiempo sin abrirla
  (Safari puede liberar almacenamiento de webs no instaladas).

Por eso:

- **Instala la app** en la pantalla de inicio (menos probabilidad de que el navegador
  libere el almacenamiento).
- **Exporta una copia cada mes** y guárdala fuera del dispositivo.
- Conserva al menos las 3 últimas copias.
- Las copias contienen datos personales (DNI, IBAN, direcciones). Guárdalas en tu nube
  privada o cifradas, y bórralas cuando ya no las necesites. No las subas a GitHub:
  `.gitignore` y el CI bloquean los nombres `recibos-alquiler-copia-*.json` y `copia*.json`.

### Restaurar una copia

**Mis datos → Importar copia** y elige el archivo JSON. Se validan los datos y, si
todo es correcto, se reemplazan todos los datos actuales (operación atómica: si el
archivo no es válido, no se toca nada).

### Cambiar de dispositivo o de dirección

Los datos pertenecen a la combinación **navegador + dispositivo + dirección exacta**
de la app. Si cambias de móvil, de navegador o de dominio (por ejemplo de una URL de
*preview* de Vercel a la de producción), la app aparecerá vacía: exporta la copia en
el origen antiguo e impórtala en el nuevo. No mezcles orígenes con datos reales.

No hay sincronización automática entre dispositivos: el dispositivo donde trabajas es
el que manda y los demás reciben la copia cuando la importas.

## PIN de apertura (opcional)

- Se activa, cambia o quita en **Mis datos → PIN de apertura**.
- Se pide al abrir la app y se puede bloquear al momento con el botón **Bloquear**.
- Es una barrera para que otra persona con acceso a tu dispositivo desbloqueado no vea
  tus datos. **No cifra** la base de datos: alguien con conocimientos y acceso al
  navegador podría leerla.
- **No se puede recuperar si lo olvidas.** Si lo olvidas, tendrás que borrar los datos
  del sitio en el navegador (se pierden los datos) y restaurar la última copia que
  tengas. Por eso es importante exportar copias.

## Instalar como app (PWA)

- **Android (Chrome/Edge):** menú ⋮ → «Instalar app» o «Añadir a pantalla de inicio».
- **iPhone/iPad (Safari):** Compartir → «Añadir a pantalla de inicio».
- **PC (Chrome/Edge):** icono de instalar en la barra de direcciones.

Una vez instalada se abre a pantalla completa y funciona sin conexión (el service
worker guarda en caché el HTML, el JavaScript, el CSS y los iconos). Para actualizar
a una versión nueva hace falta haber abierto la app al menos una vez con conexión.

## Migrar desde la versión con Supabase

La app antigua guardaba los datos en Supabase y se pausaba a los 7 días sin actividad.
Para pasar los datos a la app local:

1. `npm install`
2. `npm run exportar-supabase`
   - Usa la URL y la clave `anon` de `.env.local` (o de `VITE_SUPABASE_URL` /
     `VITE_SUPABASE_ANON_KEY`).
   - Pide el correo y la contraseña de tu cuenta de Supabase (no se guardan).
   - Genera `recibos-alquiler-copia-AAAA-MM-DD.json` en la carpeta actual. Puedes
     indicar otro destino con `--salida "C:\Backups\mis-datos.json"`.
   - Si el proyecto de Supabase está pausado, el script avisará con un error
     `HTTP 521` / «no responde». Entra en <https://supabase.com/dashboard>, abre el
     proyecto y pulsa **Restore project** / **Resume project**; espera 1–2 minutos y
     vuelve a ejecutar el script. Si el proyecto llevaba mucho tiempo pausado o se
     eliminó, los datos pueden no recuperarse: Supabase suele avisar en el panel.
3. Abre la app nueva → **Mis datos → Importar copia** → elige el archivo.
4. Comprueba propiedades, habitaciones, recibos, pagos, garajes y facturas.
5. Cuando estés tranquilo/a, borra el archivo de exportación del equipo si ya tienes
   copias guardadas en un sitio seguro, y elimina el proyecto de Supabase.

## Vercel

**No pauses el proyecto.** La app es estática, se sirve desde CDN, no duerme y no
cuesta nada en reposo. Si la pausas, los visitantes ven un error 503 y no ahorras nada
en el plan Hobby.

Revisa una vez al mes:

- [ ] El último despliegue de `main` está en verde.
- [ ] Ya no hacen falta las variables `VITE_SUPABASE_URL` ni `VITE_SUPABASE_ANON_KEY`:
      puedes borrarlas de **Settings → Environment Variables**.
- [ ] No existe ninguna variable con datos personales ni secretos.
- [ ] Abre la app publicada y comprueba que carga y que ves tus datos.

## Si la app no funciona

| Síntoma | Causa probable | Solución |
|---|---|---|
| La app se abre vacía | Otro dispositivo, navegador u origen; o se borraron los datos del sitio | Exporta/importa la copia; usa siempre la misma dirección y navegador |
| «No se pudieron leer los datos… bloqueada por otra pestaña» | Otra pestaña con la app abierta | Cierra las demás pestañas de la app y recarga |
| Pide PIN y no lo recuerdas | PIN olvidado (no se puede recuperar) | Borra los datos del sitio en el navegador y restaura la última copia |
| «No se pudo importar: El archivo no es una copia…» | Archivo equivocado | Elige un `recibos-alquiler-copia-*.json` exportado por la app o por el script |
| «La copia se creó con una versión más nueva…» | Copia de una versión futura | Actualiza la app (recarga con conexión) antes de importarla |
| `npm run exportar-supabase` dice «El proyecto de Supabase no responde (HTTP 521)» o «No se pudo conectar (ENOTFOUND)» | Proyecto de Supabase pausado (o eliminado), sin conexión o URL incorrecta en `.env.local` | Reanuda el proyecto en <https://supabase.com/dashboard> (Restore/Resume), espera 1–2 minutos y reintenta; revisa `VITE_SUPABASE_URL` |
| No aparece la opción de instalar | Falta HTTPS, ya está instalada o el navegador no lo permite | Usa la URL de producción (HTTPS) en Chrome/Edge/Safari; en iPhone, «Añadir a pantalla de inicio» |
| Los cambios no se ven tras un despliegue | El service worker sirve la versión anterior | Cierra y vuelve a abrir la app con conexión; si no, recarga forzada |
| Un recibo no se emite: «Ya hay un recibo emitido…» | Ya existe un recibo de esa habitación y mes | Anúlalo en «Historial» y emite otro |

## Costes

| Servicio | Plan | Coste |
|---|---|---|
| Vercel | Hobby | 0 € |
| Almacenamiento local (IndexedDB) | — | 0 € |
| Copias (tu nube o pendrive) | El que ya tengas | 0 € |
| Dominio (opcional) | — | ~10 €/año |

## Referencias

- [Vercel: Managing projects](https://vercel.com/docs/projects/managing-projects)
- [SECURITY.md](SECURITY.md)
