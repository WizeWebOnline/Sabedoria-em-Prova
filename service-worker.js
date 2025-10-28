const CACHE_NAME = 'sabedoria-em-prova-v3';
const urlsToCache = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
  
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
      .catch(err => console.error('Falha ao cachear recursos:', err))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => 
      Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => caches.delete(name))
      )
    ).then(() => {
      console.log('Cache antigo limpo!');
      return clients.claim();
    })
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignora requisições não-HTTP e solicitações de API (se necessário)
  if (!url.protocol.startsWith('http') || request.url.includes('/api/')) {
    return event.respondWith(fetch(request));
  }

  // Para recursos estáticos: Cache First
  if (urlsToCache.some(resource => request.url.includes(resource))) {
    return event.respondWith(
      caches.match(request).then(cachedResponse => 
        cachedResponse || fetch(request).then(response => {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then(cache => 
            cache.put(request, responseToCache)
          );
          return response;
        })
      )
    );
  }

  // Para outras requisições: Network First
  event.respondWith(
    fetch(request)
      .then(response => {
        // Cache apenas respostas válidas
        if (response.ok && request.method === 'GET') {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then(cache => 
            cache.put(request, responseToCache)
          );
        }
        return response;
      })
      .catch(() => 
        caches.match(request).then(cachedResponse => 
          cachedResponse || new Response('Offline - Conteúdo não disponível', {
            status: 503,
            headers: { 'Content-Type': 'text/plain' }
          })
        )
      )
  );
});