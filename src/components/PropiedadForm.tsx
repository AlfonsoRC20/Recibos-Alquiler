import { useState } from 'react'
import { actualizarPropiedad, crearPropiedad, eliminarPropiedad } from '../lib/datos'
import type { Propiedad, RepartoSuministros } from '../types'

type Form = {
  tipo: Propiedad['tipo'] | ''; nombre: string; calle: string; codigo_postal: string; ciudad: string; provincia: string
  reparto_suministros: RepartoSuministros
  inq_nombre: string; inq_dni: string; inq_direccion: string; inq_telefono: string
  precio_mensual: string; ipc: string; deuda_inicial: string
  gestiona_comunidad: boolean
}
const VACIA: Form = {
  tipo: '', nombre: '', calle: '', codigo_postal: '', ciudad: '', provincia: '',
  reparto_suministros: 'habitaciones', inq_nombre: '', inq_dni: '', inq_direccion: '', inq_telefono: '',
  precio_mensual: '', ipc: '', deuda_inicial: '', gestiona_comunidad: false,
}
const numATexto = (n?: number) => (n === undefined || n === null || n === 0 ? '' : String(n))

export default function PropiedadForm({ inicial, onGuardada, onCancelar, onEliminada }:
  { inicial?: Propiedad; onGuardada: (id: string, tipo?: Propiedad['tipo']) => void; onCancelar?: () => void; onEliminada?: () => void }) {
  const [f, setF] = useState<Form>(() => inicial ? {
    tipo: inicial.tipo, nombre: inicial.nombre, calle: inicial.calle, codigo_postal: inicial.codigo_postal,
    ciudad: inicial.ciudad, provincia: inicial.provincia,
    reparto_suministros: inicial.reparto_suministros === 'unico' ? 'unico' : 'habitaciones',
    inq_nombre: inicial.inq_nombre ?? '', inq_dni: inicial.inq_dni ?? '', inq_direccion: inicial.inq_direccion ?? '',
    inq_telefono: inicial.inq_telefono ?? '',
    precio_mensual: numATexto(inicial.precio_mensual), ipc: numATexto(inicial.ipc), deuda_inicial: numATexto(inicial.deuda_inicial),
    gestiona_comunidad: inicial.tipo === 'garaje' ? inicial.gestiona_comunidad !== false : Boolean(inicial.gestiona_comunidad),
  } : { ...VACIA })
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF(x => ({ ...x, [k]: v }))
  const n = (v: string) => (v.trim() === '' ? 0 : Number(v))
  const numerosMal = !Number.isFinite(n(f.precio_mensual)) || !Number.isFinite(n(f.ipc)) || !Number.isFinite(n(f.deuda_inicial))
    || n(f.precio_mensual) < 0 || n(f.ipc) < 0 || n(f.deuda_inicial) < 0

  async function guardar() {
    if (!f.tipo) return setMsg('Elige si es una casa o un garaje.')
    if (numerosMal) return setMsg('Los importes de la plaza no son válidos.')
    setBusy(true); setMsg('')
    if (inicial) {
      const cambios: Parameters<typeof actualizarPropiedad>[1] = {
        nombre: f.nombre, calle: f.calle, codigo_postal: f.codigo_postal, ciudad: f.ciudad, provincia: f.provincia,
      }
      if (inicial.tipo === 'casa') cambios.reparto_suministros = f.reparto_suministros
      else {
        cambios.gestiona_comunidad = f.gestiona_comunidad
        cambios.inq_nombre = f.inq_nombre; cambios.inq_dni = f.inq_dni; cambios.inq_direccion = f.inq_direccion; cambios.inq_telefono = f.inq_telefono
        cambios.precio_mensual = n(f.precio_mensual); cambios.ipc = n(f.ipc); cambios.deuda_inicial = n(f.deuda_inicial)
      }
      const { error } = await actualizarPropiedad(inicial.id, cambios)
      if (error) setMsg(error.message); else onGuardada(inicial.id, inicial.tipo)
    } else {
      const { data: id, error } = await crearPropiedad({
        tipo: f.tipo as Propiedad['tipo'], nombre: f.nombre, calle: f.calle,
        codigo_postal: f.codigo_postal, ciudad: f.ciudad, provincia: f.provincia,
        ...(f.tipo === 'garaje' ? {
          gestiona_comunidad: f.gestiona_comunidad, inq_nombre: f.inq_nombre, inq_dni: f.inq_dni,
          inq_direccion: f.inq_direccion, inq_telefono: f.inq_telefono,
          precio_mensual: n(f.precio_mensual), ipc: n(f.ipc), deuda_inicial: n(f.deuda_inicial),
        } : { reparto_suministros: f.reparto_suministros }),
      })
      if (error || !id) setMsg(error?.message ?? 'No se pudo crear la propiedad.'); else onGuardada(id, f.tipo as Propiedad['tipo'])
    }
    setBusy(false)
  }

  async function eliminar() {
    if (!inicial || busy) return
    const esGaraje = inicial.tipo === 'garaje'
    const detalle = esGaraje
      ? 'Se borrarán también sus recibos, contratos, facturas de comunidad y gastos.'
      : 'Se borrarán también sus habitaciones, recibos, pagos, suministros, contratos y gastos.'
    if (!confirm(`¿Eliminar ${esGaraje ? 'la plaza de garaje' : 'la casa'} «${inicial.nombre}»? ${detalle} Esta acción no se puede deshacer.`)) return
    setBusy(true); setMsg('')
    // Se borran también sus habitaciones, recibos, pagos, facturas, contratos y gastos.
    const { error } = await eliminarPropiedad(inicial.id)
    if (error) setMsg('No se pudo eliminar la propiedad: ' + error.message)
    else onEliminada?.()
    setBusy(false)
  }

  const seccionGaraje = f.tipo === 'garaje'

  return (
    <div className="card"><h2>{inicial ? 'Editar propiedad' : 'Nueva propiedad'}</h2>
      <label htmlFor="pt">Tipo</label>
      <select id="pt" value={f.tipo} disabled={!!inicial} onChange={e => set('tipo', e.target.value as Form['tipo'])}>
        <option value="">Elige…</option><option value="casa">Casa / vivienda</option><option value="garaje">Plaza de garaje</option></select>
      <label htmlFor="pn">Nombre (para reconocerla)</label><input id="pn" value={f.nombre} placeholder="Ej.: Vivienda centro" onChange={e => set('nombre', e.target.value)} />
      <label htmlFor="pc">Calle y número</label>
      <input id="pc" value={f.calle} placeholder="Ej.: Calle prueba prueba nº 1" onChange={e => set('calle', e.target.value)} />
      <div className="row"><div><label htmlFor="pp">Código postal</label><input id="pp" value={f.codigo_postal} placeholder="Ej.: 00000" onChange={e => set('codigo_postal', e.target.value)} /></div>
        <div><label htmlFor="pi">Municipio</label><input id="pi" value={f.ciudad} placeholder="Ej.: Municipio" onChange={e => set('ciudad', e.target.value)} /></div></div>
      <label htmlFor="pv">Provincia</label><input id="pv" value={f.provincia} placeholder="Ej.: Provincia" onChange={e => set('provincia', e.target.value)} />

      {seccionGaraje && <>
        <h3>Inquilino/a de la plaza</h3>
        <p className="mu">Estos datos salen en el contrato, en el recibo, en la tabla de pagos y en el listado. No hace falta matrícula.</p>
        <div className="row">
          <div><label htmlFor="gn">Nombre del inquilino/a</label><input id="gn" value={f.inq_nombre} onChange={e => set('inq_nombre', e.target.value)} /></div>
          <div><label htmlFor="gd">DNI / NIE</label><input id="gd" value={f.inq_dni} onChange={e => set('inq_dni', e.target.value)} /></div>
        </div>
        <div className="row">
          <div><label htmlFor="gdr">Dirección del inquilino/a</label><input id="gdr" value={f.inq_direccion} onChange={e => set('inq_direccion', e.target.value)} /></div>
          <div><label htmlFor="gt">Teléfono</label><input id="gt" value={f.inq_telefono} onChange={e => set('inq_telefono', e.target.value)} /></div>
        </div>
        <h3>Alquiler de la plaza</h3>
        <div className="row">
          <div><label htmlFor="gp">Precio mensual (€)</label><input id="gp" type="number" min="0" step="0.01" value={f.precio_mensual} onChange={e => set('precio_mensual', e.target.value)} /></div>
          <div><label htmlFor="gi">IPC aplicado (%)</label><input id="gi" type="number" min="0" step="0.01" value={f.ipc} onChange={e => set('ipc', e.target.value)} /></div>
        </div>
        <label htmlFor="gde">Deuda que venía de antes (€, opcional)</label>
        <input id="gde" type="number" min="0" step="0.01" value={f.deuda_inicial} placeholder="Normalmente 0" onChange={e => set('deuda_inicial', e.target.value)} />
        <label className="chk"><input type="checkbox" checked={f.gestiona_comunidad} onChange={e => set('gestiona_comunidad', e.target.checked)} />Esta plaza tiene gastos de comunidad</label>
      </>}

      {f.tipo === 'casa' && <>
        <h3>Suministros</h3>
        <p className="mu">Los suministros que gestionas (agua, luz, gas, internet, comunidad) se marcan en «Pagos y suministros → Configuración».</p>
        <label htmlFor="rep">¿Cómo se cobran los suministros?</label>
        <select id="rep" value={f.reparto_suministros} onChange={e => set('reparto_suministros', e.target.value as RepartoSuministros)}>
          <option value="habitaciones">Se reparten entre las habitaciones (parte fija en cada recibo)</option>
          <option value="unico">Hay un solo inquilino que paga los suministros (no se reparte)</option>
        </select>
      </>}

      <p className="err">{msg}</p>
      <button className="p" disabled={busy || !f.nombre.trim() || !f.tipo} onClick={guardar}>{inicial ? 'Guardar' : 'Crear propiedad'}</button>{' '}
      {onCancelar && <button disabled={busy} onClick={onCancelar}>Cancelar</button>}{' '}
      {inicial && <button disabled={busy} onClick={eliminar}>Eliminar propiedad</button>}
    </div>
  )
}
