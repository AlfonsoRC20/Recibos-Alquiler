// Capa de datos local: todas las operaciones sobre IndexedDB viven aquí.
// Mantiene las mismas reglas que tenía la base de datos anterior: numeración
// correlativa de recibos, un solo recibo emitido por habitación y mes,
// borrado en cascada de propiedades, etc.
import type {
  FacturaSuministro, Habitacion, PagoHabitacion, Perfil, Propiedad, Recibo, ReciboGaraje,
} from '../types'
import { ErrorDatos, enTx, pedir, type Almacen } from './db'

export type Resultado<T = null> = { data: T | null; error: ErrorDatos | null }

export function aErrorDatos(e: unknown): ErrorDatos {
  return e instanceof ErrorDatos ? e : new ErrorDatos(e instanceof Error ? e.message : 'No se pudo completar la operación.')
}

export const nuevoId = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)

const ahora = () => new Date().toISOString()

async function escribir<T>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try { return { data: await fn(), error: null } } catch (e) { return { data: null, error: aErrorDatos(e) } }
}

async function todos<T>(tx: IDBTransaction, almacen: Almacen): Promise<T[]> {
  return (await pedir(tx.objectStore(almacen).getAll())) as T[]
}

// ---------------------------------------------------------------------------
// Perfil del arrendador/a
// ---------------------------------------------------------------------------
const PERFIL_VACIO: Perfil = { nombre: '', dni: '', direccion: '', telefono: '', iban: '', banco: '' }

export async function leerPerfil(): Promise<Perfil> {
  return enTx(['perfil'], 'readonly', async tx => {
    const r = (await pedir(tx.objectStore('perfil').get('perfil'))) as (Perfil & { id: string }) | undefined
    if (!r) return { ...PERFIL_VACIO }
    return {
      nombre: r.nombre ?? '', dni: r.dni ?? '', direccion: r.direccion ?? '', telefono: r.telefono ?? '',
      iban: r.iban ?? '', banco: r.banco ?? '',
    }
  })
}

export async function guardarPerfil(p: Perfil): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['perfil'], 'readwrite', async tx => {
      const datos: Perfil = {
        nombre: p.nombre ?? '', dni: p.dni ?? '', direccion: p.direccion ?? '', telefono: p.telefono ?? '',
        iban: p.iban ?? '', banco: p.banco ?? '',
      }
      await pedir(tx.objectStore('perfil').put({ id: 'perfil', ...datos }))
    })
    return null
  })
}

// ---------------------------------------------------------------------------
// Propiedades
// ---------------------------------------------------------------------------
const CAMPOS_TEXTO_PROPIEDAD = ['nombre', 'calle', 'codigo_postal', 'ciudad', 'provincia'] as const
const CAMPOS_SUMINISTROS_PROPIEDAD = ['gestiona_agua', 'gestiona_luz', 'gestiona_gas'] as const

export type DatosPropiedad = Pick<Propiedad, 'tipo' | 'nombre' | 'calle' | 'codigo_postal' | 'ciudad' | 'provincia'>

export async function listarPropiedades(): Promise<Propiedad[]> {
  return enTx(['propiedades'], 'readonly', async tx => {
    const lista = await todos<Propiedad>(tx, 'propiedades')
    return lista.sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.nombre.localeCompare(b.nombre, 'es'))
  })
}

export async function crearPropiedad(d: DatosPropiedad): Promise<Resultado<string>> {
  return escribir(async () => {
    if (d.tipo !== 'casa' && d.tipo !== 'garaje') throw new ErrorDatos('Elige si es una casa o un garaje.')
    if (!String(d.nombre ?? '').trim()) throw new ErrorDatos('El nombre de la propiedad es obligatorio.')
    const p: Propiedad = {
      id: nuevoId(), tipo: d.tipo, nombre: String(d.nombre).trim(), calle: String(d.calle ?? '').trim(),
      codigo_postal: String(d.codigo_postal ?? '').trim(), ciudad: String(d.ciudad ?? '').trim(),
      provincia: String(d.provincia ?? '').trim(),
      gestiona_agua: false, gestiona_luz: false, gestiona_gas: false, created_at: ahora(),
    }
    await enTx(['propiedades'], 'readwrite', async tx => { await pedir(tx.objectStore('propiedades').add(p)) })
    return p.id
  })
}

