export type Perfil = { nombre: string; dni: string; direccion: string; telefono: string; iban?: string; banco?: string }
export type Habitacion = {
  id?: string; propiedad_id?: string; numero: string; concepto: string; renta: number; suministros: number
  inq_nombre: string; inq_dni: string; inq_direccion: string; inq_telefono: string
}
export const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
export type Recibo = {
  id: string; habitacion_id: string | null; propiedad_id?: string | null; oculto: boolean; numero: string; anio: number; mes: number; fecha_pago: string; estado: 'emitido' | 'anulado'
  secuencia?: number; created_at?: string
  hab_numero: string; concepto: string; renta: number; suministros: number
  inq_nombre: string; inq_dni: string; inq_direccion: string; inq_telefono: string
}
/** Cómo se cobran los suministros en una casa: por habitaciones (parte fija en el recibo) o a un único inquilino. */
export type RepartoSuministros = 'habitaciones' | 'unico'
export type Propiedad = {
  id: string; tipo: 'casa' | 'garaje'; nombre: string; calle: string; codigo_postal: string; ciudad: string; provincia: string
  gestiona_agua: boolean; gestiona_luz: boolean; gestiona_gas: boolean
  gestiona_internet?: boolean; gestiona_comunidad?: boolean
  reparto_suministros?: RepartoSuministros
  // Datos del inquilino/a de la plaza de garaje (también se guardan en cada recibo y contrato).
  inq_nombre?: string; inq_dni?: string; inq_direccion?: string; inq_telefono?: string
  precio_mensual?: number; ipc?: number; deuda_inicial?: number
  created_at?: string
}
// Cuadrícula de pagos: una fila por habitación y mes. La ausencia de fila equivale a «no pagado».
export type PagoHabitacion = {
  id?: string; propiedad_id: string; habitacion_id: string; anio: number; mes: number; pagado: boolean; fecha_pago?: string | null; created_at?: string
}
// Recibos de una plaza de garaje/aparcamiento: precio, fecha de pago, IPC aplicado y datos del inquilino de ese mes.
export type ReciboGaraje = {
  id: string; propiedad_id: string; anio: number; mes: number; fecha_pago: string
  precio: number; ipc: number; concepto: string
  inq_nombre?: string; inq_dni?: string; inq_direccion?: string; inq_telefono?: string
  /** Cantidad realmente ingresada (puede ser distinta del total si el pago es parcial). */
  importe_pagado?: number
  created_at?: string
}
// Facturas reales de suministros (agua, luz, gas, internet y comunidad) que llegan a la vivienda o garaje.
export type TipoSuministro = 'agua' | 'luz' | 'gas' | 'internet' | 'comunidad'
export const TIPOS_SUMINISTRO: TipoSuministro[] = ['agua', 'luz', 'gas', 'internet', 'comunidad']
export type FacturaSuministro = {
  id?: string; propiedad_id: string; tipo: TipoSuministro; proveedor: string
  anio: number; mes: number; importe: number
  /** Fecha 1: cargo en la cuenta del propietario. */
  fecha_cargo?: string | null
  /** Fecha 2: notificación al inquilino. */
  fecha_notificacion?: string | null
  /** Fecha 3: ingreso del inquilino (si está vacía, el estado es «Debe»). */
  fecha_pago?: string | null
  /** Importe que se repercute al inquilino (opcional; si falta se usa el importe de la factura). */
  importe_cobrado?: number | null
  periodo_desde?: string | null; periodo_hasta?: string | null
  /** Compatibilidad con copias antiguas: equivale a fecha_cargo. */
  fecha_cobro?: string | null
  nota?: string; created_at?: string
}
export const NOMBRE_SUMINISTRO: Record<TipoSuministro, string> = {
  agua: 'Agua', luz: 'Luz', gas: 'Gas', internet: 'Internet', comunidad: 'Comunidad',
}
// Gastos para calcular el rendimiento de cada propiedad.
export type TipoGasto = 'ibi' | 'comunidad' | 'reparacion' | 'maquinaria' | 'seguro' | 'otro'
export const TIPOS_GASTO: TipoGasto[] = ['ibi', 'comunidad', 'reparacion', 'maquinaria', 'seguro', 'otro']
export const NOMBRE_GASTO: Record<TipoGasto, string> = {
  ibi: 'IBI', comunidad: 'Cuota de comunidad', reparacion: 'Reparaciones y arreglos',
  maquinaria: 'Máquinas o útiles nuevos', seguro: 'Seguros', otro: 'Otros',
}
export type Gasto = {
  id: string; propiedad_id: string; tipo: TipoGasto; concepto: string; importe: number
  fecha: string; anio: number; mes: number; nota?: string; created_at?: string
}
// Contratos guardados: se conserva una instantánea completa para poder regenerar el PDF aunque cambie el inquilino.
export type Contrato = {
  id: string; propiedad_id: string; tipo: 'habitacion' | 'garaje'; habitacion_id?: string | null
  fecha_contrato: string; inicio: string; fin: string
  inquilino_nombre: string; inquilino_dni: string; inquilino_direccion?: string; inquilino_telefono?: string
  renta: number; suministros?: number; fianza?: number
  /** Instantánea de DatosContrato o DatosContratoGaraje. */
  datos: unknown
  created_at?: string
}
