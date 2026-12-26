import { useState } from 'react'
import {
  eurC, generarContrato, generarContratoGaraje, nombreContrato, nombreContratoGaraje,
  type DatosContrato, type DatosContratoGaraje,
} from '../lib/contrato'
import { eliminarContrato, guardarContrato } from '../lib/datos'
import { letras } from '../lib/letras'
import type { Contrato as ContratoGuardado, Habitacion, Perfil, Propiedad } from '../types'

type Form = {
  habId: string; fechaContrato: string; trato: 'Dña.' | 'D.' | ''; nombre: string; nacionalidad: string; dni: string; domicilio: string; movil: string
  descripcion: string; numero: string; inicio: string; fin: string; renta: string; suministros: string
  servicios: string; incluidos: string; fechaReserva: string; reserva: string; ipc: string; incluirInv: boolean; inventario: string
}

const VACIO: Form = {
  habId: '', fechaContrato: '', trato: '', nombre: '', nacionalidad: '', dni: '', domicilio: '', movil: '',
  descripcion: '', numero: '', inicio: '', fin: '', renta: '', suministros: '', servicios: '',
  incluidos: '', fechaReserva: '', reserva: '', ipc: '', incluirInv: false, inventario: '',
}

const fechaCorta = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '—')

/** Rellena el formulario con un contrato guardado (instantánea). */
function desdeContrato(c: ContratoGuardado): Form {
  const d = c.datos as Partial<DatosContrato & DatosContratoGaraje>
  const a = d.arrendataria
  return {
    ...VACIO,
    habId: c.habitacion_id ?? '',
    fechaContrato: d.fechaContrato ?? c.fecha_contrato,
    trato: a?.trato ?? '',
    nombre: a?.nombre ?? c.inquilino_nombre,
    nacionalidad: a?.nacionalidad ?? '',
    dni: a?.dni ?? c.inquilino_dni,
    domicilio: a?.domicilio ?? c.inquilino_direccion ?? '',
    movil: a?.movil ?? c.inquilino_telefono ?? '',
    descripcion: d.habitacion?.descripcion ?? '',
    numero: d.habitacion?.numero ?? '',
    inicio: d.inicio ?? c.inicio,
    fin: d.fin ?? c.fin,
    renta: String(d.renta ?? c.renta),
    suministros: c.tipo === 'habitacion' ? String(d.suministros ?? c.suministros ?? 0) : '',
    servicios: d.servicios ?? '',
    incluidos: d.incluidos ?? '',
    fechaReserva: d.fechaReserva ?? '',
    reserva: String(d.reserva ?? c.fianza ?? ''),
    ipc: c.tipo === 'garaje' && d.ipc !== undefined ? String(d.ipc) : '',
    incluirInv: Boolean(typeof d.inventario === 'string' && d.inventario),
    inventario: typeof d.inventario === 'string' ? d.inventario : '',
  }
}

