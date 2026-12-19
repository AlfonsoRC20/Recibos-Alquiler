// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { borrarTodo, listarPagos, listarPropiedades, listarRecibos, reemplazarDatos, type DatosApp } from './lib/datos'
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
test('una casa ofrece Recibos, Contrato y Agua, luz y gas', async () => {
  render(<App />); fireEvent.click(await screen.findByText(/Vivienda de prueba/))
  expect(await screen.findByText('Recibos de alquiler')).toBeTruthy()
  expect(screen.getByText('Contrato')).toBeTruthy(); expect(screen.getByText('Agua, luz y gas')).toBeTruthy()
  expect(screen.getByText('Gestionas: Luz')).toBeTruthy()
})
test('al abrir un garaje se va directamente a la plaza de garaje', async () => {
  render(<App />); fireEvent.click(await screen.findByText(/Garaje 5/))
  expect(await screen.findByText(/Plaza de garaje · Garaje 5/)).toBeTruthy()
  expect(screen.queryByText('Recibos de alquiler')).toBeNull()
  expect(screen.queryByText('Contrato')).toBeNull()
  expect(screen.queryByText('Agua, luz y gas')).toBeNull()
})
test('un garaje ofrece Plaza de garaje y no contrato ni suministros', async () => {
  location.hash = `/${GARAJE}/menu`; render(<App />)
  expect(await screen.findByText(/Plaza de garaje · Garaje 5/)).toBeTruthy()
  expect(screen.queryByText('Recibos de alquiler')).toBeNull()
  expect(screen.queryByText('Contrato')).toBeNull()
  expect(screen.queryByText('Agua, luz y gas')).toBeNull()
})
test('la plaza de garaje abre su formulario de precio, fecha e IPC', async () => {
  location.hash = `/${GARAJE}/plaza`; render(<App />)
  expect(await screen.findByText(/Plaza de garaje · Garaje 5/)).toBeTruthy()
  expect(screen.getByLabelText('Fecha de pago')).toBeTruthy()
  expect(screen.getByLabelText('Precio mensual (€)')).toBeTruthy()
  expect(screen.getByLabelText('IPC aplicado (%)')).toBeTruthy()
})
test('la plaza de garaje separa emisión e historial en pestañas', async () => {
  location.hash = `/${GARAJE}/plaza`; render(<App />)
  expect(await screen.findByLabelText('Precio mensual (€)')).toBeTruthy()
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
test('Recibos de alquiler incluye la cuadrícula de pagos como pestaña', async () => {
  location.hash = `/${CASA}/recibos`; render(<App />)
  expect(await screen.findByText('Recibos')).toBeTruthy()
  expect(screen.getByText('Pagos')).toBeTruthy()
  expect(screen.getByText('Historial')).toBeTruthy(); expect(screen.getByText('Habitaciones')).toBeTruthy()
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