export type CambiosPropiedad = Partial<Pick<Propiedad,
  'nombre' | 'calle' | 'codigo_postal' | 'ciudad' | 'provincia' | 'gestiona_agua' | 'gestiona_luz' | 'gestiona_gas'>>

export async function actualizarPropiedad(id: string, cambios: CambiosPropiedad): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['propiedades'], 'readwrite', async tx => {
      const s = tx.objectStore('propiedades')
      const actual = (await pedir(s.get(id))) as Propiedad | undefined
      if (!actual) throw new ErrorDatos('No se encontró la propiedad.', 'no-encontrado')
      const nuevo: Propiedad = { ...actual }
      for (const k of CAMPOS_TEXTO_PROPIEDAD) {
        const v = cambios[k]
        if (v !== undefined) (nuevo as unknown as Record<string, unknown>)[k] = String(v).trim()
      }
      if (!nuevo.nombre) throw new ErrorDatos('El nombre de la propiedad es obligatorio.')
      if (actual.tipo === 'casa') {
        for (const k of CAMPOS_SUMINISTROS_PROPIEDAD) {
          const v = cambios[k]
          if (v !== undefined) nuevo[k] = Boolean(v)
        }
      } else {
        // Los suministros solo tienen sentido en una casa.
        nuevo.gestiona_agua = false; nuevo.gestiona_luz = false; nuevo.gestiona_gas = false
      }
      await pedir(s.put(nuevo))
    })
    return null
  })
}

export async function eliminarPropiedad(id: string): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['propiedades', 'habitaciones', 'recibos', 'pagos_habitacion', 'recibos_garaje', 'facturas_suministros'], 'readwrite', async tx => {
      const sP = tx.objectStore('propiedades')
      if (!(await pedir(sP.get(id)))) throw new ErrorDatos('No se encontró la propiedad.', 'no-encontrado')
      // Todo lo que cuelga de la propiedad se borra con ella.
      const habs = (await todos<Habitacion>(tx, 'habitaciones')).filter(h => h.propiedad_id === id)
      const idsHabs = new Set(habs.map(h => h.id).filter((x): x is string => !!x))
      type Fila = { id?: string; propiedad_id?: string | null; habitacion_id?: string | null }
      const borrar = async (almacen: Almacen, cond: (r: Fila) => boolean) => {
        const s = tx.objectStore(almacen)
        for (const r of await todos<Fila>(tx, almacen)) if (r.id && cond(r)) await pedir(s.delete(r.id))
      }
      await borrar('pagos_habitacion', r => r.propiedad_id === id || (!!r.habitacion_id && idsHabs.has(r.habitacion_id)))
      await borrar('recibos', r => r.propiedad_id === id || (!!r.habitacion_id && idsHabs.has(r.habitacion_id)))
      await borrar('recibos_garaje', r => r.propiedad_id === id)
      await borrar('facturas_suministros', r => r.propiedad_id === id)
      for (const h of habs) if (h.id) await pedir(tx.objectStore('habitaciones').delete(h.id))
      await pedir(sP.delete(id))
    })
    return null
  })
}

// ---------------------------------------------------------------------------
// Habitaciones
// ---------------------------------------------------------------------------
export type DatosHabitacion = Omit<Habitacion, 'id' | 'propiedad_id'> & { propiedad_id: string }

export async function listarHabitaciones(propiedadId: string): Promise<Habitacion[]> {
  return enTx(['habitaciones'], 'readonly', async tx => {
    const lista = (await todos<Habitacion>(tx, 'habitaciones')).filter(h => h.propiedad_id === propiedadId)
    return lista.sort((a, b) => a.numero.localeCompare(b.numero, 'es', { numeric: true }))
  })
}