export default function Contrato({ perfil, p, habs, contratos = [], onCambio }: {
  perfil: Perfil; p: Propiedad; habs: Habitacion[]; contratos?: ContratoGuardado[]; onCambio?: () => void
}) {
  const esGaraje = p.tipo === 'garaje'
  const [f, setF] = useState<Form>(() => esGaraje ? {
    ...VACIO, nombre: p.inq_nombre ?? '', dni: p.inq_dni ?? '', domicilio: p.inq_direccion ?? '', movil: p.inq_telefono ?? '',
    renta: p.precio_mensual ? String(p.precio_mensual) : '', ipc: p.ipc ? String(p.ipc) : '',
  } : VACIO)
  const [msg, setMsg] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [tab, setTab] = useState<'datos' | 'inventario' | 'historial'>('datos')
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF(x => ({ ...x, [k]: v }))

  function nuevo() {
    setF(esGaraje ? {
      ...VACIO, nombre: p.inq_nombre ?? '', dni: p.inq_dni ?? '', domicilio: p.inq_direccion ?? '', movil: p.inq_telefono ?? '',
      renta: p.precio_mensual ? String(p.precio_mensual) : '', ipc: p.ipc ? String(p.ipc) : '',
    } : VACIO)
    setEditId(null); setTab('datos'); setMsg('Formulario en blanco para un contrato nuevo. Al descargarlo se añadirá al historial.')
  }

  function elegir(id: string) {
    const h = habs.find(x => x.id === id)
    // Al elegir otra habitación se empieza un contrato nuevo (no se pisa uno guardado).
    setEditId(null)
    if (!h) return set('habId', '')
    setF(x => ({
      ...x, habId: id, nombre: h.inq_nombre, dni: h.inq_dni, domicilio: h.inq_direccion, movil: h.inq_telefono,
      descripcion: h.concepto, numero: h.numero, renta: String(h.renta), suministros: String(h.suministros),
    }))
  }

  const renta = Number(f.renta), sumi = esGaraje ? 0 : Number(f.suministros), reserva = Number(f.reserva), ipc = Number(f.ipc || 0)
  const faltan = [
    !perfil.nombre && 'tu nombre en «Mis datos»', !perfil.dni && 'tu DNI en «Mis datos»',
    !perfil.direccion && 'tu dirección en «Mis datos»', !perfil.telefono && 'tu teléfono en «Mis datos»',
    !perfil.iban && 'tu IBAN en «Mis datos»', !perfil.banco && 'tu banco en «Mis datos»',
    !p.calle && 'la calle de la propiedad', !p.ciudad && 'el municipio de la propiedad',
    !f.fechaContrato && 'la fecha del contrato', !f.trato && 'el tratamiento (Dña./D.)',
    !f.nombre && 'el nombre de la arrendataria', !f.nacionalidad && 'la nacionalidad del DNI', !f.dni && 'el DNI de la arrendataria',
    ...(esGaraje ? [] : [!f.numero && 'el número de habitación']),
    !f.inicio && 'la fecha de inicio', !f.fin && 'la fecha de fin',
    !f.fechaReserva && 'la fecha de la reserva', !(renta > 0) && 'la renta',
  ].filter(Boolean) as string[]

  function datosCasa(): DatosContrato {
    return {
      lugar: p.ciudad, fechaContrato: f.fechaContrato,
      arrendador: { nombre: perfil.nombre, dni: perfil.dni, domicilio: perfil.direccion, movil: perfil.telefono, iban: perfil.iban ?? '', banco: perfil.banco ?? '' },
      arrendataria: { trato: f.trato as 'Dña.' | 'D.', nombre: f.nombre, nacionalidad: f.nacionalidad, dni: f.dni, domicilio: f.domicilio, movil: f.movil },
      vivienda: { calle: p.calle, ciudad: p.ciudad, numHabitaciones: Math.max(habs.length, 1) },
      habitacion: { descripcion: f.descripcion, numero: f.numero }, inicio: f.inicio, fin: f.fin, renta, suministros: sumi,
      servicios: f.servicios, incluidos: f.incluidos, fechaReserva: f.fechaReserva, reserva, inventario: f.incluirInv ? f.inventario : null,
    }
  }

  function datosGaraje(): DatosContratoGaraje {
    return {
      lugar: p.ciudad, fechaContrato: f.fechaContrato,
      arrendador: { nombre: perfil.nombre, dni: perfil.dni, domicilio: perfil.direccion, movil: perfil.telefono, iban: perfil.iban ?? '', banco: perfil.banco ?? '' },
      arrendataria: { trato: f.trato as 'Dña.' | 'D.', nombre: f.nombre, nacionalidad: f.nacionalidad, dni: f.dni, domicilio: f.domicilio, movil: f.movil },
      plaza: { nombre: p.nombre, calle: p.calle, ciudad: p.ciudad },
      inicio: f.inicio, fin: f.fin, renta, ipc, fechaReserva: f.fechaReserva, reserva,
    }
  }

  function pdfDe(c: ContratoGuardado) {
    if (c.tipo === 'garaje') {
      const d = c.datos as DatosContratoGaraje
      generarContratoGaraje(d).save(nombreContratoGaraje(d, p.nombre))
    } else {
      const d = c.datos as DatosContrato
      generarContrato(d).save(nombreContrato(d, p.nombre))
    }
  }

  async function guardarYDescargar() {
    if (faltan.length > 0) return
    const datos: DatosContrato | DatosContratoGaraje = esGaraje ? datosGaraje() : datosCasa()
    const { data: id, error } = await guardarContrato({
      id: editId ?? undefined, propiedad_id: p.id, tipo: esGaraje ? 'garaje' : 'habitacion',
      habitacion_id: esGaraje ? null : (f.habId || null),
      fecha_contrato: f.fechaContrato, inicio: f.inicio, fin: f.fin,
      inquilino_nombre: f.nombre, inquilino_dni: f.dni, inquilino_direccion: f.domicilio, inquilino_telefono: f.movil,
      renta, suministros: sumi, fianza: reserva, datos,
    })
    if (error || !id) { setMsg('No se pudo guardar el contrato en el historial: ' + (error?.message ?? 'error desconocido')); return }
    setEditId(id)
    try {
      if (esGaraje) { const d = datos as DatosContratoGaraje; generarContratoGaraje(d).save(nombreContratoGaraje(d, p.nombre)) }
      else { const d = datos as DatosContrato; generarContrato(d).save(nombreContrato(d, p.nombre)) }
      setMsg('Contrato guardado en el historial y descargado.')
      onCambio?.()
    } catch (e) { setMsg('Contrato guardado, pero falló el PDF: ' + (e as Error).message); onCambio?.() }
  }

  function cargarDe(c: ContratoGuardado) {
    setF(desdeContrato(c)); setEditId(c.id); setTab('datos')
    setMsg('Datos del contrato cargados. Puedes modificarlos y volver a guardarlo.')
  }

  async function borrar(c: ContratoGuardado) {
    if (!confirm(`¿Eliminar del historial el contrato de ${c.inquilino_nombre} (${fechaCorta(c.inicio)} – ${fechaCorta(c.fin)})? El PDF que ya hayas descargado no se borra.`)) return
    const { error } = await eliminarContrato(c.id)
    if (error) setMsg(error.message)
    else { if (editId === c.id) setEditId(null); setMsg('Contrato eliminado del historial.'); onCambio?.() }
  }

  const T = (k: keyof Form, l: string, tipo = 'text', ph = '') => (
    <div><label htmlFor={k}>{l}</label><input id={k} type={tipo} step="0.01" placeholder={ph} value={String(f[k])} onChange={e => set(k, e.target.value as never)} /></div>)

  return (
    <div>
      <nav>
        <button className={tab === 'datos' ? 'on' : ''} onClick={() => setTab('datos')}>Datos</button>
        {!esGaraje && <button className={tab === 'inventario' ? 'on' : ''} onClick={() => setTab('inventario')}>Inventario</button>}
        <button className={tab === 'historial' ? 'on' : ''} onClick={() => setTab('historial')}>Contratos guardados{contratos.length ? ` (${contratos.length})` : ''}</button>
      </nav>
      {tab === 'datos' && <>
        <div className="card"><h2>Contrato de arrendamiento · {p.nombre}</h2>
          <p className="mu">{esGaraje
            ? 'Los datos del inquilino se rellenan solos desde la ficha de la plaza (puedes cambiarlos aquí). El contrato se guarda en el historial al descargarlo.'
            : 'Elige una habitación para rellenar los datos del inquilino y revisa lo demás. Los campos son los subrayados en tu modelo. El contrato se guarda en el historial al descargarlo.'}</p>
          {!esGaraje && <>
            <label htmlFor="hab">Habitación (opcional: rellena los datos)</label>
            <select id="hab" value={f.habId} onChange={e => elegir(e.target.value)}><option value="">Rellenar a mano…</option>
              {habs.map(h => <option key={h.id} value={h.id}>Hab. {h.numero} · {h.inq_nombre}</option>)}</select>
          </>}
          {T('fechaContrato', 'Fecha del contrato', 'date')}
          {editId && <p className="mu">Estás editando un contrato guardado. Al descargarlo se actualiza en el historial. Para guardar otro distinto sin tocarlo, pulsa «Nuevo contrato».</p>}
        </div>
        <div className="card"><h2>Arrendataria</h2>
          <label htmlFor="trato">Tratamiento</label><select id="trato" value={f.trato} onChange={e => set('trato', e.target.value as Form['trato'])}>
            <option value="">Elige…</option><option value="Dña.">Dña.</option><option value="D.">D.</option></select>
          {T('nombre', 'Nombre completo')}{T('nacionalidad', 'Nacionalidad del DNI', 'text', 'Ej.: española')}{T('dni', 'DNI / documento')}{T('domicilio', 'Domicilio a efecto de notificaciones')}{T('movil', 'Móvil')}</div>
        {esGaraje
          ? <div className="card"><h2>Plaza de garaje y duración</h2>
            <p className="mu"><b>{p.nombre}</b> · {[p.calle, [p.codigo_postal, p.ciudad].filter(Boolean).join(' '), p.provincia].filter(Boolean).join(' · ') || 'Sin dirección'}</p>
            <div className="row">{T('inicio', 'Inicio', 'date')}{T('fin', 'Fin', 'date')}</div></div>
          : <div className="card"><h2>Habitación y duración</h2>
            {T('descripcion', 'Descripción de la habitación')}{T('numero', 'Nº de habitación')}
            <div className="row">{T('inicio', 'Inicio', 'date')}{T('fin', 'Fin', 'date')}</div></div>}
        <div className="card"><h2>Precio, servicios y fianza</h2>
          {esGaraje
            ? <div className="row">{T('renta', 'Precio mensual (€)', 'number')}{T('ipc', 'IPC aplicado (%)', 'number')}</div>
            : <>
              <div className="row">{T('renta', 'Renta mensual (€)', 'number')}{T('suministros', 'Suministros mensuales (€)', 'number')}</div>
              {T('servicios', 'Servicios independientes de la renta', 'text', 'Ej.: electricidad, gas e internet')}
              {T('incluidos', 'Gastos incluidos en la renta (vacío para omitir)', 'text', 'Ej.: agua y comunidad')}
            </>}
          <div className="row">{T('fechaReserva', 'Fecha de la reserva', 'date')}{T('reserva', 'Importe reserva / fianza (€)', 'number')}</div>
          {renta > 0 && <p className="mu">{esGaraje
            ? `Renta: ${eurC(renta)} € (${letras(renta)})${ipc > 0 ? ` · IPC ${ipc.toFixed(2).replace('.', ',')} % aplicado` : ''}`
            : `Renta: ${eurC(renta)} € (${letras(renta)}) · Primer pago: ${eurC(renta + sumi)} € (${letras(renta + sumi)})`}</p>}</div>
      </>}
      {tab === 'inventario' && !esGaraje && <div className="card"><h2>Inventario</h2>
        <label className="chk"><input type="checkbox" checked={f.incluirInv} onChange={e => set('incluirInv', e.target.checked)} />Incluir inventario en una página aparte</label>
        {f.incluirInv && <><p className="mu">Escribe el inventario de esta habitación. Las líneas que empiezan por «# » salen en negrita.</p>
          <textarea rows={12} value={f.inventario} placeholder="Ej.: cama, colchón, armario, mesa y silla…" onChange={e => set('inventario', e.target.value)} /></>}</div>}
      {tab === 'historial' && <div className="card"><h2>Contratos guardados</h2>
        {contratos.length === 0 && <p className="mu">Aún no hay contratos guardados. Al descargar un contrato se guarda aquí una copia con los datos de ese inquilino y esa renta, aunque después cambie el inquilino.</p>}
        {contratos.map(c => <div className="item" key={c.id}>
          <span><b>{c.inquilino_nombre}</b> · {c.tipo === 'garaje' ? 'Plaza de garaje' : 'Habitación'}<br />
            <span className="mu">DNI {c.inquilino_dni || '—'} · contrato {fechaCorta(c.fecha_contrato)} · del {fechaCorta(c.inicio)} al {fechaCorta(c.fin)} · {eurC(Number(c.renta))} €{Number(c.suministros) > 0 ? ` + ${eurC(Number(c.suministros))} €` : ''}</span></span>
          <span><button onClick={() => pdfDe(c)}>PDF</button> <button onClick={() => cargarDe(c)}>Cargar</button> <button onClick={() => void borrar(c)}>Eliminar</button></span>
        </div>)}
      </div>}
      <div className="card">
        {tab !== 'historial' && <>
          {faltan.length > 0 && <p className="err">Falta: {faltan.join(', ')}.</p>}
          <p className="mu">{msg}</p>
          <button className="p" disabled={faltan.length > 0} onClick={() => void guardarYDescargar()}>
            {editId ? 'Actualizar contrato guardado y descargar PDF' : 'Descargar contrato PDF'}
          </button>{' '}
          {editId && <button onClick={nuevo}>Nuevo contrato</button>}
          <p className="mu">Al descargarlo se guarda también en «Contratos guardados» (con el inquilino y la renta de ese momento, aunque después cambie el inquilino).</p>
        </>}
        {tab === 'historial' && <p className="mu">{msg}</p>}
      </div>
    </div>
  )
}
