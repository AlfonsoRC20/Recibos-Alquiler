import { useState } from 'react'
import {
  estadoFactura, fechaCargoFactura, generarResumenSuministros, importeRepercutido, resumenMensual,
} from '../lib/pdfSuministros'
import {
  actualizarFactura, actualizarPropiedad, eliminarFactura, guardarFactura as guardarFacturaDb,
} from '../lib/datos'
import {
  MESES, NOMBRE_SUMINISTRO, TIPOS_SUMINISTRO,
  type FacturaSuministro, type Habitacion, type Perfil, type Propiedad, type RepartoSuministros, type TipoSuministro,
} from '../types'

type K = 'gestiona_agua' | 'gestiona_luz' | 'gestiona_gas' | 'gestiona_internet' | 'gestiona_comunidad'
const OPC: [K, string][] = [
  ['gestiona_agua', 'Agua'], ['gestiona_luz', 'Luz'], ['gestiona_gas', 'Gas'],
  ['gestiona_internet', 'Internet'], ['gestiona_comunidad', 'Comunidad'],
]
const CAMPO: Record<TipoSuministro, K> = {
  agua: 'gestiona_agua', luz: 'gestiona_luz', gas: 'gestiona_gas', internet: 'gestiona_internet', comunidad: 'gestiona_comunidad',
}
const TIPOS: TipoSuministro[] = TIPOS_SUMINISTRO

