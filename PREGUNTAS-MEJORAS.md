# Preguntas para dejar la app de recibos como quieres

Para cambiar la aplicación necesito que contestes a estas preguntas. Si alguna no sabes contestarla, escribe «no lo sé». Puedes responder con el número, por ejemplo: «1.1: nombre y teléfono; 2.3: la a».

**Las más importantes, si tienes prisa:** 1.1, 1.2, 2.1, 2.3, 3.2, 3.5 y 3.8.

> **Estado:** cuestionario respondido y aplicado a la app (diciembre de 2026). Las
> preguntas se conservan más abajo como referencia; el resumen de lo acordado y
> construido está en la sección siguiente.

## Decisiones acordadas y ya aplicadas

### 1. Garaje (plaza de aparcamiento)
- **Datos del inquilino/a:** nombre, DNI/NIE, teléfono y dirección. **Sin matrícula.**
  Se guardan en la ficha de la plaza y se copian en cada recibo y contrato; cada recibo
  guarda el inquilino de su mes, así que al cambiar de inquilino se conserva el histórico.
- **Dónde aparece:** en el PDF del recibo, en el listado de recibos emitidos, en la tabla
  de pagos, en la ficha de la plaza, en el listado de propiedades y en el contrato.
- **Varias plazas:** cada plaza es una propiedad de tipo garaje con su propia tabla.
- **Tabla de pagos** (solo consulta, sin clic de mes) con las columnas: Mes, € alquiler,
  Fecha del ingreso, Del mes de, Inquilino/a, Cantidad ingresada €, Falta y Debe Total.
  - Un mes queda pagado al meter la fecha de pago y generar el recibo; se puede poner una
    cantidad ingresada parcial y deshacer el pago o marcarlo como completo.
  - El IPC actualiza la renta y la deuda se arrastra de un mes a otro. Los meses ya
    transcurridos sin recibo cuentan como pendientes a la última renta conocida; los meses
    futuros no se deben ni suman deuda.
  - Navegación por años (←, Este año, →).
  - Se puede indicar una deuda inicial en la ficha de la plaza.
- **Pestañas del garaje:** Emitir recibo, Tabla de pagos (Pagos) y Recibos emitidos, además
  de Contrato, Comunidad y Rendimiento en el menú de la propiedad.

### 2. Suministros (agua, luz, gas, internet y comunidad)
- Se añaden **Internet** y **Comunidad** a los suministros. **Comunidad está en todas las
  propiedades, también en los garajes** (en la plaza se activa/desactiva en su ficha y en
  «Comunidad»).
- **Flujo de cada factura:** fecha 1, cargo en la cuenta del propietario; fecha 2,
  notificación al inquilino; fecha 3, ingreso del inquilino y «Marcar pagado». Mientras no
  hay fecha de pago, el estado es **«Debe»**. Se puede deshacer el pago.
- **Reparto:** Camas funciona con un solo inquilino pagador y sin reparto
  (`reparto_suministros: 'unico'`): se repercute el importe de cada factura y se da por
  recibido al marcarlo pagado. Arjona funciona con reparto por habitaciones
  (`'habitaciones'`): cada habitación lleva su parte fija en el recibo de alquiler. El
  reparto se elige en la ficha de la casa.
- Los recibos de alquiler van aparte de los suministros; las facturas de suministros se
  gestionan en su propia tabla, sin generar recibo de alquiler.
- **Resumen mensual:** facturas pagadas al propietario, cobrado, recibido y diferencia
  (recibido − pagado), con totales del año y **PDF mensual**.
- Se quitaron los campos de periodo (desde/hasta) del formulario; se mantiene la
  compatibilidad con copias antiguas que los traigan.

### 3. Estructura y menú de cada propiedad
- Orden fijo: **Contrato** (primero, con los datos del inquilino) → **Pagos** (recibos de
  alquiler y suministros) → **Rendimiento**. Después, editar la propiedad.
- En las casas, «Pagos y suministros» agrupa las pestañas Recibos, Pagos, Suministros,
  Historial y Habitaciones. La tabla de pagos del piso (solo lectura) se ve tanto en Pagos
  como en Contrato.

### 4. Contrato
- Se genera automáticamente para casa (habitación) o plaza de garaje, con los datos del
  inquilino y del arrendador, y se valida lo imprescindible.
- Al descargarlo se guarda una **instantánea en el historial** («Contratos guardados»):
  se puede volver a descargar, cargar para corregir y actualizar, o eliminar. Se conserva
  aunque cambie el inquilino o la renta.

