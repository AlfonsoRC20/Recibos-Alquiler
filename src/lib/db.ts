// Base de datos local del navegador (IndexedDB). Los datos no salen del dispositivo.

export const NOMBRE_BD = 'recibos-alquiler'
const VERSION_BD = 2

export const ALMACENES = [
  'perfil', 'propiedades', 'habitaciones', 'recibos', 'pagos_habitacion',
  'recibos_garaje', 'facturas_suministros', 'contratos', 'gastos', 'ajustes',
] as const
export type Almacen = (typeof ALMACENES)[number]

/** Error con código opcional para distinguir duplicados, registros inexistentes, etc. */
export class ErrorDatos extends Error {
  code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.name = 'ErrorDatos'
    this.code = code
  }
}

let promesaDb: Promise<IDBDatabase> | null = null

/** Abre (o crea) la base de datos local. */
export function abrirDb(): Promise<IDBDatabase> {
  if (!promesaDb) {
    promesaDb = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('Este navegador no permite guardar datos en el dispositivo (IndexedDB no disponible).'))
        return
      }
      let req: IDBOpenDBRequest
      try { req = indexedDB.open(NOMBRE_BD, VERSION_BD) } catch (e) { reject(e); return }
      req.onupgradeneeded = () => {
        const db = req.result
        for (const nombre of ALMACENES) if (!db.objectStoreNames.contains(nombre)) db.createObjectStore(nombre, { keyPath: 'id' })
      }
      req.onsuccess = () => {
        const db = req.result
        db.onversionchange = () => db.close()
        resolve(db)
      }
      req.onerror = () => reject(req.error ?? new Error('No se pudo abrir la base de datos local.'))
      req.onblocked = () => reject(new Error('La base de datos local está bloqueada por otra pestaña. Ciérrala y vuelve a intentarlo.'))
    })
    promesaDb.catch(() => { promesaDb = null })
  }
  return promesaDb
}

/** Convierte una petición de IndexedDB en promesa. */
export function pedir<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Error de la base de datos local.'))
  })
}

/**
 * Ejecuta `fn` dentro de una transacción. Si `fn` lanza un error, se revierte todo.
 * No se deben intercalar esperas ajenas a IndexedDB dentro de `fn`: la transacción se cerraría.
 */
export async function enTx<T>(almacenes: Almacen[], modo: IDBTransactionMode, fn: (tx: IDBTransaction) => Promise<T>): Promise<T> {
  const db = await abrirDb()
  return new Promise<T>((resolve, reject) => {
    let tx: IDBTransaction
    try { tx = db.transaction(almacenes, modo) } catch (e) { reject(e); return }
    let resultado: T
    let fallo: unknown
    let terminada = false
    tx.oncomplete = () => { terminada = true; resolve(resultado) }
    tx.onerror = () => { terminada = true; reject(fallo ?? tx.error ?? new Error('Error de la base de datos local.')) }
    tx.onabort = () => { terminada = true; reject(fallo ?? tx.error ?? new Error('Operación cancelada en la base de datos local.')) }
    ;(async () => {
      try {
        resultado = await fn(tx)
      } catch (e) {
        fallo = e
        if (!terminada) { try { tx.abort() } catch { reject(e) } }
        else reject(e)
      }
    })()
  })
}
