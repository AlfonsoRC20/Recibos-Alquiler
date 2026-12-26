// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import {
  borrarTodo, listarContratos, listarFacturas, listarGastos, listarPagos, listarPropiedades, listarRecibos, listarRecibosGaraje,
  reemplazarDatos, type DatosApp,
} from './lib/datos'
import { leerUltimaCopia, marcarCopiaHecha } from './lib/copias'
import { enTx, pedir } from './lib/db'
import { activarPin, hayPin } from './lib/pin'

const CASA = '11111111-1111-1111-1111-111111111111', GARAJE = '22222222-2222-2222-2222-222222222222'
const prop = (id: string, tipo: string, nombre: string) => ({
  id, tipo, nombre, calle: 'Calle prueba prueba nº 1', codigo_postal: '00000', ciudad: 'Ciudad', provincia: 'Provincia',
  gestiona_agua: false, gestiona_luz: true, gestiona_gas: false,
})
const hab = (id: string, numero: string, extra: Record<string, unknown> = {}) => ({
  id, propiedad_id: CASA, numero, concepto: '', renta: 500, suministros: 60, inq_nombre: 'Inquilina ' + numero,
  inq_dni: '', inq_direccion: '', inq_telefono: '', ...extra,
})

function datosBase(): DatosApp {
  return {
    perfil: { nombre: 'Ana', dni: '1', direccion: 'x', telefono: '6', iban: 'ES00', banco: 'B' },
    propiedades: [prop(CASA, 'casa', 'Vivienda de prueba'), prop(GARAJE, 'garaje', 'Garaje 5')] as DatosApp['propiedades'],
    habitaciones: [], recibos: [], pagos_habitacion: [], recibos_garaje: [], facturas_suministros: [],
    contratos: [], gastos: [],
  }
}

/** Guarda unos datos de partida y marca la copia como hecha (para que no salga el aviso). */
async function sembrar(cambios: Partial<DatosApp> = {}, marcarCopia = true) {
  await reemplazarDatos({ ...datosBase(), ...cambios })
  if (marcarCopia) await marcarCopiaHecha()
}

async function limpiarAjustes() {
  await enTx(['ajustes'], 'readwrite', async tx => { await pedir(tx.objectStore('ajustes').clear()) })
}

