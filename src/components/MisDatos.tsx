import Copias from './Copias'
import PerfilForm from './Perfil'
import PinAjustes from './PinAjustes'
import type { Perfil } from '../types'

export default function MisDatos({ perfil, pinActivo, onPerfilGuardado, onPinCambio, onImportada, onBorrarTodo, onCopiaHecha }:
  {
    perfil: Perfil; pinActivo: boolean
    onPerfilGuardado: () => void
    onPinCambio: (activo: boolean) => void
    onImportada: () => void
    onBorrarTodo: () => void
    onCopiaHecha?: () => void
  }) {
  return (
    <>
      <PerfilForm key={JSON.stringify(perfil)} perfil={perfil} onSaved={onPerfilGuardado} />
      <Copias onImportada={onImportada} onBorrarTodo={onBorrarTodo} onCopiaHecha={onCopiaHecha} />
      <PinAjustes activo={pinActivo} onCambio={onPinCambio} />
      <div className="card">
        <h2>¿Dónde están mis datos?</h2>
        <p className="mu">Esta aplicación no tiene servidor ni base de datos en internet: todo se guarda en el almacenamiento local de tu navegador (IndexedDB) en este dispositivo. Funciona sin conexión y nadie más ve tus datos.</p>
      </div>
    </>
  )
}
