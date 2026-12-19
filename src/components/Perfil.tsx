import { useState } from 'react'
import { guardarPerfil } from '../lib/datos'
import type { Perfil } from '../types'

const CAMPOS: [keyof Perfil, string][] = [['nombre', 'Nombre completo'], ['dni', 'DNI'], ['direccion', 'Dirección'], ['telefono', 'Teléfono'], ['iban', 'IBAN (se usa en los contratos)'], ['banco', 'Entidad bancaria y localidad']]

export default function PerfilForm({ perfil, onSaved }: { perfil: Perfil; onSaved: () => void }) {
  const [p, setP] = useState(perfil), [msg, setMsg] = useState('')
  async function guardar() {
    const { error } = await guardarPerfil(p)
    setMsg(error ? error.message : 'Guardado.'); if (!error) onSaved()
  }
  return (
    <div className="card"><h2>Tus datos como arrendador/a</h2>
      <p className="mu">Se guardan solo en este dispositivo y aparecen en los recibos y contratos.</p>
      {CAMPOS.map(([k, l]) => (<div key={k}><label htmlFor={k}>{l}</label><input id={k} value={p[k] ?? ''} onChange={e => setP({ ...p, [k]: e.target.value })} /></div>))}
      <p className="mu">{msg}</p><button className="p" onClick={guardar}>Guardar</button>
    </div>
  )
}
