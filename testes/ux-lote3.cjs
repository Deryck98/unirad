/* Lote 3 (experiência): Avisos e reação.
   - A janela se chama "Avisos" (antes "Notificações"); o botão do topo continua com o raio ⚡ (marca do UniRad).
   - Vários "seguiu você de volta" do mesmo período viram uma linha só. As curtidas agrupadas continuam como estavam.
   - Ao reagir, o número sobe num pulo curto (150 ms; desde dez/2026, 250 a 300 ms): no post, no comentário e na conversa.
   Toque de verdade, 390 e 360 px, claro e escuro. Uso: node testes/ux-lote3.cjs (CAPTURA=1 salva em previas/ux-lote3) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'ux-lote3');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v286 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 286);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ux3${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  /* nomes inventados */
  const EU = await conta('Heloá Varanda'), A = await conta('Ciro Pomar'), Bb = await conta('Dóris Ameixa'), C = await conta('Ítalo Cedro'), L = await conta('Mabel Junco');
  /* eu sigo os três; eles me seguem de volta (3 avisos "seguiu você de volta") */
  for (const X of [A, Bb, C]) await api(EU.pg, 'POST', `/api/users/${X.id}/follow`);
  for (const X of [A, Bb, C]) await api(X.pg, 'POST', `/api/users/${EU.id}/follow`);
  /* curtidas agrupadas (do servidor): continuam numa linha */
  const P = await api(EU.pg, 'POST', '/api/posts', { text: 'Fim de plantão com a equipe toda', cat: 'geral' });
  const PID = P.d && (P.d.id || (P.d.post && P.d.post.id));
  for (const X of [A, L]) await api(X.pg, 'POST', `/api/posts/${PID}/like`, { reaction: 'raio' });
  /* post de outra pessoa com comentário, para reagir */
  const Q = await api(L.pg, 'POST', '/api/posts', { text: 'Alguém mais de plantão hoje?', cat: 'geral' });
  const QID = Q.d && (Q.d.id || (Q.d.post && Q.d.post.id));
  await api(L.pg, 'POST', `/api/posts/${QID}/comments`, { text: 'Eu estou, até as sete' });

  const tela = async (P, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-abriu', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await pg.waitForSelector('.post', { timeout: 10000 }).catch(() => {}); await sleep(700);
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); };
    return { c, pg, av, tap };
  };
  /* o número sobe: há uma animação "numup" rodando no número logo depois do toque */
  const sobe = (pg, sel) => pg.evaluate((sel) => { const b = document.querySelector(sel); if (!b) return 'sem botão'; const a = b.getAnimations({ subtree: true }).map((x) => x.animationName); return a.join(','); }, sel);

  for (const [W, H] of [[390, 844], [360, 780]]) for (const tema of ['claro', 'escuro']) {
    const tag = `${W} ${tema}`;
    const T = await tela(EU, W, H, tema);
    const topo = await T.pg.$eval('.top [data-action="open-notifs"]', (b) => ({ lab: b.getAttribute('aria-label'), raio: b.innerHTML.includes('M13 2') || /bolt|raio/.test(b.innerHTML) || !!b.querySelector('svg') }));
    check(`${tag}: botão do topo diz "Avisos" e continua com o raio`, topo.lab === 'Avisos' && topo.raio, JSON.stringify(topo));
    await T.tap('.top [data-action="open-notifs"]'); await T.pg.waitForSelector('.nrow', { timeout: 8000 }).catch(() => {}); await sleep(600);
    const n = await T.pg.evaluate(() => ({ tit: (document.querySelector('.ntitle') || {}).textContent, lab: (document.querySelector('.sheet[role="dialog"]') || { getAttribute: () => '' }).getAttribute('aria-label'),
      volta: [...document.querySelectorAll('.nrow')].filter((r) => /de volta/.test(r.textContent)).map((r) => r.querySelector('.ntxt2').textContent.replace(/\s+/g, ' ').trim()),
      curt: [...document.querySelectorAll('.nrow')].filter((r) => /curti/.test(r.textContent)).length }));
    check(`${tag}: janela com o título "Avisos"`, /^Avisos/.test((n.tit || '').trim()) && n.lab === 'Avisos', JSON.stringify([n.tit, n.lab]));
    check(`${tag}: os 3 "seguiu você de volta" viram uma linha só`, n.volta.length === 1 && /seguiram você de volta/.test(n.volta[0]) && /outras pessoas|mais 2/.test(n.volta[0]), JSON.stringify(n.volta));
    check(`${tag}: curtidas continuam agrupadas numa linha`, n.curt === 1, String(n.curt));
    if (CAP && W === 390) { fs.mkdirSync(DIR, { recursive: true }); await T.pg.screenshot({ path: path.join(DIR, `depois-avisos-${W}-${tema}.png`) }); }
    await T.pg.goBack(); await sleep(700);
    check(`${tag}: voltar fecha os Avisos`, !(await T.pg.$('.overlay')));
    /* reagir no post de outra pessoa: o número sobe */
    const sel = `.post [data-action="like"][data-id="${QID}"]`;
    await T.pg.waitForSelector(sel, { timeout: 8000 }).catch(() => {});
    if (await T.pg.$eval(sel, (b) => b.classList.contains('liked'))) { await T.tap(sel); await sleep(900); } /* já tinha reagido: tira antes */
    await T.tap(sel); await sleep(40);
    const an = await sobe(T.pg, sel);
    check(`${tag}: post: tocar no raio faz o número subir (250 a 300 ms)`, /numup/.test(an), an);
    const dur = await T.pg.evaluate(() => { const d = document.createElement('span'); d.className = 'qrn'; const b = document.createElement('button'); b.className = 'act rxpop'; b.appendChild(d); document.body.appendChild(b); const v = getComputedStyle(d).animationDuration; b.remove(); return v; });
    check(`${tag}: o pulo dura de 250 a 300 ms`, parseFloat(dur) >= 0.25 && parseFloat(dur) <= 0.3, dur);
    await sleep(500);
    /* comentário */
    await T.tap(`.post [data-action="comments"][data-id="${QID}"], .post [data-action="open-comments"][data-id="${QID}"]`).catch(() => {}); await T.pg.waitForSelector('.clike', { timeout: 8000 }).catch(() => {}); await sleep(500);
    if (await T.pg.$('.clike.liked')) { await T.tap('.clike'); await sleep(900); }
    if (await T.pg.$('.clike')) { await T.tap('.clike'); await sleep(40); }
    const ac = await sobe(T.pg, '.clike');
    check(`${tag}: comentário: tocar no raio faz o número subir`, /numup/.test(ac), ac);
    /* conversa: a reação nova (rxchip) anima o número */
    const ch = await T.pg.evaluate(() => { const r = document.createElement('div'); r.className = 'rx me'; r.innerHTML = '<span class="rxchip" data-e="x">👍<i>2</i></span>'; document.body.appendChild(r); const v = getComputedStyle(r.querySelector('i')).animationName; r.remove(); return v; });
    check(`${tag}: conversa: o número da reação sobe`, ch === 'numup', ch);
    check(`${tag}: sem erros nem bloqueio de segurança`, !T.av.length, T.av.join(' | '));
    await T.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
