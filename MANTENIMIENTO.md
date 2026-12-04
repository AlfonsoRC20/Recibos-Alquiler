# Mantenimiento

Guía para el uso real de la aplicación: **una sesión al mes**.

No hay servidores que administrar. Vercel sirve archivos estáticos desde su CDN
y Supabase gestiona la base de datos. Lo único que hay que cuidar es que el
proyecto de Supabase no se pause y que exista una copia de seguridad.

## Arquitectura

| Pieza | Dónde vive | ¿Se apaga sola? | Coste en reposo |
|---|---|---|---|
| App (React + Vite) | Vercel (CDN) | No | 0 € |
| Base de datos y login | Supabase | **Sí, a los 7 días** | 0 € |
| PDFs | Se generan en el navegador | — | 0 € |

## Por qué se paró Supabase

No es un fallo. El plan gratuito pausa los proyectos con **poca actividad
durante 7 días**. Un uso mensual entra de lleno en ese caso.

- Se puede reanudar durante **1 año** desde la pausa.
- Al reanudar vuelve todo: datos, URL, claves y configuración.
- Tarda unos minutos.

En el plan Pro (~25 $/mes) los proyectos **no se pausan**, pero tampoco se
pueden pausar a mano: habría que mover el proyecto a una organización Free.

## Decisión: mantenerla viva con un ping semanal

Recomiendo esta opción frente a pausar y reanudar manualmente:

- **Pausar no ahorra dinero.** En Free pagas 0 € esté encendida o apagada.
  Solo ahorras recursos a Supabase, no a ti.
- **Reanudar no es instantáneo.** Son unos minutos y ocurre justo el día que
  necesitas trabajar.
- **Hay que acordarse.** Si un mes olvidas reanudar, la app falla sin motivo.
- **El plazo de restauración es de 1 año.** Cuanto más tiempo pasa un proyecto
  pausado, más depende de que Supabase mantenga compatibles sus copias.
- La documentación oficial **no fija un número máximo de pausas**, pero no
  conviene basar el flujo de trabajo en ello. Si el panel te muestra un aviso
  de límite, hazle caso.

Un ping semanal es automático, gratuito y elimina la posibilidad de
encontrarte la aplicación caída el día que la necesitas.

---

## Opción A: ping semanal (recomendada)

La idea: una petición real a la base de datos cada semana. No vale un simple
*health check*; debe ser una consulta.

### Con cron-job.org

