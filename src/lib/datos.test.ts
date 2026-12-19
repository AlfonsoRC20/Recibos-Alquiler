import { beforeEach, describe, expect, test } from 'vitest'
import 'fake-indexeddb/auto'
import {
  actualizarPropiedad, actualizarRecibo, borrarTodo, crearPropiedad, crearReciboGaraje, eliminarFactura,
  eliminarHabitacion, eliminarPropiedad, eliminarRecibo, eliminarReciboGaraje, emitirRecibo, guardarFactura,
  guardarHabitacion, guardarPago, guardarPerfil, hayDatos, leerPerfil, listarFacturas, listarHabitaciones,
  listarPagos, listarPropiedades, listarRecibos, listarRecibosGaraje, volcarDatos,
} from './datos'
import { importarCopia, necesitaCopia, validarCopia } from './copias'

let n = 0
const idUnico = () => `id-${Date.now()}-${n++}`

async function crearCasa(nombre = 'Casa') {
  const r = await crearPropiedad({ tipo: 'casa', nombre, calle: 'Calle 1', codigo_postal: '41001', ciudad: 'Sevilla', provincia: 'Sevilla' })
  if (r.error || !r.data) throw r.error
  return r.data
}

async function crearHab(propiedad_id: string, numero = '1', renta = 500) {
  const r = await guardarHabitacion({
    propiedad_id, numero, concepto: 'Hab', renta, suministros: 50,
    inq_nombre: 'Inquilina ' + numero, inq_dni: '', inq_direccion: '', inq_telefono: '',
  })
  if (r.error || !r.data) throw r.error
  return r.data
}

async function emitir(habitacion_id: string, propiedad_id: string, anio = 2026, mes = 0, hab_numero = '1') {
  return emitirRecibo({
    habitacion_id, propiedad_id, anio, mes, fecha_pago: `${anio}-0${mes + 1}-05`, hab_numero, concepto: 'Hab',
    renta: 500, suministros: 50, inq_nombre: 'Inquilina', inq_dni: '', inq_direccion: '', inq_telefono: '',
  })
}

beforeEach(async () => {
  await borrarTodo()
  // borrarTodo mantiene ajustes (PIN); para las pruebas limpiamos también esos restos.
  const { enTx, pedir } = await import('./db')
  await enTx(['ajustes'], 'readwrite', async tx => { await pedir(tx.objectStore('ajustes').clear()) })
})