beforeEach(async () => {
  location.hash = ''
  vi.restoreAllMocks()
  await borrarTodo(); await limpiarAjustes()
  await sembrar()
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

test('se elige propiedad y hay botón para crear', async () => {
  render(<App />)
  expect(await screen.findByText('¿Qué propiedad quieres gestionar?')).toBeTruthy()
  expect(screen.getByText(/Vivienda de prueba/)).toBeTruthy(); expect(screen.getByText(/Garaje 5/)).toBeTruthy()
  fireEvent.click(screen.getByText('Crear propiedad'))
  expect(await screen.findByText('Nueva propiedad')).toBeTruthy()
})
test('una casa ofrece primero Contrato, después Pagos y suministros, y Rendimiento', async () => {
  render(<App />); fireEvent.click(await screen.findByText(/Vivienda de prueba/))
  expect(await screen.findByText('Contrato')).toBeTruthy()
  expect(screen.getByText('Pagos y suministros')).toBeTruthy(); expect(screen.getByText('Rendimiento')).toBeTruthy()
  expect(screen.queryByText('Recibos de alquiler')).toBeNull()
  // El contrato aparece antes que los pagos y el rendimiento.
  const textos = screen.getAllByRole('button').map(b => b.textContent ?? '')
  const iContrato = textos.findIndex(t => t.startsWith('Contrato')), iPagos = textos.findIndex(t => t.startsWith('Pagos y suministros'))
  const iRend = textos.findIndex(t => t.startsWith('Rendimiento'))
  expect(iContrato).toBeGreaterThanOrEqual(0); expect(iPagos).toBeGreaterThan(iContrato); expect(iRend).toBeGreaterThan(iPagos)
})
test('al abrir un garaje se muestra su menú con Contrato, Pagos, Comunidad y Rendimiento', async () => {
  render(<App />); fireEvent.click(await screen.findByText(/Garaje 5/))
  expect(await screen.findByText('Contrato')).toBeTruthy()
  expect(screen.getByText('Pagos y recibos')).toBeTruthy()
  expect(screen.getByText('Comunidad')).toBeTruthy(); expect(screen.getByText('Rendimiento')).toBeTruthy()
  expect(screen.queryByText('Pagos y suministros')).toBeNull()
})
test('un garaje no ofrece agua, luz ni gas', async () => {
  location.hash = `/${GARAJE}/menu`; render(<App />)
  expect(await screen.findByText('Pagos y recibos')).toBeTruthy()
  expect(screen.queryByText('Agua, luz y gas')).toBeNull()
  expect(screen.queryByText('Pagos y suministros')).toBeNull()
})
test('la plaza de garaje abre su formulario con los datos del inquilino', async () => {
  location.hash = `/${GARAJE}/plaza`; render(<App />)
  expect(await screen.findByText(/Plaza de garaje · Garaje 5/)).toBeTruthy()
  expect(screen.getByLabelText('Fecha de pago')).toBeTruthy()
  expect(screen.getByLabelText('Precio mensual (€)')).toBeTruthy()
  expect(screen.getByLabelText('IPC aplicado (%)')).toBeTruthy()
  expect(screen.getByLabelText('Nombre del inquilino/a')).toBeTruthy()
  expect(screen.getByLabelText('DNI / NIE')).toBeTruthy()
  expect(screen.getByLabelText('Cantidad ingresada (€, opcional)')).toBeTruthy()
})
test('la plaza de garaje separa emisión, tabla de pagos e historial en pestañas', async () => {
  location.hash = `/${GARAJE}/plaza`; render(<App />)
  expect(await screen.findByLabelText('Precio mensual (€)')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Tabla de pagos' }))
  expect(await screen.findByText(/Tabla de pagos ·/)).toBeTruthy()
  expect(screen.getAllByText('Debe Total').length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: /Recibos emitidos/ }))
  expect(await screen.findByText('Aún no has emitido ningún recibo de esta plaza.')).toBeTruthy()
  expect(screen.queryByLabelText('Precio mensual (€)')).toBeNull()
})
test('Agua, luz y gas guarda los suministros elegidos de la propiedad', async () => {
  location.hash = `/${CASA}/alg`; render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Configuración' }))
  fireEvent.click(await screen.findByLabelText('Agua')); fireEvent.click(screen.getByLabelText('Luz')); fireEvent.click(screen.getByLabelText('Gas'))
  fireEvent.click(screen.getByText('Guardar'))
  await waitFor(async () => {
    const p = (await listarPropiedades()).find(x => x.id === CASA)
    expect(p).toMatchObject({ gestiona_agua: true, gestiona_luz: false, gestiona_gas: true })
  })
})
test('Agua, luz y gas registra facturas y muestra el resumen mensual', async () => {
  const anio = new Date().getFullYear(), mes = new Date().getMonth()
  await sembrar({
    habitaciones: [hab('h1', '1'), hab('h2', '2')],
    facturas_suministros: [{ id: 'f1', propiedad_id: CASA, tipo: 'agua', proveedor: 'EMASESA', anio, mes, importe: 78.75, nota: '' }],
  })
  location.hash = `/${CASA}/alg`; render(<App />)
  expect(await screen.findByLabelText('Importe de la factura (€)')).toBeTruthy()
  expect(screen.getByText(new RegExp(`${anio} · facturas y recibo`))).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Resumen mensual' }))
  expect(await screen.findByText('Resumen de ' + anio)).toBeTruthy()
  expect(screen.getByText('Cobrado')).toBeTruthy()
  expect(screen.getByText('Total ' + anio)).toBeTruthy()
  expect(screen.getByText(/Mes para el PDF/)).toBeTruthy()
})
test('Agua, luz y gas separa facturas, resumen y configuración en pestañas', async () => {
  location.hash = `/${CASA}/alg`; render(<App />)
  expect(await screen.findByRole('button', { name: 'Facturas' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Resumen mensual' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Configuración' })).toBeTruthy()
  expect(screen.queryByLabelText('Agua')).toBeNull()
})
test('el contrato se abre vacío, sin valores de ejemplo, y pide los datos que faltan', async () => {
  location.hash = `/${CASA}/contrato`; render(<App />)
  expect(await screen.findByText(/Contrato de arrendamiento · Vivienda de prueba/)).toBeTruthy()
  expect((screen.getByLabelText('Servicios independientes de la renta') as HTMLInputElement).value).toBe('')
  expect((screen.getByLabelText('Nacionalidad del DNI') as HTMLInputElement).value).toBe('')
  expect(screen.getByText(/Falta:/)).toBeTruthy()
  expect((screen.getByText('Descargar contrato PDF') as HTMLButtonElement).disabled).toBe(true)
})
test('el contrato separa datos e inventario en pestañas', async () => {
  location.hash = `/${CASA}/contrato`; render(<App />)
  expect(await screen.findByLabelText('Nacionalidad del DNI')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Inventario' }))
  expect(await screen.findByLabelText(/Incluir inventario/)).toBeTruthy()
  expect(screen.queryByLabelText('Nacionalidad del DNI')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Datos' }))
  expect(screen.getByLabelText('Nacionalidad del DNI')).toBeTruthy()
})
test('Pagos y suministros incluye Recibos, Pagos, Suministros, Historial y Habitaciones', async () => {
  location.hash = `/${CASA}/recibos`; render(<App />)
  expect(await screen.findByText('Recibos')).toBeTruthy()
  expect(screen.getByText('Pagos')).toBeTruthy(); expect(screen.getByText('Suministros')).toBeTruthy()
  expect(screen.getByText('Historial')).toBeTruthy(); expect(screen.getByText('Habitaciones')).toBeTruthy()
  fireEvent.click(screen.getByText('Suministros'))
  expect(await screen.findByRole('button', { name: 'Facturas' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Resumen mensual' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Configuración' }))
  // Internet y Comunidad se pueden activar igual que agua, luz y gas.
  fireEvent.click(await screen.findByLabelText('Internet')); fireEvent.click(screen.getByLabelText('Comunidad'))
  fireEvent.click(screen.getByText('Guardar'))
  await waitFor(async () => {
    const p = (await listarPropiedades()).find(x => x.id === CASA)
    expect(p).toMatchObject({ gestiona_internet: true, gestiona_comunidad: true })
  })
})
test('la comunidad de un garaje: factura que queda como «Debe» hasta marcar el pago, y se puede deshacer', async () => {
  const g = { ...prop(GARAJE, 'garaje', 'Garaje 5'), gestiona_comunidad: true, inq_nombre: 'Carlos', precio_mensual: 70 }
  await sembrar({ propiedades: [prop(CASA, 'casa', 'Vivienda de prueba'), g] as DatosApp['propiedades'] })
  location.hash = `/${GARAJE}/comunidad`; render(<App />)
  fireEvent.change(await screen.findByLabelText('Importe de la factura (€)'), { target: { value: '45' } })
  fireEvent.change(screen.getByLabelText('Compañía o concepto (opcional)'), { target: { value: 'Comunidad de vecinos' } })
  fireEvent.click(screen.getByRole('button', { name: 'Añadir factura' }))
  await waitFor(async () => {
    const fs = await listarFacturas(GARAJE)
    expect(fs).toHaveLength(1)
    expect(fs[0]).toMatchObject({ tipo: 'comunidad', importe: 45, fecha_pago: null })
  })
  expect(await screen.findByText('Debe')).toBeTruthy()
  fireEvent.click(await screen.findByRole('button', { name: 'Marcar pagado' }))
  await waitFor(async () => expect((await listarFacturas(GARAJE))[0].fecha_pago).toBeTruthy())
  expect(await screen.findByRole('button', { name: 'Deshacer pago' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer pago' }))
  await waitFor(async () => expect((await listarFacturas(GARAJE))[0].fecha_pago).toBeNull())
  expect(await screen.findByRole('button', { name: 'Marcar pagado' })).toBeTruthy()
})
test('emitir un recibo de garaje con pago parcial guarda inquilino e importe ingresado y avisa de lo que falta', async () => {
  Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:recibo'), configurable: true })
  Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true })
  const anio = new Date().getFullYear()
  const g = {
    ...prop(GARAJE, 'garaje', 'Garaje 5'), gestiona_comunidad: true, inq_nombre: 'Carlos Gil', inq_dni: '123A',
    inq_direccion: 'Calle 2', inq_telefono: '600', precio_mensual: 70, ipc: 10,
  }
  await sembrar({ propiedades: [prop(CASA, 'casa', 'Vivienda de prueba'), g] as DatosApp['propiedades'] })
  location.hash = `/${GARAJE}/plaza`; render(<App />)
  fireEvent.change(await screen.findByLabelText('Fecha de pago'), { target: { value: `${anio}-01-05` } })
  expect((screen.getByLabelText('Mes') as HTMLSelectElement).value).toBe('0')
  expect((screen.getByLabelText('Año') as HTMLInputElement).value).toBe(String(anio))
  fireEvent.change(screen.getByLabelText('Cantidad ingresada (€, opcional)'), { target: { value: '50' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar y descargar recibo PDF' }))
  await waitFor(async () => {
    const rs = await listarRecibosGaraje(GARAJE)
    expect(rs).toHaveLength(1)
    expect(rs[0]).toMatchObject({
      anio, mes: 0, precio: 70, ipc: 10, importe_pagado: 50, inq_nombre: 'Carlos Gil', inq_dni: '123A',
      inq_direccion: 'Calle 2', inq_telefono: '600', fecha_pago: `${anio}-01-05`,
    })
  })
  expect(await screen.findByText(/Pago parcial: quedan 27,00 € pendientes/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Recibos emitidos/ }))
  expect(await screen.findByText(/Pagado 50,00 €/)).toBeTruthy()
})
test('la plaza de garaje permite deshacer el pago de un recibo emitido', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const anio = new Date().getFullYear()
  await sembrar({
    recibos_garaje: [{
      id: 'rg1', propiedad_id: GARAJE, anio, mes: 0, fecha_pago: `${anio}-01-05`, precio: 70, ipc: 0,
      concepto: 'Alquiler de plaza de garaje', inq_nombre: 'Carlos', inq_dni: '123A', importe_pagado: 70,
    }],
  })
  location.hash = `/${GARAJE}/plaza`; render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Recibos emitidos/ }))
  expect(await screen.findByText(/Carlos/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer pago' }))
  await waitFor(async () => expect((await listarRecibosGaraje(GARAJE))[0].importe_pagado).toBe(0))
  expect(await screen.findByText(/PENDIENTE/)).toBeTruthy()
  // La tabla de pagos lo muestra como pendiente en enero y en los meses transcurridos.
  fireEvent.click(screen.getByRole('button', { name: 'Tabla de pagos' }))
  expect(await screen.findByText('Debe Total')).toBeTruthy()
})
test('un garaje rellena el contrato con los datos de su inquilino y no muestra inventario', async () => {
  const g = {
    ...prop(GARAJE, 'garaje', 'Garaje 5'), gestiona_comunidad: true, inq_nombre: 'Carlos Gil', inq_dni: '123A',
    inq_direccion: 'Calle 2', inq_telefono: '600', precio_mensual: 70, ipc: 2.5,
  }
  await sembrar({ propiedades: [prop(CASA, 'casa', 'Vivienda de prueba'), g] as DatosApp['propiedades'] })
  location.hash = `/${GARAJE}/contrato`; render(<App />)
  expect(await screen.findByText(/Contrato de arrendamiento · Garaje 5/)).toBeTruthy()
  expect((screen.getByLabelText('Nombre completo') as HTMLInputElement).value).toBe('Carlos Gil')
  expect((screen.getByLabelText('Precio mensual (€)') as HTMLInputElement).value).toBe('70')
  expect(screen.queryByRole('button', { name: 'Inventario' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Contratos guardados' }))
  expect(await screen.findByText(/Aún no hay contratos guardados/)).toBeTruthy()
})
test('el contrato guarda un historial: se puede cargar uno antiguo y empezar uno nuevo', async () => {
  const anio = new Date().getFullYear()
  await sembrar({
    contratos: [{
      id: 'c1', propiedad_id: CASA, tipo: 'habitacion', habitacion_id: 'h1', fecha_contrato: `${anio - 1}-09-01`,
      inicio: `${anio - 1}-09-01`, fin: `${anio}-08-31`, inquilino_nombre: 'Inquilina Antigua', inquilino_dni: 'AA000',
      inquilino_direccion: 'Calle 1', inquilino_telefono: '600', renta: 540, suministros: 60, fianza: 540,
      datos: {
        fechaContrato: `${anio - 1}-09-01`, inicio: `${anio - 1}-09-01`, fin: `${anio}-08-31`, renta: 540, suministros: 60,
        arrendataria: { trato: 'Dña.', nombre: 'Inquilina Antigua', nacionalidad: 'española', dni: 'AA000', domicilio: 'Calle 1', movil: '600' },
      },
      created_at: `${anio - 1}-09-01T10:00:00.000Z`,
    }],
  })
  location.hash = `/${CASA}/contrato`; render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Contratos guardados \(1\)/ }))
  expect(await screen.findByText('Inquilina Antigua')).toBeTruthy()
  expect(screen.getByText(/540,00 € \+ 60,00 €/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Cargar' }))
  expect((await screen.findByLabelText('Nombre completo') as HTMLInputElement).value).toBe('Inquilina Antigua')
  expect((screen.getByLabelText('Nacionalidad del DNI') as HTMLInputElement).value).toBe('española')
  expect(screen.getByRole('button', { name: /Actualizar contrato guardado/ })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Nuevo contrato' }))
  expect((screen.getByLabelText('Nombre completo') as HTMLInputElement).value).toBe('')
  expect(screen.queryByRole('button', { name: /Actualizar contrato guardado/ })).toBeNull()
})
test('Rendimiento muestra ingresos y gastos del año y permite apuntar un gasto', async () => {
  const anio = new Date().getFullYear()
  await sembrar({
    recibos: [{
      id: 'r1', propiedad_id: CASA, habitacion_id: 'h1', oculto: false, numero: `${anio}-0001`, secuencia: 1, anio, mes: 0,
      fecha_pago: `${anio}-01-05`, estado: 'emitido', hab_numero: '1', concepto: '', renta: 500, suministros: 60,
      inq_nombre: 'Inquilina', inq_dni: '', inq_direccion: '', inq_telefono: '',
    }],
  })
  location.hash = `/${CASA}/rendimiento`; render(<App />)
  expect(await screen.findByText(`Rendimiento · ${anio}`)).toBeTruthy()
  expect(screen.getByText('Ingresos por alquiler')).toBeTruthy()
  expect(screen.getByText('Resultado (ingresos − gastos)')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Importe (€)'), { target: { value: '100' } })
  fireEvent.click(screen.getByRole('button', { name: 'Añadir gasto' }))
  await waitFor(async () => {
    const gs = await listarGastos(CASA)
    expect(gs).toHaveLength(1)
    expect(gs[0]).toMatchObject({ tipo: 'ibi', importe: 100, anio })
  })
  expect(await screen.findByText('Gasto añadido.')).toBeTruthy()
  expect(await screen.findByText('IBI', { selector: 'b' })).toBeTruthy()
})
test('descargar un contrato desde el formulario lo guarda en el historial', async () => {
  Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:contrato'), configurable: true })
  Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true })
  location.hash = `/${CASA}/contrato`; render(<App />)
  expect(await screen.findByText(/Contrato de arrendamiento · Vivienda de prueba/)).toBeTruthy()
  const cambiar = (etiqueta: string, valor: string) =>
    fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } })
  cambiar('Fecha del contrato', '2026-09-01'); cambiar('Tratamiento', 'Dña.'); cambiar('Nombre completo', 'Inquilina Nueva')
  cambiar('Nacionalidad del DNI', 'española'); cambiar('DNI / documento', 'AA000'); cambiar('Nº de habitación', '1')
  cambiar('Inicio', '2026-09-01'); cambiar('Fin', '2027-08-31'); cambiar('Fecha de la reserva', '2026-08-20')
  cambiar('Renta mensual (€)', '540'); cambiar('Suministros mensuales (€)', '60')
  const boton = await screen.findByRole('button', { name: 'Descargar contrato PDF' }) as HTMLButtonElement
  expect(boton.disabled).toBe(false)
  fireEvent.click(boton)
  await waitFor(async () => expect(await listarContratos(CASA)).toHaveLength(1))
  const c = (await listarContratos(CASA))[0]
  expect(c).toMatchObject({ inquilino_nombre: 'Inquilina Nueva', inquilino_dni: 'AA000', renta: 540, suministros: 60, tipo: 'habitacion' })
  expect(await screen.findByText('Contrato guardado en el historial y descargado.')).toBeTruthy()
  // El formulario queda en modo edición: se puede actualizar o empezar uno nuevo.
  expect(await screen.findByRole('button', { name: /Actualizar contrato guardado/ })).toBeTruthy()
})
test('la cuadrícula de pagos está dentro de recibos y permite marcar una habitación', async () => {
  await sembrar({ habitaciones: [hab('h1', '1')] })
  location.hash = `/${CASA}/recibos`; render(<App />)
  fireEvent.click(await screen.findByText('Pagos'))
  expect(await screen.findByText(/Cuadrícula de pagos/)).toBeTruthy()
  const anio = new Date().getFullYear()
  const celda = screen.getByLabelText(`Marcar pagado Habitación 1, enero ${anio}`)
  fireEvent.click(celda)
  await waitFor(async () => {
    const pagos = await listarPagos(CASA)
    expect(pagos).toHaveLength(1)
    expect(pagos[0]).toMatchObject({ habitacion_id: 'h1', anio, mes: 0, pagado: true })
  })
})
test('al crear una propiedad solo se muestra el formulario, con Municipio', async () => {
  render(<App />)
  expect(await screen.findByText(/Vivienda de prueba/)).toBeTruthy()
  fireEvent.click(screen.getByText('Crear propiedad'))
  expect(await screen.findByText('Nueva propiedad')).toBeTruthy()
  expect(screen.queryByText('¿Qué propiedad quieres gestionar?')).toBeNull()
  expect(screen.getByLabelText('Municipio')).toBeTruthy()
  expect(screen.queryByLabelText('Ciudad')).toBeNull()
})
test('anular un recibo lo quita de la lista', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const recibo = {
    id: 'r1', propiedad_id: CASA, habitacion_id: 'h1', oculto: false, numero: '2026-0001', secuencia: 1, anio: 2026, mes: 10,
    fecha_pago: '2026-11-05', estado: 'emitido' as const, hab_numero: '1', concepto: '', renta: 500, suministros: 60,
    inq_nombre: 'Inquilina', inq_dni: '', inq_direccion: '', inq_telefono: '',
  }
  await sembrar({ recibos: [recibo] })
  location.hash = `/${CASA}/recibos`; render(<App />)
  fireEvent.click(await screen.findByText('Historial'))
  fireEvent.click(await screen.findByText('Anular'))
  await waitFor(async () => {
    const recs = await listarRecibos(CASA)
    expect(recs[0]).toMatchObject({ id: 'r1', estado: 'anulado', oculto: true })
  })
  expect(await screen.findByText(/No hay recibos que mostrar/)).toBeTruthy()
})
test('un recibo quitado se puede eliminar permanentemente', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const recibo = {
    id: 'r1', propiedad_id: CASA, habitacion_id: 'h1', oculto: true, numero: '2026-0001', secuencia: 1, anio: 2026, mes: 10,
    fecha_pago: '2026-11-05', estado: 'anulado' as const, hab_numero: '1', concepto: '', renta: 500, suministros: 60,
    inq_nombre: 'Inquilina', inq_dni: '', inq_direccion: '', inq_telefono: '',
  }
  await sembrar({ recibos: [recibo] })
  location.hash = `/${CASA}/recibos`; render(<App />)
  fireEvent.click(await screen.findByText('Historial'))
  fireEvent.click(await screen.findByText(/Mostrar quitados/))
  fireEvent.click(await screen.findByText('Eliminar permanentemente'))
  await waitFor(async () => expect(await listarRecibos(CASA)).toHaveLength(0))
})

// ---------------------------------------------------------------------------
// PIN opcional
// ---------------------------------------------------------------------------
test('con PIN activado se pide al abrir; si es incorrecto avisa, si es correcto entra y se puede bloquear', async () => {
  await activarPin('2468')
  render(<App />)
  expect(await screen.findByText('Introduce tu PIN para ver tus datos.')).toBeTruthy()
  expect(screen.queryByText('¿Qué propiedad quieres gestionar?')).toBeNull()
  const campo = screen.getByLabelText('PIN')
  fireEvent.change(campo, { target: { value: '0000' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByText('PIN incorrecto. Inténtalo de nuevo.', {}, { timeout: 2500 })).toBeTruthy()
  fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '2468' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByText('¿Qué propiedad quieres gestionar?')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Bloquear' }))
  expect(await screen.findByText('Introduce tu PIN para ver tus datos.')).toBeTruthy()
})

test('sin PIN activado no se pide nada y no hay botón Bloquear', async () => {
  render(<App />)
  expect(await screen.findByText('¿Qué propiedad quieres gestionar?')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Bloquear' })).toBeNull()
})

test('desde Mis datos se puede activar, cambiar y quitar el PIN', async () => {
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Mis datos' }))
  expect(await screen.findByText('PIN de apertura (opcional)')).toBeTruthy()

  // Activar
  fireEvent.click(screen.getByRole('button', { name: 'Activar PIN' }))
  fireEvent.change(screen.getByLabelText(/^PIN nuevo/), { target: { value: '1357' } })
  fireEvent.change(screen.getByLabelText('Repite el PIN nuevo'), { target: { value: '1357' } })
  fireEvent.click(screen.getByRole('button', { name: 'Activar PIN' }))
  expect(await screen.findByText(/PIN activado/)).toBeTruthy()
  expect(await hayPin()).toBe(true)
  expect(screen.getByRole('button', { name: 'Bloquear' })).toBeTruthy()

  // Cambiar
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar PIN' }))
  fireEvent.change(screen.getByLabelText('PIN actual'), { target: { value: '1357' } })
  fireEvent.change(screen.getByLabelText(/^PIN nuevo/), { target: { value: '8642' } })
  fireEvent.change(screen.getByLabelText('Repite el PIN nuevo'), { target: { value: '8642' } })
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar PIN' }))
  expect(await screen.findByText(/PIN cambiado/)).toBeTruthy()

  // Quitar
  fireEvent.click(screen.getByRole('button', { name: 'Quitar PIN' }))
  fireEvent.change(screen.getByLabelText('PIN actual'), { target: { value: '8642' } })
  fireEvent.click(screen.getByRole('button', { name: 'Quitar PIN' }))
  expect(await screen.findByText(/PIN desactivado/)).toBeTruthy()
  expect(await hayPin()).toBe(false)
  expect(screen.queryByRole('button', { name: 'Bloquear' })).toBeNull()
})

test('los PIN que no coinciden o no son válidos se rechazan', async () => {
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Mis datos' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Activar PIN' }))
  fireEvent.change(screen.getByLabelText(/^PIN nuevo/), { target: { value: '1234' } })
  fireEvent.change(screen.getByLabelText('Repite el PIN nuevo'), { target: { value: '4321' } })
  fireEvent.click(screen.getByRole('button', { name: 'Activar PIN' }))
  expect(await screen.findByText('Los dos PIN no coinciden.')).toBeTruthy()
  expect(await hayPin()).toBe(false)
})

// ---------------------------------------------------------------------------
// Copias de seguridad y datos de ejemplo
// ---------------------------------------------------------------------------
test('avisa de hacer copia si nunca se ha exportado y permite exportarla', async () => {
  await limpiarAjustes()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const crearUrl = vi.fn(() => 'blob:copia')
  Object.defineProperty(URL, 'createObjectURL', { value: crearUrl, configurable: true })
  Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true })
  render(<App />)
  expect(await screen.findByText(/¿Guardas una copia de tus datos\?/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Ir a Mis datos' }))
  expect(await screen.findByText('Nunca')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Exportar copia' }))
  expect(await screen.findByText(/Copia guardada como «recibos-alquiler-copia-/)).toBeTruthy()
  expect(click).toHaveBeenCalled()
  expect(crearUrl).toHaveBeenCalled()
  expect(await leerUltimaCopia()).not.toBeNull()
})

test('sin datos no muestra el aviso de copia y ofrece cargar datos de ejemplo', async () => {
  await borrarTodo(); await limpiarAjustes()
  render(<App />)
  expect(await screen.findByText(/Aún no tienes ninguna propiedad/)).toBeTruthy()
  expect(screen.queryByText(/¿Guardas una copia de tus datos\?/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Cargar datos de ejemplo' }))
  expect(await screen.findByText(/Vivienda de ejemplo/)).toBeTruthy()
  expect(screen.getByText(/Garaje de ejemplo/)).toBeTruthy()
  expect((await listarPropiedades()).length).toBe(2)
})

test('borrar todos mis datos deja la app vacía y conserva el PIN', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await activarPin('2468')
  render(<App />)
  fireEvent.change(await screen.findByLabelText('PIN'), { target: { value: '2468' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Mis datos' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Borrar todos mis datos' }))
  expect(await screen.findByText(/Aún no tienes ninguna propiedad/)).toBeTruthy()
  expect((await listarPropiedades()).length).toBe(0)
  expect(await hayPin()).toBe(true)
})
