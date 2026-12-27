/* ABERTURA LEVE (jan/2027): com a versão igual, o app abre sem baixar nem conferir os arquivos; versão nova sempre chega; cópia ou servidor
   quebrado não prende ninguém. Um servidor de teste imita a hospedagem (compressão, ETag) e conta os pedidos; a API vem do servidor local.
   No código antigo falha. Uso: node testes/abertura-leve.cjs (PARTE=peso|troca|offline|copia|servidor roda só uma) */
const { chromium, devices } = require('playwright');
const http = require('http'), zlib = require('zlib'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const API = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '', quer = (n) => !process.env.PARTE || process.env.PARTE.split(',').includes(n);
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 400) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
/* conjuntos de arquivos: o de agora; a v348 (a última que conferia tudo a cada abertura); e versões inventadas, com uma marca em app.js */
const disco = (f) => { const p = path.join(ROOT, f); return fs.existsSync(p) && fs.statSync(p).isFile() ? fs.readFileSync(p) : null; };
const git = (f) => { try { return execFileSync('git', ['show', `${V348}:${f}`], { cwd: process.env.REPO || ROOT, maxBuffer: 3e7, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } }, V348 = '4a78ac2', memo = new Map();
const v348 = (f) => { if (!memo.has(f)) memo.set(f, git(f)); return memo.get(f); };
const N = Number(/unirad-v(\d+)/.exec(disco('sw.js'))[1]);
const versao = (n, marca, troca = {}) => (f) => { if (f in troca) return troca[f]; const b = disco(f); if (f === 'sw.js') return Buffer.from(b.toString().replace(/unirad-v\d+/, 'unirad-v' + n)); return f === 'app.js' ? Buffer.concat([b, Buffer.from(`\ndocument.documentElement.dataset.marca = '${marca}';\n`)]) : b; };
const NADA = { status: 404 }, ERRO = { status: 500 };
function sobe(arquivos) {
  const br = new Map(), s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), it = { p: u.pathname, st: 0, b: 0 }; s.log.push(it);
    const fim = (st, h, b = Buffer.alloc(0)) => { it.st = st; it.b = b.length; r.writeHead(st, h); r.end(b); };
    if (s.fora) return q.socket.destroy();
    if (u.pathname.startsWith('/api/')) { const x = http.request(API + q.url, { method: q.method, headers: { ...q.headers, host: new URL(API).host, origin: API } }, (y) => { const c = []; y.on('data', (d) => c.push(d)); y.on('end', () => { const h = { ...y.headers }; delete h['transfer-encoding']; delete h['content-length']; fim(y.statusCode, h, Buffer.concat(c)); }); }); x.on('error', () => fim(502, {})); q.pipe(x); return; }
    const f = u.pathname === '/' ? 'index.html' : u.pathname.slice(1), a = s.arquivos(f); if (!a || a.status) return fim(a ? a.status : 404, { 'content-type': 'text/plain' }, Buffer.from('erro'));
    const tag = 'W/"' + crypto.createHash('md5').update(a).digest('hex') + '"', h = { 'content-type': TIPO[path.extname(f)] || 'application/octet-stream', 'cache-control': 'public, max-age=0, must-revalidate', etag: tag };
    if (q.headers['if-none-match'] === tag) return fim(304, h);
    if (/\.(html|js|css|json|svg|webmanifest)$/.test(f)) { if (!br.has(tag)) br.set(tag, zlib.brotliCompressSync(a, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })); return fim(200, { ...h, 'content-encoding': 'br' }, br.get(tag)); }
    fim(200, h, a);
  });
  Object.assign(s, { log: [], fora: false, arquivos }); return new Promise((r) => s.listen(0, '127.0.0.1', () => { s.url = 'http://localhost:' + s.address().port; r(s); }));
}
(async () => {
  const br = await chromium.launch();
  const conta = await (async () => { const r = await fetch(API + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name: 'Conta Exemplo', email: `al${Date.now()}${process.pid}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 8e5)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false }) }); if (r.status !== 201) throw new Error(await r.text()); return /unirad_session=([^;]+)/.exec(r.headers.get('set-cookie'))[1]; })();
  /* um celular novo, com o app já instalado naquele conjunto de arquivos */
  const celular = async (arquivos) => {
    const s = await sobe(arquivos), c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce', colorScheme: process.env.TEMA === 'escuro' ? 'dark' : 'light' }), erros = [];
    await c.addCookies([{ name: 'unirad_session', value: conta, url: s.url }]);
    await c.addInitScript(([now, tema]) => { for (const [a, z] of Object.entries({ 'unirad-tema': tema, 'unirad-install-x': '1', 'unirad-push-ask': String(now), unirad_inst_hide: String(now + 9e9) })) try { localStorage.setItem(a, z); } catch { /* página em branco */ } }, [Date.now(), process.env.TEMA || 'claro']);
    const x = { s, c, erros, p: null };
    x.abre = async (go = '/') => { if (x.p) await x.p.close(); s.log.length = 0; x.p = await c.newPage(); x.p.on('pageerror', (e) => erros.push(String(e))); await x.p.goto(s.url + go).catch(() => {}); return x.p.waitForFunction(() => !!document.querySelector('nav.nav, [data-action="boot-retry"], [data-action="go-login"]') || /Sem internet|Sem conexão/.test(document.body.innerText), null, { timeout: 9000 }).then(() => true, () => false); };
    x.app = () => s.log.filter((l) => !l.p.startsWith('/api/')); x.baixou = () => x.app().filter((l) => l.st === 200 && l.p !== '/sw.js').map((l) => l.p);
    x.roda = () => x.p.evaluate(() => document.documentElement.dataset.marca || '');
    x.numero = () => x.p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return new Promise((ok) => { const ch = new MessageChannel(); ch.port1.onmessage = (e) => ok(Number(/\d+/.exec(e.data.versao)[0])); r.active.postMessage({ tipo: 'versao' }, [ch.port2]); setTimeout(() => ok(0), 2000); }); });
    x.config = async () => { await x.p.evaluate(() => document.querySelector('.nav [data-t="perfil"]').click()); await x.p.click('[data-action="cfg-open"]', { timeout: 6000 }); return x.p.waitForFunction(() => /Versão \d+/.test((document.getElementById('vernum') || {}).textContent || ''), null, { timeout: 7000 }).then(() => x.p.evaluate(() => Number(/\d+/.exec(document.getElementById('vernum').textContent)[0])), () => 0); };
    x.faixa = (t = 9000) => x.p.waitForFunction(() => { const b = document.getElementById('verbar'); return b && !b.hidden && b.offsetHeight > 0; }, null, { timeout: t }).then(() => true, () => false);
    x.passou = () => x.p.evaluate(async () => { for (const k of await caches.keys()) if (/^unirad-v/.test(k)) await (await caches.open(k)).put('./__conferido', new Response('0')); }); /* como se 6 horas tivessem passado */
    x.atualiza = async () => { await Promise.all([x.p.waitForEvent('load', { timeout: 12000 }), x.p.click('[data-action="ver-atualizar"]')]); return x.p.waitForSelector('nav.nav', { timeout: 9000 }).then(() => true, () => false); };
    x.fim = async () => { await c.close(); s.close(); s.closeAllConnections(); };
    await x.abre(); await x.p.evaluate(async () => { await navigator.serviceWorker.ready; }); await x.p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 12000 }); await sleep(300); return x;
  };
  const parte = async (n, f) => { if (!quer(n)) return; try { await f(); } catch (e) { check(`${n}: sem erro no teste`, false, String(e.stack || e)); } };

  await parte('peso', async () => {
    const x = await celular(versao(N, 'A')); await x.abre(); await sleep(1500); await x.abre(); await sleep(2500);
    const a = x.app(); console.log(`    versão igual: ${a.length} pedido(s) de arquivos: ${a.map((l) => l.p + ' ' + l.st).join(', ')}`);
    check('versão igual: só pergunta se há versão nova, sem conferir os outros arquivos', a.length <= 2 && a.every((l) => l.p === '/sw.js'), a);
    const cd = await x.c.newCDPSession(x.p); await cd.send('Network.clearBrowserCache'); await x.abre(); await sleep(2500);
    console.log(`    com a cópia do navegador limpa: ${x.baixou().length} arquivo(s), ${Math.round(x.app().reduce((n, l) => n + l.b, 0) / 1024)} KB`); check('celular que limpou a cópia do navegador: nada é baixado de novo', !x.baixou().length, x.baixou());
    await x.passou(); await x.abre(); await sleep(3000); check('conferência de 6 em 6 horas: só pergunta, sem baixar', x.app().length > 5 && !x.baixou().length, x.app()); await x.abre(); await sleep(1500); check('e não repete na abertura seguinte', x.app().every((l) => l.p === '/sw.js'), x.app());
    check('sem erros na página', !x.erros.length, x.erros); await x.fim();
  });
  await parte('troca', async () => {
    if (!v348('sw.js')) check('os arquivos da v348 estão no histórico do repositório', false);
    for (const [de, nome] of [[v348, 'v348'], [versao(N, 'A'), 'v' + N]]) {
      const M = nome === 'v348' ? N : N + 1, x = await celular(de), y = await celular(de); await Promise.all([x.abre(), y.abre()]); const antes = await x.numero(); check(`${nome}: aparelho com a versão antiga guardada`, antes === Number(nome.slice(1)), antes);
      x.s.arquivos = y.s.arquivos = versao(M, 'NOVA'); await Promise.all([x.abre(), y.abre()]); const f = await x.faixa(12000); check(`${nome} → v${M}: aparece "Nova versão do UniRad pronta"`, f); if (CAP && f) await x.p.screenshot({ path: path.join(CAP, `faixa-${nome}.png`) });
      check(`${nome} → v${M}: "Atualizar" abre a versão nova`, f && (await x.atualiza()) && (await x.roda()) === 'NOVA' && (await x.numero()) === M, [await x.roda(), await x.numero()]);
      const cfg = await x.config(); check(`${nome} → v${M}: Configurações mostra a versão que está rodando`, cfg === M, cfg); if (CAP) { await x.p.$eval('#vernum', (e) => e.scrollIntoView({ block: 'center' })); await sleep(4000); /* espera o "UniRad atualizado" sair */ await x.p.screenshot({ path: path.join(CAP, `configuracoes-${nome}.png`) }); }
      await x.abre(); check(`${nome} → v${M}: continua na nova depois de fechar e abrir`, (await x.roda()) === 'NOVA' && (await x.numero()) === M && !(await x.p.evaluate(() => caches.keys())).some((k) => k === 'unirad-' + nome));
      /* quem ignora a faixa: fecha o app e abre de novo */
      await y.faixa(12000); await y.p.close(); y.p = null; await sleep(1200); await y.abre(); await sleep(800); const r1 = [await y.roda(), await y.numero()]; if (r1[1] !== M) { await y.p.close(); y.p = null; await sleep(1200); await y.abre(); } check(`${nome} → v${M}: quem não toca em "Atualizar" recebe a nova ao fechar e abrir`, (await y.roda()) === 'NOVA' && (await y.numero()) === M, [r1, await y.roda(), await y.numero()]);
      check(`${nome} → v${M}: sem erros na página`, !x.erros.length && !y.erros.length, [x.erros, y.erros]); await x.fim(); await y.fim();
    }
  });
  await parte('offline', async () => {
    const x = await celular(versao(N, 'A')); await x.abre(); await x.abre(); x.s.fora = true; await x.c.setOffline(true);
    for (const go of ['/', '/?go=avisos']) { const a = await x.abre(go); await x.p.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 8000 }).catch(() => {}); await sleep(400); const v = await x.p.evaluate(() => ({ tx: document.body.innerText.trim().length, css: getComputedStyle(document.body).margin === '0px', tentar: /Sem internet/i.test(document.body.innerText) && /Tentar de novo/i.test(document.body.innerText) })).catch(() => ({})); check(`sem internet (${go}): abre com o que está guardado, com o estilo certo e "Tentar de novo"`, a && v.tx > 20 && v.css && v.tentar, [a, v]); if (CAP && go === '/') await x.p.screenshot({ path: path.join(CAP, 'sem-internet.png') }); }
    await x.passou(); check('sem internet na hora da conferência: abre igual', await x.abre()); await sleep(1500); x.s.fora = false; await x.c.setOffline(false); await x.abre(); check('a internet voltou: funciona, na mesma versão', (await x.roda()) === 'A' && (await x.numero()) === N); await x.fim();
  });
  await parte('copia', async () => {
    const x = await celular(versao(N, 'A')); await x.abre(); const mexe = (f, b) => x.p.evaluate(async ([f, b]) => { for (const k of await caches.keys()) if (/^unirad-v/.test(k)) { const c = await caches.open(k); if (b === null) await c.delete(f); else { const m = await c.match(f), h = m.headers; await c.put(f, new Response(b, { headers: h })); } } }, [f, b]);
    for (const [nome, f, b] of [['app.js faltando', 'app.js', null], ['app.js cortado', 'app.js', 'const x = {'], ['app.js vazio', 'app.js', ''], ['store.js estragado', 'store.js', '<html>'], ['página vazia', './', '']]) {
      await mexe(f, b); let n = 0; do n++; while (n < 4 && !((await x.abre()) && (await x.roda()) === 'A')); check(`cópia com ${nome}: o app volta sozinho em até 2 aberturas`, n <= 2, n); await sleep(600); await x.abre(); check(`cópia com ${nome}: depois disso abre normal e leve`, (await x.roda()) === 'A' && x.app().every((l) => l.p === '/sw.js'), x.app());
    }
    await x.p.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); }); check('cópia inteira apagada: abre pela rede', (await x.abre()) && (await x.roda()) === 'A'); await x.fim();
  });
  await parte('servidor', async () => {
    const T = async (nome, arquivos, num, ate = 2) => { const x = await celular(versao(N, 'A')); await x.abre(); x.s.arquivos = arquivos; await x.passou(); let n = 0; do { await x.abre(); await sleep(3000); n++; } while (n < 5 && (await x.roda()) !== 'NOVA'); const r = [n, await x.roda(), await x.numero()]; check(`${nome}: a pessoa recebe os arquivos novos, sem ficar presa`, r[1] === 'NOVA' && n <= ate + 1, r); check(`${nome}: a versão mostrada bate com o que está rodando`, r[2] === num, r); check(`${nome}: sem tela em branco nem erro`, !x.erros.length, x.erros); return x; };
    let x = await T('sw.js faltando (404)', versao(N + 1, 'NOVA', { 'sw.js': NADA }), N); x.s.arquivos = versao(N + 2, 'CERTA'); await x.abre(); const f = await x.faixa(12000); check('sw.js consertado: a próxima versão chega pelo caminho normal', f && (await x.atualiza()) && (await x.roda()) === 'CERTA' && (await x.numero()) === N + 2); await x.fim();
    await (await T('sw.js quebrado', versao(N + 1, 'NOVA', { 'sw.js': Buffer.from(`const CACHE = 'unirad-v${N + 1}'; {{{`) }), N + 1)).fim();
    await (await T('versão sem trocar o número', versao(N, 'NOVA'), N)).fim();
    /* arquivo do núcleo com erro: a nova espera; a atual segue funcionando; consertou, chega */
    x = await celular(versao(N, 'A')); await x.abre(); x.s.arquivos = versao(N + 1, 'NOVA', { 'store.js': ERRO }); await x.passou(); await x.abre(); await sleep(3500); const v1 = [await x.roda(), await x.numero()]; await x.abre(); await sleep(1500); check('versão nova pela metade no servidor: a atual continua inteira', v1.join() === `A,${N}` && (await x.roda()) === 'A' && !x.erros.length, [v1, await x.roda(), x.erros]);
    x.s.arquivos = versao(N + 1, 'NOVA'); await x.abre(); check('consertou no servidor: a nova chega', (await x.faixa(12000)) && (await x.atualiza()) && (await x.roda()) === 'NOVA' && (await x.numero()) === N + 1); await x.fim();
    x = await celular(versao(N, 'A')); await x.abre(); x.s.arquivos = versao(N + 1, 'NOVA', { 'icons/badge.png': NADA }); await x.abre(); check('só um ícone faltando: não segura a versão nova', (await x.faixa(12000)) && (await x.atualiza()) && (await x.numero()) === N + 1); await x.fim();
  });
  console.log(`\n${ok} OK, ${fail} falha(s)`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FALHA parou com erro: ' + (e.stack || e)); process.exit(2); });