describe('perfil y propiedades', () => {
  test('perfil vacío por defecto y se guarda', async () => {
    expect(await leerPerfil()).toEqual({ nombre: '', dni: '', direccion: '', telefono: '', iban: '', banco: '' })
    const r = await guardarPerfil({ nombre: 'Ana', dni: '1', direccion: 'x', telefono: '6', iban: 'ES00', banco: 'B' })
    expect(r.error).toBeNull()
    expect((await leerPerfil()).nombre).toBe('Ana')
  })

  test('crear, actualizar y listar propiedades', async () => {
    const id = await crearCasa('Vivienda centro')
    expect(await listarPropiedades()).toHaveLength(1)
    const r = await actualizarPropiedad(id, { nombre: 'Vivienda nueva', gestiona_agua: true, gestiona_luz: true })
    expect(r.error).toBeNull()
    const p = (await listarPropiedades())[0]
    expect(p.nombre).toBe('Vivienda nueva')
    expect(p.gestiona_agua && p.gestiona_luz && !p.gestiona_gas).toBe(true)
  })

  test('eliminar una propiedad borra en cascada lo suyo y no toca otras', async () => {
    const casa = await crearCasa('Casa A')
    const otra = await crearCasa('Casa B')
    const h1 = await crearHab(casa, '1')
    const h2 = await crearHab(otra, '1')
    await emitir(h1, casa, 2026, 0)
    await emitir(h2, otra, 2026, 0)
    await guardarPago({ propiedad_id: casa, habitacion_id: h1, anio: 2026, mes: 0, pagado: true, fecha_pago: '2026-01-05' })
    await guardarPago({ propiedad_id: otra, habitacion_id: h2, anio: 2026, mes: 0, pagado: true, fecha_pago: '2026-01-05' })
    await guardarFactura({ propiedad_id: casa, tipo: 'agua', proveedor: 'A', anio: 2026, mes: 0, importe: 10 })
    await guardarFactura({ propiedad_id: otra, tipo: 'agua', proveedor: 'B', anio: 2026, mes: 0, importe: 20 })
    const garaje = await crearPropiedad({ tipo: 'garaje', nombre: 'Garaje', calle: '', codigo_postal: '', ciudad: '', provincia: '' })
    await crearReciboGaraje({ propiedad_id: garaje.data!, anio: 2026, mes: 0, fecha_pago: '2026-01-03', precio: 60, ipc: 0, concepto: 'Garaje' })
    // Un garaje no admite suministros
    await actualizarPropiedad(garaje.data!, { gestiona_agua: true })
    expect((await listarPropiedades()).find(p => p.id === garaje.data)?.gestiona_agua).toBe(false)
    // Borrar la casa A
    expect((await eliminarPropiedad(casa)).error).toBeNull()
    expect((await listarPropiedades()).map(p => p.nombre)).toEqual(['Casa B', 'Garaje'])
    expect(await listarHabitaciones(casa)).toHaveLength(0)
    expect(await listarRecibos(casa)).toHaveLength(0)
    expect(await listarPagos(casa)).toHaveLength(0)
    expect(await listarFacturas(casa)).toHaveLength(0)
    // Lo de la casa B sigue intacto
    expect(await listarHabitaciones(otra)).toHaveLength(1)
    expect(await listarRecibos(otra)).toHaveLength(1)
    expect(await listarPagos(otra)).toHaveLength(1)
    expect(await listarFacturas(otra)).toHaveLength(1)
    // Borrar el garaje elimina su recibo
    expect((await eliminarPropiedad(garaje.data!)).error).toBeNull()
    expect(await listarRecibosGaraje(garaje.data!)).toHaveLength(0)
  })
})

describe('habitaciones', () => {
  test('no permite número repetido en la misma propiedad, sí en otra', async () => {
    const a = await crearCasa('A'), b = await crearCasa('B')
    const h = await crearHab(a, '1')
    const rep = await guardarHabitacion({ propiedad_id: a, numero: '1', concepto: '', renta: 400, suministros: 0, inq_nombre: 'X', inq_dni: '', inq_direccion: '', inq_telefono: '' })
    expect(rep.error?.code).toBe('duplicado')
    expect((await guardarHabitacion({ propiedad_id: b, numero: '1', concepto: '', renta: 400, suministros: 0, inq_nombre: 'X', inq_dni: '', inq_direccion: '', inq_telefono: '' })).error).toBeNull()
    // Editar la misma habitación no choca consigo misma
    const ed = await guardarHabitacion({ propiedad_id: a, numero: '1', concepto: 'Nueva', renta: 450, suministros: 10, inq_nombre: 'X', inq_dni: '', inq_direccion: '', inq_telefono: '' }, h)
    expect(ed.error).toBeNull()
    expect((await listarHabitaciones(a))[0].concepto).toBe('Nueva')
  })

  test('rechaza renta negativa o inválida', async () => {
    const a = await crearCasa()
    const r = await guardarHabitacion({ propiedad_id: a, numero: '1', concepto: '', renta: -5, suministros: 0, inq_nombre: 'X', inq_dni: '', inq_direccion: '', inq_telefono: '' })
    expect(r.error).not.toBeNull()
  })

  test('eliminar una habitación conserva sus recibos sin vínculo y borra sus pagos', async () => {
    const a = await crearCasa()
    const h = await crearHab(a, '1')
    const otro = await crearHab(a, '2')
    await emitir(h, a, 2026, 0, '1')
    await guardarPago({ propiedad_id: a, habitacion_id: h, anio: 2026, mes: 0, pagado: true, fecha_pago: '2026-01-05' })
    await guardarPago({ propiedad_id: a, habitacion_id: otro, anio: 2026, mes: 0, pagado: true, fecha_pago: '2026-01-05' })
    expect((await eliminarHabitacion(h)).error).toBeNull()
    const recs = await listarRecibos(a)
    expect(recs).toHaveLength(1)
    expect(recs[0].habitacion_id).toBeNull()
    const pagos = await listarPagos(a)
    expect(pagos).toHaveLength(1)
    expect(pagos[0].habitacion_id).toBe(otro)
  })
})

