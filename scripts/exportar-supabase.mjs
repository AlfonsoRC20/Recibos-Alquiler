#!/usr/bin/env node
// Exporta tus datos de Supabase a un archivo JSON con el formato de copia de la app local.
// Uso:
//   node scripts/exportar-supabase.mjs
//   node scripts/exportar-supabase.mjs --salida "C:\Backups\mis-datos.json"
// Necesita la URL y la clave anon de Supabase en .env.local (o en las variables
// VITE_SUPABASE_URL / SUPABASE_URL y VITE_SUPABASE_ANON_KEY / SUPABASE_ANON_KEY).
// Pide por teclado el correo y la contraseña de tu cuenta de Supabase.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function leerEnvLocal() {
  const ruta = join(RAIZ, '.env.local')
  const vars = {}
  if (!existsSync(ruta)) return vars
  for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(linea)
    if (!m) continue
    vars[m[1]] = m[2].replace(/^['"]|['"]$/g, '').trim()
  }
  return vars
}

function preguntar(texto) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  return new Promise(resolve => rl.question(texto, respuesta => { rl.close(); resolve(respuesta.trim()) }))
}

function preguntarOculto(texto) {
  return new Promise(resolve => {
    const stdin = process.stdin
    if (!stdin.isTTY) {
      process.stderr.write('No hay terminal interactiva: usa las variables SUPABASE_EMAIL y SUPABASE_PASSWORD.\n')
      process.exit(1)
    }
    process.stdout.write(texto)
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8')
    let valor = ''
    const terminar = () => { stdin.removeListener('data', alDato); stdin.setRawMode(false); stdin.pause() }
    const alDato = c => {
      if (c === '\r' || c === '\n' || c === '\u0004') { terminar(); process.stdout.write('\n'); resolve(valor) }
      else if (c === '\u0003') { terminar(); process.stdout.write('\n'); process.exit(1) }
      else if (c === '\u007f' || c === '\b') valor = valor.slice(0, -1)
      else if (c >= ' ') valor += c
    }
    stdin.on('data', alDato)
  })
}

function fechaHoy() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function elegir(objeto, campos) {
  const salida = {}
  for (const c of campos) salida[c] = objeto[c] ?? null
  return salida
}

const AYUDA_PAUSADO = 'Si el proyecto está pausado, entra en https://supabase.com/dashboard, ábrelo y pulsa «Restore project» / «Resume project». Espera 1-2 minutos a que vuelva a estar activo y ejecuta este script otra vez.'
const AYUDA_URL = 'Revisa también que VITE_SUPABASE_URL en .env.local sea la URL de tu proyecto (Project Settings → API).'

/** Convierte un fallo de fetch (sin conexión, DNS, TLS…) en un mensaje entendible. */
function mensajeDeRed(error, url) {
  const causa = error?.cause
  const codigo = causa?.code || causa?.errno || error?.code || ''
  const host = (() => { try { return new URL(url).host } catch { return url } })()

  if (codigo === 'ENOTFOUND' || codigo === 'EAI_AGAIN' || codigo === 'ECONNREFUSED' || codigo === 'ETIMEDOUT' || codigo === 'UND_ERR_CONNECT_TIMEOUT') {
    return `No se pudo conectar con ${host} (${codigo}). Comprueba que tienes conexión a internet y que el proyecto de Supabase no está pausado ni eliminado.\n${AYUDA_PAUSADO}\n${AYUDA_URL}`
  }
  return `No se pudo conectar con ${host}: ${causa?.message || error?.message || 'error desconocido'}.\nComprueba tu conexión a internet y que el proyecto de Supabase está activo.\n${AYUDA_PAUSADO}`
}

/** ¿La respuesta indica proyecto pausado / caído? (Cloudflare 521/522/523, Supabase 540 u otro 5xx) */
function esProyectoCaido(status, detalle) {
  return [521, 522, 523, 530, 540, 502, 503, 504].includes(status) || /paused|pausad|restore|resume|web server is down|origin/i.test(detalle)
}

