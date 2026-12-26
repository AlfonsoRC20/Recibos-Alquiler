// Tabla de pagos de una plaza de garaje: alquiler de cada mes, ingreso, falta y deuda acumulada.
// La deuda se arrastra de un mes a otro: si un mes se paga de más, se descuenta de lo que se debía.
import { MESES, type Propiedad, type ReciboGaraje } from '../types'
import { totalGaraje } from './garaje'

const redondo = (n: number) => Math.round(n * 100) / 100

export type FilaPagoGaraje = {
  mes: number
  renta: number
  fecha: string | null
  delMes: string
  ingresado: number
  falta: number
  deuda: number
  inquilino: string
  recibo: ReciboGaraje | null
}

export type TablaPagosGaraje = {
  anio: number
  deudaInicial: number
  filas: FilaPagoGaraje[]
  totalRenta: number
  totalIngresado: number
  totalFalta: number
  deudaFinal: number
}

/**
 * Calcula los meses que ya se deben: desde enero (o desde el alta de la plaza / su primer recibo si es posterior)
 * hasta el mes actual si es el año en curso, o hasta diciembre si es un año pasado. Los meses futuros no se deben
 * todavía y no suman deuda. `hoy` se puede indicar para pruebas.
 */
export function calcularTablaPagosGaraje(p: Propiedad, recibos: ReciboGaraje[], anio: number, hoy = new Date()): TablaPagosGaraje {
  const delGaraje = recibos.filter(r => r.propiedad_id === p.id)
  const reciboDe = (y: number, m: number) => delGaraje.find(r => r.anio === y && r.mes === m)
  const rentaBase = totalGaraje(Number(p.precio_mensual ?? 0), Number(p.ipc ?? 0))
  const rentaDe = (y: number, m: number) => {
    const r = reciboDe(y, m)
    if (r) return totalGaraje(Number(r.precio), Number(r.ipc))
    // Sin recibo en ese mes, se mantiene la última renta conocida (o la de la ficha si aún no hay recibos).
    const anteriores = delGaraje
      .filter(x => x.anio < y || (x.anio === y && x.mes < m))
      .sort((a, b) => b.anio - a.anio || b.mes - a.mes)
    return anteriores.length
      ? totalGaraje(Number(anteriores[0].precio), Number(anteriores[0].ipc))
      : rentaBase
  }

  const anios = delGaraje.map(r => r.anio)
  const anioMinRecibos = anios.length ? Math.min(...anios) : anio
  const creacion = p.created_at ? new Date(p.created_at) : null
  const anioCreacion = creacion && Number.isFinite(creacion.getTime()) ? creacion.getFullYear() : null
  let anioInicio = Math.min(anio, anioMinRecibos)
  if (anioCreacion !== null) anioInicio = Math.max(anioInicio, anioCreacion)
  const anioActual = hoy.getFullYear(), mesActual = hoy.getMonth()
  let deuda = Math.max(0, Number(p.deuda_inicial ?? 0))
  let deudaInicial = deuda
  const filas: FilaPagoGaraje[] = []

  for (let y = anioInicio; y <= anio; y++) {
    if (y === anio) deudaInicial = deuda
    const recibosAnio = delGaraje.filter(r => r.anio === y)
    // Primer mes que se debe: enero, o el mes de alta de la plaza / de su primer recibo si es posterior.
    let inicioMes = 0
    if (creacion && Number.isFinite(creacion.getTime()) && creacion.getFullYear() === y) inicioMes = creacion.getMonth()
    if (recibosAnio.length) inicioMes = Math.min(inicioMes, ...recibosAnio.map(r => r.mes))
    // Último mes que se debe: diciembre en años pasados, el mes actual en el año en curso, ninguno en años futuros.
    // Si ya hay recibos de un mes posterior, se incluye también ese mes.
    let finMes = y < anioActual ? 11 : y === anioActual ? mesActual : -1
    if (recibosAnio.length) finMes = Math.max(finMes, ...recibosAnio.map(r => r.mes))
    if (finMes < inicioMes) continue
    for (let m = inicioMes; m <= finMes; m++) {
      const renta = rentaDe(y, m)
      const r = reciboDe(y, m)
      const ingresado = r ? Number(r.importe_pagado ?? totalGaraje(Number(r.precio), Number(r.ipc))) : 0
      const deudaAntes = deuda
      deuda = Math.max(0, redondo(deuda + renta - ingresado))
      if (y === anio) {
        const sufijo = ingresado > renta && deudaAntes > 0
          ? ' + atrasos'
          : ingresado > 0 && ingresado < renta ? ' (parcial)' : ''
        filas.push({
          mes: m, renta: redondo(renta), fecha: r?.fecha_pago ?? null, delMes: MESES[m] + sufijo,
          ingresado: redondo(ingresado), falta: redondo(Math.max(0, renta - ingresado)), deuda: redondo(deuda),
          inquilino: r?.inq_nombre || p.inq_nombre || '', recibo: r ?? null,
        })
      }
    }
  }

  return {
    anio, deudaInicial: redondo(deudaInicial), filas,
    totalRenta: redondo(filas.reduce((s, f) => s + f.renta, 0)),
    totalIngresado: redondo(filas.reduce((s, f) => s + f.ingresado, 0)),
    totalFalta: redondo(filas.reduce((s, f) => s + f.falta, 0)),
    deudaFinal: redondo(deuda),
  }
}