describe('recibos', () => {
  test('numera de forma correlativa por año y guarda los datos del inquilino', async () => {
    const a = await crearCasa()
    const h1 = await crearHab(a, '1'), h2 = await crearHab(a, '2')
    const r1 = await emitir(h1, a, 2026, 0, '1')
    const r2 = await emitir(h2, a, 2026, 0, '2')
    const r3 = await emitir(h1, a, 2026, 1, '1')
    const r4 = await emitir(h1, a, 2027, 0, '1')
    expect(r1.data?.numero).toBe('2026-0001')
    expect(r2.data?.numero).toBe('2026-0002')
    expect(r3.data?.numero).toBe('2026-0003')
    expect(r4.data?.numero).toBe('2027-0001')
    const recs = await listarRecibos(a)
    expect(recs).toHaveLength(4)
    expect(recs[0].anio).toBe(2027) // orden: más reciente primero
    expect(recs[0].estado).toBe('emitido')
    expect(recs[0].oculto).toBe(false)
  })

  test('impide dos recibos emitidos de la misma habitación y mes; permite emitir tras anular', async () => {
    const a = await crearCasa()
    const h = await crearHab(a, '1')
    const r1 = await emitir(h, a, 2026, 3)
    expect(r1.data?.numero).toBe('2026-0001')
    const rep = await emitir(h, a, 2026, 3)
    expect(rep.error?.code).toBe('duplicado')
    const rec = (await listarRecibos(a))[0]
    expect((await actualizarRecibo(rec.id, { estado: 'anulado', oculto: true })).error).toBeNull()
    const r2 = await emitir(h, a, 2026, 3)
    expect(r2.error).toBeNull()
    expect(r2.data?.numero).toBe('2026-0002')
    // No se puede desanular el primero mientras exista otro emitido del mismo mes
    const des = await actualizarRecibo(rec.id, { estado: 'emitido', oculto: false })
    expect(des.error?.code).toBe('duplicado')
  })

  test('un recibo solo puede ocultarse si está anulado', async () => {
    const a = await crearCasa()
    const h = await crearHab(a, '1')
    await emitir(h, a, 2026, 0)
    const rec = (await listarRecibos(a))[0]
    const r = await actualizarRecibo(rec.id, { oculto: true })
    expect(r.error?.code).toBe('invalido')
    expect((await listarRecibos(a))[0].oculto).toBe(false)
  })

  test('eliminar recibo definitivamente', async () => {
    const a = await crearCasa()
    const h = await crearHab(a, '1')
    await emitir(h, a, 2026, 0)
    const rec = (await listarRecibos(a))[0]
    expect((await eliminarRecibo(rec.id)).error).toBeNull()
    expect(await listarRecibos(a)).toHaveLength(0)
  })
})

describe('pagos, garajes y facturas', () => {
  test('el pago se actualiza por habitación, año y mes (upsert)', async () => {
    const a = await crearCasa()
    const h = await crearHab(a, '1')
    await guardarPago({ propiedad_id: a, habitacion_id: h, anio: 2026, mes: 4, pagado: true, fecha_pago: '2026-05-05' })
    await guardarPago({ propiedad_id: a, habitacion_id: h, anio: 2026, mes: 4, pagado: false, fecha_pago: null })
    const pagos = await listarPagos(a)
    expect(pagos).toHaveLength(1)
    expect(pagos[0].pagado).toBe(false)
    expect(pagos[0].fecha_pago).toBeNull()
  })

  test('recibo de garaje: único por plaza y mes', async () => {
    const g = await crearPropiedad({ tipo: 'garaje', nombre: 'Garaje', calle: '', codigo_postal: '', ciudad: '', provincia: '' })
    const id = g.data!
    const datos = { propiedad_id: id, anio: 2026, mes: 0, fecha_pago: '2026-01-03', precio: 70, ipc: 2, concepto: 'Garaje' }
    const r1 = await crearReciboGaraje(datos)
    expect(r1.error).toBeNull()
    const r2 = await crearReciboGaraje(datos)
    expect(r2.error?.code).toBe('duplicado')
    expect(await listarRecibosGaraje(id)).toHaveLength(1)
    expect((await eliminarReciboGaraje(r1.data!.id)).error).toBeNull()
    expect(await listarRecibosGaraje(id)).toHaveLength(0)
  })

  test('factura: upsert por propiedad, tipo, año y mes; se puede eliminar', async () => {
    const a = await crearCasa()
    const datos = { propiedad_id: a, tipo: 'agua' as const, proveedor: 'EMASESA', anio: 2026, mes: 0, importe: 50, nota: '' }
    await guardarFactura(datos)
    await guardarFactura({ ...datos, importe: 55, proveedor: 'Otra' })
    let fs = await listarFacturas(a)
    expect(fs).toHaveLength(1)
    expect(fs[0].importe).toBe(55)
    expect(fs[0].proveedor).toBe('Otra')
    await guardarFactura({ ...datos, tipo: 'luz' })
    fs = await listarFacturas(a)
    expect(fs).toHaveLength(2)
    expect((await eliminarFactura(fs[0].id!)).error).toBeNull()
    expect(await listarFacturas(a)).toHaveLength(1)
  })
})