const eur = (n: number) => n.toFixed(2).replace('.', ',') + ' €'
const redondo = (n: number) => Math.round(n * 100) / 100
const fechaCorta = (f?: string | null) => (f ? f.split('-').reverse().join('/') : '—')
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export default function Alg({ perfil, p, habs, facturas = [], onGuardado, soloComunidad = false }:
  { perfil: Perfil; p: Propiedad; habs: Habitacion[]; facturas?: FacturaSuministro[]; onGuardado: () => void; soloComunidad?: boolean }) {
  const ahora = new Date()
  const [cfg, setCfg] = useState<Record<K, boolean>>({
    gestiona_agua: Boolean(p.gestiona_agua), gestiona_luz: Boolean(p.gestiona_luz), gestiona_gas: Boolean(p.gestiona_gas),
    gestiona_internet: Boolean(p.gestiona_internet), gestiona_comunidad: soloComunidad ? p.gestiona_comunidad !== false : Boolean(p.gestiona_comunidad),
  })
  const [msg, setMsg] = useState('')
  const [tab, setTab] = useState<'facturas' | 'resumen' | 'config'>('facturas')
  const [anio, setAnio] = useState(ahora.getFullYear())
  const [mes, setMes] = useState(ahora.getMonth())
  const [tipo, setTipo] = useState<TipoSuministro>(soloComunidad ? 'comunidad' : 'agua')
  const [importe, setImporte] = useState<number | ''>('')
  const [proveedor, setProveedor] = useState('')
  const [cargo, setCargo] = useState(''), [notif, setNotif] = useState(''), [pago, setPago] = useState('')
  const [importeCobrado, setImporteCobrado] = useState<number | ''>('')
  const [nota, setNota] = useState(''), [busy, setBusy] = useState(false)

  // En los garajes (y en la sección Comunidad) solo hay un inquilino pagador: se repercute cada factura.
  const reparto: RepartoSuministros = p.tipo === 'garaje' || soloComunidad || p.reparto_suministros === 'unico' ? 'unico' : 'habitaciones'
  const opciones = soloComunidad ? OPC.filter(([k]) => k === 'gestiona_comunidad') : OPC
  const tipos = (soloComunidad ? (['comunidad'] as TipoSuministro[]) : TIPOS).filter(t => cfg[CAMPO[t]])
  const tipoActivo = (tipos.includes(tipo) ? tipo : tipos[0]) as TipoSuministro | undefined
  const delAnio = facturas.filter(f => f.anio === anio)
  const delMes = delAnio.filter(f => f.mes === mes)

  async function guardarCfg() {
    const cambios = soloComunidad ? { gestiona_comunidad: cfg.gestiona_comunidad } : cfg
    const { error } = await actualizarPropiedad(p.id, cambios)
    if (error) setMsg(error.message); else { setMsg('Configuración guardada.'); onGuardado() }
  }

  function limpiar() {
    setImporte(''); setProveedor(''); setCargo(''); setNotif(''); setPago(''); setImporteCobrado(''); setNota('')
  }

  function editar(f: FacturaSuministro) {
    setMes(f.mes); setAnio(f.anio); setTipo(f.tipo); setImporte(Number(f.importe)); setProveedor(f.proveedor || '')
    setCargo(fechaCargoFactura(f) ?? ''); setNotif(f.fecha_notificacion ?? ''); setPago(f.fecha_pago ?? '')
    setImporteCobrado(f.importe_cobrado ?? ''); setNota(f.nota ?? '')
    setMsg('Editando la factura de ' + NOMBRE_SUMINISTRO[f.tipo].toLowerCase() + ' de ' + MESES[f.mes] + ' ' + f.anio + '.')
  }

  async function guardarFactura() {
    if (!tipoActivo || importe === '' || busy) return
    setBusy(true); setMsg('')
    const { error } = await guardarFacturaDb({
      propiedad_id: p.id, tipo: tipoActivo, anio, mes, importe: Number(importe), proveedor: proveedor.trim(),
      fecha_cargo: cargo || null, fecha_notificacion: notif || null, fecha_pago: pago || null,
      importe_cobrado: reparto === 'unico' && importeCobrado !== '' ? Number(importeCobrado) : null, nota: nota.trim(),
    })
    if (error) setMsg('No se pudo guardar la factura: ' + error.message)
    else {
      setMsg(`Factura de ${NOMBRE_SUMINISTRO[tipoActivo].toLowerCase()} de ${MESES[mes]} ${anio} guardada. ${pago ? 'Marcada como pagada por el inquilino.' : 'Queda como «Debe» hasta que el inquilino pague.'}`)
      limpiar(); onGuardado()
    }
    setBusy(false)
  }

  async function borrar(f: FacturaSuministro) {
    if (!f.id || !confirm(`¿Eliminar la factura de ${NOMBRE_SUMINISTRO[f.tipo].toLowerCase()} de ${MESES[f.mes]} ${f.anio}?`)) return
    const { error } = await eliminarFactura(f.id)
    if (error) setMsg(error.message); else { setMsg('Factura eliminada.'); onGuardado() }
  }

  async function marcarPagado(f: FacturaSuministro) {
    if (!f.id) return
    const { error } = await actualizarFactura(f.id, { fecha_pago: hoy() })
    if (error) setMsg(error.message); else { setMsg(`${NOMBRE_SUMINISTRO[f.tipo]} de ${MESES[f.mes]} marcado como pagado por el inquilino.`); onGuardado() }
  }

  async function deshacerPago(f: FacturaSuministro) {
    if (!f.id) return
    const { error } = await actualizarFactura(f.id, { fecha_pago: null })
    if (error) setMsg(error.message); else { setMsg(`${NOMBRE_SUMINISTRO[f.tipo]} de ${MESES[f.mes]} vuelve a estar como «Debe».`); onGuardado() }
  }

  function descargar() {
    if (delMes.length === 0) return
    try { generarResumenSuministros(perfil, p, habs, delMes, tipos, anio, mes); setMsg('Resumen descargado.') }
    catch (e) { setMsg('No se pudo generar el PDF: ' + (e as Error).message) }
  }

  const activo = delMes.find(f => f.tipo === tipoActivo)
  const resumenAnual = MESES.map((_, i) => resumenMensual(delAnio.filter(f => f.mes === i), habs, reparto))
  const totalFactAnio = redondo(delAnio.reduce((s, f) => s + Number(f.importe), 0))
  const totalCobAnio = redondo(resumenAnual.reduce((s, r) => s + r.totalCobrado, 0))
  const totalRecAnio = redondo(resumenAnual.reduce((s, r) => s + r.totalRecibido, 0))
  const difAnio = redondo(totalRecAnio - totalFactAnio)
  const nombreSeccion = soloComunidad ? 'Comunidad' : 'Agua, luz, gas, internet y comunidad'

  return (
    <div>
      <nav>
        <button className={tab === 'facturas' ? 'on' : ''} onClick={() => setTab('facturas')}>Facturas</button>
        <button className={tab === 'resumen' ? 'on' : ''} onClick={() => setTab('resumen')}>Resumen mensual</button>
        <button className={tab === 'config' ? 'on' : ''} onClick={() => setTab('config')}>Configuración</button>
      </nav>
      <p className="mu">{msg}</p>

      {tab === 'resumen' && <div className="card">
        <div className="bar"><h2>Resumen de {anio}</h2>
          <span><button onClick={() => setAnio(anio - 1)} aria-label="Año anterior">←</button>{' '}
            <button onClick={() => setAnio(ahora.getFullYear())}>Este año</button>{' '}
            <button onClick={() => setAnio(anio + 1)} aria-label="Año siguiente">→</button></span></div>
        <p className="mu">Año <b>{anio}</b>. Pulsa un mes para ver o añadir sus facturas. {reparto === 'unico'
          ? 'En esta vivienda hay un único inquilino pagador: se repercute el importe de cada factura y se da por recibido cuando tiene fecha de pago.'
          : 'En esta vivienda los suministros se reparten por habitaciones: lo cobrado es la suma de la parte fija de cada habitación.'}</p>
        {tipos.length === 0
          ? <p className="err">Marca al menos un suministro en «Configuración» y pulsa «Guardar».</p>
          : <div className="tabla-scroll">
            <table className="pagos">
              <thead><tr><th scope="col">Mes</th>
                {tipos.map(t => <th key={t} scope="col">{NOMBRE_SUMINISTRO[t]}</th>)}
                <th scope="col">Facturas (pagado)</th><th scope="col">Cobrado</th><th scope="col">Recibido</th><th scope="col">Diferencia</th></tr></thead>
              <tbody>{MESES.map((m, i) => {
                const fs = delAnio.filter(f => f.mes === i)
                const r = resumenMensual(fs, habs, reparto)
                return <tr key={m} className={mes === i ? 'sel' : ''} onClick={() => setMes(i)}>
                  <th scope="row">{m}</th>
                  {tipos.map(t => {
                    const f = fs.find(x => x.tipo === t)
                    return <td key={t}>{f ? <>{eur(Number(f.importe))}<br /><span className={estadoFactura(f) === 'Pagado' ? 'ok' : 'err'}>{estadoFactura(f)}</span></> : '—'}</td>
                  })}
                  <td>{r.totalFacturas ? eur(r.totalFacturas) : '—'}</td>
                  <td>{eur(r.totalCobrado)}</td>
                  <td>{eur(r.totalRecibido)}</td>
                  <td className={r.diferencia < 0 ? 'err' : r.diferencia > 0 ? 'ok' : ''}>{r.diferencia > 0 ? '+' : ''}{eur(r.diferencia)}</td>
                </tr>
              })}</tbody>
              <tfoot><tr><th scope="row">Total {anio}</th>
                {tipos.map(t => <td key={t}>{eur(redondo(delAnio.filter(f => f.tipo === t).reduce((s, f) => s + Number(f.importe), 0)))}</td>)}
                <td>{eur(totalFactAnio)}</td>
                <td>{eur(totalCobAnio)}</td>
                <td>{eur(totalRecAnio)}</td>
                <td className={difAnio < 0 ? 'err' : difAnio > 0 ? 'ok' : ''}>{difAnio > 0 ? '+' : ''}{eur(difAnio)}</td>
              </tr></tfoot>
            </table>
          </div>}
        <p className="mu">«Facturas (pagado)» es lo que pagas tú a las compañías. «Cobrado» es lo que se repercute a los inquilinos y «Recibido» lo que ya te han ingresado. La diferencia es <b>recibido − pagado</b>: si es negativa, pagas más de lo que recibes.</p>
        <p className="mu">Mes para el PDF: <b>{MESES[mes]} {anio}</b>.</p>
        <button disabled={delMes.length === 0} onClick={descargar}>Descargar resumen PDF</button>
        <p className="mu">El PDF compara las facturas reales del mes con lo que se cobra a los inquilinos.</p>
      </div>}

      {tab === 'facturas' && <div className="card"><h2>{MESES[mes]} {anio} · facturas y recibo</h2>
        <p className="mu">Registra cada factura con su fecha de cargo en tu cuenta, la notificación al inquilino y la fecha en que te paga. Mientras no haya fecha de pago, figura como «Debe». Pulsa «Editar» para corregirla.</p>
        {delMes.length === 0 && <p className="mu">Este mes todavía no tiene facturas registradas.</p>}
        {delMes.map(f => {
          const estado = estadoFactura(f)
          return <div className="item" key={f.id}>
            <span><b>{NOMBRE_SUMINISTRO[f.tipo]}</b> · {f.proveedor || 'Sin proveedor'} · {eur(Number(f.importe))}
              {reparto === 'unico' && f.importe_cobrado !== null && f.importe_cobrado !== undefined && Number(f.importe_cobrado) !== Number(f.importe) && <> · a cobrar {eur(Number(f.importe_cobrado))}</>}
              {' '}<span className={estado === 'Pagado' ? 'ok' : 'err'}><b>{estado}</b></span><br />
              <span className="mu">Cargo {fechaCorta(fechaCargoFactura(f))} · notificada {fechaCorta(f.fecha_notificacion)} · pago del inquilino {fechaCorta(f.fecha_pago)}{f.nota ? ` · ${f.nota}` : ''}</span></span>
            <span><button onClick={() => editar(f)}>Editar</button>{' '}
              {estado === 'Pagado'
                ? <button onClick={() => void deshacerPago(f)}>Deshacer pago</button>
                : <button onClick={() => void marcarPagado(f)}>Marcar pagado</button>}{' '}
              <button onClick={() => void borrar(f)}>Eliminar</button></span>
          </div>
        })}
        <div className="row">
          <div><label htmlFor="st">Suministro</label>
            <select id="st" value={tipoActivo ?? ''} onChange={e => setTipo(e.target.value as TipoSuministro)} disabled={tipos.length === 0}>
              {tipos.length === 0 && <option value="">Sin suministros</option>}
              {tipos.map(t => <option key={t} value={t}>{NOMBRE_SUMINISTRO[t]}</option>)}
            </select></div>
          <div><label htmlFor="sm">Mes</label>
            <select id="sm" value={mes} onChange={e => setMes(+e.target.value)}>
              {MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></div>
        </div>
        <div className="row">
          <div><label htmlFor="sa">Año</label>
            <input id="sa" type="number" min="2000" value={anio} onChange={e => setAnio(e.target.value === '' ? ahora.getFullYear() : +e.target.value)} /></div>
          <div><label htmlFor="si">Importe de la factura (€)</label>
            <input id="si" type="number" min="0" step="0.01" value={importe} onChange={e => setImporte(e.target.value === '' ? '' : +e.target.value)} /></div>
        </div>
        {reparto === 'unico' && !soloComunidad && <>
          <label htmlFor="sco">Importe a cobrar al inquilino (€, opcional)</label>
          <input id="sco" type="number" min="0" step="0.01" value={importeCobrado} placeholder="Si lo dejas vacío se cobra el importe de la factura"
            onChange={e => setImporteCobrado(e.target.value === '' ? '' : +e.target.value)} />
        </>}
        <label htmlFor="sp">Compañía o concepto (opcional)</label>
        <input id="sp" value={proveedor} placeholder={soloComunidad ? 'Ej.: Comunidad de vecinos' : 'Ej.: EMASESA, Naturgy, Endesa, operadora…'} onChange={e => setProveedor(e.target.value)} />
        <div className="row">
          <div><label htmlFor="sca">Fecha de cargo en tu cuenta</label><input id="sca" type="date" value={cargo} onChange={e => setCargo(e.target.value)} /></div>
          <div><label htmlFor="sn">Fecha de notificación al inquilino</label><input id="sn" type="date" value={notif} onChange={e => setNotif(e.target.value)} /></div>
        </div>
        <div className="row">
          <div><label htmlFor="sdp">Fecha de pago del inquilino</label><input id="sdp" type="date" value={pago} onChange={e => setPago(e.target.value)} /></div>
          <div><label htmlFor="sx">Nota (opcional)</label><input id="sx" value={nota} placeholder="Ej.: factura estimada, revisión de contador…" onChange={e => setNota(e.target.value)} /></div>
        </div>
        <p className="mu">{pago ? 'Con fecha de pago: se guardará como «Pagado».' : 'Sin fecha de pago: se guardará como «Debe».'}</p>
        <p className="mu">{activo ? 'Ya hay una factura de este suministro y mes: al guardar se actualiza.' : 'Se añadirá una factura nueva.'}</p>
        <button className="p" disabled={!tipoActivo || importe === '' || busy} onClick={guardarFactura}>
          {activo ? 'Actualizar factura' : 'Añadir factura'}
        </button>
      </div>}

      {tab === 'config' && <div className="card"><h2>{nombreSeccion} · {p.nombre}</h2>
        <p>{soloComunidad
          ? 'Marca si la plaza de garaje tiene gastos de comunidad. Después registra las facturas de la comunidad en la pestaña «Facturas».'
          : 'Marca qué suministros y gastos tiene la vivienda. Después registra las facturas reales de cada compañía en la pestaña «Facturas».'}</p>
        {opciones.map(([k, l]) => (
          <label key={k} className="chk"><input type="checkbox" checked={cfg[k]} onChange={e => setCfg({ ...cfg, [k]: e.target.checked })} />{l}</label>))}
        <button onClick={guardarCfg}>Guardar</button>
      </div>}
    </div>
  )
}
