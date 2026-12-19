import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'

/**
 * Genera dist/sw.js después de compilar: precachea todos los archivos de la app
 * (HTML, JS, CSS, iconos y manifest) para que funcione sin conexión y como app instalable.
 */
function serviceWorker(): Plugin {
  return {
    name: 'recibos-service-worker',
    apply: 'build',
    closeBundle() {
      const dist = join(process.cwd(), 'dist')
      const archivos: string[] = []
      const recorrer = (dir: string) => {
        for (const nombre of readdirSync(dir)) {
          const ruta = join(dir, nombre)
          if (statSync(ruta).isDirectory()) recorrer(ruta)
          else if (nombre !== 'sw.js') archivos.push(relative(dist, ruta).split(sep).join('/'))
        }
      }
      recorrer(dist)

      const lista = ['./', ...archivos.map(a => './' + a)]
      const huella = createHash('sha256')
      huella.update(lista.join('|'))
      for (const a of archivos) huella.update(readFileSync(join(dist, a)))
      const version = huella.digest('hex').slice(0, 12)

      const sw = `// Generado automáticamente al compilar. No editar a mano.
const CACHE = 'recibos-alquiler-${version}'
const ARCHIVOS = ${JSON.stringify(lista)}

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ARCHIVOS)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(c => c.startsWith('recibos-alquiler-') && c !== CACHE).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', evento => {
  const req = evento.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const guardada = await cache.match(req, { ignoreSearch: true })
    if (guardada) return guardada
    if (req.mode === 'navigate') {
      const inicio = (await cache.match('./index.html')) || (await cache.match('./'))
      if (inicio) return inicio
    }
    try {
      const respuesta = await fetch(req)
      if (respuesta && respuesta.ok) cache.put(req, respuesta.clone())
      return respuesta
    } catch (e) {
      const inicio = (await cache.match('./index.html')) || (await cache.match('./'))
      if (inicio) return inicio
      return new Response('Sin conexión', { status: 503, statusText: 'Sin conexión' })
    }
  })())
})
`
      writeFileSync(join(dist, 'sw.js'), sw)
    },
  }
}

export default defineConfig({ base: './', plugins: [react(), serviceWorker()], test: { environment: 'node' } })
