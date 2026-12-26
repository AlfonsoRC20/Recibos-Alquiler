import { jsPDF } from 'jspdf'
import {
  MESES, NOMBRE_SUMINISTRO, TIPOS_SUMINISTRO,
  type FacturaSuministro, type Habitacion, type Perfil, type Propiedad, type RepartoSuministros, type TipoSuministro,
} from '../types'

const eur = (n: number) => n.toFixed(2).replace('.', ',') + ' €'
const redondo = (n: number) => Math.round(n * 100) / 100
const fecha = (f?: string | null) => (f ? f.split('-').reverse().join('/') : '—')
const limpiar = (s: string) => s.replace(/[\\/:*?"<>|]/g, '')

/** Fecha 1: cargo en la cuenta de la propietaria. */
export const fechaCargoFactura = (f: FacturaSuministro) => f.fecha_cargo ?? f.fecha_cobro ?? null
/** Estado del cobro al inquilino: «Debe» hasta que hay fecha de pago. */
export const estadoFactura = (f: FacturaSuministro): 'Pagado' | 'Debe' => (f.fecha_pago ? 'Pagado' : 'Debe')
/** Importe que se repercute al inquilino (si no se indica otro, el de la factura). */
export const importeRepercutido = (f: FacturaSuministro) => Number(f.importe_cobrado ?? f.importe ?? 0)

/** Suma de las facturas reales del mes (lo pagado por la propietaria). */
export const totalFacturas = (facturas: FacturaSuministro[]) =>
  redondo(facturas.reduce((s, f) => s + Number(f.importe || 0), 0))

/** Lo que se cobra a los inquilinos por el concepto «suministros» de sus fichas. */
export const totalCobrado = (habs: Habitacion[]) =>
  redondo(habs.reduce((s, h) => s + Number(h.suministros || 0), 0))

/** Diferencia entre lo cobrado y la factura real: negativa = la pagas tú. */
export const diferenciaSuministros = (facturas: FacturaSuministro[], habs: Habitacion[]) =>
  redondo(totalCobrado(habs) - totalFacturas(facturas))

export const nombreArchivoSuministros = (p: Propiedad, anio: number, mes: number) =>
  `${anio} ${String(mes + 1).padStart(2, '0')} Suministros ${limpiar(p.nombre)}.pdf`

export type ResumenSuministros = {
  /** Facturas cargadas a la propietaria en el mes. */
  totalFacturas: number
  /** Lo repercutido a los inquilinos (fijo por habitaciones o factura en vivienda de un solo inquilino). */
  totalCobrado: number
  /** Lo que ya han ingresado los inquilinos. */
  totalRecibido: number
  /** Lo que aún deben los inquilinos. */
  pendiente: number
  /** Recibido − pagado en facturas. */
  diferencia: number
}

/**
 * Resumen de un mes.
 * - «habitaciones»: se cobra la parte fija de suministros de cada habitación (se entiende recibida junto al alquiler).
 * - «unico»: hay un solo inquilino pagador; se repercute el importe de cada factura y se recibe cuando tiene fecha de pago.
 */
export function resumenMensual(
  facturas: FacturaSuministro[], habs: Habitacion[], reparto: RepartoSuministros = 'habitaciones',
): ResumenSuministros {
  const totalFact = totalFacturas(facturas)
  if (reparto === 'unico') {
    const totalCob = redondo(facturas.reduce((s, f) => s + importeRepercutido(f), 0))
    const totalRec = redondo(facturas.filter(f => f.fecha_pago).reduce((s, f) => s + importeRepercutido(f), 0))
    return {
      totalFacturas: totalFact, totalCobrado: totalCob, totalRecibido: totalRec,
      pendiente: redondo(totalCob - totalRec), diferencia: redondo(totalRec - totalFact),
    }
  }
  const totalCob = totalCobrado(habs)
  return {
    totalFacturas: totalFact, totalCobrado: totalCob, totalRecibido: totalCob, pendiente: 0,
    diferencia: redondo(totalCob - totalFact),
  }
}

export function generarResumenSuministros(
  a: Perfil, p: Propiedad, habs: Habitacion[], facturas: FacturaSuministro[],
  tipos: TipoSuministro[], anio: number, mes: number,
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const L = 45, W = 505, FIN = L + W
  const AZ: [number, number, number] = [221, 231, 243], AM: [number, number, number] = [184, 204, 228]
  // En los garajes solo hay comunidad y un único inquilino pagador: se repercute el importe de cada factura.
  const reparto: RepartoSuministros = p.tipo === 'garaje' || p.reparto_suministros === 'unico' ? 'unico' : 'habitaciones'
  const { totalFacturas: totF, totalCobrado: totC, totalRecibido: totR, pendiente, diferencia } = resumenMensual(facturas, habs, reparto)
  let y = 0

  const t = (s: string | number, x: number, yy: number, st = 'normal', z = 9, al?: 'right' | 'center') => {
    doc.setFont('helvetica', st); doc.setFontSize(z); doc.setTextColor(30, 30, 30)
    doc.text(String(s), x, yy, al ? { align: al } : undefined)
  }
  const box = (x: number, yy: number, w: number, hh: number, c: [number, number, number]) => {
    doc.setFillColor(...c); doc.rect(x, yy, w, hh, 'F')
  }
  const linea = (yy: number) => { doc.setDrawColor(184, 204, 228); doc.line(L + 4, yy, FIN - 4, yy) }
  const salto = (necesita: number) => {
    if (y + necesita <= 790) return
    doc.addPage(); y = 50
    t('Resumen de suministros (continuación)', L + 4, y, 'bold', 11)
    y += 16
  }

  box(L, 45, W, 24, AM)
  doc.setTextColor(47, 95, 167); doc.setFont('helvetica', 'bold'); doc.setFontSize(14)
  doc.text('AGUA, LUZ, GAS, INTERNET Y COMUNIDAD · RESUMEN MENSUAL', L + 4, 61)
  t(`${MESES[mes]} ${anio}`, FIN - 8, 61, 'bold', 10, 'right')

  box(L, 80, W, 16, AM); t('Arrendador/a:', L + 4, 91, 'bold'); t(p.tipo === 'garaje' ? 'Garaje:' : 'Vivienda:', L + W / 2 + 4, 91, 'bold')
  box(L, 96, W, 52, AZ)
  t('Nombre:', L + 4, 113, 'bold'); t(a.nombre, L + 70, 113, 'italic')
  t('DNI:', L + 4, 130, 'bold'); t(a.dni, L + 70, 130, 'italic')
  t('Teléfono:', L + 4, 147, 'bold'); t(a.telefono, L + 70, 147, 'italic')
  t(p.tipo === 'garaje' ? 'Garaje:' : 'Vivienda:', L + W / 2 + 4, 113, 'bold'); t(p.nombre, L + W / 2 + 70, 113, 'italic')
  t('Dirección:', L + W / 2 + 4, 130, 'bold')
  t([p.calle, [p.codigo_postal, p.ciudad].filter(Boolean).join(' '), p.provincia].filter(Boolean).join(' · ') || 'Sin dirección',
    L + W / 2 + 70, 130, 'italic', 8)
  t('Municipio:', L + W / 2 + 4, 147, 'bold'); t(p.ciudad || '—', L + W / 2 + 70, 147, 'italic')

  y = 174
  t('Facturas del mes', L + 4, y, 'bold', 11)
  y += 10
  box(L, y, W, 18, AM)
  t('Suministro', L + 4, y + 12, 'bold', 8)
  t('Proveedor', L + 74, y + 12, 'bold', 8)
  t('Cargo', L + 204, y + 12, 'bold', 8)
  t('Notificada', L + 272, y + 12, 'bold', 8)
  t('Pago', L + 340, y + 12, 'bold', 8)
  t('Estado', L + 398, y + 12, 'bold', 8)
  t('Importe', FIN - 8, y + 12, 'bold', 8, 'right')
  y += 18

  const tiposMostrar = [...new Set<TipoSuministro>([...tipos, ...facturas.map(f => f.tipo)])]
  tiposMostrar.sort((x, z) => TIPOS_SUMINISTRO.indexOf(x) - TIPOS_SUMINISTRO.indexOf(z))
  for (const tipo of tiposMostrar) {
    salto(24)
    const f = facturas.find(x => x.tipo === tipo)
    box(L, y, W, 22, AZ)
    t(NOMBRE_SUMINISTRO[tipo], L + 4, y + 14, 'bold')
    t(f?.proveedor || 'Sin factura registrada', L + 74, y + 14, f ? 'normal' : 'italic', 8)
    t(f ? fecha(fechaCargoFactura(f)) : '—', L + 204, y + 14, 'normal', 8)
    t(f ? fecha(f.fecha_notificacion) : '—', L + 272, y + 14, 'normal', 8)
    t(f ? fecha(f.fecha_pago) : '—', L + 340, y + 14, 'normal', 8)
    if (f) t(estadoFactura(f), L + 398, y + 14, 'bold', 8)
    else t('—', L + 398, y + 14, 'normal', 8)
    t(f ? eur(Number(f.importe)) : '—', FIN - 8, y + 14, 'bold', 9, 'right')
    y += 22
  }
  if (tiposMostrar.length === 0) {
    box(L, y, W, 20, AZ); t('No hay facturas registradas en este mes.', L + 4, y + 13, 'italic', 9); y += 20
  }
  salto(24)
  t('Total facturas (pagado)', FIN - 170, y + 14, 'bold', 10)
  t(eur(totF), FIN - 8, y + 14, 'bold', 11, 'right')
  y += 24; linea(y); y += 8

  t(reparto === 'unico' ? 'Cobro al inquilino' : 'Cobrado a los inquilinos', L + 4, y + 8, 'bold', 11)
  y += 16
  box(L, y, W, 18, AM)
  if (reparto === 'unico') {
    t('Suministro', L + 4, y + 12, 'bold', 8); t('Concepto', L + 90, y + 12, 'bold', 8)
    t('Estado', L + 350, y + 12, 'bold', 8); t('Importe', FIN - 8, y + 12, 'bold', 8, 'right')
    y += 18
    const fs = [...facturas].sort((x, z) => TIPOS_SUMINISTRO.indexOf(x.tipo) - TIPOS_SUMINISTRO.indexOf(z.tipo))
    if (fs.length === 0) {
      box(L, y, W, 20, AZ); t('No hay facturas que cobrar en este mes.', L + 4, y + 13, 'italic', 9); y += 20
    } else {
      for (const f of fs) {
        salto(22)
        box(L, y, W, 20, AZ)
        t(NOMBRE_SUMINISTRO[f.tipo], L + 4, y + 13, 'bold')
        t(f.proveedor || NOMBRE_SUMINISTRO[f.tipo], L + 90, y + 13)
        t(estadoFactura(f), L + 350, y + 13, 'bold', 8)
        t(eur(importeRepercutido(f)), FIN - 8, y + 13, 'normal', 9, 'right')
        y += 20
      }
    }
  } else {
    t('Habitación', L + 4, y + 12, 'bold', 8); t('Inquilino/a', L + 90, y + 12, 'bold', 8)
    t('Suministros', FIN - 8, y + 12, 'bold', 8, 'right')
    y += 18
    if (habs.length === 0) {
      box(L, y, W, 20, AZ); t('No hay habitaciones dadas de alta en esta vivienda.', L + 4, y + 13, 'italic', 9)
      y += 20
    } else {
      for (const h of habs) {
        salto(22)
        box(L, y, W, 20, AZ)
        t('Hab. ' + h.numero, L + 4, y + 13, 'bold')
        t(h.inq_nombre || '—', L + 90, y + 13)
        t(eur(Number(h.suministros || 0)), FIN - 8, y + 13, 'normal', 9, 'right')
        y += 20
      }
    }
  }
  salto(46)
  t(reparto === 'unico' ? 'Total repercutido' : 'Total cobrado', FIN - 170, y + 13, 'bold', 10)
  t(eur(totC), FIN - 8, y + 13, 'bold', 11, 'right')
  y += 22
  if (reparto === 'unico') {
    t('Recibido de los inquilinos', FIN - 170, y + 13, 'bold', 10)
    t(eur(totR), FIN - 8, y + 13, 'bold', 11, 'right')
    y += 20
    t('Pendiente de cobro', FIN - 170, y + 13, 'bold', 10)
    t(eur(pendiente), FIN - 8, y + 13, 'bold', 11, 'right')
    y += 22
  }
  y += 4; linea(y); y += 12

  const color: [number, number, number] = diferencia < 0 ? [192, 57, 43] : diferencia > 0 ? [46, 125, 50] : [30, 30, 30]
  doc.setTextColor(...color); doc.setFont('helvetica', 'bold'); doc.setFontSize(12)
  doc.text('Diferencia (recibido − pagado): ' + (diferencia > 0 ? '+' : '') + eur(diferencia), L + 4, y + 8)
  y += 24
  doc.setTextColor(93, 107, 130); doc.setFont('helvetica', 'italic'); doc.setFontSize(8)
  const explicacion = reparto === 'unico'
    ? 'En esta vivienda hay un solo inquilino pagador: se repercute el importe de cada factura (o el importe a cobrar indicado) y se da por recibida cuando tiene fecha de pago. La diferencia compara lo recibido con lo pagado en facturas.'
    : 'Este resumen compara las facturas reales de las compañías con la cantidad fija de suministros que figura en la ficha de cada habitación. Una diferencia negativa indica que la vivienda paga más de lo que se repercute a los inquilinos.'
  doc.text(doc.splitTextToSize(explicacion, W - 8), L + 4, y + 8)
  t('Documento generado desde la aplicación de gestión de alquileres.', L + 4, 810, 'normal', 7)
  t(p.nombre, FIN - 8, 810, 'normal', 7, 'right')

  doc.save(nombreArchivoSuministros(p, anio, mes))
}