### 5. Rendimiento
- Nueva pestaña por vivienda: **ingresos anuales − gastos**, con navegación por años.
- Gastos: **IBI, cuotas de comunidad (también las extraordinarias), reparaciones y
  arreglos, máquinas o útiles nuevos, seguros y otros**, con descripción, fecha y nota.
- Ingresos: recibos de alquiler emitidos en el año, suministros cobrados en viviendas de
  inquilino único y, en garajes, las cantidades ingresadas de los recibos de la plaza.

### 6. Copias y móvil
- Las copias exportadas incluyen contratos y gastos (versión 2) y las copias antiguas
  (versión 1) se importan sin problema.
- La interfaz es adaptable: se puede usar en móvil y tablet además del ordenador.

## Antes de empezar: cómo estaba la app (referencia)

- **Garajes:** al emitir un recibo solo se piden fecha, mes, año, precio e IPC. No hay ningún hueco para el inquilino, así que su nombre no aparece ni en la pantalla ni en el PDF. Tampoco hay tabla de pagos como en las casas.
- **Casas (como Arjona):** en «Recibos de alquiler → Pagos» hay una tabla con una fila por habitación y una columna por mes. Los meses pagados llevan ✓ y los pendientes están vacíos. Al emitir un recibo, el mes se marca con ✓ solo.
- **Agua, luz y gas:** se puede apuntar una factura por cada suministro (agua, luz o gas) y mes, con su importe. Hay un resumen del año que compara lo que pagas con lo que se cobra a las habitaciones, pero no hay tabla de ✓.

## 1. Garaje: nombre del inquilino

**1.1.** ¿Qué datos del inquilino del garaje quieres guardar? Di cuáles te gustaría tener y cuáles son obligatorios.
- Nombre
- DNI / NIE
- Teléfono
- Dirección
- Matrícula del coche
- Otro: ________________

**1.2.** ¿Dónde quieres escribirlos?
- a) En la ficha del garaje (se escriben una vez y valen para todos los recibos)
- b) En cada recibo (se escriben cada vez; así, si cambia el inquilino, cada recibo guarda el suyo)
- c) En los dos sitios

**1.3.** Si algún día cambia el inquilino del garaje, ¿quieres que los recibos antiguos sigan mostrando el nombre del inquilino anterior? Sí / No

**1.4.** ¿Dónde quieres que aparezca el nombre del inquilino?
- a) En el PDF del recibo
- b) En la lista de recibos emitidos
- c) En la tabla de pagos
- d) En la ficha del garaje
- e) En todos los sitios

**1.5.** En el PDF del recibo del garaje, además del nombre, ¿quieres que salga algo más? (DNI, teléfono, matrícula…): ________________

## 2. Garaje: la «tablita» de recibos pagados

**2.1.** Cuando dices «la tablita de los recibos que ya se han ido pagando, como en el piso de Arjona», ¿te refieres a la misma tabla que sale en Arjona en «Recibos de alquiler → Pagos» (habitaciones en un lado, los 12 meses en el otro y un ✓ en los pagados)?
- Sí
- No, es otra cosa: ________________

**2.2.** ¿En el garaje hay una sola plaza o varias? ¿Quieres que haya una fila por plaza o una sola fila? ________________

**2.3.** En la tabla del garaje, ¿cuándo debe aparecer un mes como pagado?
- a) Automáticamente cuando se emite el recibo de ese mes (como en las habitaciones)
- b) Marcándolo a mano con un clic, aunque no se haya emitido el recibo
- c) Las dos cosas

**2.4.** ¿Quieres poder quitar el ✓ y volver a dejar el mes como pendiente? Sí / No

**2.5.** ¿Quieres que al pulsar un mes se vean debajo los recibos de ese mes (como en Arjona)? Sí / No

**2.6.** ¿Quieres cambiar de año con flechas (año anterior, este año, año siguiente)? Sí / No

**2.7.** En cada casilla, ¿basta con el ✓ o quieres ver también el importe pagado? ________________

**2.8.** ¿Dónde prefieres la tabla?
- a) En una pestaña nueva «Pagos» dentro del garaje, al lado de «Emitir recibo» y «Recibos emitidos»
- b) En la misma pantalla que los recibos emitidos
- c) Otra idea: ________________

**2.9.** ¿Quieres que el nombre del inquilino salga en cada fila de la tabla (al lado de la plaza)? Sí / No

## 3. Agua, luz y gas del piso de Camas

**3.1.** En Camas, ¿qué suministros hay que llevar? Agua / Luz / Gas / Otro: ________________

