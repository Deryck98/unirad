const CACHE = 'unirad-v404';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'regioes.json', 'emblem.js', 'store.js', 'limites.js', 'svideo.js', 'temporadas.js', 'aniversario.js', 'raiox.js', 'vocesabia.js', 'semana.js', 'mapa.js', 'brincadeiras.js', 'incidencias.js', 'fig/rad/plhoje.svg', 'fig/rad/plnoite.svg', 'fig/rad/plfolga.svg', 'fig/rad/plvivi.svg', 'fig/rad/bicafe.svg', 'fig/rad/bichassi.svg', 'fig/rad/bilaudo.svg', 'fig/rad/biextra.svg', 'fig/rad/biposic.svg', 'fig/rad/bicolega.svg', 'fig/sabe/historia.webp', 'fig/sabe/funciona.webp', 'fig/sabe/protecao.webp', 'fig/sabe/anatomia.webp', 'fig/sabe/tomo.webp', 'fig/sabe/dia.webp', 'fig/sabe/profissao.webp', 'fig/sabe/mao-1895.webp', 'fig/sabe/anodo.webp', 'fig/rx/amei.webp', 'fig/rx/haha.webp', 'fig/rx/palmas.webp', 'fig/rx/uau.webp', 'fig/rx/apoio.webp', 'fonts/bitter-unirad.woff', 'manifest.webmanifest', 'privacidade.html', 'sobre.html', 'termos.html', '404.html', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge.png'];

/* Versão nova: baixa tudo e ESPERA. O app mostra "Nova versão do UniRad pronta"; ao tocar em "Atualizar", o app manda
   'pular' e a versão nova assume na hora (o app recarrega). Se a pessoa ignorar, ela assume na próxima abertura do app.
   'versao' responde o nome da versão (ex.: unirad-v238), mostrado em Perfil › Configurações. */
/* Loja: produto desbloqueado aberto uma vez fica guardado no aparelho (para abrir sem internet no plantão).
   Sair da conta apaga. Com internet, o servidor confere de novo; sem permissão, a cópia é apagada. */
const LOJA = 'unirad-loja';
/* SÓ GUARDA RESPOSTA INTEIRA: a internet pode cair no meio. Lê tudo antes de guardar, confere o tamanho que o servidor anunciou e,
   em página, o fim do arquivo. Erro, pedaço (206) ou resposta cortada nunca entra na cópia. Devolve true se guardou. */
async function inteira(r, caminho) {
  if (!r || r.status !== 200 || r.type === 'opaque') return null;
  let b; try { b = await r.clone().arrayBuffer(); } catch { return null; }
  const n = Number(r.headers.get('content-length') || 0);
  if (!b.byteLength || (n && !r.headers.get('content-encoding') && b.byteLength < n)) return null;
  if (/html/.test(r.headers.get('content-type') || '') || /\.html$/.test(caminho)) { const t = new TextDecoder().decode(b); if (/<html/i.test(t) && !/<\/html>/i.test(t)) return null; }
  return b;
}
async function guarda(c, key, r, caminho, lido) {
  const b = lido || await inteira(r, caminho); if (!b) return false;
  const h = new Headers(r.headers); h.delete('content-encoding'); h.delete('content-length'); /* o conteúdo guardado já está aberto, com o tamanho dele */
  await c.put(key, new Response(b, { status: 200, headers: h }));
  return true;
}
async function lojaLer(req) {
  const c = await caches.open(LOJA), key = new URL(req.url).pathname;
  const guardado = await c.match(key);
  const rede = fetch(req).then(async (r) => {
    if (r.ok) await guarda(c, key, r, key).catch(() => {}); else if (r.status === 401 || r.status === 403 || r.status === 404) await c.delete(key);
    return r;
  });
  if (!guardado) return rede.catch(() => Response.error());
  try { return await Promise.race([rede, new Promise((_, no) => setTimeout(no, 2500))]); } catch { rede.catch(() => {}); return guardado; }
}
/* a cópia da Loja passa de uma versão para a outra: a que estiver cortada (de antes desta conferência) sai e é baixada de novo */
async function lojaConfere() {
  try { const c = await caches.open(LOJA); for (const k of await c.keys()) if (!(await inteira(await c.match(k), new URL(k.url).pathname))) await c.delete(k); } catch { /* confere na próxima versão */ }
}
/* sem estes o app não abre; os outros (ícones, 404) podem faltar: são buscados quando alguém precisar */
const NUCLEO = FILES.filter((f) => !/^(icons\/|fig\/|404)/.test(f));
self.addEventListener('install', (e) => {
  /* baixa tudo da rede (sem a cópia do navegador, que pode estar cortada). Se um arquivo do núcleo não vier inteiro, a versão nova não
     entra agora: a atual continua e o celular tenta de novo depois */
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await Promise.all(FILES.map(async (f) => {
      const foi = await fetch(f, { cache: 'reload' }).then((r) => guarda(c, f, r, f), () => false);
      if (!foi && NUCLEO.includes(f)) throw new Error('Arquivo incompleto: ' + f);
    }));
    await anota(c, 'conferido', Date.now() - PRAZO + 36e5); /* a primeira conferência é 1 hora depois */
  }));
});
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.tipo === 'pular') self.skipWaiting();
  else if (d.tipo === 'versao' && e.ports && e.ports[0]) e.waitUntil(caches.open(CACHE).then((c) => le(c, 'versao')).catch(() => '').then((v) => e.ports[0].postMessage({ versao: v || CACHE })));
  else if (d.tipo === 'abriu') { daRede = false; e.waitUntil(caches.open(CACHE).then((c) => c.delete(nota('abrindo'))).catch(() => {})); }
  else if (d.tipo === 'confere') e.waitUntil(confere(true)); /* o app avisou que a versão nova não conseguiu entrar */
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== LOJA).map((k) => caches.delete(k)))).then(lojaConfere).then(() => self.clients.claim()));
});
/* ABERTURA LEVE: os arquivos do app abrem pela cópia guardada e NÃO são conferidos na rede a cada abertura. A versão nova chega pelo
   sw.js (o celular confere esse arquivo sozinho ao abrir), que baixa tudo e mostra "Nova versão do UniRad pronta".
   Para ninguém ficar preso numa versão velha ou quebrada, há três proteções:
   1. a cada 6 horas de uso (e quando a versão nova não consegue entrar) confere() pergunta ao servidor se algum arquivo mudou. Se mudou e a
      versão nova não vier pelo caminho normal, baixa o que mudou para uma cópia à parte; ela só entra inteira, na abertura seguinte;
   2. o app avisa "abriu" quando a tela aparece. Se a abertura anterior não avisou (cópia estragada), esta vai buscar tudo na rede;
   3. arquivo que falta na cópia vem da rede e é guardado.
   A API e as fotos NUNCA entram no cache (dados pessoais). */
