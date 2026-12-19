import { useEffect, useState, type ChangeEvent } from 'react'
import { exportarCopia, formatearFechaCopia, importarCopia, leerUltimaCopia, necesitaCopia } from '../lib/copias'
import { borrarTodo } from '../lib/datos'

export default function Copias({ onImportada, onBorrarTodo, onCopiaHecha }:
  { onImportada: () => void; onBorrarTodo: () => void; onCopiaHecha?: () => void }) {
  const [ultima, setUltima] = useState<string | null>(null), [cargada, setCargada] = useState(false)
  const [msg, setMsg] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)

  useEffect(() => { leerUltimaCopia().then(f => { setUltima(f); setCargada(true) }).catch(() => setCargada(true)) }, [])

  async function exportar() {
    if (busy) return
    setBusy(true); setMsg(''); setError('')
    const r = await exportarCopia()
    setBusy(false)
    if (r.error) return setError('No se pudo crear la copia: ' + r.error.message)
    setUltima(await leerUltimaCopia())
    setMsg(`Copia guardada como «${r.nombre}». Guárdala también en tu nube o en un pendrive.`)
    onCopiaHecha?.()
  }

  async function importar(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    if (!confirm('Al importar la copia se reemplazarán TODOS los datos actuales por los de la copia. ¿Continuar?')) return
    setBusy(true); setMsg(''); setError('')
    try {
      const { error } = await importarCopia(await archivo.text())
      setBusy(false)
      if (error) setError('No se pudo importar: ' + error.message)
      else { setMsg('Copia importada correctamente.'); onImportada() }
    } catch (err) {
      setBusy(false); setError('No se pudo leer el archivo: ' + (err as Error).message)
    }
  }

  async function borrar() {
    if (busy) return
    if (!confirm('¿Borrar TODOS tus datos (perfil, propiedades, habitaciones, recibos, pagos y facturas) de este dispositivo? Esta acción no se puede deshacer. Si quieres conservarlos, exporta antes una copia.')) return
    if (!confirm('Última confirmación: se borrarán todos los datos y no habrá forma de recuperarlos salvo que tengas una copia. ¿Seguir?')) return
    setBusy(true); setMsg(''); setError('')
    try {
      await borrarTodo()
      setUltima(null); setMsg('Todos los datos se han borrado de este dispositivo.')
      onBorrarTodo()
    } catch (err) { setError('No se pudieron borrar los datos: ' + (err as Error).message) }
    setBusy(false)
  }

  const tocaCopia = cargada && necesitaCopia(ultima)

  return (
    <div className="card"><h2>Copia de seguridad</h2>
      <p className="mu">Tus datos solo están en este dispositivo y este navegador. Si borras los datos del navegador o pierdes el dispositivo, se pierden. Exporta una copia de vez en cuando y guárdala fuera (OneDrive, Google Drive, pendrive…).</p>
      <p className={tocaCopia ? 'err' : 'mu'}>
        Última copia: <b>{cargada ? formatearFechaCopia(ultima) : '…'}</b>{tocaCopia ? ' · Te recomendamos hacer una copia ahora.' : ''}
      </p>
      <div className="bar">
        <button className="p" disabled={busy} onClick={() => void exportar()}>Exportar copia</button>
        <label htmlFor="archivo-copia" className="boton">Importar copia</label>
        <input id="archivo-copia" type="file" accept=".json,application/json" disabled={busy} onChange={e => void importar(e)} style={{ display: 'none' }} />
      </div>
      <p className="mu">La copia es un archivo JSON con todos tus datos (no incluye el PIN). Al importarla en otro dispositivo tendrás allí todo tal cual.</p>
      {error && <p className="err" role="alert">{error}</p>}
      {msg && <p className="mu" role="status">{msg}</p>}
      <p className="mu" style={{ marginTop: 18 }}>Zona peligrosa: borra todos los datos de este dispositivo (mantiene el PIN si lo tienes activado).</p>
      <button disabled={busy} onClick={() => void borrar()}>Borrar todos mis datos</button>
    </div>
  )
}
