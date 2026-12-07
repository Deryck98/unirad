/* Etapa 6 (6.2): app abre rápido com rede lenta (usa a cópia guardada depois de 4 s),
   abre sem internet, e uma resposta de erro do servidor não estraga a cópia guardada.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/cache-rede.cjs */
const { chromium } = require('playwright');
const B = process.env.B || 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'allow' });
  const pg = await ctx.newPage();
  const ready = (t = 30000) => pg.waitForSelector('[data-action="go-signup"]', { timeout: t });
  await pg.goto(B + '/'); await ready();
  await pg.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
  await pg.reload(); await ready(); /* agora a página é controlada pelo service worker */
  check('service worker controla a página', await pg.evaluate(() => !!navigator.serviceWorker.controller));

  /* 1) rede lenta: app.js e a página demoram 20 s para responder */
  let slowOn = true;
  await ctx.route(/\/(app\.js|styles\.css)?(\?.*)?$/, async (route) => {
    if (!slowOn || route.request().url().includes('/api/')) return route.continue();
    await new Promise((r) => setTimeout(r, 20000)); return route.continue().catch(() => {});
  });
  let t0 = Date.now(), opened = true;
  await pg.goto(B + '/?go=avisos', { timeout: 60000 }).catch(() => { opened = false; });
  await ready(40000).catch(() => { opened = false; });
  const slowMs = Date.now() - t0;
  check('rede lenta: o app abre em menos de 8 s (usa a cópia guardada)', opened && slowMs < 8000, `${(slowMs / 1000).toFixed(1)} s`);
  slowOn = false; await ctx.unroute(/\/(app\.js|styles\.css)?(\?.*)?$/);

  /* 2) erro do servidor em styles.css: não pode substituir a cópia boa */
  await ctx.route('**/styles.css', (route) => route.fulfill({ status: 500, contentType: 'text/plain', body: 'erro' }));
  await pg.goto(B + '/'); await ready().catch(() => {});
  await ctx.unroute('**/styles.css');
  const n = await pg.evaluate(async () => { const ks = await caches.keys(); let bad = 0, urls = 0; for (const k of ks) { const c = await caches.open(k); for (const rq of await c.keys()) { urls++; const r = await c.match(rq); if (!r.ok) bad++; } } return { bad, urls, keys: (await Promise.all(ks.map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search)))).flat() }; });
  check('nenhuma resposta de erro guardada no cache', n.bad === 0, `${n.bad} com erro`);
  check('páginas abertas por link (?go=...) não viram cópias separadas', !n.keys.some((k) => k.includes('?go=')), n.keys.filter((k) => k.includes('?')).join(' '));

  /* 3) sem internet: abre com a cópia e com o estilo certo */
  await ctx.setOffline(true);
  await pg.goto(B + '/?go=chat:abc').catch(() => {});
  /* sem internet o app mostra a tela de entrada ou o aviso "Sem internet" (com Tentar de novo): os dois contam como aberto */
  const off = await pg.waitForFunction(() => !!document.querySelector('[data-action="go-signup"]') || /Sem internet/.test(document.body.innerText), null, { timeout: 15000 }).then(() => true, () => false);
  const styled = await pg.evaluate(() => getComputedStyle(document.body).fontFamily.includes('system-ui') || getComputedStyle(document.body).margin === '0px').catch(() => false);
  check('sem internet: o app abre', off, off ? '' : (await pg.evaluate(() => document.body.innerText.slice(0, 120)).catch((e) => e.message)));
  check('sem internet: estilo carregado (cópia boa do styles.css)', styled);
  await ctx.setOffline(false);
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
