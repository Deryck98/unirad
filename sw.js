const CACHE = 'unirad-v143';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'emblem.js', 'store.js', 'fonts/bitter-unirad.woff', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Rede primeiro (pega atualização), cache se estiver offline. A API e as fotos NUNCA entram no cache (dados pessoais). */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).pathname.startsWith('/api/')) return;
  e.respondWith(
    fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html')))
  );
});

/* Avisos no celular (Web Push) */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'UniRad', { body: d.body || 'Você tem um aviso novo.', icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag: d.tag || 'unirad', renotify: true, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const url = (e.notification.data && e.notification.data.url) || './';
    const go = (() => { try { return new URL(url, self.location.origin).searchParams.get('go'); } catch { return null; } })();
    for (const c of cs) { if ('focus' in c) { if (go) c.postMessage({ go }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