export async function guardarHabitacion(datos: DatosHabitacion, id?: string): Promise<Resultado<string>> {
  return escribir(async () => {
    const renta = Number(datos.renta), suministros = Number(datos.suministros ?? 0)
    const numero = String(datos.numero ?? '').trim()
    const inq_nombre = String(datos.inq_nombre ?? '').trim()
    if (!numero) throw new ErrorDatos('Indica el número de habitación.')
    if (!inq_nombre) throw new ErrorDatos('Indica el nombre del inquilino o inquilina.')
    if (!Number.isFinite(renta) || renta < 0) throw new ErrorDatos('Indica una renta mensual válida.')
    if (!Number.isFinite(suministros) || suministros < 0) throw new ErrorDatos('Los suministros no pueden ser negativos.')
    return enTx(['habitaciones', 'propiedades'], 'readwrite', async tx => {
      if (!(await pedir(tx.objectStore('propiedades').get(datos.propiedad_id)))) throw new ErrorDatos('No se encontró la propiedad.', 'no-encontrado')
      const s = tx.objectStore('habitaciones')
      const todas = await todos<Habitacion>(tx, 'habitaciones')
      if (todas.some(h => h.propiedad_id === datos.propiedad_id && h.numero.trim() === numero && h.id !== id))
        throw new ErrorDatos(`Ya existe una habitación con el número «${numero}» en esta propiedad.`, 'duplicado')
      const campos: Omit<Habitacion, 'id'> = {
        propiedad_id: datos.propiedad_id, numero, concepto: String(datos.concepto ?? '').trim(), renta, suministros,
        inq_nombre, inq_dni: String(datos.inq_dni ?? '').trim(), inq_direccion: String(datos.inq_direccion ?? '').trim(),
        inq_telefono: String(datos.inq_telefono ?? '').trim(),
      }
      if (id) {
        const actual = (await pedir(s.get(id))) as Habitacion | undefined
        if (!actual) throw new ErrorDatos('No se encontró la habitación.', 'no-encontrado')
        await pedir(s.put({ ...actual, ...campos, id }))
        return id
      }
      const idNuevo = nuevoId()
      await pedir(s.add({ ...campos, id: idNuevo }))
      return idNuevo
    })
  })
}

export async function eliminarHabitacion(id: string): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['habitaciones', 'recibos', 'pagos_habitacion'], 'readwrite', async tx => {
      const sH = tx.objectStore('habitaciones')
      if (!(await pedir(sH.get(id)))) throw new ErrorDatos('No se encontró la habitación.', 'no-encontrado')
      // Los recibos ya emitidos se conservan (guardan una copia de los datos); solo pierden el vínculo.
      const sR = tx.objectStore('recibos')
      for (const r of await todos<Recibo>(tx, 'recibos')) if (r.habitacion_id === id) await pedir(sR.put({ ...r, habitacion_id: null }))
      const sP = tx.objectStore('pagos_habitacion')
      for (const p of await todos<PagoHabitacion>(tx, 'pagos_habitacion')) if (p.habitacion_id === id && p.id) await pedir(sP.delete(p.id))
      await pedir(sH.delete(id))
    })
    return null
  })
}

// ---------------------------------------------------------------------------
// Recibos de alquiler (historial)
// ---------------------------------------------------------------------------
export async function listarRecibos(propiedadId: string): Promise<Recibo[]> {
  return enTx(['recibos'], 'readonly', async tx => {
    const lista = (await todos<Recibo>(tx, 'recibos')).filter(r => r.propiedad_id === propiedadId)
    return lista.sort((a, b) => b.anio - a.anio || (b.secuencia ?? 0) - (a.secuencia ?? 0))
  })
}

export type DatosRecibo = Pick<Recibo,
  'habitacion_id' | 'propiedad_id' | 'anio' | 'mes' | 'fecha_pago' | 'hab_numero' | 'concepto'
  | 'renta' | 'suministros' | 'inq_nombre' | 'inq_dni' | 'inq_direccion' | 'inq_telefono'> & { propiedad_id: string }

export async function emitirRecibo(d: DatosRecibo): Promise<Resultado<{ numero: string }>> {
  return escribir(async () => {
    const renta = Number(d.renta), suministros = Number(d.suministros ?? 0)
    if (!Number.isInteger(d.anio) || !Number.isInteger(d.mes) || d.mes < 0 || d.mes > 11) throw new ErrorDatos('El mes o el año del recibo no son válidos.')
    if (!d.fecha_pago) throw new ErrorDatos('Indica la fecha de pago del recibo.')
    if (!Number.isFinite(renta) || renta < 0 || !Number.isFinite(suministros) || suministros < 0) throw new ErrorDatos('Los importes del recibo no son válidos.')
    return enTx(['recibos'], 'readwrite', async tx => {
      const s = tx.objectStore('recibos')
      const lista = await todos<Recibo>(tx, 'recibos')
      if (lista.some(r => r.estado === 'emitido' && r.habitacion_id === d.habitacion_id && r.anio === d.anio && r.mes === d.mes))
        throw new ErrorDatos('Ya hay un recibo emitido de esta habitación para ese mes.', 'duplicado')
      const secuencia = lista.filter(r => r.anio === d.anio).reduce((m, r) => Math.max(m, r.secuencia ?? 0), 0) + 1
      const numero = `${d.anio}-${String(secuencia).padStart(4, '0')}`
      const recibo: Recibo = {
        id: nuevoId(), habitacion_id: d.habitacion_id, propiedad_id: d.propiedad_id, oculto: false, numero, secuencia,
        anio: d.anio, mes: d.mes, fecha_pago: d.fecha_pago, estado: 'emitido', hab_numero: d.hab_numero,
        concepto: d.concepto ?? '', renta, suministros, inq_nombre: d.inq_nombre, inq_dni: d.inq_dni ?? '',
        inq_direccion: d.inq_direccion ?? '', inq_telefono: d.inq_telefono ?? '', created_at: ahora(),
      }
      await pedir(s.add(recibo))
      return { numero }
    })
  })
}

