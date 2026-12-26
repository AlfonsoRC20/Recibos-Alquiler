import { useState } from 'react'
import { generarReciboGaraje, totalGaraje } from '../lib/pdfGaraje'
import { letras } from '../lib/letras'
import { actualizarReciboGaraje, crearReciboGaraje, eliminarReciboGaraje } from '../lib/datos'
import { calcularTablaPagosGaraje } from '../lib/pagosGaraje'
import { MESES, type Perfil, type Propiedad, type ReciboGaraje } from '../types'

const eur = (n: number) => Number(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
const fechaCorta = (f?: string | null) => (f ? f.split('-').reverse().join('/') : '—')

export default function PlazaGaraje({ perfil, p, recibos, onCambio, onEditar }:
  { perfil: Perfil; p: Propiedad; recibos: ReciboGaraje[]; onCambio: () => void; onEditar?: () => void }) {
  const ahora = new Date()
  const [fecha, setFecha] = useState('')
  const [mes, setMes] = useState<number | ''>(''), [anio, setAnio] = useState<number | ''>('')
  const [precio, setPrecio] = useState<number | ''>(p.precio_mensual ? Number(p.precio_mensual) : '')
  const [ipc, setIpc] = useState<number | ''>(p.ipc ? Number(p.ipc) : '')
  const [ingresado, setIngresado] = useState<number | ''>('')
  const [inqNombre, setInqNombre] = useState(p.inq_nombre ?? ''), [inqDni, setInqDni] = useState(p.inq_dni ?? '')
  const [inqDireccion, setInqDireccion] = useState(p.inq_direccion ?? ''), [inqTelefono, setInqTelefono] = useState(p.inq_telefono ?? '')
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<'emitir' | 'tabla' | 'recibos'>('emitir')
  const [anioTabla, setAnioTabla] = useState(ahora.getFullYear())

  function cambiarFecha(f: string) { setFecha(f); if (f) { const [y, m] = f.split('-'); setAnio(+y); setMes(+m - 1) } }
  const total = precio === '' ? 0 : totalGaraje(Number(precio), ipc === '' ? 0 : Number(ipc))
  const pago = ingresado === '' ? total : Number(ingresado)
  const tabla = calcularTablaPagosGaraje(p, recibos, anioTabla)

  async function guardar() {
    if (!fecha || mes === '' || anio === '' || precio === '' || busy) return
    setBusy(true); setMsg('')
    const concepto = 'Alquiler de plaza de garaje'
    const { data, error } = await crearReciboGaraje({
      propiedad_id: p.id, fecha_pago: fecha, mes, anio, precio: Number(precio), ipc: ipc === '' ? 0 : Number(ipc), concepto,
      inq_nombre: inqNombre, inq_dni: inqDni, inq_direccion: inqDireccion, inq_telefono: inqTelefono, importe_pagado: pago,
    })
    if (error || !data) {
      setMsg(error?.code === 'duplicado' ? 'Ya hay un recibo de esta plaza para ese mes. Elimínalo o deshaz el pago antes de emitir otro.' : 'No se pudo guardar el recibo: ' + (error?.message ?? 'error desconocido'))
    } else {
      try {
        generarReciboGaraje(perfil, p, {
          fecha, mes, anio, precio: Number(precio), ipc: ipc === '' ? 0 : Number(ipc), concepto,
          inq_nombre: inqNombre, inq_dni: inqDni, inq_direccion: inqDireccion, inq_telefono: inqTelefono, importe_pagado: pago,
        })
        setMsg(pago < total ? `Recibo guardado y descargado. Pago parcial: quedan ${eur(total - pago)} pendientes.` : 'Recibo guardado y descargado. El mes queda marcado como pagado.')
        setTablaAnio(anio)
        onCambio()
      } catch (e) { setMsg('Recibo guardado, pero falló el PDF: ' + (e as Error).message); onCambio() }
    }
    setBusy(false)
  }

  function setTablaAnio(a: number) { setAnioTabla(a) }

  function descargar(r: ReciboGaraje) {
    try {
      generarReciboGaraje(perfil, p, {
        fecha: r.fecha_pago, mes: r.mes, anio: r.anio, precio: Number(r.precio), ipc: Number(r.ipc), concepto: r.concepto,
        inq_nombre: r.inq_nombre, inq_dni: r.inq_dni, inq_direccion: r.inq_direccion, inq_telefono: r.inq_telefono, importe_pagado: r.importe_pagado,
      })
      setMsg('')
    } catch (e) { setMsg('No se pudo generar el PDF: ' + (e as Error).message) }
  }

  async function deshacerPago(r: ReciboGaraje) {
    if (!confirm(`¿Deshacer el pago de ${MESES[r.mes]} ${r.anio}? El recibo se conserva, pero el mes vuelve a quedar pendiente en la tabla de pagos.`)) return
    const { error } = await actualizarReciboGaraje(r.id, { importe_pagado: 0 })
    if (error) setMsg(error.message); else { setMsg(`Pago de ${MESES[r.mes]} ${r.anio} deshecho. El mes queda pendiente.`); onCambio() }
  }

  async function marcarPagado(r: ReciboGaraje) {
    const t = totalGaraje(Number(r.precio), Number(r.ipc))
    const { error } = await actualizarReciboGaraje(r.id, { importe_pagado: t })
    if (error) setMsg(error.message); else { setMsg(`Pago de ${MESES[r.mes]} ${r.anio} marcado como completo.`); onCambio() }
  }

  async function borrar(r: ReciboGaraje) {
    if (!confirm(`¿Eliminar el recibo de ${MESES[r.mes]} ${r.anio}? El mes quedará pendiente en la tabla de pagos.`)) return
    const { error } = await eliminarReciboGaraje(r.id)
    if (error) setMsg(error.message); else { setMsg('Recibo eliminado. El mes queda pendiente.'); onCambio() }
  }

  return (
    <div>
      <nav>
        <button className={tab === 'emitir' ? 'on' : ''} onClick={() => setTab('emitir')}>Emitir recibo</button>
        <button className={tab === 'tabla' ? 'on' : ''} onClick={() => setTab('tabla')}>Tabla de pagos</button>
        <button className={tab === 'recibos' ? 'on' : ''} onClick={() => setTab('recibos')}>Recibos emitidos{recibos.length ? ` (${recibos.length})` : ''}</button>
      </nav>
      <p className="mu">{msg}</p>
      {tab === 'emitir' && <div className="card"><div className="bar"><h2>Plaza de garaje · {p.nombre}</h2>
        {onEditar && <button onClick={onEditar}>Editar propiedad</button>}</div>
        {!perfil.nombre && <p className="err">Completa tus datos en «Mis datos»: aparecerán como arrendador/a.</p>}
        <p className="mu">{p.calle || 'Sin dirección'}{p.ciudad ? `, ${p.ciudad}` : ''}</p>

        <h3>Inquilino/a de la plaza</h3>
        <p className="mu">Se rellena solo desde la ficha de la plaza. Puedes cambiarlo aquí para este recibo.</p>
        <div className="row">
          <div><label htmlFor="gn">Nombre del inquilino/a</label><input id="gn" value={inqNombre} onChange={e => setInqNombre(e.target.value)} /></div>
          <div><label htmlFor="gd">DNI / NIE</label><input id="gd" value={inqDni} onChange={e => setInqDni(e.target.value)} /></div>
        </div>
        <div className="row">
          <div><label htmlFor="gdr">Dirección del inquilino/a</label><input id="gdr" value={inqDireccion} onChange={e => setInqDireccion(e.target.value)} /></div>
          <div><label htmlFor="gt">Teléfono</label><input id="gt" value={inqTelefono} onChange={e => setInqTelefono(e.target.value)} /></div>
        </div>

        <h3>Recibo del mes</h3>
        <label htmlFor="gf">Fecha de pago</label>
        <input id="gf" type="date" value={fecha} onChange={e => cambiarFecha(e.target.value)} />
        <div className="row"><div><label htmlFor="gm">Mes</label><select id="gm" value={mes === '' ? '' : mes} onChange={e => setMes(e.target.value === '' ? '' : +e.target.value)}>
          <option value="">Elige…</option>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></div>
          <div><label htmlFor="ga">Año</label><input id="ga" type="number" min="2000" value={anio === '' ? '' : anio} onChange={e => setAnio(e.target.value === '' ? '' : +e.target.value)} /></div></div>
        <div className="row"><div><label htmlFor="gp">Precio mensual (€)</label>
          <input id="gp" type="number" min="0" step="0.01" value={precio} onChange={e => setPrecio(e.target.value === '' ? '' : +e.target.value)} /></div>
          <div><label htmlFor="gi">IPC aplicado (%)</label>
            <input id="gi" type="number" min="0" step="0.01" value={ipc} onChange={e => setIpc(e.target.value === '' ? '' : +e.target.value)} /></div></div>
        <label htmlFor="gc">Cantidad ingresada (€, opcional)</label>
        <input id="gc" type="number" min="0" step="0.01" value={ingresado} placeholder={total ? total.toFixed(2).replace('.', ',') : 'Total del recibo'}
          onChange={e => setIngresado(e.target.value === '' ? '' : +e.target.value)} />
        {precio !== '' && <p className="mu">Total del recibo: <b>{eur(total)}</b> · {letras(total)}{ingresado !== '' && pago !== total ? ` · Ingresado: ${eur(pago)} · ${pago < total ? 'Falta' : 'Sobra'}: ${eur(Math.abs(total - pago))}` : ''}</p>}
        <p className="mu">El IPC se calcula sobre el precio mensual. Si dejas vacía la cantidad ingresada se toma el total. Al guardar, el mes queda pagado; puedes deshacerlo en «Recibos emitidos».</p>
        <button className="p" disabled={!fecha || mes === '' || anio === '' || precio === '' || busy} onClick={guardar}>Guardar y descargar recibo PDF</button>
      </div>}

      {tab === 'tabla' && <div className="card">
        <div className="bar"><h2>Tabla de pagos · {anioTabla}</h2>
          <span><button onClick={() => setAnioTabla(anioTabla - 1)} aria-label="Año anterior">←</button>{' '}
            <button onClick={() => setAnioTabla(ahora.getFullYear())}>Este año</button>{' '}
            <button onClick={() => setAnioTabla(anioTabla + 1)} aria-label="Año siguiente">→</button></span></div>
        <p className="mu">Cada mes se marca como pagado al emitir su recibo con fecha de pago. Los meses ya transcurridos sin recibo cuentan como pendientes a la última renta conocida, y lo que falte se arrastra a los meses siguientes (también la subida del IPC). Los meses que aún no han llegado no se deben ni suman deuda. La tabla es solo de consulta.</p>
        {tabla.deudaInicial > 0 && <p className="mu">Deuda que venía de antes: <b>{eur(tabla.deudaInicial)}</b>.</p>}
        <div className="tabla-scroll">
          <table className="pagos">
            <thead><tr>
              <th scope="col">Mes</th><th scope="col">€ alquiler</th><th scope="col">Fecha del ingreso</th>
              <th scope="col">Del mes de</th><th scope="col">Inquilino/a</th><th scope="col">Cantidad ingresada €</th>
              <th scope="col">Falta</th><th scope="col">Debe Total</th>
            </tr></thead>
            <tbody>{tabla.filas.map(fila => (
              <tr key={fila.mes} className={fila.recibo ? 'sel' : ''}>
                <th scope="row">{MESES[fila.mes]}</th>
                <td>{eur(fila.renta)}</td>
                <td>{fila.fecha ? fechaCorta(fila.fecha) : '—'}</td>
                <td>{fila.delMes}</td>
                <td>{fila.inquilino || '—'}</td>
                <td>{fila.ingresado ? eur(fila.ingresado) : '—'}</td>
                <td className={fila.falta > 0 ? 'err' : ''}>{fila.falta > 0 ? eur(fila.falta) : '—'}</td>
                <td className={fila.deuda > 0 ? 'err' : ''}><b>{eur(fila.deuda)}</b></td>
              </tr>
            ))}</tbody>
            <tfoot><tr>
              <th scope="row">Total {anioTabla}</th><td>{eur(tabla.totalRenta)}</td><td colSpan={3}></td>
              <td>{eur(tabla.totalIngresado)}</td><td>{eur(tabla.totalFalta)}</td><td>{eur(tabla.deudaFinal)}</td>
            </tr></tfoot>
          </table>
        </div>
        <p className="mu">«Falta» es lo que quedó sin pagar de ese mes. «Debe Total» es la deuda acumulada hasta ese mes. Al final del año: deuda pendiente <b>{eur(tabla.deudaFinal)}</b>.</p>
        {tabla.deudaFinal > 0 && <p className="err">Quedan {eur(tabla.deudaFinal)} pendientes de cobro en {anioTabla}.</p>}
      </div>}

      {tab === 'recibos' && <div className="card"><h2>Recibos emitidos</h2>
        {recibos.length === 0 && <p className="mu">Aún no has emitido ningún recibo de esta plaza.</p>}
        {recibos.map(r => {
          const t = totalGaraje(Number(r.precio), Number(r.ipc))
          const pagado = Number(r.importe_pagado ?? t)
          return <div className="item" key={r.id}>
            <span><b>{MESES[r.mes]} {r.anio}</b> · {eur(t)}
              {pagado !== t && <> · <b>Pagado {eur(pagado)}</b>{pagado < t ? ` · faltan ${eur(t - pagado)}` : ''}</>}<br />
              <span className="mu">{r.inq_nombre || p.inq_nombre || 'Sin inquilino'} {r.inq_dni ? `· DNI ${r.inq_dni}` : ''} · Precio {eur(Number(r.precio))} · IPC {Number(r.ipc).toFixed(2).replace('.', ',')} % · fecha {fechaCorta(r.fecha_pago)}{pagado === 0 ? ' · PENDIENTE (pago deshecho)' : ''}</span></span>
            <span><button onClick={() => descargar(r)}>PDF</button>{' '}
              {pagado > 0
                ? <button onClick={() => void deshacerPago(r)}>Deshacer pago</button>
                : <button onClick={() => void marcarPagado(r)}>Marcar pagado</button>}{' '}
              <button onClick={() => void borrar(r)}>Eliminar</button></span>
          </div>
        })}
      </div>}
    </div>
  )
}