describe('copias de seguridad', () => {
  test('volcar y restaurar conserva todos los datos', async () => {
    await guardarPerfil({ nombre: 'Ana', dni: '1', direccion: 'x', telefono: '6', iban: 'ES00', banco: 'B' })
    const a = await crearCasa('Casa A')
    const h = await crearHab(a, '1')
    await emitir(h, a, 2026, 0)
    await guardarPago({ propiedad_id: a, habitacion_id: h, anio: 2026, mes: 0, pagado: true, fecha_pago: '2026-01-05' })
    await guardarFactura({ propiedad_id: a, tipo: 'luz', proveedor: 'Luz', anio: 2026, mes: 0, importe: 30 })
    const original = await volcarDatos()
    const copia = JSON.stringify({
      app: 'recibos-alquiler', version: 1, exportado: new Date().toISOString(), datos: original,
    })
    await borrarTodo()
    expect(await hayDatos()).toBe(false)
    const r = await importarCopia(copia)
    expect(r.error).toBeNull()
    expect(await volcarDatos()).toEqual(original)
  })

  test('una copia inválida no borra los datos actuales', async () => {
    const a = await crearCasa('Casa A')
    expect((await importarCopia('no es json')).error).not.toBeNull()
    expect((await importarCopia('{"app":"otra"}')).error).not.toBeNull()
    expect((await importarCopia(JSON.stringify({ app: 'recibos-alquiler', version: 1, datos: { propiedades: 'mal' } }))).error).not.toBeNull()
    expect(await listarPropiedades()).toEqual([expect.objectContaining({ id: a })])
  })

  test('validarCopia normaliza campos opcionales y rechaza tipos no válidos', () => {
    const base = {
      app: 'recibos-alquiler', version: 1, exportado: '2026-01-01T00:00:00.000Z',
      datos: {
        perfil: {}, propiedades: [{ id: 'p1', tipo: 'casa', nombre: 'C' }], habitaciones: [], recibos: [],
        pagos_habitacion: [], recibos_garaje: [], facturas_suministros: [],
      },
    }
    const ok = validarCopia(JSON.stringify(base))
    expect(ok.error).toBeUndefined()
    expect(ok.datos?.propiedades[0]).toMatchObject({ calle: '', gestiona_agua: false })
    const malo = JSON.parse(JSON.stringify(base)); malo.datos.propiedades[0].tipo = 'castillo'
    expect(validarCopia(JSON.stringify(malo)).error).not.toBeNull()
    const futuro = { ...base, version: 99 }
    expect(validarCopia(JSON.stringify(futuro)).error?.message).toMatch(/versión más nueva/)
  })

  test('necesitaCopia: nunca, caducada o reciente', () => {
    const ahora = new Date('2026-06-01T12:00:00Z')
    expect(necesitaCopia(null, ahora)).toBe(true)
    expect(necesitaCopia('2026-04-01T12:00:00Z', ahora)).toBe(true)
    expect(necesitaCopia('2026-05-20T12:00:00Z', ahora)).toBe(false)
  })
})