**3.2.** ¿Qué significa «los suministros del piso de Camas que va pagando»? Elige lo que más se parezca:
- a) Voy pagando las facturas de agua, luz y gas del piso y quiero apuntar mes a mes cuáles ya están pagadas
- b) Los inquilinos de Camas me van pagando los suministros y quiero apuntar qué habitación y qué mes me han pagado
- c) Las dos cosas
- d) Otra cosa: ________________

**3.3.** Cuéntalo con tus palabras: ¿quiénes viven en Camas y quién paga las facturas? (por ejemplo: «3 habitaciones alquiladas, las facturas las pago yo y luego se lo reparto a los inquilinos») ________________

**3.4.** ¿Qué quieres poder marcar en cada mes? (puedes marcar varias)
- Que la factura ya está apuntada (con su importe)
- Que ya he pagado la factura a la compañía
- Que ya se lo he cobrado al inquilino
- Que el inquilino ya me lo ha pagado
- Otra cosa: ________________

**3.5.** Dijiste «marcar meses, tipo de gasto y un tercer dato que no recuerdas». ¿Cuál de estas opciones se parece más a la tabla que imaginas?
- a) Filas: habitaciones. Columnas: los 12 meses. Unas pestañas arriba para elegir Agua, Luz o Gas. Marco ✓ en la casilla de la habitación y el mes
- b) Filas: agua, luz y gas. Columnas: los 12 meses. Al pulsar en una casilla veo o marco las habitaciones
- c) Filas: los 12 meses. Columnas: agua, luz y gas. Al pulsar en una casilla veo o marco las habitaciones
- d) Otra: ________________

  *(El tercer dato que no recuerdas seguramente es uno de estos: la habitación, si está pagado o pendiente, el importe o la compañía.)*

**3.6.** Cuando dices «tipo de habitación», ¿a qué te referías?
- a) A la habitación concreta (Habitación 1, Habitación 2…)
- b) Al inquilino que vive en ella
- c) A otra cosa: ________________

**3.7.** ¿Qué te gustaría apuntar de cada factura? (marca lo que uses)
- Suministro (agua, luz o gas)
- Mes y año
- Importe
- Compañía
- Fecha en que la pagas
- Periodo de la factura (desde / hasta)
- Nota

**3.8.** ¿Cómo se reparte el gasto entre las habitaciones de Camas?
- a) A partes iguales
- b) Una cantidad fija por habitación (por ejemplo, 30 € cada una)
- c) Depende del consumo de cada habitación
- d) No se reparte, lo pago yo entera
- e) Otro: ________________

**3.9.** Si hay que apuntar por habitación, ¿basta con marcar ✓ (pagado / no pagado) o quieres poner también cuántos euros paga cada habitación de agua, de luz y de gas por separado?
- a) Basta con ✓
- b) Quiero poner importes separados por suministro
- c) Otro: ________________

**3.10.** En Camas, ¿los suministros van dentro del recibo de alquiler de la habitación o se cobran aparte? (En la app, el recibo de habitación lleva una cantidad de «suministros»)
- a) Van dentro del recibo, como ahora
- b) Se cobran aparte
- c) No hay recibos de alquiler en Camas
- d) No lo sé / Otra: ________________

**3.11.** La tabla nueva, ¿debe sustituir al «Resumen mensual» que hay ahora o ser una pestaña nueva aparte?
- a) Una pestaña nueva «Pagos» y el resumen se queda igual
- b) Sustituir al resumen
- c) Otra: ________________

**3.12.** ¿En qué casas quieres esto? Solo en Camas / En todas las casas que gestiones

## 4. Cuadrícula en el Contrato y en general

**4.1.** ¿Quieres ver la tabla de pagos (meses con ✓) también dentro de la pantalla del Contrato? Sí / No

**4.2.** Si sí: ¿de todo el piso o solo de la habitación que estoy contratando? ________________

**4.3.** Si sí: ¿solo para mirar o también para marcar los meses? ________________

**4.4.** ¿Te parece bien que sea una pestaña nueva «Pagos» dentro del Contrato, junto a «Datos» e «Inventario»? Sí / No

**4.5.** En la tabla de pagos de las habitaciones (la de Arjona), ¿cambiarías algo? (ver el importe, ver el nombre del inquilino, etc.) ________________

## 5. Otras cosas

**5.1.** ¿En qué aparatos usas la app? Móvil (Android / iPhone), tablet, ordenador: ________________

**5.2.** ¿Se te ocurre algo más que quieras cambiar o añadir? ________________
