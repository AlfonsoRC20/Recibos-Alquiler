import { existsSync, readFileSync, rmSync } from 'node:fs'
import { expect, test } from 'vitest'
import {
  diferenciaSuministros, estadoFactura, generarResumenSuministros, nombreArchivoSuministros,
  resumenMensual, totalCobrado, totalFacturas,
} from './pdfSuministros'
import type { FacturaSuministro, Habitacion, Propiedad } from '../types'

const p: Propiedad = {
  id: 'p1', tipo: 'casa', nombre: 'Vivienda', calle: 'Calle prueba prueba nº 1', codigo_postal: '00000',
  ciudad: 'Ciudad', provincia: 'Provincia', gestiona_agua: true, gestiona_luz: true, gestiona_gas: false,
}
const pUnico: Propiedad = { ...p, id: 'p2', nombre: 'Piso unico', reparto_suministros: 'unico' }
const habs: Habitacion[] = [
  { numero: '1', concepto: 'Habitación 1', renta: 500, suministros: 60, inq_nombre: 'Inquilina Uno', inq_dni: 'AA000', inq_direccion: 'Calle 1', inq_telefono: '600' },
  { numero: '2', concepto: 'Habitación 2', renta: 500, suministros: 60, inq_nombre: 'Inquilina Dos', inq_dni: 'AA001', inq_direccion: 'Calle 2', inq_telefono: '601' },
]
const facturas: FacturaSuministro[] = [
  { propiedad_id: 'p1', tipo: 'agua', proveedor: 'EMASESA', anio: 2026, mes: 10, importe: 78.75, periodo_desde: '2026-10-01', periodo_hasta: '2026-10-31', fecha_notificacion: '2026-11-02', fecha_cobro: '2026-11-05' },
  { propiedad_id: 'p1', tipo: 'luz', proveedor: 'Endesa', anio: 2026, mes: 10, importe: 53.86 },
]

test('suma facturas, lo cobrado y la diferencia (reparto por habitaciones)', () => {
  expect(totalFacturas(facturas)).toBe(132.61)
  expect(totalCobrado(habs)).toBe(120)
  expect(diferenciaSuministros(facturas, habs)).toBe(-12.61)
  expect(resumenMensual(facturas, habs)).toEqual({
    totalFacturas: 132.61, totalCobrado: 120, totalRecibido: 120, pendiente: 0, diferencia: -12.61,
  })
})

test('un solo inquilino pagador: se repercute la factura y se recibe al marcar el pago', () => {
  const fs: FacturaSuministro[] = [
    { ...facturas[0], importe: 80, fecha_cargo: '2026-11-05', importe_cobrado: 80, fecha_pago: '2026-11-20' },
    { ...facturas[1], fecha_pago: null },
    { propiedad_id: 'p2', tipo: 'internet', proveedor: 'Operadora', anio: 2026, mes: 10, importe: 35, fecha_pago: '2026-11-15' },
    { propiedad_id: 'p2', tipo: 'comunidad', proveedor: 'Comunidad', anio: 2026, mes: 10, importe: 45, fecha_pago: '2026-11-16' },
  ]
  // Facturas: 80 + 53.86 + 35 + 45 = 213.86; repercutido: 80 + 53.86 + 35 + 45 = 213.86
  // Recibido: 80 (agua pagada) + 35 (internet) + 45 (comunidad) = 160; la luz sigue como «Debe».
  expect(resumenMensual(fs, habs, 'unico')).toEqual({
    totalFacturas: 213.86, totalCobrado: 213.86, totalRecibido: 160, pendiente: 53.86, diferencia: -53.86,
  })
  expect(estadoFactura(fs[0])).toBe('Pagado')
  expect(estadoFactura(fs[1])).toBe('Debe')
})

test('genera el resumen mensual en PDF con nombre ordenado', () => {
  expect(nombreArchivoSuministros(p, 2026, 10)).toBe('2026 11 Suministros Vivienda.pdf')
  generarResumenSuministros({ nombre: 'Ana', dni: '0', direccion: 'Calle 1', telefono: '6' }, p, habs, facturas, ['agua', 'luz'], 2026, 10)
  const f = '2026 11 Suministros Vivienda.pdf'
  expect(existsSync(f)).toBe(true)
  expect(readFileSync(f).subarray(0, 5).toString()).toBe('%PDF-')
  rmSync(f)
})

test('genera el resumen mensual para un único inquilino con internet y comunidad', () => {
  const fs: FacturaSuministro[] = [
    { propiedad_id: 'p2', tipo: 'agua', proveedor: 'EMASESA', anio: 2026, mes: 10, importe: 40, fecha_pago: '2026-11-10' },
    { propiedad_id: 'p2', tipo: 'internet', proveedor: 'Operadora', anio: 2026, mes: 10, importe: 35 },
    { propiedad_id: 'p2', tipo: 'comunidad', proveedor: 'Comunidad', anio: 2026, mes: 10, importe: 45, fecha_cargo: '2026-11-01' },
  ]
  generarResumenSuministros({ nombre: 'Ana', dni: '0', direccion: 'Calle 1', telefono: '6' }, pUnico, [], fs, ['agua', 'internet', 'comunidad'], 2026, 10)
  const f = '2026 11 Suministros Piso unico.pdf'
  expect(existsSync(f)).toBe(true)
  expect(readFileSync(f).subarray(0, 5).toString()).toBe('%PDF-')
  rmSync(f)
})
