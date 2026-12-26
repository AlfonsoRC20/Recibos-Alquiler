import { useState } from 'react'
import { guardarPago } from '../lib/datos'
import { estaPagadoHabitacion } from '../lib/pagos'
import { MESES, type Habitacion, type PagoHabitacion, type Perfil, type Recibo } from '../types'
import Historial from './Historial'

const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const eur = (n: number) => Number(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'

export default function Pagos({ perfil, habs, recs, pagos, propiedadId, onChange }:
  { perfil: Perfil; habs: Habitacion[]; recs: Recibo[]; pagos: PagoHabitacion[]; propiedadId: string; onChange: () => void }) {
  const ahora = new Date()
  const [anio, setAnio] = useState(ahora.getFullYear())
  const [mesSel, setMesSel] = useState(ahora.getMonth())
  const [msg, setMsg] = useState('')

  // Se considera pagado si existe una marca expresa; si aún no hay fila, se usa el recibo emitido.
  const estaPagado = (h: Habitacion, mes: number) => estaPagadoHabitacion(h, recs, pagos, anio, mes)

  async function alternar(h: Habitacion, mes: number) {
    if (!h.id) return
    const pagado = estaPagado(h, mes)
    const { error } = await guardarPago({
      propiedad_id: propiedadId, habitacion_id: h.id, anio, mes, pagado: !pagado, fecha_pago: pagado ? null : hoy(),
    })
    if (error) setMsg('No se pudo guardar el pago: ' + error.message)
    else { setMsg(pagado ? `Hab. ${h.numero} · ${MESES[mes]} ${anio} marcado como pendiente.` : `Hab. ${h.numero} · ${MESES[mes]} ${anio} marcado como pagado.`); setMesSel(mes); onChange() }
  }

  if (habs.length === 0) return <div className="card">Primero añade una habitación en la pestaña «Habitaciones».</div>

  const esperadoMes = habs.reduce((s, h) => s + Number(h.renta || 0) + Number(h.suministros || 0), 0)
  const filas = MESES.map((m, i) => {
    const pagadas = habs.filter(h => estaPagado(h, i))
    const recibido = pagadas.reduce((s, h) => s + Number(h.renta || 0) + Number(h.suministros || 0), 0)
    return { mes: m, i, pagadas, esperado: esperadoMes, recibido, pendiente: esperadoMes - recibido }
  })
  const totalEsperado = filas.reduce((s, f) => s + f.esperado, 0)
  const totalRecibido = filas.reduce((s, f) => s + f.recibido, 0)

  return (
    <>
      <div className="card">
        <div className="bar"><h2>Cuadrícula de pagos · {anio}</h2>
          <span><button onClick={() => setAnio(anio - 1)} aria-label="Año anterior">←</button>{' '}
            <button onClick={() => setAnio(ahora.getFullYear())}>Este año</button>{' '}
            <button onClick={() => setAnio(anio + 1)} aria-label="Año siguiente">→</button></span></div>
        <p className="mu">Pulsa un mes de una habitación para marcarlo como pagado o pendiente. Pulsa la cabecera de un mes para ver sus recibos (activos, anulados y quitados).</p>
        <div className="tabla-scroll">
          <table className="pagos">
            <thead><tr><th scope="col">Habitación</th>
              {MESES.map((m, i) => <th key={m} scope="col">
                <button className={mesSel === i ? 'on' : ''} onClick={() => setMesSel(i)} title={`Ver recibos de ${m}`}>{m.slice(0, 3)}</button>
              </th>)}</tr></thead>
            <tbody>{habs.map(h => <tr key={h.id}>
              <th scope="row">Hab. {h.numero}<br /><span className="mu">{h.inq_nombre}</span></th>
              {MESES.map((m, i) => {
                const pagado = estaPagado(h, i)
                return <td key={m}>
                  <button className={pagado ? 'pagado' : ''} disabled={!h.id} aria-pressed={pagado}
                    aria-label={`${pagado ? 'Marcar pendiente' : 'Marcar pagado'} Habitación ${h.numero}, ${m} ${anio}`}
                    title={`${pagado ? 'Pagado' : 'Pendiente'} · Hab. ${h.numero} · ${m} ${anio}`}
                    onClick={() => void alternar(h, i)}>{pagado ? '✓' : ''}</button>
                </td>
              })}
            </tr>)}</tbody>
          </table>
        </div>
        <p className="mu">✓ Pagado · casilla vacía = pendiente. Al emitir un recibo, el mes se marca como pagado automáticamente.</p>
        <p className="mu">{msg}</p>
      </div>

      <div className="card">
        <h2>Tabla de pagos del piso (solo lectura) · {anio}</h2>
        <p className="mu">Resumen de todo el piso: lo que debería entrar cada mes (renta + suministros de las habitaciones) y lo que ya consta como pagado.</p>
        <div className="tabla-scroll">
          <table className="pagos">
            <thead><tr><th scope="col">Mes</th><th scope="col">Habitaciones pagadas</th><th scope="col">Esperado</th><th scope="col">Recibido</th><th scope="col">Pendiente</th></tr></thead>
            <tbody>{filas.map(fila => (
              <tr key={fila.mes} className={mesSel === fila.i ? 'sel' : ''}>
                <th scope="row">{fila.mes}</th>
                <td className="izq">{fila.pagadas.length ? fila.pagadas.map(h => `Hab. ${h.numero}`).join(', ') : '—'}</td>
                <td>{eur(fila.esperado)}</td>
                <td>{eur(fila.recibido)}</td>
                <td className={fila.pendiente > 0 ? 'err' : ''}>{eur(fila.pendiente)}</td>
              </tr>
            ))}</tbody>
            <tfoot><tr><th scope="row">Total {anio}</th><td></td><td>{eur(totalEsperado)}</td><td>{eur(totalRecibido)}</td><td>{eur(totalEsperado - totalRecibido)}</td></tr></tfoot>
          </table>
        </div>
      </div>

      <Historial perfil={perfil} lista={recs} onChange={onChange} filtro={{ anio, mes: mesSel }} mostrarQuitados
        titulo={`Recibos de ${MESES[mesSel]} ${anio}`} />
    </>
  )
}
