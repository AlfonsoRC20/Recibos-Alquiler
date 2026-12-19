import { useState } from 'react'
import { PIN_MAX, PIN_MIN, verificarPin } from '../lib/pin'

export default function Bloqueo({ onDesbloquear }: { onDesbloquear: () => void }) {
  const [pin, setPin] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)

  async function entrar() {
    if (busy || pin.length < PIN_MIN) return
    setBusy(true); setMsg('')
    const ok = await verificarPin(pin)
    if (ok) { onDesbloquear(); return }
    // Pequeña espera para dificultar probar PIN a toda velocidad.
    await new Promise(r => setTimeout(r, 400))
    setMsg('PIN incorrecto. Inténtalo de nuevo.'); setPin(''); setBusy(false)
  }

  return (
    <main><div className="card">
      <h1>Recibos de alquiler</h1>
      <p className="mu">Introduce tu PIN para ver tus datos.</p>
      <label htmlFor="pin">PIN</label>
      <input id="pin" className="pin" type="password" inputMode="numeric" autoComplete="off" autoFocus maxLength={PIN_MAX}
        value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX))}
        onKeyDown={e => { if (e.key === 'Enter') void entrar() }} />
      <p className="err" role="alert">{msg}</p>
      <button className="p" disabled={pin.length < PIN_MIN || busy} onClick={() => void entrar()}>{busy ? 'Comprobando…' : 'Entrar'}</button>
    </div></main>
  )
}
