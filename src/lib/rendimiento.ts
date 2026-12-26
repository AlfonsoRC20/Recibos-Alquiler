// Rendimiento anual de una propiedad: ingresos (alquiler y, si procede, suministros) menos gastos.
import {
  TIPOS_GASTO,
  type FacturaSuministro, type Gasto, type Propiedad, type Recibo, type ReciboGaraje, type TipoGasto,
} from '../types'
import { totalGaraje } from './garaje'

const redondo = (n: number) => Math.round(n * 100) / 100

export type ResumenRendimiento = {
  anio: number
  ingresosAlquiler: number
  ingresosSuministros: number
  totalIngresos: number
  gastosPorTipo: Record<TipoGasto, number>
  totalGastos: number
  resultado: number
}

export function calcularRendimiento(
  p: Propiedad, recs: Recibo[], recsGaraje: ReciboGaraje[], facturas: FacturaSuministro[], gastos: Gasto[], anio: number,
): ResumenRendimiento {
  const ingresosAlquiler = p.tipo === 'garaje'
    ? redondo(recsGaraje
      .filter(r => r.propiedad_id === p.id && r.anio === anio)
      .reduce((s, r) => s + Number(r.importe_pagado ?? totalGaraje(Number(r.precio), Number(r.ipc))), 0))
    : redondo(recs
      .filter(r => r.propiedad_id === p.id && r.estado === 'emitido' && r.anio === anio)
      .reduce((s, r) => s + Number(r.renta) + Number(r.suministros), 0))

  // En las casas con un único inquilino pagador los suministros se cobran aparte del recibo de alquiler.
  // Si se reparten por habitaciones, ya van incluidos en el recibo de alquiler y no se suman dos veces.
  const ingresosSuministros = p.tipo === 'casa' && p.reparto_suministros === 'unico'
    ? redondo(facturas
      .filter(f => f.propiedad_id === p.id && f.anio === anio && f.fecha_pago)
      .reduce((s, f) => s + Number(f.importe_cobrado ?? f.importe), 0))
    : 0

  const gastosPorTipo = Object.fromEntries(TIPOS_GASTO.map(t => [t, 0])) as Record<TipoGasto, number>
  for (const g of gastos.filter(g => g.propiedad_id === p.id && g.anio === anio)) {
    if (gastosPorTipo[g.tipo] === undefined) gastosPorTipo[g.tipo] = 0
    gastosPorTipo[g.tipo] = redondo(gastosPorTipo[g.tipo] + Number(g.importe))
  }
  const totalGastos = redondo(Object.values(gastosPorTipo).reduce((s, n) => s + n, 0))
  const totalIngresos = redondo(ingresosAlquiler + ingresosSuministros)
  return {
    anio, ingresosAlquiler, ingresosSuministros, totalIngresos, gastosPorTipo, totalGastos,
    resultado: redondo(totalIngresos - totalGastos),
  }
}
