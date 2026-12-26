# Hoja de ruta

- [x] **Fase 0.** Generador sin servidor (`legacy/fase0`).
- [x] **Fase 1.** React + Vite + TypeScript, pruebas y CI.
- [x] **Fase 2.** Datos 100 % locales en el dispositivo (IndexedDB), sin cuentas ni servidor.
  *Sustituye a la fase 2 anterior de Supabase, que se pausaba por inactividad.*
- [x] **App instalable (PWA).** Manifest, iconos y service worker para instalarla en móvil y PC y usarla sin conexión.
- [x] **PIN opcional.** Bloqueo al abrir la app, cambio, desactivación y botón «Bloquear».
- [x] **Copias de seguridad.** Exportar/importar JSON, aviso si hace más de 30 días que no se exporta y borrado completo de datos.
- [x] **Migración desde Supabase.** Script `scripts/exportar-supabase.mjs` para pasar los datos antiguos a una copia importable.
- [x] **Fase 3.** Gestión de habitaciones e inquilinos por propiedad. *Pendiente: ficha de inquilinos separada de las habitaciones.*
- [~] **Fase 4.** Historial de recibos con numeración correlativa y anulación (hecho). *Pendiente: generación mensual en lote.*
- [x] **Propiedades.** Casas y garajes; menú propio según el tipo de propiedad, siempre con el orden Contrato → Pagos/suministros → (Comunidad en garajes) → Rendimiento → Editar.
- [x] **Cuadrícula de pagos.** Pestaña dentro de «Pagos y suministros»: pagado/pendiente por habitación y mes, con acceso a los recibos del mes (activos, anulados y quitados) y tabla de pagos del piso (solo lectura) con esperado, recibido y pendiente.
- [x] **Plaza de garaje.** Inquilino/a en la ficha (nombre, DNI/NIE, dirección y teléfono, sin matrícula), precio mensual, IPC y deuda inicial. Pestañas Emitir recibo, Tabla de pagos y Recibos emitidos. Tabla de pagos tipo hoja de cálculo (Mes, € alquiler, Fecha del ingreso, Del mes de, Inquilino/a, Cantidad ingresada €, Falta, Debe Total) con IPC, deuda arrastrada, navegación por años y meses debidos/futuros. Cantidad ingresada parcial, deshacer/marcar pagado y eliminar recibo; el recibo guarda el inquilino de ese mes. Incluye contrato de garaje y comunidad.
- [~] **Contrato.** Generación en PDF para casa (habitación) y garaje, con validación de datos críticos, pestañas Datos, Inventario (solo casas) y Contratos guardados. Al descargar se guarda una instantánea con historial (PDF, cargar, actualizar, eliminar) que se conserva aunque cambie el inquilino. *Pendiente: parámetros (días de pago, plazos…).*
- [~] **Suministros.** Agua, luz, gas, internet y comunidad (también en garajes). Facturas con fecha de cargo, notificación y pago del inquilino; estado «Debe» o «Pagado»; marcar/deshacer pago; reparto por habitaciones o inquilino único; resumen mensual con cobrado, recibido y diferencia (recibido − pagado) y PDF mensual. *Pendiente: repercutir automáticamente el gasto real en los recibos y avisos de vencimiento.*
- [x] **Rendimiento.** Nueva pestaña por propiedad: ingresos del año (recibos de alquiler, suministros cobrados y, en garajes, cantidades ingresadas) menos gastos (IBI, cuotas de comunidad incluidas extraordinarias, reparaciones y arreglos, máquinas o útiles nuevos, seguros y otros), con CRUD de gastos y totales por concepto.
- [x] **Copias v2.** La exportación incluye contratos y gastos; las copias v1 se importan sin problema completándose con listas vacías.
- [x] **Móvil.** Diseño adaptable (tablas con scroll horizontal, tarjetas, botones táctiles) para usar la app en el móvil además del ordenador.
- [x] **Borrados.** Eliminar una propiedad con todas sus habitaciones, recibos, pagos, facturas, contratos y gastos, y borrar definitivamente recibos quitados.
- [ ] **Fase 5.** Editor de plantillas con campos y varios idiomas.
- [ ] **Fase 6.** RGPD: exportar/borrar datos (exportar y borrar ya están en «Mis datos»), política de privacidad.
- [ ] **Fase 7.** Despliegue y documentación con capturas.
