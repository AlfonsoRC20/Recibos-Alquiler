import { useCallback, useEffect, useState } from 'react'
import { leerUltimaCopia, necesitaCopia } from './lib/copias'
import {
  leerPerfil, listarPropiedades, listarHabitaciones, listarRecibos, listarPagos,
  listarRecibosGaraje, listarFacturas, listarContratos, listarGastos,
} from './lib/datos'
import { cargarDatosEjemplo } from './lib/ejemplo'
import { hayPin } from './lib/pin'
import type {
  Contrato, FacturaSuministro, Gasto, Habitacion, PagoHabitacion, Perfil, Propiedad, Recibo, ReciboGaraje,
} from './types'
import Bloqueo from './components/Bloqueo'
import MisDatos from './components/MisDatos'
import Propiedades from './components/Propiedades'
import PropiedadForm from './components/PropiedadForm'
import PropiedadMenu from './components/PropiedadMenu'
import SeccionRecibos from './components/SeccionRecibos'
import ContratoPdf from './components/Contrato'
import Alg from './components/Alg'
import PlazaGaraje from './components/PlazaGaraje'
import Rendimiento from './components/Rendimiento'

const PERFIL_VACIO: Perfil = { nombre: '', dni: '', direccion: '', telefono: '', iban: '', banco: '' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SECCIONES_PROPIAS = ['recibos', 'pagos', 'plaza', 'contrato', 'alg', 'comunidad', 'rendimiento', 'editar']
// La ruta vive en la dirección (#/<propiedad>/<sección>), así funcionan «atrás» y recargar.
type Ruta = { id: string | null; sec: string }
function leerRuta(): Ruta {
  const [a, b] = location.hash.replace(/^#\/?/, '').split('/')
  if (a === 'datos') return { id: null, sec: 'datos' }
  return UUID.test(a ?? '') ? { id: a, sec: b || 'menu' } : { id: null, sec: 'lista' }
}

export default function App() {
  const [perfil, setPerfil] = useState<Perfil>(PERFIL_VACIO), [props, setProps] = useState<Propiedad[]>([]), [cargadas, setCargadas] = useState(false)
  const [habs, setHabs] = useState<Habitacion[]>([]), [recs, setRecs] = useState<Recibo[]>([])
  const [pagos, setPagos] = useState<PagoHabitacion[]>([]), [recsGaraje, setRecsGaraje] = useState<ReciboGaraje[]>([])
  const [facturasSum, setFacturasSum] = useState<FacturaSuministro[]>([])
  const [contratos, setContratos] = useState<Contrato[]>([]), [gastos, setGastos] = useState<Gasto[]>([])
  const [err, setErr] = useState('')
  const [ruta, setRuta] = useState<Ruta>(leerRuta)
  // PIN opcional: al abrir la app, si hay PIN configurado, se pide antes de mostrar nada.
  const [pinActivo, setPinActivo] = useState<boolean | null>(null), [desbloqueado, setDesbloqueado] = useState(false)
  const [avisoCopia, setAvisoCopia] = useState(false), [avisoCerrado, setAvisoCerrado] = useState(false)

  useEffect(() => { const f = () => setRuta(leerRuta()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const ir = (id: string | null, sec = 'menu') => { location.hash = id ? `/${id}/${sec}` : sec === 'datos' ? '/datos' : '' }

  useEffect(() => {
    hayPin().then(activo => setPinActivo(activo)).catch(() => setPinActivo(false))
  }, [])

  const cargarGlobal = useCallback(async () => {
    try {
      const [p, pr, ultima] = await Promise.all([leerPerfil(), listarPropiedades(), leerUltimaCopia()])
      setPerfil(p); setProps(pr); setErr('')
      // Recordatorio de copia: solo si ya hay propiedades y nunca se exportó o hace más de 30 días.
      setAvisoCopia(pr.length > 0 && necesitaCopia(ultima))
    } catch (e) {
      setErr('No se pudieron leer los datos guardados en este dispositivo: ' + (e as Error).message)
    }
    setCargadas(true)
  }, [])
  const cargarProp = useCallback(async (id: string) => {
    try {
      const [h, r, pg, rg, fs, ct, gs] = await Promise.all([
        listarHabitaciones(id), listarRecibos(id), listarPagos(id), listarRecibosGaraje(id), listarFacturas(id),
        listarContratos(id), listarGastos(id)])
      setErr('')
      setHabs(h); setRecs(r); setPagos(pg); setRecsGaraje(rg); setFacturasSum(fs); setContratos(ct); setGastos(gs)
    } catch (e) {
      setErr('No se pudieron leer los datos de la propiedad: ' + (e as Error).message)
    }
  }, [])
  useEffect(() => { void cargarGlobal() }, [cargarGlobal])
  useEffect(() => {
    if (ruta.id) void cargarProp(ruta.id)
    else { setHabs([]); setRecs([]); setPagos([]); setRecsGaraje([]); setFacturasSum([]); setContratos([]); setGastos([]) }
  }, [ruta.id, cargarProp])

  const recargarTodo = async () => { await cargarGlobal(); if (ruta.id) await cargarProp(ruta.id) }
  // Tras guardar en una sección se recargan los datos de la propiedad y también la ficha (por si cambió su configuración).
  const refrescar = () => { void recargarTodo() }
  const cargarEjemplo = async () => {
    try { await cargarDatosEjemplo(); setAvisoCerrado(false); await recargarTodo(); ir(null) }
    catch (e) { setErr('No se pudieron cargar los datos de ejemplo: ' + (e as Error).message) }
  }

  if (pinActivo === null) return null
  if (pinActivo && !desbloqueado) return <Bloqueo onDesbloquear={() => setDesbloqueado(true)} />

  const p = ruta.id ? props.find(x => x.id === ruta.id) : undefined
  const abrirPropiedad = async (id: string) => {
    await cargarGlobal()
    // Primero se muestra el menú de la propiedad: el contrato va primero, después pagos y rendimiento.
    ir(id, 'menu')
  }
  const soloCasas = <div className="card"><p>Esta sección solo está disponible para casas o viviendas.</p><button onClick={() => ir(p?.id ?? null)}>Volver</button></div>
  let vista
  if (ruta.sec === 'datos') vista = (
    <MisDatos perfil={perfil} pinActivo={pinActivo}
      onPerfilGuardado={() => void cargarGlobal()}
      onPinCambio={activo => { setPinActivo(activo); if (activo) setDesbloqueado(true) }}
      onImportada={() => { setAvisoCerrado(false); void recargarTodo(); ir(null) }}
      onBorrarTodo={() => { setAvisoCerrado(false); void recargarTodo(); ir(null) }}
      onCopiaHecha={() => setAvisoCopia(false)} />
  )
  else if (!cargadas) vista = <p className="mu">Cargando…</p>
  else if (!ruta.id) vista = <Propiedades lista={props} onAbrir={abrirPropiedad} onCreada={cargarGlobal} onEjemplo={props.length === 0 ? () => void cargarEjemplo() : undefined} />
  else if (!p) vista = <div className="card"><p>No se encontró esa propiedad.</p><button onClick={() => ir(null)}>Volver a mis propiedades</button></div>
  else vista = (
    <div>
      <div className="bar"><button onClick={() => ir(null)}>← Propiedades</button>{ruta.sec !== 'menu' && <button onClick={() => ir(p.id)}>← {p.nombre}</button>}</div>
      <p />
      {(ruta.sec === 'recibos' || ruta.sec === 'pagos') && (p.tipo === 'casa'
        ? <SeccionRecibos key={ruta.sec} perfil={perfil} p={p} habs={habs} recs={recs} pagos={pagos} facturas={facturasSum} propiedadId={p.id}
            tabInicial={ruta.sec === 'pagos' ? 'pagos' : 'recibos'} onCambio={refrescar} />
        : soloCasas)}
      {ruta.sec === 'plaza' && (p.tipo === 'garaje'
        ? <PlazaGaraje key={p.id} perfil={perfil} p={p} recibos={recsGaraje} onCambio={refrescar} onEditar={() => ir(p.id, 'editar')} />
        : <div className="card"><p>La plaza de garaje solo está disponible para garajes.</p><button onClick={() => ir(p.id)}>Volver</button></div>)}
      {ruta.sec === 'contrato' && <ContratoPdf key={p.id} perfil={perfil} p={p} habs={habs} contratos={contratos} onCambio={() => { void cargarProp(p.id) }} />}
      {ruta.sec === 'alg' && (p.tipo === 'casa'
        ? <Alg key={p.id} perfil={perfil} p={p} habs={habs} facturas={facturasSum} onGuardado={refrescar} />
        : soloCasas)}
      {ruta.sec === 'comunidad' && (p.tipo === 'garaje'
        ? <Alg key={p.id} perfil={perfil} p={p} habs={habs} facturas={facturasSum} onGuardado={refrescar} soloComunidad />
        : <div className="card"><p>La comunidad de las casas se gestiona en «Pagos y suministros → Suministros».</p><button onClick={() => ir(p.id)}>Volver</button></div>)}
      {ruta.sec === 'rendimiento' && <Rendimiento key={p.id} p={p} recs={recs} recsGaraje={recsGaraje} facturas={facturasSum} gastos={gastos} onCambio={refrescar} />}
      {ruta.sec === 'editar' && <PropiedadForm key={p.id} inicial={p} onGuardada={async () => { await recargarTodo(); ir(p.id, 'menu') }} onCancelar={() => ir(p.id, 'menu')} onEliminada={async () => { await cargarGlobal(); ir(null) }} />}
      {!SECCIONES_PROPIAS.includes(ruta.sec) && <PropiedadMenu p={p} onIr={sec => ir(p.id, sec)} />}
    </div>)
  return (
    <main>
      <div className="bar"><h1>Gestión de alquileres</h1>
        <span>
          <button onClick={() => ir(null, 'datos')}>Mis datos</button>
          {pinActivo && <> <button onClick={() => setDesbloqueado(false)}>Bloquear</button></>}
        </span></div>
      <p className="mu">Tus datos se guardan solo en este dispositivo.</p>
      {ruta.sec === 'datos' && <button onClick={() => ir(null)}>← Propiedades</button>}
      {err && <p className="err">{err}</p>}
      {avisoCopia && !avisoCerrado && ruta.sec !== 'datos' && (
        <div className="card aviso">
          <p><b>¿Guardas una copia de tus datos?</b> Nunca has exportado una copia o hace más de 30 días que no lo haces. Si se borran los datos de este navegador, no se podrán recuperar.</p>
          <div className="bar">
            <button className="p" onClick={() => ir(null, 'datos')}>Ir a Mis datos</button>
            <button onClick={() => setAvisoCerrado(true)}>Ocultar</button>
          </div>
        </div>
      )}
      {vista}
    </main>
  )
}
