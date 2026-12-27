/* Revisão etapa 2, PR 2: o feed para de trazer todos os comentários de cada post.
   Um post com 300 comentários: o feed leva só os primeiros e o número total; ao abrir os comentários, o resto
   carrega rápido e entra embaixo, sem a janela piscar. Roda igual antes e depois da correção (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/feed-comentarios.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {} return { s: r.status, d, size: t.length }; }, { m, u, b });
  const signup = async (pg, name) => {
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return r.d.user; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d)}`);
    }
    throw new Error('cadastro de teste: CRTR repetido 5 vezes');
  };
  const prep = async (pg) => { await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); }); await pg.goto(B + '/api/health'); };
  const login = (pg, email) => pg.evaluate(async (e) => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'senha12345' }) }), email);

  /* Bia publica um post com 300 comentários (295 + 5 respostas ao 1º, que chegam por último) e um post com 3 */
  const bc = await br.newContext(); const bp = await bc.newPage(); await prep(bp);
  const uB = await signup(bp, 'Bia Comentarios Teste');
  const big = (await api(bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post com 300 comentários ${stamp}` })).d.id;
  const small = (await api(bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post com 3 comentários ${stamp}` })).d.id;
  for (let i = 1; i <= 3; i++) await api(bp, 'POST', `/api/posts/${small}/comments`, { text: `comentário curto ${i}`, anon: false }); /* antes dos 299 do banco: o limite diário de comentários conta os da Bia */
  const first = `${stamp.toString(16).slice(-8)}-0000-4000-8000-000000000001`;
  const t0 = Date.now() - 3600000;
  sql(`INSERT INTO comments (id, post_id, user_id, anon, author_name, text, created_at, parent_id) VALUES ('${first}', '${big}', '${uB.id}', 0, '${uB.name}', 'primeiro comentário ${stamp}', ${t0}, NULL)`);
  sql(`INSERT INTO comments (id, post_id, user_id, anon, author_name, text, created_at, parent_id) WITH RECURSIVE n(i) AS (SELECT 2 UNION ALL SELECT i + 1 FROM n WHERE i < 300)
       SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4000-8000-' || printf('%012d', i), '${big}', '${uB.id}', 0, '${uB.name}', 'comentário número ' || i || ' — texto de exemplo para ter o tamanho de um comentário de verdade na rede', ${t0} + i * 1000, CASE WHEN i > 295 THEN '${first}' ELSE NULL END FROM n`);

  /* Ana (celular) */
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); await prep(pg);
  const uA = await signup(pg, 'Ana Comentarios Teste');

  console.log('--- 1) o que o feed manda');
  const f = await api(pg, 'GET', '/api/posts?scope=brasil');
  const fp = f.d.posts.find((p) => p.id === big);
  check('o post de 300 comentários está no feed', !!fp);
  check('o feed leva no máximo 10 comentários desse post', fp && fp.comments.length <= 10, fp && fp.comments.length);
  check('o feed diz quantos comentários ficaram de fora (290)', fp && fp.cmore === 290, fp && fp.cmore);
  check('a prévia são os primeiros comentários, em ordem', fp && fp.comments[0] && fp.comments[0].id === first);
  const psz = fp ? JSON.stringify(fp).length : 0;
  check('o post ficou leve no feed (menos de 8 KB, com 300 comentários)', psz > 0 && psz < 8000, `${(psz / 1024).toFixed(1)} KB (1ª página inteira: ${(f.size / 1024).toFixed(1)} KB)`);
  const fs = f.d.posts.find((p) => p.id === small);
  check('post com poucos comentários: vão todos (3) e nada fica de fora', fs && fs.comments.length === 3 && !fs.cmore, fs && `${fs.comments.length} / ${fs.cmore}`);
  const one = await api(pg, 'GET', '/api/posts?one=' + big);
  check('post aberto pelo link: os 30 primeiros com as respostas (35), e o total continua 300', one.d.posts[0].comments.length === 35 && one.d.posts[0].comments.length + one.d.posts[0].cmore === 300 && !!one.d.posts[0].cnext, one.d.posts[0].comments.length);

  console.log('--- 2) no celular: o número no cartão e abrir os comentários');
  await pg.goto(B + '/'); await pg.waitForSelector('nav.nav'); await sleep(1000);
  await pg.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  await pg.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"]'); if (b) b.click(); });
  await pg.waitForSelector(`main.feed article.post[data-pid="${big}"]`); await sleep(600);
  const cnt = await pg.$eval(`article.post[data-pid="${big}"] [data-action="open-comments"] span`, (e) => e.textContent);
  check('o cartão mostra 300 comentários', cnt === '300', cnt);
  check('o post de 3 comentários mostra 3', (await pg.$eval(`article.post[data-pid="${small}"] [data-action="open-comments"] span`, (e) => e.textContent)) === '3');
  const reqs = []; pg.on('request', (r) => { if (r.url().includes('/api/posts?one=')) reqs.push(r.url()); });
  await pg.$eval(`article.post[data-pid="${big}"] [data-action="open-comments"]`, (e) => e.scrollIntoView({ block: 'center' }));
  /* toca no botão dentro da página (pointerdown + clique, como o dedo) e cronometra até a lista ter a primeira página (30 comentários; os outros vêm no "Ver mais comentários") */
  const w = await pg.evaluate((id) => new Promise((res) => {
    const b = document.querySelector(`article.post[data-pid="${id}"] [data-action="open-comments"]`);
    const st = performance.now(); let sheet = null, firstTxt = null, firstAt = null;
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click();
    const tick = () => {
      const s = document.getElementById('csheet'); const l = document.getElementById('clist');
      if (s && !sheet) { sheet = s; firstAt = Math.round(performance.now() - st); const c = l && l.querySelector('.cmt .ctext'); firstTxt = c ? c.textContent : ''; }
      const n = l ? l.querySelectorAll('.cmt:not(.rep)').length : 0;
      if (n >= 30) { const c = l.querySelector('.cmt .ctext'); return res({ ms: Math.round(performance.now() - st), openMs: firstAt, sameSheet: sheet === document.getElementById('csheet') && sheet.isConnected, firstTxt, firstNow: c ? c.textContent : '' }); }
      if (performance.now() - st > 5000) return res({ ms: null, n, openMs: firstAt });
      requestAnimationFrame(tick);
    };
    tick();
  }), big);
  check('a janela de comentários abre na hora (menos de 300 ms)', w.openMs !== null && w.openMs < 300, `${w.openMs} ms`);
  check('a primeira página de comentários aparece rápido (menos de 1 s)', w.ms !== null && w.ms < 1000, w.ms === null ? `só ${w.n}` : `${w.ms} ms`);
  check('a janela não pisca (é a mesma do começo ao fim)', !!w.sameSheet);
  check('o 1º comentário da tela não muda quando o resto chega', w.firstTxt && w.firstTxt === w.firstNow, `${w.firstTxt} | ${w.firstNow}`);
  await sleep(400);
  const vr = await pg.$eval(`#clist [data-action="toggle-replies"][data-id="${first}"]`, (e) => e.textContent).catch(() => '');
  check('as 5 respostas do 1º comentário (as últimas a chegar) aparecem no botão', /5 respostas/.test(vr), vr);
  check('o número no cartão continua 300', (await pg.$eval(`article.post[data-pid="${big}"] [data-action="open-comments"] span`, (e) => e.textContent)) === '300');

  console.log('--- 3) comentar com a lista toda carregada');
  await pg.fill('#cin', `comentário da Ana ${stamp}`); await pg.click('form[data-form="comment"] [type="submit"]'); await sleep(1500);
  check('o comentário novo aparece no fim da lista', await pg.$eval('#clist', (l, s) => [...l.querySelectorAll('.cmt .ctext')].pop().textContent.includes('comentário da Ana ' + s), stamp));
  check('o cartão passa a mostrar 301', (await pg.$eval(`article.post[data-pid="${big}"] [data-action="open-comments"] span`, (e) => e.textContent)) === '301');
  await pg.evaluate(() => { const o = document.getElementById('cov'); if (o) o.click(); }); await sleep(600);
  const n1 = reqs.length;
  await pg.click(`article.post[data-pid="${big}"] [data-action="open-comments"]`); await sleep(600);
  check('abrir de novo não busca de novo (já tem a primeira página)', reqs.length === n1, `${reqs.length - n1} busca(s)`);
  check('abrir de novo: 31 comentários principais (30 + o da Ana)', (await pg.$$eval('#clist .cmt:not(.rep)', (a) => a.length)) === 31);
  await pg.evaluate(() => { const o = document.getElementById('cov'); if (o) o.click(); }); await sleep(600);

  console.log('--- 4) post com poucos comentários');
  const n2 = reqs.length;
  await pg.click(`article.post[data-pid="${small}"] [data-action="open-comments"]`); await sleep(600);
  check('abre com os 3 comentários', (await pg.$$eval('#clist .cmt', (a) => a.length)) === 3);
  check('não faz nenhuma busca a mais (já vieram todos no feed)', reqs.length === n2, `${reqs.length - n2} busca(s)`);
  await pg.evaluate(() => { const o = document.getElementById('cov'); if (o) o.click(); }); await sleep(400);

  console.log('--- 5) comentar antes de a lista completa chegar (internet lenta)');
  const cc = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p2 = await cc.newPage(); p2.on('pageerror', (e) => errs.push(e.message)); await prep(p2); await signup(p2, 'Caio Comentarios Teste');
  await p2.goto(B + '/'); await p2.waitForSelector('nav.nav'); await sleep(1000);
  await p2.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  await p2.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"]'); if (b) b.click(); });
  await p2.waitForSelector(`main.feed article.post[data-pid="${big}"]`); await sleep(500);
  await p2.route('**/api/posts?one=*', async (r) => { await sleep(2500); r.continue(); }); /* a lista completa demora 2,5 s */
  await p2.click(`article.post[data-pid="${big}"] [data-action="open-comments"]`); await sleep(300);
  await p2.fill('#cin', `comentário do Caio ${stamp}`); await p2.click('form[data-form="comment"] [type="submit"]'); await sleep(4000);
  const txt = await p2.$$eval('#clist .cmt:not(.rep) .ctext', (a) => a.map((x) => x.textContent));
  check('depois que a lista chega, o comentário do Caio continua lá e não duplica', txt.filter((t) => t.includes('comentário do Caio ' + stamp)).length === 1, `${txt.filter((t) => t.includes('comentário do Caio')).length}x`);
  check('a primeira página ficou completa (30 + o do Caio)', txt.length === 31, txt.length);

  console.log('--- 6) notebook (1366 px): comentários abrem na janela do post, de 30 em 30');
  const dc = await br.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' });
  const dp = await dc.newPage(); dp.on('pageerror', (e) => errs.push(e.message)); await prep(dp); await login(dp, uA.email || `anacomentariosteste${stamp}@ex.com`);
  await dp.goto(B + '/'); await dp.waitForSelector('nav.nav'); await sleep(1000);
  await dp.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  await dp.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"]'); if (b) b.click(); });
  await dp.waitForSelector(`main.feed article.post[data-pid="${big}"]`); await sleep(500);
  await dp.click(`article.post[data-pid="${big}"] [data-action="open-comments"]`); await sleep(1500);
  check('notebook: a janela do post mostra os 30 primeiros comentários principais', (await dp.$$eval('.pvwin .cmt:not(.rep)', (a) => a.length).catch(() => 0)) === 30, await dp.$$eval('.pvwin .cmt:not(.rep)', (a) => a.length).catch(() => 0));

  check('sem erros na página', !errs.length, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
