// Copias de seguridad: exportar e importar todos los datos en un archivo JSON.
import {
  TIPOS_GASTO, TIPOS_SUMINISTRO,
  type Contrato, type FacturaSuministro, type Gasto, type Habitacion, type PagoHabitacion, type Perfil,
  type Propiedad, type Recibo, type ReciboGaraje, type TipoGasto, type TipoSuministro,
} from '../types'
import { ErrorDatos, enTx, pedir } from './db'
import { aErrorDatos, reemplazarDatos, volcarDatos, type DatosApp, type Resultado } from './datos'

export const APP_ID = 'recibos-alquiler'
// Versión 2: contratos guardados, gastos/rendimiento, internet y comunidad, inquilino de garaje y estados de cobro.
// Las copias de la versión 1 se siguen pudiendo importar.
export const VERSION_COPIA = 2
export const DIAS_AVISO_COPIA = 30

export type Copia = { app: typeof APP_ID; version: number; exportado: string; datos: DatosApp }

export function fechaArchivo(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ---------------------------------------------------------------------------
// Última copia guardada (para el recordatorio)
// ---------------------------------------------------------------------------
export async function leerUltimaCopia(): Promise<string | null> {
  return enTx(['ajustes'], 'readonly', async tx => {
    const r = (await pedir(tx.objectStore('ajustes').get('ultimaCopia'))) as { id: string; fecha?: string } | undefined
    return r?.fecha ?? null
  })
}

export async function marcarCopiaHecha(fecha = new Date().toISOString()): Promise<void> {
  await enTx(['ajustes'], 'readwrite', async tx => {
    await pedir(tx.objectStore('ajustes').put({ id: 'ultimaCopia', fecha }))
  })
}

/** ¿Toca recordar que se haga una copia? (nunca hecha o hace más de 30 días) */
export function necesitaCopia(ultima: string | null, ahora = new Date()): boolean {
  if (!ultima) return true
  const t = new Date(ultima).getTime()
  if (!Number.isFinite(t)) return true
  return ahora.getTime() - t > DIAS_AVISO_COPIA * 24 * 60 * 60 * 1000
}

export function formatearFechaCopia(iso: string | null): string {
  if (!iso) return 'Nunca'
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return 'Nunca'
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}

// ---------------------------------------------------------------------------
// Exportar
// ---------------------------------------------------------------------------
export function crearCopia(datos: DatosApp, ahora = new Date()): Copia {
  return { app: APP_ID, version: VERSION_COPIA, exportado: ahora.toISOString(), datos }
}

export function serializarCopia(copia: Copia): string {
  return JSON.stringify(copia, null, 2)
}

function descargarTexto(texto: string, nombre: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function exportarCopia(): Promise<{ nombre: string; error: ErrorDatos | null }> {
  try {
    const copia = crearCopia(await volcarDatos())
    const nombre = `recibos-alquiler-copia-${fechaArchivo()}.json`
    descargarTexto(serializarCopia(copia), nombre, 'application/json')
    await marcarCopiaHecha(copia.exportado)
    return { nombre, error: null }
  } catch (e) {
    return { nombre: '', error: aErrorDatos(e) }
  }
}

// ---------------------------------------------------------------------------
// Validar e importar
// ---------------------------------------------------------------------------
type Obj = Record<string, unknown>
const esObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const texto = (v: unknown, def = ''): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : def)
const textoONulo = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

function idDe(x: Obj, lista: string, i: number): string {
  const id = texto(x.id)
  if (!id) throw new ErrorDatos(`La copia tiene un registro sin identificador en «${lista}» (posición ${i + 1}).`)
  return id
}

function numeroDe(v: unknown, campo: string, lista: string, i: number): number {
  if (v === null || v === undefined || v === '') return 0
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n) || n < 0) throw new ErrorDatos(`Valor no válido en «${campo}» de «${lista}» (posición ${i + 1}).`)
  return n
}

function enteroDe(v: unknown, campo: string, lista: string, i: number, min: number, max: number): number {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isInteger(n) || n < min || n > max) throw new ErrorDatos(`Valor no válido en «${campo}» de «${lista}» (posición ${i + 1}).`)
  return n
}

