import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const CACHE_PREFIX = 'nutricalc-offline-'
const PUBLIC_ASSETS = ['manifest.webmanifest', 'favicon.svg']

function addOutputToHash(hash, fileName, output) {
  hash.update(fileName)

  if (output.type === 'chunk') {
    hash.update(output.code)
    return
  }

  hash.update(
    typeof output.source === 'string'
      ? output.source
      : Buffer.from(output.source),
  )
}

function createServiceWorkerSource(cacheName, precacheUrls) {
  return `const CACHE_PREFIX = ${JSON.stringify(CACHE_PREFIX)}
const CACHE_NAME = ${JSON.stringify(cacheName)}
const APP_SHELL = ${JSON.stringify(precacheUrls, null, 2)}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter(
              (cacheName) =>
                cacheName.startsWith(CACHE_PREFIX) && cacheName !== CACHE_NAME,
            )
            .map((cacheName) => caches.delete(cacheName)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const requestUrl = new URL(request.url)

  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) {
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        return (
          (await caches.match('/index.html', { ignoreVary: true })) ||
          (await caches.match('/', { ignoreVary: true })) ||
          Response.error()
        )
      }),
    )
    return
  }

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse

      return fetch(request).then((networkResponse) => {
        if (networkResponse.ok) {
          const responseCopy = networkResponse.clone()
          event.waitUntil(
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, responseCopy)),
          )
        }

        return networkResponse
      })
    }),
  )
})
`
}

export function offlineServiceWorker() {
  let config

  return {
    name: 'nutricalc-offline-service-worker',
    apply: 'build',
    configResolved(resolvedConfig) {
      config = resolvedConfig
    },
    generateBundle(_options, bundle) {
      const hash = createHash('sha256')
      const emittedFiles = Object.keys(bundle).sort()

      emittedFiles.forEach((fileName) => {
        addOutputToHash(hash, fileName, bundle[fileName])
      })

      PUBLIC_ASSETS.forEach((fileName) => {
        hash.update(fileName)
        hash.update(readFileSync(resolve(config.publicDir, fileName)))
      })

      hash.update('nutricalc-service-worker-v1')

      const cacheName = `${CACHE_PREFIX}${hash.digest('hex').slice(0, 12)}`
      const precacheUrls = [
        '/',
        '/index.html',
        ...PUBLIC_ASSETS.map((fileName) => `/${fileName}`),
        ...emittedFiles.map((fileName) => `/${fileName}`),
      ].filter((url, index, urls) => urls.indexOf(url) === index)

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: createServiceWorkerSource(cacheName, precacheUrls),
      })
    },
  }
}
