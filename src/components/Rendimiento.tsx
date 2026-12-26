import { useState } from 'react'
import { calcularRendimiento } from '../lib/rendimiento'
import { eliminarGasto, guardarGasto } from '../lib/datos'
import {
  NOMBRE_GASTO, TIPOS_GASTO,
  type FacturaSuministro, type Gasto, type Propiedad, type Recibo, type ReciboGaraje, type TipoGasto,
} from '../types'

const eur = (n: number) => Number(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const fechaCorta = (f?: string | null) => (f ? f.split('-').reverse().join('/') : '—')

type FormGasto = { id: string | null; tipo: TipoGasto; concepto: string; importe: string; fecha: string; nota: string }
const VACIO = (): FormGasto => ({ id: null, tipo: 'ibi', concepto: '', importe: '', fecha: hoy(), nota: '' })

export default function Rendimiento({ p, recs, recsGaraje, facturas, gastos, onCambio }: {
  p: Propiedad; recs: Recibo[]; recsGaraje: ReciboGaraje[]; facturas: FacturaSuministro[]; gastos: Gasto[]; onCambio: () => void
}) {
  const ahora = new Date()
  const [anio, setAnio] = useState(ahora.getFullYear())
  const [f, setF] = useState<FormGasto>(VACIO)
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const set = <K extends keyof FormGasto>(k: K, v: FormGasto[K]) => setF(x => ({ ...x, [k]: v }))

  const r = calcularRendimiento(p, recs, recsGaraje, facturas, gastos, anio)
  const delAnio = gastos.filter(g => g.anio === anio)

  async function guardar() {
    if (!f.fecha || f.importe.trim() === '' || busy) return
    setBusy(true); setMsg('')
    const { error } = await guardarGasto({
      id: f.id ?? undefined, propiedad_id: p.id, tipo: f.tipo, concepto: f.concepto, importe: Number(f.importe),
      fecha: f.fecha, nota: f.nota,
    })
    if (error) setMsg('No se pudo guardar el gasto: ' + error.message)
    else {
      setMsg(f.id ? 'Gasto actualizado.' : 'Gasto añadido.')
      setF(VACIO())
      onCambio()
    }
    setBusy(false)
  }

  function editar(g: Gasto) {
    setF({ id: g.id, tipo: g.tipo, concepto: g.concepto ?? '', importe: String(g.importe), fecha: g.fecha, nota: g.nota ?? '' })
    setMsg('Editando el gasto «' + (g.concepto || NOMBRE_GASTO[g.tipo]) + '».')
  }

  async function borrar(g: Gasto) {
    if (!confirm(`¿Eliminar el gasto «${g.concepto || NOMBRE_GASTO[g.tipo]}» de ${eur(Number(g.importe))}?`)) return
    const { error } = await eliminarGasto(g.id)
    if (error) setMsg(error.message)
    else { setMsg('Gasto eliminado.'); if (f.id === g.id) setF(VACIO()); onCambio() }
  }

  return (
    <div>
      <div className="card">
        <div className="bar"><h2>Rendimiento · {anio}</h2>
          <span><button onClick={() => setAnio(anio - 1)} aria-label="Año anterior">←</button>{' '}
            <button onClick={() => setAnio(ahora.getFullYear())}>Este año</button>{' '}
            <button onClick={() => setAnio(anio + 1)} aria-label="Año siguiente">→</button></span></div>
        <p className="mu">Ingresos del año menos gastos: IBI, cuotas de comunidad (también las extraordinarias), reparaciones, máquinas o útiles nuevos, seguros, etc.</p>
        <div className="tarjetas">
          <div className="tarjeta"><span className="mu">Ingresos por alquiler</span><b>{eur(r.ingresosAlquiler)}</b></div>
          {r.ingresosSuministros > 0 && <div className="tarjeta"><span className="mu">Ingresos por suministros</span><b>{eur(r.ingresosSuministros)}</b></div>}
          <div className="tarjeta"><span className="mu">Total ingresos</span><b>{eur(r.totalIngresos)}</b></div>
          <div className="tarjeta"><span className="mu">Total gastos</span><b>{eur(r.totalGastos)}</b></div>
          <div className={`tarjeta resultado ${r.resultado < 0 ? 'neg' : 'pos'}`}><span className="mu">Resultado (ingresos − gastos)</span><b>{eur(r.resultado)}</b></div>
        </div>
        <div className="tabla-scroll">
          <table className="pagos">
            <thead><tr><th scope="col">Gastos por concepto</th>{TIPOS_GASTO.map(t => <th key={t} scope="col">{NOMBRE_GASTO[t]}</th>)}<th scope="col">Total</th></tr></thead>
            <tbody><tr>
              <th scope="row">Año {anio}</th>
              {TIPOS_GASTO.map(t => <td key={t}>{r.gastosPorTipo[t] ? eur(r.gastosPorTipo[t]) : '—'}</td>)}
              <td><b>{eur(r.totalGastos)}</b></td>
            </tr></tbody>
          </table>
        </div>
        <p className="mu">{p.tipo === 'garaje'
          ? 'Ingresos: cantidades ingresadas de los recibos de la plaza emitidos en el año.'
          : p.reparto_suministros === 'unico'
            ? 'Ingresos: recibos de alquiler emitidos en el año más las facturas de suministros y comunidad marcadas como pagadas por el inquilino.'
            : 'Ingresos: recibos de alquiler emitidos en el año (renta y suministros).'}</p>
      </div>

      <div className="card">
        <div className="bar"><h2>Gastos de {anio}</h2><span className="mu">{delAnio.length} {delAnio.length === 1 ? 'gasto' : 'gastos'}</span></div>
        {delAnio.length === 0 && <p className="mu">Aún no has apuntado gastos de este año.</p>}
        {delAnio.map(g => <div className="item" key={g.id}>
          <span><b>{g.concepto || NOMBRE_GASTO[g.tipo]}</b> · {eur(Number(g.importe))}<br />
            <span className="mu">{NOMBRE_GASTO[g.tipo]} · {fechaCorta(g.fecha)}{g.nota ? ` · ${g.nota}` : ''}</span></span>
          <span><button onClick={() => editar(g)}>Editar</button> <button onClick={() => void borrar(g)}>Eliminar</button></span>
        </div>)}
      </div>

      <div className="card">
        <h2>{f.id ? 'Editar gasto' : 'Apuntar un gasto'}</h2>
        <div className="row">
          <div><label htmlFor="gt">Concepto del gasto</label>
            <select id="gt" value={f.tipo} onChange={e => set('tipo', e.target.value as TipoGasto)}>
              {TIPOS_GASTO.map(t => <option key={t} value={t}>{NOMBRE_GASTO[t]}</option>)}
            </select></div>
          <div><label htmlFor="gf">Fecha</label><input id="gf" type="date" value={f.fecha} onChange={e => set('fecha', e.target.value)} /></div>
        </div>
        <div className="row">
          <div><label htmlFor="gc">Descripción (opcional)</label><input id="gc" value={f.concepto} placeholder={NOMBRE_GASTO[f.tipo]} onChange={e => set('concepto', e.target.value)} /></div>
          <div><label htmlFor="gi">Importe (€)</label><input id="gi" type="number" min="0" step="0.01" value={f.importe} onChange={e => set('importe', e.target.value)} /></div>
        </div>
        <label htmlFor="gn">Nota (opcional)</label>
        <input id="gn" value={f.nota} placeholder="Ej.: derrama del portal, cambio de caldera…" onChange={e => set('nota', e.target.value)} />
        <p className="mu">{msg}</p>
        <button className="p" disabled={!f.fecha || f.importe.trim() === '' || busy} onClick={() => void guardar()}>{f.id ? 'Guardar cambios' : 'Añadir gasto'}</button>{' '}
        {f.id && <button onClick={() => { setF(VACIO()); setMsg('') }}>Cancelar</button>}
      </div>
    </div>
  )
}
