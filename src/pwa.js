export const OFFLINE_READY_EVENT = 'nutricalc:offline-ready'

export function offlineSupportIsReady() {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.dataset.offlineReady === 'true'
  )
}

function notifyOfflineReady() {
  document.documentElement.dataset.offlineReady = 'true'
  window.dispatchEvent(new CustomEvent(OFFLINE_READY_EVENT))
}

export function registerOfflineSupport() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  async function register() {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      })

      await navigator.serviceWorker.ready

      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => {
          navigator.serviceWorker.addEventListener('controllerchange', resolve, {
            once: true,
          })
        })
      }

      notifyOfflineReady()
      registration.update().catch(() => {
        // Sin conexión no hay una versión nueva que consultar.
      })
    } catch {
      // La calculadora sigue funcionando en línea si el navegador no admite el registro.
    }
  }

  if (document.readyState === 'complete') {
    register()
  } else {
    window.addEventListener('load', register, { once: true })
  }
}
