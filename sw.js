const CACHE_NAME = 'modix-pwa-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './src/styles/main.css',
  './src/app.js',
  './src/3d/avatarEngine.js',
  './src/services/apiAdapters.js',
  './src/services/fashionAdvisor.js',
  './assets/icons/icon-512.jpg',
  './assets/garments/blazer.jpg',
  './assets/garments/shirt.jpg',
  './assets/garments/trousers.jpg',
  './assets/models/look-blazer.jpg',
  './assets/models/look-shirt.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return (
        cached ||
        fetch(event.request)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
            }
            return res;
          })
          .catch(() => cached)
      );
    })
  );
});