function normalizarDatos(b: Obj): DatosApp {
  const lista = (clave: string): unknown[] => {
    const v = b[clave]
    if (!Array.isArray(v)) throw new ErrorDatos(`La copia no contiene la lista «${clave}».`)
    return v
  }
  const objeto = (v: unknown, listaNombre: string, i: number): Obj => {
    if (!esObj(v)) throw new ErrorDatos(`Registro no válido en «${listaNombre}» (posición ${i + 1}).`)
    return v
  }

  const pb = esObj(b.perfil) ? b.perfil : {}
  const perfil: Perfil = {
    nombre: texto(pb.nombre), dni: texto(pb.dni), direccion: texto(pb.direccion),
    telefono: texto(pb.telefono), iban: texto(pb.iban), banco: texto(pb.banco),
  }

  const listaOpcional = (clave: string): unknown[] => {
    const v = b[clave]
    if (v === undefined || v === null) return []
    if (!Array.isArray(v)) throw new ErrorDatos(`La copia no contiene la lista «${clave}».`)
    return v
  }

  const propiedades: Propiedad[] = lista('propiedades').map((v, i) => {
    const x = objeto(v, 'propiedades', i)
    const tipo = x.tipo === 'casa' || x.tipo === 'garaje' ? x.tipo : null
    if (!tipo) throw new ErrorDatos(`Tipo de propiedad no válido en la posición ${i + 1} de «propiedades».`)
    return {
      id: idDe(x, 'propiedades', i), tipo, nombre: texto(x.nombre), calle: texto(x.calle),
      codigo_postal: texto(x.codigo_postal), ciudad: texto(x.ciudad), provincia: texto(x.provincia),
      gestiona_agua: tipo === 'casa' && x.gestiona_agua === true,
      gestiona_luz: tipo === 'casa' && x.gestiona_luz === true,
      gestiona_gas: tipo === 'casa' && x.gestiona_gas === true,
      gestiona_internet: tipo === 'casa' && x.gestiona_internet === true,
      // En los garajes la comunidad se da por activa salvo que se indique lo contrario (las copias antiguas no la traían).
      gestiona_comunidad: tipo === 'garaje' ? x.gestiona_comunidad !== false : x.gestiona_comunidad === true,
      reparto_suministros: x.reparto_suministros === 'unico' ? 'unico' : 'habitaciones',
      inq_nombre: texto(x.inq_nombre), inq_dni: texto(x.inq_dni),
      inq_direccion: texto(x.inq_direccion), inq_telefono: texto(x.inq_telefono),
      precio_mensual: numeroDe(x.precio_mensual, 'precio_mensual', 'propiedades', i),
      ipc: numeroDe(x.ipc, 'ipc', 'propiedades', i),
      deuda_inicial: numeroDe(x.deuda_inicial, 'deuda_inicial', 'propiedades', i),
      created_at: texto(x.created_at) || undefined,
    }
  })

  const habitaciones: Habitacion[] = lista('habitaciones').map((v, i) => {
    const x = objeto(v, 'habitaciones', i)
    const propiedad_id = texto(x.propiedad_id)
    if (!propiedad_id) throw new ErrorDatos(`Habitación sin propiedad en la posición ${i + 1}.`)
    return {
      id: idDe(x, 'habitaciones', i), propiedad_id, numero: texto(x.numero), concepto: texto(x.concepto),
      renta: numeroDe(x.renta, 'renta', 'habitaciones', i), suministros: numeroDe(x.suministros, 'suministros', 'habitaciones', i),
      inq_nombre: texto(x.inq_nombre), inq_dni: texto(x.inq_dni), inq_direccion: texto(x.inq_direccion),
      inq_telefono: texto(x.inq_telefono),
    }
  })

  const recibos: Recibo[] = lista('recibos').map((v, i) => {
    const x = objeto(v, 'recibos', i)
    const estado = x.estado === 'emitido' || x.estado === 'anulado' ? x.estado : null
    if (!estado) throw new ErrorDatos(`Estado de recibo no válido en la posición ${i + 1} de «recibos».`)
    const anio = enteroDe(x.anio, 'anio', 'recibos', i, 1900, 3000)
    const mes = enteroDe(x.mes, 'mes', 'recibos', i, 0, 11)
    const numero = texto(x.numero)
    let secuencia = Number.isInteger(Number(x.secuencia)) ? Number(x.secuencia) : NaN
    if (!Number.isInteger(secuencia) || secuencia < 0) {
      const m = /-(\d+)$/.exec(numero)
      secuencia = m ? parseInt(m[1], 10) : 0
    }
    if (!numero && secuencia === 0) throw new ErrorDatos(`Recibo sin número en la posición ${i + 1} de «recibos».`)
    return {
      id: idDe(x, 'recibos', i), habitacion_id: textoONulo(x.habitacion_id), propiedad_id: textoONulo(x.propiedad_id),
      oculto: estado === 'anulado' && x.oculto === true, numero: numero || `${anio}-${String(secuencia).padStart(4, '0')}`,
      secuencia, anio, mes, fecha_pago: texto(x.fecha_pago), estado, created_at: texto(x.created_at) || undefined,
      hab_numero: texto(x.hab_numero), concepto: texto(x.concepto),
      renta: numeroDe(x.renta, 'renta', 'recibos', i), suministros: numeroDe(x.suministros, 'suministros', 'recibos', i),
      inq_nombre: texto(x.inq_nombre), inq_dni: texto(x.inq_dni), inq_direccion: texto(x.inq_direccion),
      inq_telefono: texto(x.inq_telefono),
    }
  })

  const pagos_habitacion: PagoHabitacion[] = lista('pagos_habitacion').map((v, i) => {
    const x = objeto(v, 'pagos_habitacion', i)
    return {
      id: idDe(x, 'pagos_habitacion', i), propiedad_id: texto(x.propiedad_id), habitacion_id: texto(x.habitacion_id),
      anio: enteroDe(x.anio, 'anio', 'pagos_habitacion', i, 1900, 3000),
      mes: enteroDe(x.mes, 'mes', 'pagos_habitacion', i, 0, 11),
      pagado: x.pagado === true, fecha_pago: textoONulo(x.fecha_pago), created_at: texto(x.created_at) || undefined,
    }
  })

  const recibos_garaje: ReciboGaraje[] = lista('recibos_garaje').map((v, i) => {
    const x = objeto(v, 'recibos_garaje', i)
    const propiedad_id = texto(x.propiedad_id)
    if (!propiedad_id) throw new ErrorDatos(`Recibo de garaje sin propiedad en la posición ${i + 1}.`)
    const importePagado = x.importe_pagado === undefined || x.importe_pagado === null || x.importe_pagado === ''
      ? undefined : numeroDe(x.importe_pagado, 'importe_pagado', 'recibos_garaje', i)
    return {
      id: idDe(x, 'recibos_garaje', i), propiedad_id,
      anio: enteroDe(x.anio, 'anio', 'recibos_garaje', i, 1900, 3000),
      mes: enteroDe(x.mes, 'mes', 'recibos_garaje', i, 0, 11),
      fecha_pago: texto(x.fecha_pago), precio: numeroDe(x.precio, 'precio', 'recibos_garaje', i),
      ipc: numeroDe(x.ipc, 'ipc', 'recibos_garaje', i), concepto: texto(x.concepto, 'Alquiler de plaza de garaje'),
      inq_nombre: texto(x.inq_nombre), inq_dni: texto(x.inq_dni),
      inq_direccion: texto(x.inq_direccion), inq_telefono: texto(x.inq_telefono),
      importe_pagado: importePagado, created_at: texto(x.created_at) || undefined,
    }
  })

  const facturas_suministros: FacturaSuministro[] = lista('facturas_suministros').map((v, i) => {
    const x = objeto(v, 'facturas_suministros', i)
    const tipo = TIPOS_SUMINISTRO.includes(x.tipo as TipoSuministro) ? (x.tipo as TipoSuministro) : null
    if (!tipo) throw new ErrorDatos(`Tipo de suministro no válido en la posición ${i + 1} de «facturas_suministros».`)
    const propiedad_id = texto(x.propiedad_id)
    if (!propiedad_id) throw new ErrorDatos(`Factura sin propiedad en la posición ${i + 1}.`)
    const fechaCargo = textoONulo(x.fecha_cargo) ?? textoONulo(x.fecha_cobro)
    const importeCobrado = x.importe_cobrado === undefined || x.importe_cobrado === null || x.importe_cobrado === ''
      ? null : numeroDe(x.importe_cobrado, 'importe_cobrado', 'facturas_suministros', i)
    return {
      id: idDe(x, 'facturas_suministros', i), propiedad_id, tipo, proveedor: texto(x.proveedor),
      anio: enteroDe(x.anio, 'anio', 'facturas_suministros', i, 1900, 3000),
      mes: enteroDe(x.mes, 'mes', 'facturas_suministros', i, 0, 11),
      importe: numeroDe(x.importe, 'importe', 'facturas_suministros', i),
      fecha_cargo: fechaCargo, fecha_cobro: fechaCargo,
      fecha_notificacion: textoONulo(x.fecha_notificacion), fecha_pago: textoONulo(x.fecha_pago),
      importe_cobrado: importeCobrado,
      periodo_desde: textoONulo(x.periodo_desde), periodo_hasta: textoONulo(x.periodo_hasta),
      nota: texto(x.nota), created_at: texto(x.created_at) || undefined,
    }
  })

  const contratos: Contrato[] = listaOpcional('contratos').map((v, i) => {
    const x = objeto(v, 'contratos', i)
    const propiedad_id = texto(x.propiedad_id)
    if (!propiedad_id) throw new ErrorDatos(`Contrato sin propiedad en la posición ${i + 1}.`)
    const tipo = x.tipo === 'habitacion' || x.tipo === 'garaje' ? x.tipo : null
    if (!tipo) throw new ErrorDatos(`Tipo de contrato no válido en la posición ${i + 1} de «contratos».`)
    return {
      id: idDe(x, 'contratos', i), propiedad_id, tipo, habitacion_id: textoONulo(x.habitacion_id),
      fecha_contrato: texto(x.fecha_contrato), inicio: texto(x.inicio), fin: texto(x.fin),
      inquilino_nombre: texto(x.inquilino_nombre), inquilino_dni: texto(x.inquilino_dni),
      inquilino_direccion: texto(x.inquilino_direccion), inquilino_telefono: texto(x.inquilino_telefono),
      renta: numeroDe(x.renta, 'renta', 'contratos', i), suministros: numeroDe(x.suministros, 'suministros', 'contratos', i),
      fianza: numeroDe(x.fianza, 'fianza', 'contratos', i),
      datos: esObj(x.datos) ? x.datos : {}, created_at: texto(x.created_at) || undefined,
    }
  })

  const gastos: Gasto[] = listaOpcional('gastos').map((v, i) => {
    const x = objeto(v, 'gastos', i)
    const propiedad_id = texto(x.propiedad_id)
    if (!propiedad_id) throw new ErrorDatos(`Gasto sin propiedad en la posición ${i + 1}.`)
    const tipo = TIPOS_GASTO.includes(x.tipo as TipoGasto) ? (x.tipo as TipoGasto) : null
    if (!tipo) throw new ErrorDatos(`Tipo de gasto no válido en la posición ${i + 1} de «gastos».`)
    const fecha = texto(x.fecha)
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha)
    if (!m) throw new ErrorDatos(`Fecha no válida en la posición ${i + 1} de «gastos».`)
    const anio = Number(m[1]), mes = Number(m[2]) - 1
    if (!Number.isInteger(anio) || anio < 1900 || anio > 3000 || mes < 0 || mes > 11)
      throw new ErrorDatos(`Fecha no válida en la posición ${i + 1} de «gastos».`)
    return {
      id: idDe(x, 'gastos', i), propiedad_id, tipo, concepto: texto(x.concepto),
      importe: numeroDe(x.importe, 'importe', 'gastos', i), fecha, anio, mes,
      nota: texto(x.nota), created_at: texto(x.created_at) || undefined,
    }
  })

  return { perfil, propiedades, habitaciones, recibos, pagos_habitacion, recibos_garaje, facturas_suministros, contratos, gastos }
}

