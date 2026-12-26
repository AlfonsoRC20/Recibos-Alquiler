// Datos de ejemplo para probar la app (o la demo pública) sin usar datos reales.
import { marcarCopiaHecha } from './copias'
import { reemplazarDatos, type DatosApp } from './datos'

const CASA = '11111111-1111-4111-8111-111111111111'
const GARAJE = '22222222-2222-4222-8222-222222222222'
const H1 = 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const H2 = 'aaaaaaa2-aaaa-4aaa-8aaa-aaaaaaaaaaa2'

export function datosEjemplo(d = new Date()): DatosApp {
  const anio = d.getFullYear()
  const altaCasa = `${anio - 1}-09-01T10:00:00.000Z`
  const altaGaraje = `${anio - 1}-09-02T10:00:00.000Z`
  const lu = { inq_dni: '00000000T', inq_direccion: 'Calle Ejemplo 1, Sevilla', inq_telefono: '600 000 001' }
  const ma = { inq_dni: '00000001R', inq_direccion: 'Calle Ejemplo 1, Sevilla', inq_telefono: '600 000 002' }
  const garajeInq = { inq_nombre: 'Carlos Gil Ejemplo', inq_dni: '00000002W', inq_direccion: 'Calle Ejemplo 2, Sevilla', inq_telefono: '600 000 003' }
  return {
    perfil: {
      nombre: 'Ana García Ejemplo', dni: '00000000T', direccion: 'Calle Ejemplo 1, Sevilla',
      telefono: '600 000 000', iban: 'ES00 0000 0000 0000 0000 0000', banco: 'Banco Ejemplo, Sevilla',
    },
    propiedades: [
      {
        id: CASA, tipo: 'casa', nombre: 'Vivienda de ejemplo', calle: 'Calle Ejemplo nº 1', codigo_postal: '41001',
        ciudad: 'Sevilla', provincia: 'Sevilla', gestiona_agua: true, gestiona_luz: true, gestiona_gas: false,
        gestiona_internet: true, gestiona_comunidad: true, reparto_suministros: 'habitaciones', created_at: altaCasa,
      },
      {
        id: GARAJE, tipo: 'garaje', nombre: 'Garaje de ejemplo', calle: 'Calle Ejemplo nº 1', codigo_postal: '41001',
        ciudad: 'Sevilla', provincia: 'Sevilla', gestiona_agua: false, gestiona_luz: false, gestiona_gas: false,
        gestiona_internet: false, gestiona_comunidad: true, reparto_suministros: 'habitaciones',
        ...garajeInq, precio_mensual: 70, ipc: 2.5, deuda_inicial: 0, created_at: altaGaraje,
      },
    ],
    habitaciones: [
      {
        id: H1, propiedad_id: CASA, numero: '1', concepto: 'Habitación exterior con baño', renta: 550, suministros: 60,
        inq_nombre: 'Lucía Fernández Ejemplo', ...lu,
      },
      {
        id: H2, propiedad_id: CASA, numero: '2', concepto: 'Habitación interior', renta: 480, suministros: 55,
        inq_nombre: 'Marco Rossi Ejemplo', ...ma,
      },
    ],
    recibos: [
      {
        id: 'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1', habitacion_id: H1, propiedad_id: CASA, oculto: false,
        numero: `${anio}-0001`, secuencia: 1, anio, mes: 0, fecha_pago: `${anio}-01-05`, estado: 'emitido',
        hab_numero: '1', concepto: 'Habitación exterior con baño', renta: 550, suministros: 60,
        inq_nombre: 'Lucía Fernández Ejemplo', ...lu, created_at: `${anio}-01-05T09:00:00.000Z`,
      },
      {
        id: 'bbbbbbb2-bbbb-4bbb-8bbb-bbbbbbbbbbb2', habitacion_id: H2, propiedad_id: CASA, oculto: false,
        numero: `${anio}-0002`, secuencia: 2, anio, mes: 0, fecha_pago: `${anio}-01-05`, estado: 'emitido',
        hab_numero: '2', concepto: 'Habitación interior', renta: 480, suministros: 55,
        inq_nombre: 'Marco Rossi Ejemplo', ...ma, created_at: `${anio}-01-05T09:05:00.000Z`,
      },
      {
        id: 'bbbbbbb3-bbbb-4bbb-8bbb-bbbbbbbbbbb3', habitacion_id: H1, propiedad_id: CASA, oculto: false,
        numero: `${anio}-0003`, secuencia: 3, anio, mes: 1, fecha_pago: `${anio}-02-05`, estado: 'emitido',
        hab_numero: '1', concepto: 'Habitación exterior con baño', renta: 550, suministros: 60,
        inq_nombre: 'Lucía Fernández Ejemplo', ...lu, created_at: `${anio}-02-05T09:00:00.000Z`,
      },
    ],
    pagos_habitacion: [
      { id: 'ccccccc1-cccc-4ccc-8ccc-ccccccccccc1', propiedad_id: CASA, habitacion_id: H1, anio, mes: 0, pagado: true, fecha_pago: `${anio}-01-05`, created_at: `${anio}-01-05T09:00:00.000Z` },
      { id: 'ccccccc2-cccc-4ccc-8ccc-ccccccccccc2', propiedad_id: CASA, habitacion_id: H2, anio, mes: 0, pagado: true, fecha_pago: `${anio}-01-05`, created_at: `${anio}-01-05T09:05:00.000Z` },
      { id: 'ccccccc3-cccc-4ccc-8ccc-ccccccccccc3', propiedad_id: CASA, habitacion_id: H1, anio, mes: 1, pagado: true, fecha_pago: `${anio}-02-05`, created_at: `${anio}-02-05T09:00:00.000Z` },
      { id: 'ccccccc4-cccc-4ccc-8ccc-ccccccccccc4', propiedad_id: CASA, habitacion_id: H2, anio, mes: 1, pagado: false, fecha_pago: null, created_at: `${anio}-02-05T09:05:00.000Z` },
    ],
    recibos_garaje: [
      {
        id: 'ddddddd1-dddd-4ddd-8ddd-ddddddddddd1', propiedad_id: GARAJE, anio, mes: 0, fecha_pago: `${anio}-01-03`,
        precio: 70, ipc: 2.5, concepto: 'Alquiler de plaza de garaje', ...garajeInq, importe_pagado: 71.75,
        created_at: `${anio}-01-03T10:00:00.000Z`,
      },
    ],
    facturas_suministros: [
      {
        id: 'eeeeeee1-eeee-4eee-8eee-eeeeeeeeeee1', propiedad_id: CASA, tipo: 'agua', proveedor: 'EMASESA',
        anio, mes: 0, importe: 78.75, fecha_cargo: `${anio}-01-08`, fecha_notificacion: `${anio}-01-10`,
        fecha_pago: `${anio}-01-20`, nota: 'Factura de ejemplo', created_at: `${anio}-01-10T10:00:00.000Z`,
      },
      {
        id: 'eeeeeee2-eeee-4eee-8eee-eeeeeeeeeee2', propiedad_id: CASA, tipo: 'luz', proveedor: 'Comercializadora Ejemplo',
        anio, mes: 0, importe: 95.4, fecha_cargo: `${anio}-01-10`, fecha_notificacion: `${anio}-01-12`,
        fecha_pago: `${anio}-01-22`, nota: '', created_at: `${anio}-01-12T10:00:00.000Z`,
      },
      {
        id: 'eeeeeee3-eeee-4eee-8eee-eeeeeeeeeee3', propiedad_id: CASA, tipo: 'internet', proveedor: 'Operadora Ejemplo',
        anio, mes: 0, importe: 35, fecha_cargo: `${anio}-01-05`, fecha_notificacion: `${anio}-01-08`,
        nota: 'Pendiente de pago del inquilino', created_at: `${anio}-01-08T10:00:00.000Z`,
      },
      {
        id: 'eeeeeee4-eeee-4eee-8eee-eeeeeeeeeee4', propiedad_id: CASA, tipo: 'comunidad', proveedor: 'Comunidad de vecinos',
        anio, mes: 0, importe: 45, fecha_cargo: `${anio}-01-03`, fecha_notificacion: `${anio}-01-05`,
        fecha_pago: `${anio}-01-15`, nota: '', created_at: `${anio}-01-05T10:00:00.000Z`,
      },
    ],
    contratos: [],
    gastos: [
      {
        id: 'fffffff1-ffff-4fff-8fff-fffffffffff1', propiedad_id: CASA, tipo: 'ibi', concepto: 'IBI anual',
        importe: 180, fecha: `${anio}-01-20`, anio, mes: 0, nota: '', created_at: `${anio}-01-20T10:00:00.000Z`,
      },
      {
        id: 'fffffff2-ffff-4fff-8fff-fffffffffff2', propiedad_id: CASA, tipo: 'reparacion', concepto: 'Reparación de grifo',
        importe: 65, fecha: `${anio}-01-25`, anio, mes: 0, nota: '', created_at: `${anio}-01-25T10:00:00.000Z`,
      },
    ],
  }
}

/** Sustituye los datos actuales por los de ejemplo. */
export async function cargarDatosEjemplo(): Promise<void> {
  await reemplazarDatos(datosEjemplo())
  // Evita que la demo muestre el aviso de «hace tiempo que no haces copia».
  await marcarCopiaHecha()
}
