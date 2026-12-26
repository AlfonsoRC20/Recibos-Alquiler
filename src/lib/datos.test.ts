import { beforeEach, describe, expect, test } from 'vitest'
import 'fake-indexeddb/auto'
import {
  actualizarFactura, actualizarPropiedad, actualizarRecibo, actualizarReciboGaraje, borrarTodo, crearPropiedad,
  crearReciboGaraje, eliminarContrato, eliminarFactura, eliminarGasto, eliminarHabitacion, eliminarPropiedad,
  eliminarRecibo, eliminarReciboGaraje, emitirRecibo, guardarContrato, guardarFactura, guardarGasto,
  guardarHabitacion, guardarPago, guardarPerfil, hayDatos, leerPerfil, listarContratos, listarFacturas,
  listarGastos, listarHabitaciones, listarPagos, listarPropiedades, listarRecibos, listarRecibosGaraje, volcarDatos,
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
    await guardarContrato({ propiedad_id: casa, tipo: 'habitacion', fecha_contrato: '2026-01-01', inicio: '2026-01-01', fin: '2026-12-31', inquilino_nombre: 'X', inquilino_dni: '', renta: 500, datos: {} })
    await guardarContrato({ propiedad_id: otra, tipo: 'habitacion', fecha_contrato: '2026-01-01', inicio: '2026-01-01', fin: '2026-12-31', inquilino_nombre: 'Y', inquilino_dni: '', renta: 500, datos: {} })
    await guardarGasto({ propiedad_id: casa, tipo: 'ibi', importe: 100, fecha: '2026-01-10' })
    await guardarGasto({ propiedad_id: otra, tipo: 'ibi', importe: 200, fecha: '2026-01-10' })
    const garaje = await crearPropiedad({ tipo: 'garaje', nombre: 'Garaje', calle: '', codigo_postal: '', ciudad: '', provincia: '' })
    await crearReciboGaraje({ propiedad_id: garaje.data!, anio: 2026, mes: 0, fecha_pago: '2026-01-03', precio: 60, ipc: 0, concepto: 'Garaje' })
    await guardarContrato({ propiedad_id: garaje.data!, tipo: 'garaje', fecha_contrato: '2026-01-01', inicio: '2026-01-01', fin: '2026-12-31', inquilino_nombre: 'Z', inquilino_dni: '', renta: 60, datos: {} })
    await guardarGasto({ propiedad_id: garaje.data!, tipo: 'comunidad', importe: 30, fecha: '2026-01-10' })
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
    expect(await listarContratos(casa)).toHaveLength(0)
    expect(await listarGastos(casa)).toHaveLength(0)
    // Lo de la casa B sigue intacto
    expect(await listarHabitaciones(otra)).toHaveLength(1)
    expect(await listarRecibos(otra)).toHaveLength(1)
    expect(await listarPagos(otra)).toHaveLength(1)
    expect(await listarFacturas(otra)).toHaveLength(1)
    expect(await listarContratos(otra)).toHaveLength(1)
    expect(await listarGastos(otra)).toHaveLength(1)
    // Borrar el garaje elimina su recibo, contrato y gastos
    expect((await eliminarPropiedad(garaje.data!)).error).toBeNull()
    expect(await listarRecibosGaraje(garaje.data!)).toHaveLength(0)
    expect(await listarContratos(garaje.data!)).toHaveLength(0)
    expect(await listarGastos(garaje.data!)).toHaveLength(0)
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

describe('garajes, suministros, contratos y gastos', () => {
  test('la propiedad guarda inquilino, precio, IPC, deuda y comunidad tanto en casa como en garaje', async () => {
    const casa = await crearCasa('Casa')
    expect((await actualizarPropiedad(casa, {
      gestiona_internet: true, gestiona_comunidad: true, reparto_suministros: 'unico',
    })).error).toBeNull()
    expect((await listarPropiedades()).find(p => p.id === casa)).toMatchObject({
      gestiona_internet: true, gestiona_comunidad: true, reparto_suministros: 'unico',
    })
    const g = await crearPropiedad({
      tipo: 'garaje', nombre: 'Plaza 1', calle: 'Calle 1', codigo_postal: '', ciudad: '', provincia: '',
      inq_nombre: 'Carlos', inq_dni: '123A', inq_direccion: 'Calle 2', inq_telefono: '600', precio_mensual: 70, ipc: 2.5,
      deuda_inicial: 10, gestiona_comunidad: true,
    })
    expect(g.error).toBeNull()
    expect((await listarPropiedades()).find(p => p.id === g.data)).toMatchObject({
      inq_nombre: 'Carlos', inq_dni: '123A', precio_mensual: 70, ipc: 2.5, deuda_inicial: 10, gestiona_comunidad: true,
    })
    // En un garaje no se pueden activar agua, luz, gas ni internet, pero sí actualizar su inquilino.
    await actualizarPropiedad(g.data!, { gestiona_agua: true, gestiona_internet: true, inq_nombre: 'Carlos Nuevo', precio_mensual: 75, ipc: 0 })
    expect((await listarPropiedades()).find(p => p.id === g.data)).toMatchObject({
      gestiona_agua: false, gestiona_internet: false, inq_nombre: 'Carlos Nuevo', precio_mensual: 75, ipc: 0,
    })
  })

  test('recibo de garaje: guarda inquilino e importe ingresado y permite deshacer el pago', async () => {
    const g = await crearPropiedad({ tipo: 'garaje', nombre: 'Plaza', calle: '', codigo_postal: '', ciudad: '', provincia: '', inq_nombre: 'Carlos' })
    const r = await crearReciboGaraje({
      propiedad_id: g.data!, anio: 2026, mes: 0, fecha_pago: '2026-01-03', precio: 70, ipc: 10, concepto: 'Alquiler de plaza de garaje',
      inq_nombre: 'Carlos', inq_dni: '123A', inq_direccion: 'Calle 2', inq_telefono: '600',
    })
    expect(r.error).toBeNull()
    expect(r.data).toMatchObject({ inq_nombre: 'Carlos', inq_dni: '123A', importe_pagado: 77 })
    expect((await actualizarReciboGaraje(r.data!.id, { importe_pagado: 0 })).error).toBeNull()
    expect((await listarRecibosGaraje(g.data!))[0]).toMatchObject({ importe_pagado: 0, inq_nombre: 'Carlos' })
    expect((await actualizarReciboGaraje(r.data!.id, { importe_pagado: 50 })).error).toBeNull()
    expect((await listarRecibosGaraje(g.data!))[0].importe_pagado).toBe(50)
    expect((await actualizarReciboGaraje(r.data!.id, { importe_pagado: -1 })).error).not.toBeNull()
  })

  test('factura: guarda fechas de cargo, notificación y pago, importe cobrado y estado', async () => {
    const a = await crearCasa()
    await guardarFactura({
      propiedad_id: a, tipo: 'comunidad', proveedor: 'Comunidad', anio: 2026, mes: 0, importe: 45,
      fecha_cargo: '2026-01-03', fecha_notificacion: '2026-01-05', fecha_pago: null, importe_cobrado: 45, nota: 'ordinaria',
    })
    let f = (await listarFacturas(a))[0]
    expect(f).toMatchObject({ tipo: 'comunidad', fecha_cargo: '2026-01-03', fecha_notificacion: '2026-01-05', fecha_pago: null, importe_cobrado: 45 })
    // Actualizar solo el importe conserva las fechas que ya había.
    await guardarFactura({ propiedad_id: a, tipo: 'comunidad', proveedor: 'Comunidad', anio: 2026, mes: 0, importe: 50 })
    f = (await listarFacturas(a))[0]
    expect(f).toMatchObject({ importe: 50, fecha_cargo: '2026-01-03', fecha_notificacion: '2026-01-05', importe_cobrado: 45 })
    // Marcar y deshacer el pago del inquilino.
    expect((await actualizarFactura(f.id!, { fecha_pago: '2026-01-20' })).error).toBeNull()
    expect((await listarFacturas(a))[0].fecha_pago).toBe('2026-01-20')
    expect((await actualizarFactura(f.id!, { fecha_pago: null })).error).toBeNull()
    expect((await listarFacturas(a))[0].fecha_pago).toBeNull()
    // Internet también es un suministro válido.
    await guardarFactura({ propiedad_id: a, tipo: 'internet', proveedor: 'Operadora', anio: 2026, mes: 0, importe: 35 })
    expect((await listarFacturas(a)).map(x => x.tipo).sort()).toEqual(['comunidad', 'internet'])
  })

  test('contratos guardados: se crean, se actualizan, se listan y se eliminan', async () => {
    const a = await crearCasa()
    const r = await guardarContrato({
      propiedad_id: a, tipo: 'habitacion', habitacion_id: 'h1', fecha_contrato: '2026-09-01', inicio: '2026-09-01', fin: '2027-06-30',
      inquilino_nombre: 'Inquilina Uno', inquilino_dni: 'AA000', renta: 540, suministros: 60, fianza: 540, datos: { prueba: 1 },
    })
    expect(r.error).toBeNull()
    await guardarContrato({
      propiedad_id: a, tipo: 'habitacion', fecha_contrato: '2026-10-01', inicio: '2026-10-01', fin: '2027-09-30',
      inquilino_nombre: 'Inquilino Dos', inquilino_dni: 'BB111', renta: 560, datos: {},
    })
    expect(await listarContratos(a)).toHaveLength(2)
    expect((await listarContratos(a))[0].inquilino_nombre).toBe('Inquilino Dos')
    expect((await guardarContrato({
      id: r.data!, propiedad_id: a, tipo: 'habitacion', fecha_contrato: '2026-09-01', inicio: '2026-09-01', fin: '2027-06-30',
      inquilino_nombre: 'Inquilina Uno', inquilino_dni: 'AA000', renta: 555, datos: {},
    })).error).toBeNull()
    expect((await listarContratos(a)).find(c => c.id === r.data)?.renta).toBe(555)
    expect((await guardarContrato({ propiedad_id: a, tipo: 'habitacion', fecha_contrato: '', inicio: '', fin: '', inquilino_nombre: '', renta: 0, datos: {} })).error).not.toBeNull()
    expect((await eliminarContrato(r.data!)).error).toBeNull()
    expect(await listarContratos(a)).toHaveLength(1)
  })

  test('gastos: calcula año y mes desde la fecha, se actualizan y se eliminan', async () => {
    const a = await crearCasa()
    const r = await guardarGasto({ propiedad_id: a, tipo: 'reparacion', concepto: 'Grifo', importe: 65, fecha: '2026-03-15', nota: '' })
    expect(r.error).toBeNull()
    await guardarGasto({ propiedad_id: a, tipo: 'ibi', concepto: '', importe: 180, fecha: '2026-01-20' })
    let gs = await listarGastos(a)
    expect(gs).toHaveLength(2)
    expect(gs[0]).toMatchObject({ tipo: 'reparacion', anio: 2026, mes: 2, concepto: 'Grifo' })
    expect(gs[1]).toMatchObject({ tipo: 'ibi', concepto: 'IBI', anio: 2026, mes: 0 })
    expect((await guardarGasto({ id: r.data!, propiedad_id: a, tipo: 'reparacion', concepto: 'Grifo nuevo', importe: 70, fecha: '2026-04-01' })).error).toBeNull()
    gs = await listarGastos(a)
    expect(gs.find(g => g.id === r.data)).toMatchObject({ concepto: 'Grifo nuevo', importe: 70, mes: 3 })
    expect((await guardarGasto({ propiedad_id: a, tipo: 'otro', importe: 10, fecha: 'mal' })).error).not.toBeNull()
    expect((await eliminarGasto(r.data!)).error).toBeNull()
    expect(await listarGastos(a)).toHaveLength(1)
  })
})

describe('copias de seguridad', () => {
  test('volcar y restaurar conserva todos los datos', async () => {
    await guardarPerfil({ nombre: 'Ana', dni: '1', direccion: 'x', telefono: '6', iban: 'ES00', banco: 'B' })
    const a = await crearCasa('Casa A')
    const h = await crearHab(a, '1')
    await emitir(h, a, 2026, 0)
    await guardarPago({ propiedad_id: a, habitacion_id: h, anio: 2026, mes: 0, pagado: true, fecha_pago: '2026-01-05' })
    await guardarFactura({ propiedad_id: a, tipo: 'internet', proveedor: 'Operadora', anio: 2026, mes: 0, importe: 30, fecha_cargo: '2026-01-05', fecha_pago: null })
    await guardarContrato({
      propiedad_id: a, tipo: 'habitacion', habitacion_id: h, fecha_contrato: '2026-01-01', inicio: '2026-01-01', fin: '2026-12-31',
      inquilino_nombre: 'Inquilina 1', inquilino_dni: '', renta: 500, datos: { hola: 'mundo' },
    })
    await guardarGasto({ propiedad_id: a, tipo: 'ibi', importe: 150, fecha: '2026-02-10' })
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

  test('una copia de la versión 1 (sin contratos ni gastos) se importa y se completa con listas vacías', () => {
    const base = {
      app: 'recibos-alquiler', version: 1, exportado: '2026-01-01T00:00:00.000Z',
      datos: {
        perfil: {}, propiedades: [{ id: 'p1', tipo: 'casa', nombre: 'C', gestiona_agua: true }],
        habitaciones: [], recibos: [], pagos_habitacion: [], recibos_garaje: [],
        facturas_suministros: [{ id: 'f1', propiedad_id: 'p1', tipo: 'luz', anio: 2026, mes: 0, importe: 30, fecha_cobro: '2026-01-05' }],
      },
    }
    const ok = validarCopia(JSON.stringify(base))
    expect(ok.error).toBeUndefined()
    expect(ok.datos?.contratos).toEqual([])
    expect(ok.datos?.gastos).toEqual([])
    expect(ok.datos?.propiedades[0]).toMatchObject({
      gestiona_agua: true, gestiona_internet: false, gestiona_comunidad: false, reparto_suministros: 'habitaciones',
      precio_mensual: 0, ipc: 0, deuda_inicial: 0,
    })
    // La fecha de cobro antigua pasa a ser la fecha de cargo de la propietaria.
    expect(ok.datos?.facturas_suministros[0]).toMatchObject({ fecha_cargo: '2026-01-05', fecha_pago: null })
  })

  test('validarCopia rechaza suministros, gastos o contratos con tipos no válidos', () => {
    const base = {
      app: 'recibos-alquiler', version: 2, exportado: '2026-01-01T00:00:00.000Z',
      datos: {
        perfil: {}, propiedades: [{ id: 'p1', tipo: 'casa', nombre: 'C' }], habitaciones: [], recibos: [],
        pagos_habitacion: [], recibos_garaje: [], facturas_suministros: [], contratos: [], gastos: [],
      },
    }
    const malSum = JSON.parse(JSON.stringify(base))
    malSum.datos.facturas_suministros = [{ id: 'f1', propiedad_id: 'p1', tipo: 'telepatia', anio: 2026, mes: 0, importe: 10 }]
    expect(validarCopia(JSON.stringify(malSum)).error).not.toBeNull()
    const malGasto = JSON.parse(JSON.stringify(base))
    malGasto.datos.gastos = [{ id: 'g1', propiedad_id: 'p1', tipo: 'capricho', importe: 10, fecha: '2026-01-01' }]
    expect(validarCopia(JSON.stringify(malGasto)).error).not.toBeNull()
    const malContrato = JSON.parse(JSON.stringify(base))
    malContrato.datos.contratos = [{ id: 'c1', propiedad_id: 'p1', tipo: 'castillo', fecha_contrato: '2026-01-01', inicio: '2026-01-01', fin: '2026-12-31', inquilino_nombre: 'X', renta: 10 }]
    expect(validarCopia(JSON.stringify(malContrato)).error).not.toBeNull()
    // Una copia correcta con las listas nuevas se acepta.
    const bien = JSON.parse(JSON.stringify(base))
    bien.datos.facturas_suministros = [{ id: 'f1', propiedad_id: 'p1', tipo: 'comunidad', anio: 2026, mes: 0, importe: 10, fecha_pago: '2026-01-20', importe_cobrado: 10 }]
    bien.datos.gastos = [{ id: 'g1', propiedad_id: 'p1', tipo: 'maquinaria', importe: 100, fecha: '2026-02-01' }]
    bien.datos.contratos = [{ id: 'c1', propiedad_id: 'p1', tipo: 'garaje', fecha_contrato: '2026-01-01', inicio: '2026-01-01', fin: '2026-12-31', inquilino_nombre: 'X', renta: 70, datos: {} }]
    const ok = validarCopia(JSON.stringify(bien))
    expect(ok.error).toBeUndefined()
    expect(ok.datos?.gastos[0]).toMatchObject({ tipo: 'maquinaria', anio: 2026, mes: 1 })
    expect(ok.datos?.contratos[0]).toMatchObject({ tipo: 'garaje', inquilino_nombre: 'X' })
  })

  test('necesitaCopia: nunca, caducada o reciente', () => {
    const ahora = new Date('2026-06-01T12:00:00Z')
    expect(necesitaCopia(null, ahora)).toBe(true)
    expect(necesitaCopia('2026-04-01T12:00:00Z', ahora)).toBe(true)
    expect(necesitaCopia('2026-05-20T12:00:00Z', ahora)).toBe(false)
  })
})
