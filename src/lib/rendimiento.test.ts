import { expect, test } from 'vitest'
import { calcularRendimiento } from './rendimiento'
import type { FacturaSuministro, Gasto, Propiedad, Recibo, ReciboGaraje } from '../types'

const casa: Propiedad = {
  id: 'c1', tipo: 'casa', nombre: 'Casa', calle: 'Calle 1', codigo_postal: '41001', ciudad: 'Sevilla', provincia: 'Sevilla',
  gestiona_agua: true, gestiona_luz: true, gestiona_gas: false, reparto_suministros: 'habitaciones',
}
const recibo = (anio: number, extra: Partial<Recibo> = {}): Recibo => ({
  id: 'r' + anio, habitacion_id: 'h1', propiedad_id: 'c1', oculto: false, numero: `${anio}-0001`, anio, mes: 0,
  fecha_pago: `${anio}-01-05`, estado: 'emitido', hab_numero: '1', concepto: '', renta: 500, suministros: 60,
  inq_nombre: 'Inquilina', inq_dni: '', inq_direccion: '', inq_telefono: '', ...extra,
})
const gasto = (tipo: Gasto['tipo'], importe: number, anio = 2026): Gasto => ({
  id: `g-${tipo}-${importe}`, propiedad_id: 'c1', tipo, concepto: '', importe, fecha: `${anio}-03-01`, anio, mes: 2,
})

test('casa con habitaciones: ingresos de recibos emitidos menos gastos del año', () => {
  const recs = [
    recibo(2026), recibo(2026, { id: 'r2', renta: 550, suministros: 40 }),
    recibo(2025, { id: 'r2025' }),                       // otro año: no cuenta
    recibo(2026, { id: 'r3', estado: 'anulado' }),        // anulado: no cuenta
  ]
  const gastos = [gasto('ibi', 200), gasto('comunidad', 90), gasto('comunidad', 30), gasto('reparacion', 80), gasto('maquinaria', 150), gasto('ibi', 999, 2025)]
  const r = calcularRendimiento(casa, recs, [], [], gastos, 2026)
  expect(r.ingresosAlquiler).toBe(1150)
  expect(r.ingresosSuministros).toBe(0) // en reparto por habitaciones ya van dentro del recibo
  expect(r.totalIngresos).toBe(1150)
  expect(r.gastosPorTipo.ibi).toBe(200)
  expect(r.gastosPorTipo.comunidad).toBe(120)
  expect(r.gastosPorTipo.reparacion).toBe(80)
  expect(r.gastosPorTipo.maquinaria).toBe(150)
  expect(r.totalGastos).toBe(550)
  expect(r.resultado).toBe(600)
})

test('casa con un solo inquilino: suma las facturas de suministros pagadas por el inquilino', () => {
  const p: Propiedad = { ...casa, reparto_suministros: 'unico' }
  const recs = [recibo(2026, { renta: 600, suministros: 0 })]
  const facturas: FacturaSuministro[] = [
    { propiedad_id: 'c1', tipo: 'agua', proveedor: '', anio: 2026, mes: 0, importe: 40, fecha_pago: '2026-01-10' },
    { propiedad_id: 'c1', tipo: 'luz', proveedor: '', anio: 2026, mes: 0, importe: 60, fecha_pago: '2026-01-12', importe_cobrado: 55 },
    { propiedad_id: 'c1', tipo: 'internet', proveedor: '', anio: 2026, mes: 0, importe: 35, fecha_pago: null }, // pendiente: no cuenta
  ]
  const r = calcularRendimiento(p, recs, [], facturas, [gasto('ibi', 100)], 2026)
  expect(r.ingresosAlquiler).toBe(600)
  expect(r.ingresosSuministros).toBe(95)
  expect(r.totalIngresos).toBe(695)
  expect(r.resultado).toBe(595)
})

test('garaje: ingresos por lo realmente ingresado y gastos de comunidad del garaje', () => {
  const g: Propiedad = {
    id: 'g1', tipo: 'garaje', nombre: 'Plaza', calle: '', codigo_postal: '', ciudad: '', provincia: '',
    gestiona_agua: false, gestiona_luz: false, gestiona_gas: false, gestiona_comunidad: true,
  }
  const rg: ReciboGaraje[] = [
    { id: '1', propiedad_id: 'g1', anio: 2026, mes: 0, fecha_pago: '2026-01-03', precio: 100, ipc: 0, concepto: '' },
    { id: '2', propiedad_id: 'g1', anio: 2026, mes: 1, fecha_pago: '2026-02-03', precio: 100, ipc: 0, concepto: '', importe_pagado: 0 },
    { id: '3', propiedad_id: 'g1', anio: 2025, mes: 11, fecha_pago: '2025-12-03', precio: 100, ipc: 0, concepto: '' },
  ]
  const gastos: Gasto[] = [
    { id: 'g1', propiedad_id: 'g1', tipo: 'comunidad', concepto: 'Cuota', importe: 120, fecha: '2026-02-01', anio: 2026, mes: 1 },
  ]
  const r = calcularRendimiento(g, [], rg, [], gastos, 2026)
  expect(r.ingresosAlquiler).toBe(100)
  expect(r.totalGastos).toBe(120)
  expect(r.resultado).toBe(-20)
})