async function main() {
  const env = { ...leerEnvLocal(), ...process.env }
  const url = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').replace(/\/+$/, '')
  const anon = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || ''
  if (!url || !anon) {
    console.error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY. Cópialas de Supabase (Project Settings → API) a .env.local o a variables de entorno.')
    process.exit(1)
  }

  const email = env.SUPABASE_EMAIL || await preguntar('Correo de tu cuenta de Supabase: ')
  const password = env.SUPABASE_PASSWORD || await preguntarOculto('Contraseña (no se muestra al escribir): ')
  if (!email || !password) { console.error('Faltan correo o contraseña.'); process.exit(1) }

  console.log('\nComprobando conexión con Supabase…')
  let rLogin
  try {
    rLogin = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: anon, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
  } catch (e) {
    console.error('\n' + mensajeDeRed(e, url))
    process.exit(1)
  }
  if (!rLogin.ok) {
    const detalle = await rLogin.text().catch(() => '')
    if (esProyectoCaido(rLogin.status, detalle)) {
      console.error(`\nEl proyecto de Supabase no responde (HTTP ${rLogin.status}). Lo más probable es que esté pausado (los proyectos gratuitos se pausan tras unos días sin uso) o que se haya eliminado.\n${AYUDA_PAUSADO}\n${AYUDA_URL}`)
    } else {
      console.error(`\nNo se pudo iniciar sesión (HTTP ${rLogin.status}). Revisa que el correo y la contraseña son los de tu cuenta de Supabase. ${detalle.slice(0, 200)}`)
    }
    process.exit(1)
  }
  let sesion
  try { sesion = await rLogin.json() } catch { console.error('\nSupabase devolvió una respuesta que no es JSON. Comprueba que VITE_SUPABASE_URL es la URL correcta de tu proyecto.'); process.exit(1) }
  if (!sesion.access_token) { console.error('Supabase no devolvió una sesión válida. Revisa VITE_SUPABASE_ANON_KEY en .env.local.'); process.exit(1) }
  const cabeceras = { apikey: anon, Authorization: `Bearer ${sesion.access_token}` }

  async function traer(tabla) {
    let r
    try {
      r = await fetch(`${url}/rest/v1/${tabla}?select=*`, { headers: cabeceras })
    } catch (e) {
      throw new Error(`Error de conexión al leer «${tabla}»: ${mensajeDeRed(e, url)}`)
    }
    if (!r.ok) {
      const detalle = await r.text().catch(() => '')
      if (esProyectoCaido(r.status, detalle)) {
        throw new Error(`El proyecto de Supabase no responde al leer «${tabla}» (HTTP ${r.status}).\n${AYUDA_PAUSADO}\n${AYUDA_URL}`)
      }
      throw new Error(`Error al leer «${tabla}» (HTTP ${r.status}): ${detalle.slice(0, 300)}`)
    }
    const datos = await r.json()
    if (!Array.isArray(datos)) throw new Error(`Respuesta inesperada al leer «${tabla}».`)
    return datos
  }

  console.log('Leyendo datos…')
  const [perfiles, propiedades, habitaciones, recibos, pagos, garajes, facturas] = await Promise.all([
    traer('perfiles'), traer('propiedades'), traer('habitaciones'), traer('recibos'),
    traer('pagos_habitacion'), traer('recibos_garaje'), traer('facturas_suministros'),
  ]).catch(e => { console.error(e.message); process.exit(1) })

  const perfil = perfiles[0] ?? {}
  const datos = {
    perfil: {
      nombre: perfil.nombre ?? '', dni: perfil.dni ?? '', direccion: perfil.direccion ?? '',
      telefono: perfil.telefono ?? '', iban: perfil.iban ?? '', banco: perfil.banco ?? '',
    },
    propiedades: propiedades.map(x => elegir(x, [
      'id', 'tipo', 'nombre', 'calle', 'codigo_postal', 'ciudad', 'provincia',
      'gestiona_agua', 'gestiona_luz', 'gestiona_gas', 'created_at',
    ])),
    habitaciones: habitaciones.map(x => elegir(x, [
      'id', 'propiedad_id', 'numero', 'concepto', 'renta', 'suministros',
      'inq_nombre', 'inq_dni', 'inq_direccion', 'inq_telefono',
    ])),
    recibos: recibos.map(x => elegir(x, [
      'id', 'propiedad_id', 'habitacion_id', 'oculto', 'numero', 'secuencia', 'anio', 'mes', 'fecha_pago', 'estado',
      'hab_numero', 'concepto', 'renta', 'suministros', 'inq_nombre', 'inq_dni', 'inq_direccion', 'inq_telefono', 'created_at',
    ])),
    pagos_habitacion: pagos.map(x => elegir(x, [
      'id', 'propiedad_id', 'habitacion_id', 'anio', 'mes', 'pagado', 'fecha_pago', 'created_at',
    ])),
    recibos_garaje: garajes.map(x => elegir(x, [
      'id', 'propiedad_id', 'anio', 'mes', 'fecha_pago', 'precio', 'ipc', 'concepto', 'created_at',
    ])),
    facturas_suministros: facturas.map(x => elegir(x, [
      'id', 'propiedad_id', 'tipo', 'proveedor', 'anio', 'mes', 'importe',
      'periodo_desde', 'periodo_hasta', 'fecha_notificacion', 'fecha_cobro', 'nota', 'created_at',
    ])),
  }

  const copia = { app: 'recibos-alquiler', version: 1, exportado: new Date().toISOString(), datos }
  const iSalida = process.argv.indexOf('--salida')
  const salida = iSalida > 0 && process.argv[iSalida + 1]
    ? resolve(process.argv[iSalida + 1])
    : join(process.cwd(), `recibos-alquiler-copia-${fechaHoy()}.json`)
  writeFileSync(salida, JSON.stringify(copia, null, 2), 'utf8')

  console.log('\nExportación terminada:')
  console.log(`  Archivo: ${salida}`)
  console.log(`  Propiedades: ${datos.propiedades.length} · Habitaciones: ${datos.habitaciones.length} · Recibos: ${datos.recibos.length}`)
  console.log(`  Pagos: ${datos.pagos_habitacion.length} · Garaje: ${datos.recibos_garaje.length} · Facturas: ${datos.facturas_suministros.length}`)
  console.log('\nSiguiente paso: abre la app → «Mis datos» → «Importar copia» y elige ese archivo.')
  console.log('IMPORTANTE: el archivo contiene datos personales. No lo subas a GitHub ni lo compartas.')
}

main().catch(e => { console.error('Error inesperado:', e.message); process.exit(1) })
