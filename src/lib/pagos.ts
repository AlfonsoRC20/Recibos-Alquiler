import type { Habitacion, PagoHabitacion, Recibo } from '../types'

/**
 * ¿Está pagado un mes de una habitación?
 * Si existe una marca expresa de pago, manda esa marca; si no, se considera
 * pagado cuando hay un recibo emitido de esa habitación, año y mes.
 */
export function estaPagadoHabitacion(
  h: Habitacion, recs: Recibo[], pagos: PagoHabitacion[], anio: number, mes: number,
): boolean {
  if (!h.id) return false
  const p = pagos.find(x => x.habitacion_id === h.id && x.anio === anio && x.mes === mes)
  if (p) return p.pagado
  return recs.some(r => r.estado === 'emitido' && r.habitacion_id === h.id && r.anio === anio && r.mes === mes)
}
