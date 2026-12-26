import { expect, test } from 'vitest'
import { calcularTablaPagosGaraje } from './pagosGaraje'
import type { Propiedad, ReciboGaraje } from '../types'

const plaza: Propiedad = {
  id: 'g1', tipo: 'garaje', nombre: 'Plaza 1', calle: 'Calle 1', codigo_postal: '41001', ciudad: 'Sevilla', provincia: 'Sevilla',
  gestiona_agua: false, gestiona_luz: false, gestiona_gas: false, inq_nombre: 'Carlos', precio_mensual: 100, ipc: 0, deuda_inicial: 0,
}
const rec = (mes: number, extra: Partial<ReciboGaraje> = {}): ReciboGaraje => ({
  id: 'r' + mes, propiedad_id: 'g1', anio: 2026, mes, fecha_pago: `2026-${String(mes + 1).padStart(2, '0')}-05`,
  precio: 100, ipc: 0, concepto: 'Alquiler de plaza de garaje', inq_nombre: 'Carlos', ...extra,
})
// Mitad de año: los meses posteriores a febrero todavía no se deben.
const febrero = new Date(2026, 1, 15)

test('la deuda se arrastra cuando un mes queda sin pagar y el siguiente paga atrasos', () => {
  const recibos = [rec(1, { precio: 100, ipc: 10, importe_pagado: 220 })]
  const t = calcularTablaPagosGaraje(plaza, recibos, 2026, febrero)
  // Enero: sin recibo, se usa el precio de la ficha (100 €) → deuda 100.
  // Febrero: recibo con IPC del 10 % (110 €); paga 220 (110 del mes + 110 atrasados) → deuda 0.
  expect(t.filas).toHaveLength(2)
  expect(t.filas[0]).toMatchObject({ renta: 100, ingresado: 0, falta: 100, deuda: 100, fecha: null })
  expect(t.filas[1]).toMatchObject({ renta: 110, ingresado: 220, falta: 0, deuda: 0 })
  expect(t.filas[1].delMes).toContain('atrasos')
  expect(t.deudaFinal).toBe(0)
})

test('un pago parcial deja diferencia pendiente y suma deuda', () => {
  const recibos = [rec(0, { importe_pagado: 40 }), rec(1)]
  const t = calcularTablaPagosGaraje(plaza, recibos, 2026, febrero)
  // Enero: debe 60; febrero paga 100 de 100 → sigue debiendo 60.
  expect(t.filas[0]).toMatchObject({ ingresado: 40, falta: 60, deuda: 60 })
  expect(t.filas[1]).toMatchObject({ ingresado: 100, falta: 0, deuda: 60 })
  expect(t.filas[0].delMes).toContain('parcial')
  expect(t.deudaFinal).toBe(60)
  expect(t.totalRenta).toBe(200)
  expect(t.totalIngresado).toBe(140)
  expect(t.totalFalta).toBe(60)
})

test('la subida del IPC se aplica a todos los meses sin recibo y respeta la deuda inicial', () => {
  const conDeuda: Propiedad = { ...plaza, deuda_inicial: 50, precio_mensual: 500 }
  const recibos = [rec(0, { precio: 500, ipc: 5.5 })]
  const t = calcularTablaPagosGaraje(conDeuda, recibos, 2026, febrero)
  // Enero: 527.50 pagado; la deuda inicial de 50 se mantiene; febrero sin recibo usa 527.50.
  expect(t.deudaInicial).toBe(50)
  expect(t.filas[0].renta).toBe(527.5)
  expect(t.filas[0].deuda).toBe(50)
  expect(t.filas[1].renta).toBe(527.5)
  expect(t.filas[1].deuda).toBe(577.5)
})

test('el inquilino de cada recibo se conserva aunque cambie el de la ficha', () => {
  const actual: Propiedad = { ...plaza, inq_nombre: 'Nuevo Inquilino' }
  const recibos = [rec(0, { inq_nombre: 'Inquilino Antiguo' })]
  const t = calcularTablaPagosGaraje(actual, recibos, 2026, febrero)
  expect(t.filas[0].inquilino).toBe('Inquilino Antiguo')
  expect(t.filas[1].inquilino).toBe('Nuevo Inquilino')
})

test('los meses futuros no suman deuda, pero un año pasado cuenta entero', () => {
  const t = calcularTablaPagosGaraje(plaza, [], 2026, febrero)
  expect(t.filas).toHaveLength(2)
  expect(t.deudaFinal).toBe(200)
  // Un año pasado con actividad cuenta los 12 meses; el año siguiente arrastra lo que quedó sin pagar.
  // 2026: enero pagado (100) y febrero a diciembre sin recibo (11 × 100 = 1.100) → deuda al terminar 2026: 1.100.
  const t2027 = calcularTablaPagosGaraje(plaza, [rec(0)], 2027, new Date(2027, 0, 10))
  expect(t2027.deudaInicial).toBe(1100)
  expect(t2027.filas).toHaveLength(1)
  expect(t2027.deudaFinal).toBe(1200)
})

test('una plaza dada de alta a mitad de año solo debe desde su mes de alta', () => {
  const nueva: Propiedad = { ...plaza, created_at: '2026-09-15T10:00:00.000Z' }
  const t = calcularTablaPagosGaraje(nueva, [], 2026, new Date(2026, 10, 3))
  expect(t.filas.map(f => f.mes)).toEqual([8, 9, 10])
  expect(t.deudaFinal).toBe(300)
})
