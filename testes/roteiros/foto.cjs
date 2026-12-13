// Roteiro: foto
// O que testa: Fotos nos posts: nome com medidas, miniatura no feed, quadro no formato certo. Gera as fotos de teste sozinho.
// Como rodar (na pasta do repositório, com o banco local já migrado):
//   1) npx wrangler d1 migrations apply unirad-db --local
//   2) npx wrangler dev --port 8787 --ip 127.0.0.1 --test-scheduled   (deixe rodando)
//   3) noutro terminal: node testes/roteiros/foto.cjs
// Resultado na última linha: "N OK, M falhas". Só usa o servidor e o banco LOCAIS, nunca a produção.
// Capturas de tela vão para a pasta temporária do sistema (unirad-roteiros/capturas).
const { chromium } = require('playwright');
const { RAIZ, CAPTURAS, fotos } = require('./_comum.cjs');
const B = 'http://127.0.0.1:8787', S = CAPTURAS; let I;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
(async () => {
  const br = await chromium.launch();
  I = await fotos(br);
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  pg.on('dialog', (d) => d.accept());
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); });
  await pg.goto(B + '/api/health');
  const api = (m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const head = (u) => pg.evaluate(async (u) => { const r = await fetch(u, { cache: 'no-store' }); const b = await r.arrayBuffer(); return { s: r.status, n: b.byteLength }; }, u);
  const st = Date.now();
  await api('POST', '/api/signup', { name: 'Foto Teste Souza', email: 'f' + st + '@ex.com', crtr: String(10000 + st % 80000) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000 });
  /* post ANTIGO: foto no formato de hoje (sem medidas no nome, sem miniatura) */
  const oldKey = await pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#3a6'; x.fillRect(0, 0, 900, 600); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; });
  const oldPost = await api('POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Post antigo com foto ' + st, image: oldKey });
  check('foto antiga: nome sem medidas', /^[0-9a-f-]{36}\.jpg$/.test(oldKey), oldKey);

  await pg.goto(B + '/'); await pg.waitForSelector('main.feed article.post');
  const publish = async (file, txt, opts = {}) => {
    await pg.click('.navplus'); await pg.waitForSelector('form[data-form="post"] textarea');
    await pg.setInputFiles('#photoIn', I + file); await pg.waitForSelector('#photoPrev:not([hidden])', { timeout: 15000 });
    await pg.fill('form[data-form="post"] textarea', txt);
    await pg.click('form[data-form="post"] [type="submit"]');
    await pg.waitForSelector('form[data-form="post"]', { state: 'detached', timeout: 20000 }); await pg.waitForTimeout(1200);
  };
  const cardOf = async (txt) => pg.evaluateHandle((t) => [...document.querySelectorAll('main.feed article.post')].find((a) => a.textContent.includes(t)), txt);
  const info = (txt) => pg.evaluate((t) => { const a = [...document.querySelectorAll('main.feed article.post')].find((x) => x.textContent.includes(t)); if (!a) return null; const w = a.querySelector('.pimgwrap'), im = a.querySelector('.pimg'); const r = w.getBoundingClientRect(); return { pid: a.dataset.pid, fix: w.classList.contains('fix'), ar: w.style.aspectRatio, src: im.getAttribute('src'), zoom: w.dataset.src, w: Math.round(r.width), h: Math.round(r.height), nat: [im.naturalWidth, im.naturalHeight] }; }, txt);
  const keyOf = (src) => decodeURIComponent(src.split('/api/img/')[1].split('?')[0]);
  const results = {};
  for (const [file, label, expR] of [['empe.jpg', 'em pé', 0.8], ['deitada.jpg', 'deitada', 4 / 3], ['print.png', 'print', 0.8]]) {
    const txt = `Foto ${label} ${st}`;
    await publish(file, txt);
    const f = await info(txt); results[label] = f;
    const key = keyOf(f.src);
    const m = /_(\d+)x(\d+)\./.exec(key);
    const full = await head('/api/img/' + encodeURIComponent(key)), th = await head('/api/img/' + encodeURIComponent(key) + '?t=1');
    check(`${label}: nome da foto com medidas`, !!m, key);
    check(`${label}: feed usa a miniatura, foto aberta usa a original`, f.src.endsWith('?t=1') && !f.zoom.includes('?t=1'));
    if (label === 'print') check('print leve (< 260 KB e estreito): sem miniatura, feed usa a original', th.s === 200 && th.n === full.n && full.n < 260000, `${Math.round(full.n / 1024)} KB`); else check(`${label}: miniatura existe e é menor`, th.s === 200 && full.s === 200 && th.n < full.n, `original ${Math.round(full.n / 1024)} KB → miniatura ${Math.round(th.n / 1024)} KB, miniatura ${f.nat.join('x')}`);
    check(`${label}: quadro reservado no formato certo`, f.fix && Math.abs(f.w / f.h - expR) < 0.02, `${f.w}x${f.h} (${f.ar})`);
    results[label].key = key; results[label].txt = txt;
  }
  await pg.screenshot({ path: S + 'fo-feed.png' });

  /* espaço reservado: com a miniatura atrasada, o texto abaixo não se move quando ela chega */
  await pg.route('**/api/img/**', async (r) => { await new Promise((x) => setTimeout(x, 2500)); return r.continue(); });
  await pg.click('nav.nav [data-t="perfil"]'); await pg.waitForTimeout(400);
  await pg.evaluate(() => { performance.clearResourceTimings(); });
  await pg.click('[data-action="go-home"]:visible'); await pg.waitForSelector('main.feed article.post .pimgwrap.fix');
  await pg.waitForTimeout(300);
  const pos = () => pg.evaluate((t) => { const a = [...document.querySelectorAll('main.feed article.post')].find((x) => x.textContent.includes(t)); const im = a.querySelector('.pimg'); return { y: Math.round(a.querySelector('.actions').getBoundingClientRect().top + window.scrollY), done: im.complete && im.naturalWidth > 0 }; }, results['em pé'].txt);
  const p1 = await pos(); await pg.waitForTimeout(3500); const p2 = await pos();
  await pg.unroute('**/api/img/**');
  check('espaço reservado: botões abaixo da foto não pulam ao carregar', !p1.done && p2.done && p1.y === p2.y, `antes ${p1.y} (carregada=${p1.done}) → depois ${p2.y} (carregada=${p2.done})`);

  /* abrir a foto: original em qualidade cheia */
  await pg.evaluate((t) => { const a = [...document.querySelectorAll('main.feed article.post')].find((x) => x.textContent.includes(t)); a.scrollIntoView({ block: 'center' }); }, results['deitada'].txt);
  await pg.evaluate((t) => { const a = [...document.querySelectorAll('main.feed article.post')].find((x) => x.textContent.includes(t)); a.querySelector('.pimgwrap').click(); }, results['deitada'].txt);
  await pg.waitForTimeout(900);
  const zsrc = await pg.evaluate(() => { const i = [...document.querySelectorAll('.overlay img')].pop(); return i ? { src: i.getAttribute('src'), nat: [i.naturalWidth, i.naturalHeight] } : null; });
  check('foto aberta: original, sem miniatura', zsrc && !zsrc.src.includes('t=1') && zsrc.nat[0] >= 1600, JSON.stringify(zsrc));
  await pg.goBack(); await pg.waitForTimeout(400);

  /* post antigo continua aparecendo como antes */
  const o = await info('Post antigo com foto ' + st);
  check('post antigo: aparece, sem miniatura, foto carregada', o && !o.fix && !o.src.includes('t=1') && o.nat[0] === 900, JSON.stringify(o));

  /* falha ao subir a miniatura: o post sai igual e o feed usa a original */
  await pg.route('**/api/upload?thumb=*', (r) => r.abort('failed'));
  const tf = 'Foto sem miniatura ' + st; await publish('empe.jpg', tf);
  await pg.unroute('**/api/upload?thumb=*');
  const fx = await info(tf); const kx = keyOf(fx.src);
  const thx = await head('/api/img/' + encodeURIComponent(kx) + '?t=1'), fux = await head('/api/img/' + encodeURIComponent(kx));
  check('falha na miniatura: post publicado e foto aparece (usa a original)', fx && fx.nat[0] > 0 && thx.s === 200 && thx.n === fux.n, `${thx.s} ${thx.n}=${fux.n}`);

  /* apagar post com foto: a foto e a miniatura somem */
  const kp = results['em pé'].key;
  const del = await api('DELETE', '/api/posts/' + results['em pé'].pid);
  const a1 = await head('/api/img/' + encodeURIComponent(kp)), a2 = await head('/api/img/' + encodeURIComponent(kp) + '?t=1');
  check('apagar post: foto e miniatura somem', del.s === 200 && a1.s === 404 && a2.s === 404, `apagar=${del.s} foto=${a1.s} miniatura=${a2.s}`);
  /* pelo menu da tela também */
  const kd = results['deitada'].key;
  await pg.click('nav.nav [data-t="perfil"]'); await pg.waitForTimeout(300); await pg.click('[data-action="go-home"]:visible'); await pg.waitForSelector('main.feed article.post'); await pg.waitForTimeout(600);
  await pg.click(`main.feed article.post[data-pid="${results['deitada'].pid}"] [data-action="menu-post"]`); await pg.waitForTimeout(400);
  await pg.click('[data-action="menu-delete"]'); await pg.waitForTimeout(1500);
  const b1 = await head('/api/img/' + encodeURIComponent(kd)), b2 = await head('/api/img/' + encodeURIComponent(kd) + '?t=1');
  check('apagar pelo menu do post: foto e miniatura somem', b1.s === 404 && b2.s === 404, `${b1.s} ${b2.s}`);

  check('sem erros de JavaScript', errs.length === 0, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falha(s)`);
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
