// Lightweight Service Worker enabling PWA Install to Device (without caching live API calls)
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Always pass requests through to network so live inventory/bookings are never stale
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request));
});
