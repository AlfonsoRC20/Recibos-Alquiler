# Hoja de ruta

- [x] **Fase 0.** Generador sin servidor (`legacy/fase0`).
- [x] **Fase 1.** React + Vite + TypeScript, pruebas y CI.
- [x] **Fase 2.** Datos 100 % locales en el dispositivo (IndexedDB), sin cuentas ni servidor.
  *Sustituye a la fase 2 anterior de Supabase, que se pausaba por inactividad.*
- [x] **App instalable (PWA).** Manifest, iconos y service worker para instalarla en móvil y PC y usarla sin conexión.
- [x] **PIN opcional.** Bloqueo al abrir la app, cambio, desactivación y botón «Bloquear».
- [x] **Copias de seguridad.** Exportar/importar JSON, aviso si hace más de 30 días que no se exporta y borrado completo de datos.
- [x] **Migración desde Supabase.** Script `scripts/exportar-supabase.mjs` para pasar los datos antiguos a una copia importable.
- [~] **Fase 3.** Gestión de habitaciones e inquilinos. *Hecho en una sola tabla; falta separar propiedades, inquilinos y contratos.*
- [~] **Fase 4.** Historial de recibos con numeración correlativa y anulación (hecho). *Pendiente: generación mensual en lote.*
- [x] **Propiedades.** Casas y garajes; menú propio según el tipo de propiedad.
- [x] **Cuadrícula de pagos.** Pestaña dentro de «Recibos de alquiler»: pagado/pendiente por habitación y mes, con acceso a los recibos del mes (activos, anulados y quitados).
- [x] **Plaza de garaje.** Precio mensual, fecha de pago, IPC y recibo PDF, con pestañas Emitir recibo y Recibos emitidos. Sin contrato ni suministros.
- [~] **Contrato.** Generación en PDF desde el modelo, con validación de datos críticos y pestañas Datos e Inventario. *Pendiente: guardar contratos, parámetros (días de pago, plazos…).*
- [~] **Agua, luz y gas.** Registro de facturas reales por suministro y mes, comparación con lo cobrado a los inquilinos y resumen mensual en PDF, con pestañas Facturas, Resumen mensual y Configuración. *Pendiente: repercutir automáticamente el gasto real en los recibos y avisos de vencimiento.*
- [x] **Borrados.** Eliminar una propiedad con todas sus habitaciones, recibos y facturas, y borrar definitivamente recibos quitados.
- [ ] **Fase 5.** Editor de plantillas con campos y varios idiomas.
- [ ] **Fase 6.** RGPD: exportar/borrar datos (exportar y borrar ya están en «Mis datos»), política de privacidad.
- [ ] **Fase 7.** Despliegue y documentación con capturas.