export function validarCopia(textoJson: string): { datos?: DatosApp; error?: ErrorDatos } {
  let bruto: unknown
  try { bruto = JSON.parse(textoJson) } catch { return { error: new ErrorDatos('El archivo no es un JSON válido.') } }
  if (!esObj(bruto)) return { error: new ErrorDatos('El archivo no tiene el formato de una copia de Recibos de Alquiler.') }
  if (bruto.app !== APP_ID) return { error: new ErrorDatos('El archivo no es una copia de Recibos de Alquiler.') }
  const version = Number(bruto.version)
  if (!Number.isFinite(version) || version < 1) return { error: new ErrorDatos('La copia no indica una versión válida.') }
  if (version > VERSION_COPIA) return { error: new ErrorDatos('La copia se creó con una versión más nueva de la aplicación. Actualiza la app antes de importarla.') }
  if (!esObj(bruto.datos)) return { error: new ErrorDatos('La copia no contiene datos.') }
  try {
    return { datos: normalizarDatos(bruto.datos) }
  } catch (e) {
    return { error: aErrorDatos(e) }
  }
}

/** Importa una copia: valida el archivo y, solo si es correcto, sustituye todos los datos. */
export async function importarCopia(textoJson: string): Promise<Resultado<DatosApp>> {
  const r = validarCopia(textoJson)
  if (r.error || !r.datos) return { data: null, error: r.error ?? new ErrorDatos('La copia no es válida.') }
  try {
    await reemplazarDatos(r.datos)
    return { data: r.datos, error: null }
  } catch (e) {
    return { data: null, error: aErrorDatos(e) }
  }
}