export type CambiosRecibo = { estado?: 'emitido' | 'anulado'; oculto?: boolean }

export async function actualizarRecibo(id: string, cambios: CambiosRecibo): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['recibos'], 'readwrite', async tx => {
      const s = tx.objectStore('recibos')
      const actual = (await pedir(s.get(id))) as Recibo | undefined
      if (!actual) throw new ErrorDatos('No se encontró el recibo.', 'no-encontrado')
      const nuevo: Recibo = { ...actual }
      if (cambios.estado !== undefined) {
        if (cambios.estado !== 'emitido' && cambios.estado !== 'anulado') throw new ErrorDatos('Estado de recibo no válido.')
        nuevo.estado = cambios.estado
      }
      if (cambios.oculto !== undefined) nuevo.oculto = Boolean(cambios.oculto)
      if (nuevo.oculto && nuevo.estado !== 'anulado') throw new ErrorDatos('Solo se pueden quitar de la lista los recibos anulados.', 'invalido')
      if (nuevo.estado === 'emitido' && nuevo.habitacion_id) {
        const lista = await todos<Recibo>(tx, 'recibos')
        if (lista.some(r => r.id !== id && r.estado === 'emitido' && r.habitacion_id === nuevo.habitacion_id && r.anio === nuevo.anio && r.mes === nuevo.mes))
          throw new ErrorDatos(`No se puede desanular el ${nuevo.numero}: ya hay otro recibo emitido de esa habitación y mes.`, 'duplicado')
      }
      await pedir(s.put(nuevo))
    })
    return null
  })
}

export async function eliminarRecibo(id: string): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['recibos'], 'readwrite', async tx => {
      const s = tx.objectStore('recibos')
      if (!(await pedir(s.get(id)))) throw new ErrorDatos('No se encontró el recibo.', 'no-encontrado')
      await pedir(s.delete(id))
    })
    return null
  })
}

// ---------------------------------------------------------------------------
// Cuadrícula de pagos
// ---------------------------------------------------------------------------
export type DatosPago = { propiedad_id: string; habitacion_id: string; anio: number; mes: number; pagado: boolean; fecha_pago: string | null }

export async function listarPagos(propiedadId: string): Promise<PagoHabitacion[]> {
  return enTx(['pagos_habitacion'], 'readonly', async tx =>
    (await todos<PagoHabitacion>(tx, 'pagos_habitacion')).filter(p => p.propiedad_id === propiedadId))
}

export async function guardarPago(d: DatosPago): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['pagos_habitacion'], 'readwrite', async tx => {
      const s = tx.objectStore('pagos_habitacion')
      const existente = (await todos<PagoHabitacion>(tx, 'pagos_habitacion'))
        .find(p => p.habitacion_id === d.habitacion_id && p.anio === d.anio && p.mes === d.mes)
      const registro: PagoHabitacion = {
        id: existente?.id ?? nuevoId(), created_at: existente?.created_at ?? ahora(),
        propiedad_id: d.propiedad_id, habitacion_id: d.habitacion_id, anio: d.anio, mes: d.mes,
        pagado: Boolean(d.pagado), fecha_pago: d.fecha_pago ?? null,
      }
      await pedir(s.put(registro))
    })
    return null
  })
}

// ---------------------------------------------------------------------------
// Recibos de plaza de garaje
// ---------------------------------------------------------------------------
export type DatosReciboGaraje = Omit<ReciboGaraje, 'id' | 'created_at'>

