/* Lote 1 (experiência): abertura mais rápida e a aba do feed lembrada entre aberturas.
   - A logo anima em toda abertura, mas sai logo depois que o feed fica pronto: no mínimo ~1,5 s e no máximo ~2,5 s
     (na primeira abertura do aparelho, um pouco mais longa). O feed não espera a logo: ele já está desenhado por trás.
   - A aba escolhida (Minha região, Brasil todo, Seguindo) volta na próxima abertura, só neste aparelho e só para a mesma conta.
   Toque de verdade, 390 e 360 px, claro e escuro. Uso: node testes/ux-lote1.cjs (CAPTURA=1 salva em previas/ux-lote1) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'ux-lote1');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v284 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 284);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ux1${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const EU = await conta('Iara Quintela'), OU = await conta('Ravi Pontes'); /* nomes inventados */

  /* Abre o app numa "aparelho" (um contexto com armazenamento próprio) e mede: quando o feed fica pronto e quando a logo sai */
  const abre = async (ctx, W, H) => {
    const pg = await ctx.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.addInitScript(() => {
      window.__t = { feed: 0, sai: 0 }; const t0 = performance.now();
      const ob = new MutationObserver(() => {
        if (!window.__t.feed && document.querySelector('#app .post, #app .vtabs')) window.__t.feed = performance.now() - t0;
        if (window.__t.splash && !document.querySelector('.splash')) { if (!window.__t.sai) window.__t.sai = performance.now() - t0; }
        if (document.querySelector('.splash')) window.__t.splash = 1;
      });
      document.addEventListener('DOMContentLoaded', () => ob.observe(document.body, { childList: true, subtree: true, attributes: true }));
    });
    await pg.goto(B + '/'); await pg.waitForFunction(() => window.__t && window.__t.sai > 0, null, { timeout: 15000 }); await sleep(500);
    const t = await pg.evaluate(() => window.__t);
    return { pg, av, t };
  };
  const tap = async (pg, sel) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(600); };
  const aba = (pg) => pg.$eval('.vtabs button.on', (b) => b.dataset.v).catch(() => '');

  for (const [W, H] of [[390, 844], [360, 780]]) for (const tema of ['claro', 'escuro']) {
    const tag = `${W} ${tema}`;
    const ctx = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } });
    await ctx.addCookies(await EU.c.cookies());
    await ctx.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch {} }, tema);

    /* 1ª abertura no aparelho: pode ser um pouco mais longa, mas nunca passa de ~3,3 s */
    const A = await abre(ctx, W, H);
    check(`${tag}: 1ª abertura: o feed fica pronto por trás da logo`, A.t.feed > 0 && A.t.feed < A.t.sai, JSON.stringify(A.t));
    check(`${tag}: 1ª abertura: a logo sai em até ~3,3 s`, A.t.sai <= 3300 + 450, Math.round(A.t.sai) + ' ms');
    check(`${tag}: começa em "Minha região"`, (await aba(A.pg)) === 'mine');
    /* escolhe "Brasil todo" com toque */
    await tap(A.pg, '.vtabs [data-v="brasil"]');
    check(`${tag}: tocou em "Brasil todo"`, (await aba(A.pg)) === 'brasil');
    await A.pg.close();

    /* 2ª abertura: mais curta (≥ ~1,5 s e ≤ ~2,5 s mais a saída de 0,4 s) e já em "Brasil todo" */
    const C = await abre(ctx, W, H);
    check(`${tag}: abertura normal: a logo sai entre ~1,5 s e ~2,9 s`, C.t.sai >= 1500 && C.t.sai <= 2500 + 450, Math.round(C.t.sai) + ' ms (feed ' + Math.round(C.t.feed) + ' ms)');
    check(`${tag}: abertura normal: o feed não espera a logo`, C.t.feed > 0 && C.t.feed < C.t.sai, JSON.stringify(C.t));
    check(`${tag}: lembrou "Brasil todo"`, (await aba(C.pg)) === 'brasil');
    if (CAP && W === 390) { fs.mkdirSync(DIR, { recursive: true }); await C.pg.screenshot({ path: path.join(DIR, `depois-aba-lembrada-${W}-${tema}.png`) }); }
    await tap(C.pg, '.vtabs [data-v="seguindo"]');
    check(`${tag}: tocou em "Seguindo"`, (await aba(C.pg)) === 'seguindo');
    await C.pg.close();
    const D = await abre(ctx, W, H);
    check(`${tag}: lembrou "Seguindo"`, (await aba(D.pg)) === 'seguindo');
    check(`${tag}: sem erros nem bloqueio de segurança`, !A.av.length && !C.av.length && !D.av.length, [...A.av, ...C.av, ...D.av].join(' | '));
    await D.pg.close();

    /* outra conta no mesmo aparelho: não herda a aba de quem saiu */
    await ctx.clearCookies(); await ctx.addCookies(await OU.c.cookies());
    const E = await abre(ctx, W, H);
    check(`${tag}: outra conta no mesmo aparelho começa em "Minha região"`, (await aba(E.pg)) === 'mine');
    await E.pg.close(); await ctx.close();
  }
  /* toque na logo ainda fecha na hora (como antes) */
  {
    const ctx = await br.newContext({ ...devices['iPhone 13'] }); await ctx.addCookies(await EU.c.cookies());
    const pg = await ctx.newPage(); await pg.goto(B + '/'); await pg.waitForSelector('.splash'); await sleep(300);
    await pg.touchscreen.tap(195, 420); await sleep(600);
    check('tocar na logo fecha na hora', !(await pg.$('.splash')));
    await ctx.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
