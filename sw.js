const CACHE_NAME = 'rouanet-v4';
const ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// Instala o Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Ativa e limpa caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Intercepta requisições
self.addEventListener('fetch', (event) => {
  // 1. Não intercepta Webhooks (n8n)
  if (event.request.url.includes('webhook')) {
    return;
  }

  // 2. Network First para HTML/JS (sempre pega a versão mais nova)
  if (event.request.mode === 'navigate' || event.request.url.endsWith('.html') || event.request.url.endsWith('.js')) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
          return networkResponse;
        })
        .catch(() => caches.match(event.request))
    );
  } else {
    // 3. Cache First para imagens/fontes
    event.respondWith(
      caches.match(event.request).then((response) => response || fetch(event.request))
    );
  }
});