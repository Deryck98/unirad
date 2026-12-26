const CACHE = 'unirad-v335';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'regioes.json', 'emblem.js', 'store.js', 'limites.js', 'svideo.js', 'fonts/bitter-unirad.woff', 'manifest.webmanifest', 'privacidade.html', 'sobre.html', 'termos.html', '404.html', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge.png'];

/* Versão nova: baixa tudo e ESPERA. O app mostra "Nova versão do UniRad pronta"; ao tocar em "Atualizar", o app manda
   'pular' e a versão nova assume na hora (o app recarrega). Se a pessoa ignorar, ela assume na próxima abertura do app.
   'versao' responde o nome da versão (ex.: unirad-v238), mostrado em Perfil › Configurações. */
/* Loja: produto desbloqueado aberto uma vez fica guardado no aparelho (para abrir sem internet no plantão).
   Sair da conta apaga. Com internet, o servidor confere de novo; sem permissão, a cópia é apagada. */
const LOJA = 'unirad-loja';
async function lojaLer(req) {
  const c = await caches.open(LOJA), key = new URL(req.url).pathname;
  const guardado = await c.match(key);
  const rede = fetch(req).then(async (r) => {
    if (r.ok) c.put(key, r.clone()).catch(() => {}); else if (r.status === 401 || r.status === 403 || r.status === 404) await c.delete(key);
    return r;
  });
  if (!guardado) return rede.catch(() => Response.error());
  try { return await Promise.race([rede, new Promise((_, no) => setTimeout(no, 2500))]); } catch { rede.catch(() => {}); return guardado; }
}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.tipo === 'pular') self.skipWaiting();
  else if (d.tipo === 'versao' && e.ports && e.ports[0]) e.ports[0].postMessage({ versao: CACHE });
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== LOJA).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Cópia salva primeiro: os arquivos do app (página, app.js, estilos, fontes...) abrem NA HORA pela cópia guardada,
   e a rede atualiza a cópia por trás (vale na próxima abertura). Sem cópia (primeira vez), usa a rede.
   A versão nova do app não fica presa: ela chega pelo sw.js novo (o celular confere ao abrir), que baixa tudo de novo
   e mostra "Nova versão do UniRad pronta". A API e as fotos NUNCA entram no cache (dados pessoais). */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/loja/ler/')) { e.respondWith(lojaLer(req)); return; }
  /* /s/... = publicação compartilhada (página e fotos): sempre da rede, para nada sair do ar depois que o post fica privado ou é apagado.
     /desafio/CÓDIGO: sempre da rede (o servidor leva a /?desafio=CÓDIGO); a cópia da página nesse endereço abria sem estilo (tela vazia) */
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/s/') || url.pathname.startsWith('/desafio/')) return;
  const nav = req.mode === 'navigate';
  /* página aberta por link (?go=..., ?post=...) usa a mesma cópia da página, sem criar uma por endereço */
  const key = nav ? url.origin + url.pathname : req;
  const net = fetch(req).then((r) => {
    /* só guarda resposta boa (erro 404/500 não substitui a cópia que funciona) */
    if (r.ok && r.type === 'basic') { const copy = r.clone(); return caches.open(CACHE).then((c) => c.put(key, copy)).then(() => r, () => r); }
    return r;
  });
  e.waitUntil(net.then(() => {}, () => {}));
  const saved = () => caches.match(key).then((m) => m || (nav ? caches.match('./').then((x) => x || caches.match('index.html')) : undefined));
  e.respondWith((async () => {
    const m = await saved().catch(() => undefined);
    if (m) return m;
    try { return await net; } catch { return Response.error(); }
  })());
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
