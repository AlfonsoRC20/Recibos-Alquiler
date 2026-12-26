import type { Propiedad } from '../types'

export const resumenAlg = (p: Propiedad) => {
  const l = [
    p.gestiona_agua && 'Agua', p.gestiona_luz && 'Luz', p.gestiona_gas && 'Gas',
    p.gestiona_internet && 'Internet', p.gestiona_comunidad && 'Comunidad',
  ].filter(Boolean)
  return l.length ? 'Gestionas: ' + l.join(', ') : 'Sin configurar'
}

export default function PropiedadMenu({ p, onIr }: { p: Propiedad; onIr: (sec: string) => void }) {
  const esGaraje = p.tipo === 'garaje'
  return (
    <div className="card">
      <h2>{esGaraje ? '🚗' : '🏠'} {p.nombre}</h2>
      <p className="mu">{[p.calle, [p.codigo_postal, p.ciudad].filter(Boolean).join(' '), p.provincia].filter(Boolean).join(' · ') || 'Sin dirección'}</p>
      {esGaraje && <p className="mu">{p.inq_nombre ? `Inquilino/a: ${p.inq_nombre}${p.inq_dni ? ` · DNI ${p.inq_dni}` : ''}` : 'Sin inquilino asignado en la ficha'}{p.precio_mensual ? ` · ${Number(p.precio_mensual).toFixed(2).replace('.', ',')} €/mes` : ''}</p>}
      <p>¿Qué quieres gestionar?</p>
      <button className="opt" onClick={() => onIr('contrato')}><b>Contrato</b><span className="mu">{esGaraje
        ? 'Contrato de la plaza de garaje con los datos del inquilino y su historial'
        : 'Contrato de arrendamiento con los datos del inquilino y su historial'}</span></button>
      {esGaraje
        ? <button className="opt" onClick={() => onIr('plaza')}><b>Pagos y recibos</b><span className="mu">Emitir recibo, tabla de pagos con deuda acumulada y recibos emitidos</span></button>
        : <button className="opt" onClick={() => onIr('recibos')}><b>Pagos y suministros</b><span className="mu">Recibos de alquiler, cuadrícula de pagos, {resumenAlg(p).toLowerCase()}, historial y habitaciones</span></button>}
      {esGaraje && <button className="opt" onClick={() => onIr('comunidad')}><b>Comunidad</b><span className="mu">{p.gestiona_comunidad ? 'Facturas de comunidad y estado de cobro' : 'Activa la comunidad y registra sus facturas'}</span></button>}
      <button className="opt" onClick={() => onIr('rendimiento')}><b>Rendimiento</b><span className="mu">Ingresos del año menos gastos: IBI, comunidad, reparaciones, máquinas…</span></button>
      <button onClick={() => onIr('editar')}>Editar datos de la propiedad</button>
    </div>
  )
}
