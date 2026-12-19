// PIN opcional de apertura. Es solo una barrera para que otra persona con acceso
// al dispositivo no vea los datos: no cifra la base de datos.
import { ErrorDatos, enTx, pedir } from './db'
import type { Resultado } from './datos'

export const PIN_MIN = 4
export const PIN_MAX = 8
const CLAVE_PIN = 'pin'
const ITERACIONES = 120000

type RegistroPin = { id: string; hash: string; sal: string; creado: string }

export function pinValido(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(pin)
}

function aBase64(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function deBase64(texto: string): Uint8Array {
  const s = atob(texto)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

async function derivar(pin: string, sal: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle
  if (subtle) {
    const clave = await subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
    const bits = await subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: sal as BufferSource, iterations: ITERACIONES }, clave, 256,
    )
    return 'pbkdf2:' + aBase64(new Uint8Array(bits))
  }
  // Respaldo para navegadores sin WebCrypto (contexto no seguro): sigue siendo solo disuasión.
  const datos = new TextEncoder().encode(pin + ':' + Array.from(sal).join(','))
  let h1 = 0x811c9dc5, h2 = 0x01000193
  for (let r = 0; r < 5000; r++) {
    for (let i = 0; i < datos.length; i++) {
      h1 = Math.imul(h1 ^ datos[i], 0x01000193) >>> 0
      h2 = Math.imul(h2 + datos[i] + i, 0x85ebca6b) >>> 0
    }
  }
  return 'simple:' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')
}

async function leerRegistro(): Promise<RegistroPin | null> {
  return enTx(['ajustes'], 'readonly', async tx => {
    const r = (await pedir(tx.objectStore('ajustes').get(CLAVE_PIN))) as RegistroPin | undefined
    return r && typeof r.hash === 'string' && typeof r.sal === 'string' ? r : null
  })
}

export async function hayPin(): Promise<boolean> {
  return (await leerRegistro()) !== null
}

export async function verificarPin(pin: string): Promise<boolean> {
  try {
    const reg = await leerRegistro()
    if (!reg || !pinValido(pin)) return false
    return (await derivar(pin, deBase64(reg.sal))) === reg.hash
  } catch {
    return false
  }
}

function salAleatoria(): Uint8Array {
  const sal = new Uint8Array(16)
  globalThis.crypto.getRandomValues(sal)
  return sal
}

export async function activarPin(pin: string): Promise<Resultado> {
  if (!pinValido(pin)) return { data: null, error: new ErrorDatos(`El PIN debe tener entre ${PIN_MIN} y ${PIN_MAX} dígitos.`) }
  try {
    if (await leerRegistro()) return { data: null, error: new ErrorDatos('Ya hay un PIN activado.') }
    const sal = salAleatoria()
    const reg: RegistroPin = { id: CLAVE_PIN, hash: await derivar(pin, sal), sal: aBase64(sal), creado: new Date().toISOString() }
    await enTx(['ajustes'], 'readwrite', async tx => { await pedir(tx.objectStore('ajustes').put(reg)) })
    return { data: null, error: null }
  } catch (e) {
    return { data: null, error: e instanceof ErrorDatos ? e : new ErrorDatos('No se pudo guardar el PIN.') }
  }
}

export async function cambiarPin(actual: string, nuevo: string): Promise<Resultado> {
  if (!pinValido(nuevo)) return { data: null, error: new ErrorDatos(`El PIN nuevo debe tener entre ${PIN_MIN} y ${PIN_MAX} dígitos.`) }
  if (actual === nuevo) return { data: null, error: new ErrorDatos('El PIN nuevo debe ser distinto del actual.') }
  if (!(await verificarPin(actual))) return { data: null, error: new ErrorDatos('El PIN actual no es correcto.') }
  try {
    const sal = salAleatoria()
    const reg: RegistroPin = { id: CLAVE_PIN, hash: await derivar(nuevo, sal), sal: aBase64(sal), creado: new Date().toISOString() }
    await enTx(['ajustes'], 'readwrite', async tx => { await pedir(tx.objectStore('ajustes').put(reg)) })
    return { data: null, error: null }
  } catch (e) {
    return { data: null, error: e instanceof ErrorDatos ? e : new ErrorDatos('No se pudo guardar el PIN.') }
  }
}

export async function desactivarPin(actual: string): Promise<Resultado> {
  if (!(await verificarPin(actual))) return { data: null, error: new ErrorDatos('El PIN actual no es correcto.') }
  try {
    await enTx(['ajustes'], 'readwrite', async tx => { await pedir(tx.objectStore('ajustes').delete(CLAVE_PIN)) })
    return { data: null, error: null }
  } catch (e) {
    return { data: null, error: e instanceof ErrorDatos ? e : new ErrorDatos('No se pudo desactivar el PIN.') }
  }
}