1. Crea una cuenta gratuita en [cron-job.org](https://cron-job.org).
2. **Create cronjob**.
3. Rellena:
   - **Title:** `Supabase recibos-alquiler`
   - **URL:**

     ```
     https://TU-PROYECTO.supabase.co/rest/v1/perfiles?select=id&limit=1
     ```

   - **Schedule:** cada **2 o 3 días** (o incluso diario). No lo pongas cada 7
     días exactos: Supabase mide la actividad «durante la semana anterior» y un
     retraso del programador puede dejarte justo en el límite.
4. En **Advanced → Headers**, añade dos cabeceras con el valor de
   `VITE_SUPABASE_ANON_KEY` de tu `.env.local`:

   ```
   apikey: TU_CLAVE_ANON
   Authorization: Bearer TU_CLAVE_ANON
   ```

5. Guarda y pulsa **Test run**. Debe responder **200** con `[]`.

La respuesta `[]` es correcta: RLS impide que un visitante anónimo vea filas,
pero la consulta sí llega a la base de datos y cuenta como actividad.

> La clave `anon` es pública por diseño: ya viaja en el JavaScript de la web.
> Lo que protege los datos es RLS. **Nunca** pongas aquí la clave
> `service_role`.

### Alternativa: UptimeRobot

[UptimeRobot](https://uptimerobot.com) cada 5 minutos hace lo mismo y además te
avisa por correo si la base de datos deja de responder. Configura un monitor
HTTP(s) con las mismas cabeceras.

### Lo que NO conviene

- **GitHub Actions con `schedule`**: los workflows programados se desactivan
  solos tras 60 días sin actividad en el repositorio, y este repo pasa meses
  sin commits.
- **Un ping cada minuto**: innecesario. Cada 2 o 3 días sobra.
- **Ping a la portada de la web**: no toca la base de datos y no evita la pausa.

### Comprobar el ping a mano

```powershell
$url = 'https://TU-PROYECTO.supabase.co/rest/v1/perfiles?select=id&limit=1'
$key = 'TU_CLAVE_ANON'
Invoke-WebRequest -Uri $url -UseBasicParsing -Headers @{
  apikey        = $key
  Authorization = "Bearer $key"
} | Select-Object StatusCode
```

Debe devolver `StatusCode 200`.

### Cómo saber que el ping funciona

Un `200` en cron-job.org dice que la petición salió y fue aceptada. Para
confirmar que llegó de verdad a tu base de datos, comprueba estas señales:

**1. El historial de cron-job.org**

En el panel del cronjob, **History** / **Last executions**:

- Estado **200** y duración de unos cientos de milisegundos → correcto.
- `521`, `503` o `540` → el proyecto estaba pausado o reiniciándose.
- `401` o `403` → la cabecera `apikey` está mal copiada.
- `404` → la tabla o la URL están mal escritas.

Activa las **notificaciones por correo** del cronjob: así te avisa solo cuando
algo falla.

**2. Los logs de Supabase (la prueba definitiva)**

Supabase Dashboard → **Logs** → **Logs Explorer**, y filtra:

```
request.path  like  %/rest/v1/perfiles%
```

Debes ver una entrada cada 2-3 días con:

- `status 200`
- `user_agent` de cron-job.org
- `method GET`

Si esas entradas aparecen, el ping está tocando la base de datos de verdad.

**3. No recibes el aviso de pausa**

Supabase manda un correo de advertencia **una semana antes** de pausar. Si no
llega ninguno, el ping está cumpliendo su función.

**4. Reports → API requests**

En el panel del proyecto, la gráfica de peticiones muestra un pequeño pico
periódico. Es la huella del ping.

> Distingue bien: un `200` en `/rest/v1/...` es tu ping funcionando. Los errores
> en `/rest-admin/v1/ready` son sondas internas de Supabase y no indican nada
> sobre el ping.

---

## Opción B: pausar y reanudar a mano

Válida si prefieres control total y no quieres servicios de terceros.

**Al terminar la sesión mensual:**

1. Supabase Dashboard → tu proyecto.
2. **Project Settings → General**.
3. **Pause project** y confirma.

**Antes de la siguiente sesión:**

1. Dashboard → organización → proyecto pausado.
2. **Resume project**.
3. Espera a que termine y comprueba que la web carga.

Ten en cuenta:

- Ventana de **1 año** para reanudar.
- Mientras está pausada, la web muestra errores al iniciar sesión.
- Ponte un recordatorio el día antes de cada uso.
- Después de reanudar, revisa que RLS sigue activo (ver checklist).

---

## Checklist mensual

Antes o después de cada sesión de trabajo:

- [ ] **La base de datos responde.** Abre la app y comprueba que puedes iniciar
      sesión.
- [ ] **Copia de seguridad** del mes (ver siguiente apartado).
- [ ] **RLS activo en todas las tablas.** En SQL Editor:

      ```sql
      select tablename, rowsecurity
      from pg_tables
      where schemaname = 'public'
      order by tablename;
      ```

      Todo debe salir en `true`. Si alguna tabla sale en `false`, tus datos
      quedan expuestos con la clave `anon`: corrígelo antes de seguir.

- [ ] **PRs de Dependabot.** Fusiona los parches de npm. Los cambios de versión
      mayor de las acciones de GitHub, revísalos antes.
- [ ] **Pestaña Security del repositorio.** Sin alertas nuevas de secret
      scanning.
- [ ] **Prueba de aislamiento** (una vez al trimestre): entra con una segunda
      cuenta y confirma que no ve datos de la primera.

## Copias de seguridad

El plan Free **no tiene copias automáticas**. Sin copia, un borrado accidental
no tiene vuelta atrás.

### Crear la copia

1. Dashboard → **Connect** (o Project Settings → Database → Connection string).
2. Copia la cadena del **Session pooler**.
3. Ejecuta:

   ```powershell
   $fecha = Get-Date -Format 'yyyy-MM'
   pg_dump "postgresql://postgres.TU_REF:TU_PASSWORD@aws-0-TU_REGION.pooler.supabase.com:5432/postgres" `
     -f "C:\Backups\recibos-$fecha.sql"
   ```

`pg_dump` viene con PostgreSQL o pgAdmin. Si no lo tienes:

```powershell
winget install PostgreSQL.PostgreSQL
```

### Restaurar una copia

```powershell
psql "postgresql://postgres.TU_REF:TU_PASSWORD@aws-0-TU_REGION.pooler.supabase.com:5432/postgres" `
  -f "C:\Backups\recibos-2026-12.sql"
```

### Dónde guardarlas

- Fuera del repositorio y **fuera de OneDrive**.
- Preferiblemente cifradas (7-Zip con contraseña o BitLocker).
- Conserva al menos las 3 últimas.
- Comprueba de vez en cuando que el archivo abre y no está vacío.

## Vercel

**No pauses el proyecto.** La app es estática, se sirve desde CDN, no duerme y
no cuesta nada en reposo. Si la pausas, los visitantes ven un error 503 y no
ahorras nada en el plan Hobby.

Revisa una vez al mes:

- [ ] El último despliegue de `main` está en verde.
- [ ] Las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` siguen
      definidas en **Settings → Environment Variables**.
- [ ] No existe ninguna variable con `service_role`.

## Si la app no carga

| Síntoma | Causa probable | Solución |
|---|---|---|
| Error al iniciar sesión, el resto carga | Proyecto pausado | Reanudar en Supabase |
| Página en blanco o 404 | Dominio o despliegue | Revisar Vercel → Deployments |
| «Invalid API key» | Clave cambiada o mal copiada | Actualizar variable en Vercel |
| Entra pero no ve datos | RLS o sesión caducada | Volver a iniciar sesión; revisar RLS |
| Todo vacío tras reanudar | Restauración en curso | Esperar unos minutos |

## Costes

| Servicio | Plan | Coste |
|---|---|---|
| Vercel | Hobby | 0 € |
| Supabase | Free | 0 € |
| cron-job.org | Free | 0 € |
| Dominio (opcional) | — | ~10 €/año |

Solo tiene sentido pasar a Supabase Pro (~25 $/mes) si necesitas que nunca se
pause, copias automáticas diarias o más de 500 MB de base de datos.

## Referencias

- [Supabase: Project Pausing](https://supabase.com/docs/guides/platform/project-pausing)
- [Vercel: Managing projects](https://vercel.com/docs/projects/managing-projects)
- [SECURITY.md](SECURITY.md)
