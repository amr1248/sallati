// Service worker: makes the installed app open reliably and gives a clear offline page.
//
// What it caches is deliberately narrow: the offline page, the app icons, and - only as a fallback
// when the network is down - the stylesheet and images. Prices, stock, the cart, order tracking,
// the account endpoints and every script are always fetched from the network, so a customer can
// never be shown a stale price or stale stock by this worker.
const VERSION = 'sallati-pwa-v4';
const CACHE = VERSION + '-static';
const OFFLINE_URL = '/offline';
const PRECACHE = [OFFLINE_URL, '/icon-192.png', '/icon-512.png', '/favicon-32.png', '/apple-touch-icon.png', '/icon-maskable-192.png', '/icon-maskable-512.png', '/img/sallati-cart-mark.png', '/style.css'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(PRECACHE); })
      .catch(function () {})
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('sallati-pwa-') === 0 && k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isNeverCached(path) {
  return path.indexOf('/api/') === 0 ||
    path === '/stock.json' ||
    /^\/(queue|orders)\/?$/i.test(path) ||
    path.indexOf('/track/') === 0 ||
    path.indexOf('/setup/') === 0 ||
    /\.json$/i.test(path) ||
    /\.js$/i.test(path);
}

function cacheableAsset(path) {
  return /\.(css|png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(path);
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isNeverCached(url.pathname)) return;

  // Pages are always network-first; when the network is gone the customer gets the offline page.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(function () {
        return caches.match(OFFLINE_URL).then(function (hit) {
          return hit || new Response('<!doctype html><meta charset="utf-8"><p>مفيش اتصال بالنت.</p>', {
            status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        });
      })
    );
    return;
  }

  // Styles and images: fresh copy from the network first, the cached copy only as an offline fallback.
  if (cacheableAsset(url.pathname)) {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(function (c) { c.put(request, copy); }).catch(function () {});
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (hit) {
          return hit || new Response('', { status: 504, statusText: 'offline' });
        });
      })
    );
  }
});

// إشعارات الموبايل: بتظهر لما ينزل جديد، والضغط عليها بيفتح الموقع.
self.addEventListener('push', function (event) {
  var d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'سَلّتي', {
    body: d.body || '',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || 'sallati',
    icon: '/icon-192.png',
    badge: '/favicon-32.png',
    data: { url: d.url || '/' }
  }));
});
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if (String(list[i].url).indexOf(url) >= 0) return list[i].focus(); }
    return clients.openWindow(url);
  }));
});
