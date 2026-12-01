/**
 * Plantilla del Service Worker de Calculadora eléctrica IEBA.
 * El plugin de Vite inyecta la versión de caché y la lista exacta de activos del build.
 */

/** Nombre versionado de la caché de precarga. */
const NOMBRE_CACHE = __CACHE_VERSION__;

/** Lista exacta de recursos locales a precachear en la instalación. */
const RECURSOS_PRECACHE = __PRECACHE_URLS__;

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(NOMBRE_CACHE).then((cache) => cache.addAll(RECURSOS_PRECACHE)));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(
          claves
            .filter((clave) => clave !== NOMBRE_CACHE)
            .map((claveVieja) => caches.delete(claveVieja)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (evento) => {
  if (evento.data && evento.data.tipo === 'APLICAR_ACTUALIZACION') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (evento) => {
  const solicitud = evento.request;
  if (solicitud.method !== 'GET') return;

  const url = new URL(solicitud.url);
  if (url.origin !== self.location.origin) {
    // Política offline estricta: no se realizan solicitudes a orígenes externos.
    return;
  }

  evento.respondWith(
    caches.match(solicitud, { ignoreSearch: true }).then((respuestaCache) => {
      if (respuestaCache) {
        return respuestaCache;
      }
      if (solicitud.mode === 'navigate') {
        return caches.match('./index.html').then((indice) => indice || fetch(solicitud));
      }
      return fetch(solicitud).then((respuestaRed) => {
        if (respuestaRed && respuestaRed.status === 200 && respuestaRed.type === 'basic') {
          const copia = respuestaRed.clone();
          void caches.open(NOMBRE_CACHE).then((cache) => cache.put(solicitud, copia));
        }
        return respuestaRed;
      });
    }),
  );
});