export async function listarRecibosGaraje(propiedadId: string): Promise<ReciboGaraje[]> {
  return enTx(['recibos_garaje'], 'readonly', async tx =>
    (await todos<ReciboGaraje>(tx, 'recibos_garaje')).filter(r => r.propiedad_id === propiedadId)
      .sort((a, b) => b.anio - a.anio || b.mes - a.mes))
}

export async function crearReciboGaraje(d: DatosReciboGaraje): Promise<Resultado<ReciboGaraje>> {
  return escribir(async () => {
    const precio = Number(d.precio), ipc = Number(d.ipc ?? 0)
    if (!d.fecha_pago) throw new ErrorDatos('Indica la fecha de pago.')
    if (!Number.isInteger(d.anio) || !Number.isInteger(d.mes) || d.mes < 0 || d.mes > 11) throw new ErrorDatos('El mes o el año no son válidos.')
    if (!Number.isFinite(precio) || precio < 0 || !Number.isFinite(ipc) || ipc < 0) throw new ErrorDatos('El precio o el IPC no son válidos.')
    return enTx(['recibos_garaje'], 'readwrite', async tx => {
      const s = tx.objectStore('recibos_garaje')
      const lista = await todos<ReciboGaraje>(tx, 'recibos_garaje')
      if (lista.some(r => r.propiedad_id === d.propiedad_id && r.anio === d.anio && r.mes === d.mes))
        throw new ErrorDatos('Ya hay un recibo de esta plaza para ese mes. Elimínalo antes de emitir otro.', 'duplicado')
      const r: ReciboGaraje = {
        id: nuevoId(), propiedad_id: d.propiedad_id, anio: d.anio, mes: d.mes, fecha_pago: d.fecha_pago,
        precio, ipc, concepto: d.concepto || 'Alquiler de plaza de garaje', created_at: ahora(),
      }
      await pedir(s.add(r))
      return r
    })
  })
}

export async function eliminarReciboGaraje(id: string): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['recibos_garaje'], 'readwrite', async tx => {
      const s = tx.objectStore('recibos_garaje')
      if (!(await pedir(s.get(id)))) throw new ErrorDatos('No se encontró el recibo.', 'no-encontrado')
      await pedir(s.delete(id))
    })
    return null
  })
}

// ---------------------------------------------------------------------------
// Facturas de suministros (agua, luz y gas)
// ---------------------------------------------------------------------------
export type DatosFactura = Omit<FacturaSuministro, 'id' | 'created_at'>

export async function listarFacturas(propiedadId: string): Promise<FacturaSuministro[]> {
  return enTx(['facturas_suministros'], 'readonly', async tx =>
    (await todos<FacturaSuministro>(tx, 'facturas_suministros')).filter(f => f.propiedad_id === propiedadId)
      .sort((a, b) => b.anio - a.anio || b.mes - a.mes))
}

export async function guardarFactura(d: DatosFactura): Promise<Resultado> {
  return escribir(async () => {
    const importe = Number(d.importe)
    if (d.tipo !== 'agua' && d.tipo !== 'luz' && d.tipo !== 'gas') throw new ErrorDatos('Suministro no válido.')
    if (!Number.isFinite(importe) || importe < 0) throw new ErrorDatos('El importe de la factura no es válido.')
    if (!Number.isInteger(d.anio) || !Number.isInteger(d.mes) || d.mes < 0 || d.mes > 11) throw new ErrorDatos('El mes o el año de la factura no son válidos.')
    await enTx(['facturas_suministros'], 'readwrite', async tx => {
      const s = tx.objectStore('facturas_suministros')
      const existente = (await todos<FacturaSuministro>(tx, 'facturas_suministros'))
        .find(f => f.propiedad_id === d.propiedad_id && f.tipo === d.tipo && f.anio === d.anio && f.mes === d.mes)
      const registro: FacturaSuministro = {
        id: existente?.id ?? nuevoId(), created_at: existente?.created_at ?? ahora(),
        propiedad_id: d.propiedad_id, tipo: d.tipo, proveedor: d.proveedor ?? '', anio: d.anio, mes: d.mes, importe,
        periodo_desde: d.periodo_desde ?? null, periodo_hasta: d.periodo_hasta ?? null,
        fecha_notificacion: d.fecha_notificacion ?? null, fecha_cobro: d.fecha_cobro ?? null, nota: d.nota ?? '',
      }
      await pedir(s.put(registro))
    })
    return null
  })
}

