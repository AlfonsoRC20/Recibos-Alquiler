import { jsPDF } from 'jspdf'
import { letras } from './letras'
import { totalGaraje } from './garaje'
import { MESES, type Perfil, type Propiedad } from '../types'

export { totalGaraje }

export type DatosReciboGaraje = {
  fecha: string; mes: number; anio: number; precio: number; ipc: number; concepto?: string
  /** Datos del inquilino/a de la plaza que salen en el recibo. */
  inq_nombre?: string; inq_dni?: string; inq_direccion?: string; inq_telefono?: string
  /** Cantidad realmente ingresada (si es menor que el total, se muestra como pago parcial). */
  importe_pagado?: number
}

const eur = (n: number) => n.toFixed(2).replace('.', ',') + ' €'
const limpiar = (s: string) => s.replace(/[\\/:*?"<>|]/g, '')

export const nombreArchivoGaraje = (p: Propiedad, d: DatosReciboGaraje) =>
  `${d.anio} ${String(d.mes + 1).padStart(2, '0')} Alquiler Plaza de garaje ${limpiar(p.nombre)}.pdf`

export function generarReciboGaraje(a: Perfil, p: Propiedad, d: DatosReciboGaraje) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const L = 45, W = 505, MITAD = L + W / 2
  const AZ: [number, number, number] = [221, 231, 243], AM: [number, number, number] = [184, 204, 228]
  const total = totalGaraje(d.precio, d.ipc)
  const ingresado = d.importe_pagado === undefined || d.importe_pagado === null || Number.isNaN(Number(d.importe_pagado))
    ? total : Number(d.importe_pagado)
  const ult = new Date(d.anio, d.mes + 1, 0).getDate()
  const mes = MESES[d.mes]
  const inqNombre = d.inq_nombre || p.inq_nombre || ''
  const inqDni = d.inq_dni || p.inq_dni || ''
  const inqDireccion = d.inq_direccion || p.inq_direccion || ''
  const inqTelefono = d.inq_telefono || p.inq_telefono || ''
  const t = (s: string | number, x: number, y: number, st = 'normal', z = 9, al?: 'right' | 'center') => {
    doc.setFont('helvetica', st); doc.setFontSize(z); doc.setTextColor(30, 30, 30)
    doc.text(String(s), x, y, al ? { align: al } : undefined)
  }
  const box = (x: number, y: number, w: number, hh: number, c: [number, number, number]) => { doc.setFillColor(...c); doc.rect(x, y, w, hh, 'F') }
  const parrafo = (s: string, x: number, y: number, ancho: number) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(30, 30, 30)
    doc.text(doc.splitTextToSize(s, ancho), x, y)
  }

  box(L, 45, W, 24, AM)
  doc.setTextColor(47, 95, 167); doc.setFont('helvetica', 'bold'); doc.setFontSize(14)
  doc.text('RECIBO DE ALQUILER · PLAZA DE GARAJE', L + 4, 61)
  t(`${mes} ${d.anio}`, L + W - 8, 61, 'bold', 10, 'right')

  // Arrendador/a (izquierda) e inquilino/a (derecha)
  box(L, 82, W / 2, 16, AM); t('Arrendador/a:', L + 4, 93, 'bold')
  box(MITAD, 82, W / 2, 16, AM); t('Arrendatario/a:', MITAD + 4, 93, 'bold')
  box(L, 98, W, 100, AZ)
  t('Nombre:', L + 4, 116, 'bold'); t(a.nombre || '—', L + 78, 116, 'italic')
  t('DNI:', L + 4, 134, 'bold'); t(a.dni || '—', L + 78, 134, 'italic')
  t('Dirección:', L + 4, 152, 'bold'); parrafo(a.direccion || '—', L + 78, 152, 140)
  t('Teléfono:', L + 4, 180, 'bold'); t(a.telefono || '—', L + 78, 180, 'italic')

  t('Nombre:', MITAD + 4, 116, 'bold'); t(inqNombre || '—', MITAD + 78, 116, 'italic')
  t('DNI:', MITAD + 4, 134, 'bold'); t(inqDni || '—', MITAD + 78, 134, 'italic')
  t('Dirección:', MITAD + 4, 152, 'bold'); parrafo(inqDireccion || '—', MITAD + 78, 152, 140)
  t('Teléfono:', MITAD + 4, 180, 'bold'); t(inqTelefono || '—', MITAD + 78, 180, 'italic')

  box(L, 206, W, 48, AZ)
  t('Plaza:', L + 4, 224, 'bold'); t(p.nombre, L + 78, 224, 'italic')
  t('Dirección:', L + 4, 242, 'bold')
  t([p.calle, [p.codigo_postal, p.ciudad].filter(Boolean).join(' '), p.provincia].filter(Boolean).join(' · ') || 'Sin dirección', L + 78, 242, 'italic', 8.5)

  box(L, 262, W, 48, AZ)
  t('Concepto:', L + 4, 280, 'bold'); t(d.concepto || 'Alquiler de plaza de garaje', L + 78, 280, 'italic')
  t('Periodo:', L + 4, 298, 'bold'); t(`01 de ${mes} de ${d.anio} a ${ult} de ${mes} de ${d.anio}`, L + 78, 298, 'italic')

  box(L, 318, W, 120, AZ)
  t('Precio mensual:', L + 4, 338, 'bold'); t(eur(d.precio), L + W - 8, 338, 'normal', 10, 'right')
  t('IPC aplicado:', L + 4, 358, 'bold'); t(`${d.ipc.toFixed(2).replace('.', ',')} %`, L + W - 8, 358, 'normal', 10, 'right')
  doc.setDrawColor(184, 204, 228); doc.line(L + 4, 368, L + W - 4, 368)
  t('Total del mes:', L + 4, 386, 'bold'); t(eur(total), L + W - 8, 386, 'bold', 10.5, 'right')
  t('Cantidad ingresada:', L + 4, 404, 'bold'); t(eur(ingresado), L + W - 8, 404, ingresado < total ? 'bold' : 'normal', 10, 'right')
  if (ingresado < total) t(`Pendiente: ${eur(total - ingresado)}`, L + W - 8, 420, 'bold', 9, 'right')
  t(letras(total), L + 4, 424, 'italic', 8.5)

  box(L, 448, W, 22, AZ)
  t('Método de pago:', L + 4, 463, 'bold'); t('Transferencia bancaria.', L + 95, 463, 'italic')
  if (a.iban) { t('IBAN:', L + 250, 463, 'bold'); t(a.iban, L + 290, 463, 'italic') }
  t('Fecha de pago:', L + 4, 492, 'bold'); t(d.fecha.split('-').reverse().join('/'), L + 95, 492, 'italic')

  doc.setDrawColor(80); doc.line(L, 560, L + 180, 560); doc.line(L + W - 180, 560, L + W, 560)
  t('Firma del arrendador/a', L + 90, 574, 'normal', 8, 'center'); t('Firma del arrendatario/a', L + W - 90, 574, 'normal', 8, 'center')

  doc.save(nombreArchivoGaraje(p, d))
}
