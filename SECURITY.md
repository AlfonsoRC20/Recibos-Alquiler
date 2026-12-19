# Seguridad y privacidad

## Dónde viven los datos

- Todo (perfil, propiedades, inquilinos, recibos, pagos, facturas) se guarda en el
  **almacenamiento local del navegador** (IndexedDB) del dispositivo donde usas la app.
- No hay servidor ni base de datos en internet: la app no envía tus datos a ningún sitio.
- Por tanto, el repositorio público solo contiene código: quien lo clone o use la demo
  tendrá su propia app vacía con sus propios datos locales.

## Límites de la protección

- Los datos locales **no están cifrados**. Cualquiera con acceso a tu dispositivo y a tu
  perfil de navegador desbloqueado podría abrirlos.
- El **PIN opcional** es solo una barrera de acceso (se guarda como hash PBKDF2, nunca en
  claro). No cifra la base de datos y no se puede recuperar si se olvida.
- Las **copias de seguridad JSON** contienen datos personales sin cifrar. Guárdalas en un
  lugar privado (tu nube personal, un pendrive) y bórralas cuando ya no las necesites.
  Puedes cifrarlas con 7-Zip o similar antes de subirlas a algún sitio.

## Reglas del repositorio

- No subir contratos, recibos, hojas de cálculo, copias JSON ni copias de DNI.
- No subir archivos `.env` ni claves.
- Los datos reales viven fuera del repositorio (`Datos Reales/` y `datos-reales/` están
  ignorados por Git).
- Las copias `recibos-alquiler-copia-*.json` y `copia*.json` están bloqueadas por
  `.gitignore` y comprobadas en CI.
- Si se sube un dato sensible por error, borrarlo con un commit **no basta**: sigue en el
  historial. Hay que reescribir el historial o crear un repositorio nuevo.

## Revisión antes de publicar cambios

```
git log -p | grep -iE "dni|iban|@|\+34|\+39"
```

## Aviso

Este proyecto trata datos personales de terceros (inquilinos). Quien lo use es
responsable de cumplir el RGPD y la normativa aplicable.

## Notas sobre los recibos

Los PDF se generan sin firma digital. Si necesitas firmarlos, hazlo después con una
herramienta como Autofirma.

## Reportar un problema de seguridad

Abre un *Security advisory* privado en la pestaña Security del repositorio.