const PRAZO = 6 * 36e5, NOVA = 'unirad-nova';
const nota = (n) => './__' + n, le = async (c, n) => { const r = await c.match(nota(n)); return r ? r.text() : ''; }, anota = (c, n, v) => c.put(nota(n), new Response(String(v)));
const daRaiz = (f) => new URL(f, self.registration.scope).pathname;
const doApp = (cam) => FILES.some((f) => daRaiz(f) === cam) || /^\/(fig|fonts|icons)\//.test(cam) || (/^\/[\w.-]+\.(js|css|json|webmanifest)$/.test(cam) && cam !== '/sw.js');
const iguais = (a, b) => { if (a.byteLength !== b.byteLength) return false; const x = new Uint8Array(a), y = new Uint8Array(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
/* a versão nova está vindo pelo caminho normal? (sw.js com outro número, que o celular consegue instalar) */
async function versaoNoAr() {
  const r = await fetch('sw.js', { cache: 'no-store' }), n = r.ok ? ((await r.text()).match(/unirad-v\d+/) || [''])[0] : '';
  if (n === CACHE) return { n, normal: false };
  try { await self.registration.update(); } catch { return { n, normal: false }; }
  if (self.registration.waiting) return { n, normal: true };
  const w = self.registration.installing; if (!w) return { n, normal: false };
  await new Promise((ok) => { const t = setTimeout(ok, 60000); w.addEventListener('statechange', () => { if (w.state !== 'installing') { clearTimeout(t); ok(); } }); });
  return { n, normal: w.state !== 'redundant' };
}
let conferindo = null;
function confere(ja) { return conferindo || (conferindo = confere0(ja).catch(() => { /* sem internet: tenta na próxima abertura */ }).finally(() => { conferindo = null; })); }
async function confere0(ja) {
  const c = await caches.open(CACHE); if (!ja && Date.now() - Number(await le(c, 'conferido')) < PRAZO) return;
  const v = await versaoNoAr(); if (v.normal) return;
  /* pergunta só "mudou?" (sem mudança, o servidor responde sem mandar o arquivo) */
  const novos = await Promise.all(FILES.map(async (f) => {
    const m = await c.match(f), tag = m && m.headers.get('etag');
    try {
      const r = await fetch(f, tag ? { cache: 'no-store', headers: { 'If-None-Match': tag } } : { cache: 'no-store' });
      if (r.status === 304) return null;
      const b = await inteira(r, f); if (!b) throw new Error(f);
      return m && iguais(b, await m.clone().arrayBuffer()) ? null : { f, r, b };
    } catch (e) { if (NUCLEO.includes(f)) throw e; return null; }
  }));
  const l = novos.filter(Boolean);
  if (l.length) {
    await caches.delete(NOVA); const n = await caches.open(NOVA);
    for (const x of l) await guarda(n, x.f, x.r, x.f, x.b);
    if (v.n && v.n !== CACHE) await anota(n, 'versao', v.n);
    await anota(n, 'pronta', 1); /* só no fim: cópia pela metade não entra */
  }
  /* arquivos já em dia, mas o sw.js novo não entra: o número mostrado é o do que está rodando */
  else if (v.n && v.n !== CACHE) await anota(c, 'versao', v.n);
  await anota(c, 'conferido', Date.now());
}
/* troca pela cópia à parte, antes de a página abrir (nunca no meio do uso) */
async function troca(c) {
  if (!(await caches.has(NOVA))) return;
  const n = await caches.open(NOVA);
  if (await le(n, 'pronta')) {
    for (const k of await n.keys()) if (!k.url.endsWith('/__pronta')) await c.put(k, await n.match(k));
    /* guardados pelo uso (fora da lista): saem, e voltam da rede quando precisar */
    const lista = FILES.map(daRaiz); for (const k of await c.keys()) { const p = new URL(k.url).pathname; if (doApp(p) && !lista.includes(p)) await c.delete(k); }
  }
  await caches.delete(NOVA);
}
/* da rede, com 4 s de prazo; sem internet ou sem resposta, a cópia */
async function redeOuCopia(c, req, key, cam) {
  const m = await c.match(key), rede = fetch(req, { cache: 'reload' }).then(async (r) => { if (!r.ok) throw new Error('erro'); const x = r.clone(); await guarda(c, key, x, cam); return r; });
  if (!m) return rede;
  try { return await Promise.race([rede, new Promise((_, no) => setTimeout(no, 4000))]); } catch { rede.catch(() => {}); return m; }
}
let daRede = false; /* esta abertura busca tudo na rede: a anterior não chegou a mostrar a tela */
async function abrePagina(c) {
  await troca(c); daRede = !!(await le(c, 'abrindo')); await anota(c, 'abrindo', 1);
}
async function arquivoDoApp(e, key, cam, pagina) {
  const c = await caches.open(CACHE);
  if (pagina) await abrePagina(c).catch(() => {});
  if (daRede) { try { return await redeOuCopia(c, pagina ? key : e.request, key, cam); } catch { /* sem rede e sem cópia deste arquivo: segue */ } }
  const m = (await c.match(key).catch(() => undefined)) || (pagina && ((await c.match('./').catch(() => undefined)) || (await c.match('index.html').catch(() => undefined)))); if (m) return m;
  try { const r = await fetch(pagina ? key : e.request); if (r.ok) e.waitUntil(guarda(c, key, r.clone(), cam).catch(() => {})); return r; } catch { return Response.error(); }
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/loja/ler/')) { e.respondWith(lojaLer(req)); return; }
  /* /s/... = publicação compartilhada (página e fotos): sempre da rede, para nada sair do ar depois que o post fica privado ou é apagado.
     /desafio/CÓDIGO: sempre da rede (o servidor leva a /?desafio=CÓDIGO); a cópia da página nesse endereço abria sem estilo (tela vazia) */
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/s/') || url.pathname.startsWith('/desafio/')) return;
  const nav = req.mode === 'navigate', pagina = nav && (url.pathname === daRaiz('./') || url.pathname === daRaiz('index.html'));
  /* página aberta por link (?go=..., ?post=...) usa a mesma cópia da página, sem criar uma por endereço */
  const key = nav ? url.origin + url.pathname : req;
  if (pagina || doApp(url.pathname)) {
    const resp = arquivoDoApp(e, key, url.pathname, pagina); e.respondWith(resp);
    if (pagina) e.waitUntil(resp.then(() => confere(daRede), () => {}));
    return;
  }
  /* páginas feitas pelo servidor (/curso/..., /cv/..., /loja/...): abrem pela cópia e a rede atualiza a cópia por trás */
  const net = fetch(req).then((r) => {
    /* só guarda resposta boa e inteira (erro 404/500 ou arquivo cortado não substitui a cópia que funciona) */
    if (r.ok && r.type === 'basic') { const copy = r.clone(); return { r, guardou: caches.open(CACHE).then((c) => guarda(c, key, copy, url.pathname)).catch(() => {}) }; }
    return { r };
  });
  e.waitUntil(net.then((x) => x.guardou, () => {}));
  const saved = () => caches.match(key).then((m) => m || (nav ? caches.match('./').then((x) => x || caches.match('index.html')) : undefined));
  e.respondWith((async () => {
    const m = await saved().catch(() => undefined);
    if (m) return m;
    try { return (await net).r; } catch { return Response.error(); }
  })());
});

/* Avisos no celular (Web Push) */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'UniRad', { body: d.body || 'Você tem um aviso novo.', icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag: d.tag || 'unirad', renotify: true, data: { url: d.url || './' } }));
});
/* o navegador trocou a ligação com o celular sozinho: refaz e conta ao servidor, mesmo com o app fechado */
self.addEventListener('pushsubscriptionchange', (e) => {
  e.waitUntil((async () => {
    const k = e.oldSubscription && e.oldSubscription.options && e.oldSubscription.options.applicationServerKey;
    const s = e.newSubscription || (k && await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }));
    if (s) await fetch('/api/push/subscribe', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(s) });
  })().catch(() => {}));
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
