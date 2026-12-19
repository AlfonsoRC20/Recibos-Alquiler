import { useState } from 'react'
import { activarPin, cambiarPin, desactivarPin, PIN_MAX, PIN_MIN, pinValido } from '../lib/pin'

type Modo = 'inicio' | 'activar' | 'cambiar' | 'desactivar'

export default function PinAjustes({ activo, onCambio }: { activo: boolean; onCambio: (activo: boolean) => void }) {
  const [modo, setModo] = useState<Modo>('inicio'), [actual, setActual] = useState(''), [nuevo, setNuevo] = useState(''), [repetir, setRepetir] = useState('')
  const [msg, setMsg] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)

  function reiniciar(m: Modo) {
    setModo(m); setActual(''); setNuevo(''); setRepetir(''); setMsg(''); setError('')
  }

  const campo = (id: string, etiqueta: string, valor: string, set: (v: string) => void) => (
    <div><label htmlFor={id}>{etiqueta}</label>
      <input id={id} className="pin" type="password" inputMode="numeric" autoComplete="off" maxLength={PIN_MAX} value={valor}
        onChange={e => set(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX))} /></div>)

  async function confirmar() {
    setError(''); setMsg('')
    if (modo === 'activar' || modo === 'cambiar') {
      if (!pinValido(nuevo)) return setError(`El PIN debe tener entre ${PIN_MIN} y ${PIN_MAX} dígitos.`)
      if (nuevo !== repetir) return setError('Los dos PIN no coinciden.')
    }
    if ((modo === 'cambiar' || modo === 'desactivar') && !pinValido(actual)) return setError('Escribe tu PIN actual.')
    setBusy(true)
    const r = modo === 'activar' ? await activarPin(nuevo) : modo === 'cambiar' ? await cambiarPin(actual, nuevo) : await desactivarPin(actual)
    setBusy(false)
    if (r.error) return setError(r.error.message)
    if (modo === 'desactivar') { onCambio(false); reiniciar('inicio'); setMsg('PIN desactivado. La app se abrirá directamente.') }
    else { onCambio(true); reiniciar('inicio'); setMsg(modo === 'activar' ? 'PIN activado. Se pedirá al abrir la app.' : 'PIN cambiado.') }
  }

  return (
    <div className="card"><h2>PIN de apertura (opcional)</h2>
      <p className="mu">{activo
        ? 'El PIN está activado: se pide cada vez que abres la app. También puedes bloquearla al momento con el botón «Bloquear».'
        : 'Sin PIN, la app se abre directamente. Si activas un PIN, se pedirá al abrirla.'}</p>
      <p className="mu">El PIN es solo una barrera para que otra persona con acceso a este dispositivo no vea tus datos: no cifra la información. Si lo olvidas no se puede recuperar.</p>
      {modo === 'inicio' && <div className="bar">
        {!activo
          ? <button className="p" onClick={() => reiniciar('activar')}>Activar PIN</button>
          : <><button onClick={() => reiniciar('cambiar')}>Cambiar PIN</button><button onClick={() => reiniciar('desactivar')}>Quitar PIN</button></>}
      </div>}
      {modo !== 'inicio' && <>
        {(modo === 'cambiar' || modo === 'desactivar') && campo('pin-actual', 'PIN actual', actual, setActual)}
        {(modo === 'activar' || modo === 'cambiar') && <>
          {campo('pin-nuevo', `PIN nuevo (${PIN_MIN}–${PIN_MAX} dígitos)`, nuevo, setNuevo)}
          {campo('pin-repetir', 'Repite el PIN nuevo', repetir, setRepetir)}
        </>}
        {modo === 'desactivar' && <p className="mu">Al quitar el PIN, la app se abrirá directamente en este dispositivo.</p>}
        {error && <p className="err" role="alert">{error}</p>}
        <div className="bar">
          <button className="p" disabled={busy} onClick={() => void confirmar()}>{modo === 'desactivar' ? 'Quitar PIN' : modo === 'activar' ? 'Activar PIN' : 'Cambiar PIN'}</button>
          <button disabled={busy} onClick={() => reiniciar('inicio')}>Cancelar</button>
        </div>
      </>}
      {msg && <p className="mu" role="status">{msg}</p>}
    </div>
  )
}