export async function eliminarFactura(id: string): Promise<Resultado> {
  return escribir(async () => {
    await enTx(['facturas_suministros'], 'readwrite', async tx => {
      const s = tx.objectStore('facturas_suministros')
      if (!(await pedir(s.get(id)))) throw new ErrorDatos('No se encontró la factura.', 'no-encontrado')
      await pedir(s.delete(id))
    })
    return null
  })
}

// ---------------------------------------------------------------------------
// Copias de seguridad y borrado completo
// ---------------------------------------------------------------------------
export type DatosApp = {
  perfil: Perfil
  propiedades: Propiedad[]
  habitaciones: Habitacion[]
  recibos: Recibo[]
  pagos_habitacion: PagoHabitacion[]
  recibos_garaje: ReciboGaraje[]
  facturas_suministros: FacturaSuministro[]
}

export const ALMACENES_DATOS: Almacen[] = [
  'perfil', 'propiedades', 'habitaciones', 'recibos', 'pagos_habitacion', 'recibos_garaje', 'facturas_suministros',
]

/** Devuelve una copia completa de todos los datos (sin el PIN ni ajustes del dispositivo). */
export async function volcarDatos(): Promise<DatosApp> {
  return enTx(ALMACENES_DATOS, 'readonly', async tx => {
    const perfil = (await pedir(tx.objectStore('perfil').get('perfil'))) as (Perfil & { id: string }) | undefined
    return {
      perfil: perfil ? {
        nombre: perfil.nombre ?? '', dni: perfil.dni ?? '', direccion: perfil.direccion ?? '',
        telefono: perfil.telefono ?? '', iban: perfil.iban ?? '', banco: perfil.banco ?? '',
      } : { ...PERFIL_VACIO },
      propiedades: await todos<Propiedad>(tx, 'propiedades'),
      habitaciones: await todos<Habitacion>(tx, 'habitaciones'),
      recibos: await todos<Recibo>(tx, 'recibos'),
      pagos_habitacion: await todos<PagoHabitacion>(tx, 'pagos_habitacion'),
      recibos_garaje: await todos<ReciboGaraje>(tx, 'recibos_garaje'),
      facturas_suministros: await todos<FacturaSuministro>(tx, 'facturas_suministros'),
    }
  })
}

/** Sustituye todos los datos de la app por los de una copia (operación atómica). */
export async function reemplazarDatos(datos: DatosApp): Promise<void> {
  await enTx(ALMACENES_DATOS, 'readwrite', async tx => {
    for (const a of ALMACENES_DATOS) await pedir(tx.objectStore(a).clear())
    const { perfil } = datos
    await pedir(tx.objectStore('perfil').put({
      id: 'perfil', nombre: perfil.nombre ?? '', dni: perfil.dni ?? '', direccion: perfil.direccion ?? '',
      telefono: perfil.telefono ?? '', iban: perfil.iban ?? '', banco: perfil.banco ?? '',
    }))
    const listas: [Almacen, { id?: string }[]][] = [
      ['propiedades', datos.propiedades], ['habitaciones', datos.habitaciones], ['recibos', datos.recibos],
      ['pagos_habitacion', datos.pagos_habitacion], ['recibos_garaje', datos.recibos_garaje],
      ['facturas_suministros', datos.facturas_suministros],
    ]
    for (const [almacen, lista] of listas) {
      const s = tx.objectStore(almacen)
      for (const r of lista) {
        if (!r.id) throw new ErrorDatos(`Hay un registro sin identificador en «${almacen}».`)
        await pedir(s.put(r))
      }
    }
  })
}

/** Borra todos los datos personales. Mantiene el PIN configurado en este dispositivo. */
export async function borrarTodo(): Promise<void> {
  await enTx([...ALMACENES_DATOS, 'ajustes'], 'readwrite', async tx => {
    for (const a of ALMACENES_DATOS) await pedir(tx.objectStore(a).clear())
    await pedir(tx.objectStore('ajustes').delete('ultimaCopia'))
  })
}

/** ¿Hay algún dato guardado (propiedades o perfil con contenido)? */
export async function hayDatos(): Promise<boolean> {
  const d = await volcarDatos()
  return d.propiedades.length > 0 || d.habitaciones.length > 0 || d.recibos.length > 0
    || d.pagos_habitacion.length > 0 || d.recibos_garaje.length > 0 || d.facturas_suministros.length > 0
    || Object.values(d.perfil).some(v => String(v ?? '').trim() !== '')
}
