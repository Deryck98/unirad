/* Revisão etapa 2, PR 3: abrir e fechar comentários e salvar um post não redesenham o feed inteiro.
   Feed com 100 posts, celular (Pixel 7) com o processador 4x mais lento. Mede o tempo e confere se os outros posts
   e as fotos continuam sendo os mesmos elementos na tela (não foram refeitos).
   Roda igual antes e depois da correção (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/feed-redesenho.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  const tag = 'A' + String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const signup = async (pg, first) => {
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${first} ${tag}`, email: first.toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return r.d.user; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d)}`);
    }
    throw new Error('CRTR repetido 5 vezes');
  };
  /* 100 posts novos de 5 pessoas (20 cada, o limite do dia), alguns com foto */
  const photo = async (pg) => pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#2563eb'; x.fillRect(0, 0, 400, 300); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg')); return (await (await fetch('/api/upload?w=400&h=300', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b })).json()).key; });
  for (const nm of ['Alice', 'Bento', 'Clara', 'Davi', 'Elisa']) {
    const c = await br.newContext(); const p = await c.newPage(); await p.goto(B + '/api/health'); await signup(p, nm);
    const key = await photo(p).catch(() => null);
    for (let i = 0; i < 20; i++) await api(p, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post ${i} de ${nm} ${stamp}`, ...(key && i % 4 === 0 ? { image: key } : {}) });
    await c.close();
  }

  const ctx = await br.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
  await pg.goto(B + '/api/health'); await signup(pg, 'Vitor');
  await pg.goto(B + '/'); await pg.waitForSelector('nav.nav'); await sleep(1000);
  await pg.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  await pg.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"]'); if (b) b.click(); });
  await pg.waitForSelector('main.feed article.post');
  for (let i = 0; i < 40 && (await pg.$$eval('main.feed article.post', (a) => a.length)) < 100; i++) { await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(450); }
  const n = await pg.$$eval('main.feed article.post', (a) => a.length);
  check('feed com 100 posts carregados', n >= 100, n);
  await pg.evaluate(() => window.scrollTo(0, 2500)); await sleep(800);
  const cdp = await ctx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  /* marca todos os posts e fotos da tela; conta quantos continuam sendo os mesmos elementos depois de cada ação */
  const mark = () => pg.evaluate(() => {
    window.__mut = 0; if (window.__mo) window.__mo.disconnect();
    window.__mo = new MutationObserver((ms) => { for (const m of ms) for (const x of [...m.addedNodes, ...m.removedNodes]) if (x.nodeType === 1 && (x.matches('article.post') || x.querySelector && x.querySelector('article.post'))) window.__mut++; });
    window.__mo.observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
    document.querySelectorAll('main.feed article.post').forEach((e) => { e.__k = 1; }); document.querySelectorAll('main.feed img').forEach((e) => { e.__k = 1; });
    return { y: Math.round(scrollY) };
  });
  const kept = () => pg.evaluate(() => {
    const a = [...document.querySelectorAll('main.feed article.post')], im = [...document.querySelectorAll('main.feed img')];
    return { posts: a.length, same: a.filter((e) => e.__k).length, imgs: im.length, imgSame: im.filter((e) => e.__k).length, mut: window.__mut, y: Math.round(scrollY) };
  });
  const frames = 'await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
  /* Tempo: neste computador de teste (dividido com outros servidores) a mesma ação varia 2 a 3 vezes de uma rodada
     para outra, e o código antigo e o novo dão números parecidos. Por isso o tempo só derruba o teste se passar de
     600 ms (algo muito errado); a prova de que o feed não é redesenhado é a contagem de posts e fotos iguais abaixo,
     que falhava antes da correção. A mediana de 5 medidas aparece no relatório para acompanhar. */
  const SLOW = 600;
  const tOpen = [], tClose = [];
  for (let k = 0; k < 5; k++) {
    const m0 = await mark();
    const t = await pg.evaluate(new Function(`return (async () => { const b = [...document.querySelectorAll('main .post [data-action="open-comments"]')].find((e) => e.getBoundingClientRect().top > 80); const t0 = performance.now(); b.click(); ${frames}; const t1 = performance.now(); const ok = !!document.getElementById('csheet'); const t2 = performance.now(); history.back(); await new Promise((r) => setTimeout(r, 60)); ${frames}; return { abrir: Math.round(t1 - t0), fechar: Math.round(performance.now() - t2 - 60), ok, fechou: !document.getElementById('csheet') }; })()`));
    tOpen.push(t.abrir); tClose.push(t.fechar);
    const kk = await kept();
    if (k === 0) {
      console.log('--- 1) abrir e fechar os comentários');
      check('a janela de comentários abre e fecha', t.ok && t.fechou);
      check('os outros posts não são refeitos (continuam os mesmos elementos)', kk.same === kk.posts && kk.mut === 0, `${kk.same} de ${kk.posts} iguais, ${kk.mut} trocas`);
      check('as fotos não são refeitas (não carregam de novo)', kk.imgSame === kk.imgs, `${kk.imgSame} de ${kk.imgs}`);
      check('a tela não pula', Math.abs(kk.y - m0.y) <= 2, `${m0.y} → ${kk.y}`);
    }
    await sleep(500);
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  check(`abrir os comentários não trava (mediana ${med(tOpen)} ms; celular lento, 100 posts)`, med(tOpen) < SLOW, `${tOpen.join(', ')} ms`);
  check(`fechar os comentários não trava (mediana ${med(tClose)} ms)`, med(tClose) < SLOW, `${tClose.join(', ')} ms`);

  console.log('--- 2) salvar um post');
  const m1 = await mark();
  const sv = await pg.evaluate(new Function(`return (async () => { const b = [...document.querySelectorAll('main .post [data-action="save-post"]')].find((e) => e.getBoundingClientRect().top > 80); const id = b.dataset.id; const t0 = performance.now(); b.click(); ${frames}; return { ms: Math.round(performance.now() - t0), id }; })()`));
  await sleep(1500);
  const k2 = await kept();
  const on = await pg.$eval(`article.post[data-pid="${sv.id}"] [data-action="save-post"]`, (b) => b.className + ' ' + (b.getAttribute('aria-label') || '') + ' ' + b.innerHTML.length);
  check(`salvar não trava (${sv.ms} ms)`, sv.ms < SLOW, `${sv.ms} ms`);
  check('salvar: os posts não são refeitos (nem o salvo: só o botão muda)', k2.same === k2.posts && k2.mut === 0, `${k2.same} de ${k2.posts} iguais, ${k2.mut} trocas`);
  check('salvar: as fotos não são refeitas', k2.imgSame === k2.imgs, `${k2.imgSame} de ${k2.imgs}`);
  check('salvar: a tela não pula', Math.abs(k2.y - m1.y) <= 2, `${m1.y} → ${k2.y}`);
  const saved = await api(pg, 'GET', '/api/posts?one=' + sv.id);
  check('o post ficou salvo no servidor', saved.d && saved.d.posts[0].saved === true);
  check('o botão mostra que está salvo', /\bsaved\b/.test(on) && /Remover dos salvos/.test(on), on.slice(0, 60));
  await pg.evaluate((id) => document.querySelector(`article.post[data-pid="${id}"] [data-action="save-post"]`).click(), sv.id); await sleep(1500);
  const unsaved = await api(pg, 'GET', '/api/posts?one=' + sv.id);
  check('tocar de novo tira dos salvos', unsaved.d && unsaved.d.posts[0].saved === false);

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  check('sem erros na página', !errs.length, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
