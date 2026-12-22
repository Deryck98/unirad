/* Revisão etapa 2, PR 4: com internet lenta, raios em posts diferentes não esperam uns pelos outros.
   Cada toque muda o botão na hora; se o servidor recusar (limite, bloqueio, post apagado), volta ao estado anterior com aviso.
   Roda igual antes e depois da correção (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/raio-independente.cjs */
const { chromium } = require('playwright');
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
  const mk = async (first, opts = {}) => {
    const c = await br.newContext(opts); const pg = await c.newPage();
    await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
    await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${first} ${tag}`, email: first.toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return { pg, u: r.d.user };
      if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d)}`);
    }
    throw new Error('CRTR repetido 5 vezes');
  };
  const Bo = await mk('Bruna'), Ce = await mk('Celso');
  const post = async (x, t) => (await api(x.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `${t} ${stamp}` })).d.id;
  /* do mais antigo para o mais novo (o mais novo fica no topo do feed) */
  const pBlk = await post(Ce, 'post do Celso (vai bloquear)');
  const pDel = await post(Bo, 'post que vai ser apagado');
  const p = []; for (let i = 6; i >= 1; i--) p[i] = await post(Bo, `post ${i} da Bruna`);
  const A = await mk('Ana', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const pg = A.pg; const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(B + '/'); await pg.waitForSelector('nav.nav'); await sleep(800);
  await pg.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  await pg.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"]'); if (b) b.click(); });
  for (const id of [p[1], p[6], pDel, pBlk]) await pg.waitForSelector(`main.feed article.post[data-pid="${id}"]`, { timeout: 10000 });
  await sleep(500);

  /* internet lenta: cada raio leva 1,5 s para o servidor responder */
  await pg.route('**/api/posts/*/like', async (r) => { await sleep(1500); r.continue(); });
  const liked = (id) => pg.$eval(`main.feed article.post[data-pid="${id}"] .act[data-action="like"]`, (b) => b.classList.contains('liked')).catch(() => null);
  const count = (id) => pg.$eval(`main.feed article.post[data-pid="${id}"] .act[data-action="like"] span`, (s) => s.textContent).catch(() => null);
  const tap = (id) => pg.evaluate((id) => document.querySelector(`main.feed article.post[data-pid="${id}"] .act[data-action="like"]`).click(), id);
  const srv = async (id) => { const r = await api(pg, 'GET', '/api/posts?one=' + id); return r.d && r.d.posts && r.d.posts[0] ? r.d.posts[0].liked : null; };

  console.log('--- 1) três raios seguidos em posts diferentes, com internet lenta');
  const now = [];
  for (const i of [1, 2, 3]) { await tap(p[i]); await sleep(120); now.push(await liked(p[i])); }
  check('o 1º botão muda na hora', now[0] === true);
  check('o 2º botão muda na hora (não espera o 1º)', now[1] === true);
  check('o 3º botão muda na hora (não espera os outros)', now[2] === true);
  check('o número de raios sobe na hora nos três', (await count(p[1])) === '1' && (await count(p[2])) === '1' && (await count(p[3])) === '1', `${await count(p[1])} ${await count(p[2])} ${await count(p[3])}`);
  await sleep(2500);
  check('os três raios ficam gravados no servidor', (await srv(p[1])) && (await srv(p[2])) && (await srv(p[3])));
  check('depois da resposta, os três continuam marcados', (await liked(p[1])) && (await liked(p[2])) && (await liked(p[3])));

  console.log('--- 2) dar e tirar o raio rápido no mesmo post');
  await tap(p[4]); await sleep(80); await tap(p[4]); await sleep(80);
  check('o botão mostra sem raio na hora', (await liked(p[4])) === false);
  await sleep(3800);
  check('no servidor fica sem raio (os pedidos vão em ordem)', (await srv(p[4])) === false);
  check('a tela continua sem raio', (await liked(p[4])) === false && ((await count(p[4])) === '' || (await count(p[4])) === '0'), await count(p[4]));

  console.log('--- 3) servidor recusa: post apagado, bloqueio e limite');
  await api(Bo.pg, 'DELETE', `/api/posts/${pDel}`);
  const cid = (await api(Ce.pg, 'POST', '/api/chats', { userId: A.u.id })).d.id; await api(Ce.pg, 'POST', `/api/chats/${cid}/block`);
  await tap(pDel); await sleep(120);
  const delNow = await liked(pDel);
  await tap(pBlk); await sleep(120);
  const blkNow = await liked(pBlk);
  await tap(p[5]); await sleep(120);
  check('mesmo com recusas a caminho, os três botões mudam na hora', delNow === true && blkNow === true && (await liked(p[5])) === true);
  await sleep(2500);
  check('post apagado: o raio volta ao estado anterior', (await liked(pDel)) === false && ((await count(pDel)) || '') === '');
  check('bloqueio: o raio volta ao estado anterior', (await liked(pBlk)) === false);
  check('a recusa de um não desfaz o raio de outro post', (await liked(p[5])) === true && (await srv(p[5])) === true);
  const tmsg = await pg.$eval('#toast', (t) => t.textContent).catch(() => '');
  check('aparece o aviso do servidor', tmsg.length > 3, tmsg);
  /* limite: 300 raios na última hora (histórico simulado só no banco local) */
  const now2 = Date.now(); for (let i = 0; i < 300; i += 100) sql(`INSERT INTO pw_log (k, t) VALUES ${Array.from({ length: 100 }, (_, j) => `('lk:${A.u.id}', ${now2 - 1000 - i - j})`).join(',')}`);
  await tap(p[6]); await sleep(120);
  const limNow = await liked(p[6]);
  await sleep(2500);
  check('limite: o botão mudou na hora e depois voltou', limNow === true && (await liked(p[6])) === false);
  const lmsg = await pg.$eval('#toast', (t) => t.textContent).catch(() => '');
  check('limite: aparece o aviso "Muitos raios em pouco tempo"', /Muitos raios/.test(lmsg), lmsg);
  check('limite: nada gravado no servidor', (await srv(p[6])) === false);
  sql(`DELETE FROM pw_log WHERE k = 'lk:${A.u.id}'`);

  check('sem erros na página', !errs.length, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
