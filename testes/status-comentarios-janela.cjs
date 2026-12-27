/* Comentários do status em janela que sobe de baixo (PR 1). Toque de verdade, 390 e 360 px, claro e escuro.
   Quem comenta: o balão abre a janela com alça; sem comentários, "Ainda não há nenhum comentário" / "Inicie a conversa.";
   fileira de emojis (a mesma dos comentários: ⚡ ☢️ 🩻 ❤️ 😂 🙌 🔥 🦴) que envia na hora; campo "Adicione um comentário" com enviar; o comentário
   aparece na hora e o campo limpa; status pausado com a janela aberta; fecha tocando fora, no voltar do aparelho e
   deslizando para baixo (e o status volta a andar). Dono: o balão mostra a quantidade e abre a mesma janela, com × para
   apagar cada um. Texto sempre escapado. Uso: node testes/status-comentarios-janela.cjs (CAPTURA=1 salva as prévias) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'status-comentarios-janela');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v278 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 278);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `scj${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  /* nomes inventados */
  const D = await conta('Lara Dona'), V = await conta('Davi Comenta'), V2 = await conta('Nina Regiao');
  await api(V.pg, 'POST', `/api/users/${D.id}/follow`); await api(D.pg, 'POST', `/api/users/${V.id}/follow`);
  const sid = (await api(D.pg, 'POST', '/api/stories', { text: 'Plantão tranquilo hoje', bg: 4 })).d.id;
  const U = `/api/stories/${sid}/comments`;

  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const abrir = async (P, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await pg.addStyleTag({ content: '.stprog i.cur b{animation-duration:900s!important}' });
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(500); };
    const cdp = await c.newCDPSession(pg);
    const arrasta = async (de, para) => { const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 })) }); await tq('touchStart', [de]); for (let i = 1; i <= 12; i++) { await tq('touchMove', [[de[0], de[1] + (para[1] - de[1]) * i / 12]]); await sleep(16); } await tq('touchEnd', []); await sleep(500); };
    const foto = async (n) => { if (CAP) { fs.mkdirSync(DIR, { recursive: true }); await pg.screenshot({ path: path.join(DIR, n + '.png') }); } };
    return { c, pg, av, tap, centro, arrasta, foto };
  };
  const est = (pg) => pg.evaluate(() => { const j = document.getElementById('stcjan'), ov = document.getElementById('stv'); return { jan: !!j, stv: !!ov, pausado: !!ov && ov.classList.contains('paused'), grab: !!(j && j.querySelector('.grab i')) }; });

  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    sql(`DELETE FROM story_comments WHERE story_id = '${sid}'`);
    const T = await abrir(V, W, H, tema), pg = T.pg, cap = n.replace(' ', '-');
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Lara Dona"]', (e) => e.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(800);
    await T.tap('#stv .stfoot [data-action="st-com"]'); await sleep(400);
    let e = await est(pg);
    check(`${n}: o balão abre a janela de comentários com alça, sobre o status, e o status pausa`, e.jan && e.stv && e.grab && e.pausado, JSON.stringify(e));
    const vz = await pg.evaluate(() => { const v = document.querySelector('#stcjan .stcjvazio'); return v ? v.innerText.replace(/\s+/g, ' ').trim() : ''; });
    check(`${n}: sem comentários, "Ainda não há nenhum comentário" e "Inicie a conversa."`, vz === 'Ainda não há nenhum comentário Inicie a conversa.', vz);
    const emo = await pg.$$eval('#stcjan .stcjemo button', (b) => b.map((x) => x.textContent));
    check(`${n}: fileira de emojis rápidos na ordem`, emo.join(' ') === '⚡ ☢️ 🩻 ❤️ 😂 🙌 🔥 🦴', emo.join(' '));
    const f = await pg.$eval('#stcjin', (i) => { const r = i.getBoundingClientRect(), b = document.querySelector('.stcjenv').getBoundingClientRect(); return { ph: i.placeholder, max: i.maxLength, l: r.left, r: b.right, bt: b.bottom, sw: document.documentElement.scrollWidth }; });
    check(`${n}: campo "Adicione um comentário" (até 120) e o enviar cabem na tela`, f.ph === 'Adicione um comentário' && f.max === 120 && f.l >= 0 && f.r <= W && f.bt <= H && f.sw <= W, JSON.stringify(f));
    if (n === '390 claro') await T.foto('vazio-390-claro');
    await T.tap('#stcjin'); await pg.keyboard.type('Bom plantão <b>equipe</b>'); await T.tap('#stcjan .stcjenv'); await sleep(700);
    let l = await pg.evaluate(() => ({ rows: [...document.querySelectorAll('#stcjan .stcjrow')].map((r) => r.innerText.replace(/\s+/g, ' ')), html: !!document.querySelector('#stcjan .stcjrow span b b'), val: document.getElementById('stcjin').value, jan: !!document.getElementById('stcjan') }));
    check(`${n}: ao enviar, o comentário aparece na hora (escapado), o campo limpa e a janela continua aberta`, l.jan && l.rows.length === 1 && l.rows[0].includes('Davi Comenta') && l.rows[0].includes('<b>equipe</b>') && !l.html && l.val === '', JSON.stringify(l));
    await T.tap('#stcjan [data-e="🔥"]'); await sleep(700);
    l = await pg.evaluate(() => [...document.querySelectorAll('#stcjan .stcjrow')].map((r) => r.innerText.replace(/\s+/g, ' ')));
    const srv = sql(`SELECT text FROM story_comments WHERE story_id = '${sid}' AND user_id = '${V.id}' ORDER BY created_at`).map((x) => x.text);
    check(`${n}: tocar no emoji envia o emoji como comentário`, l.length === 2 && l[1].includes('🔥') && srv.join('|') === 'Bom plantão <b>equipe</b>|🔥', JSON.stringify({ l, srv }));
    if (n === '360 escuro') await T.foto('lista-360-escuro');
    /* fechar: tocar fora */
    await pg.touchscreen.tap(Math.round(W / 2), 120); await sleep(600); e = await est(pg);
    check(`${n}: tocar fora fecha a janela e o status volta a andar`, !e.jan && e.stv && !e.pausado, JSON.stringify(e));
    /* fechar: voltar do aparelho */
    await T.tap('#stv .stfoot [data-action="st-com"]'); await sleep(300);
    await pg.goBack(); await sleep(700); e = await est(pg);
    check(`${n}: o voltar do aparelho fecha só a janela (o status continua aberto)`, !e.jan && e.stv && !e.pausado, JSON.stringify(e));
    await pg.goBack(); await sleep(700);
    check(`${n}: o voltar seguinte fecha o status (um passo de cada vez)`, !(await pg.$('#stv')), '');
    /* fechar: deslizar para baixo */
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Lara Dona"]', (x) => x.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(800);
    await T.tap('#stv .stfoot [data-action="st-com"]'); await sleep(300);
    const g = await T.centro('#stcjan .grab'); await T.arrasta(g, [g[0], g[1] + 260]); e = await est(pg);
    check(`${n}: deslizar a janela para baixo fecha só a janela`, !e.jan && e.stv, JSON.stringify(e));
    check(`${n}: sem erros nem bloqueios`, !T.av.length, T.av.join(' | '));
    await T.c.close();

    /* dono: o balão mostra a quantidade e abre a mesma janela, com × para apagar */
    await api(V2.pg, 'POST', U, { text: 'Força aí' });
    const O = await abrir(D, W, H, tema), po = O.pg;
    await po.$eval('.stbar [data-action="st-open"][aria-label="Ver seu status"]', (x) => x.click()); await po.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1200);
    const nb = await po.$eval('#stcomn', (x) => x.textContent).catch(() => '');
    check(`${n}: dono vê o balão com a quantidade (3)`, nb === '3', nb);
    await O.tap('#stv [data-action="st-com-lista"]'); await sleep(500);
    let d = await po.evaluate(() => ({ jan: !!document.getElementById('stcjan'), rows: [...document.querySelectorAll('#stcjan .stcjrow')].map((r) => r.innerText.replace(/\s+/g, ' ')), x: document.querySelectorAll('#stcjan .stcjrow .stcx').length, pausado: document.getElementById('stv').classList.contains('paused'), campo: !!document.querySelector('#stcjan #stcjin, #stcjan .stcjemo') }));
    check(`${n}: dono abre a mesma janela com todos os comentários, cada um com × (sem campo: o dono não comenta o próprio status)`, d.jan && d.rows.length === 3 && d.x === 3 && d.pausado && !d.campo, JSON.stringify(d));
    if (n === '390 escuro' || n === '360 claro') await O.foto(`dono-${cap}`);
    await O.tap('#stcjan .stcjrow .stcx'); await O.tap('#stcjan .stcjrow .stcx'); await sleep(700);
    d = await po.evaluate(() => ({ rows: document.querySelectorAll('#stcjan .stcjrow').length, n: (document.getElementById('stcomn') || {}).textContent, jan: !!document.getElementById('stcjan') }));
    check(`${n}: × duas vezes apaga o comentário; a janela segue aberta e o número diminui`, d.rows === 2 && d.n === '2' && d.jan, JSON.stringify(d));
    check(`${n}: dono sem erros nem bloqueios`, !O.av.length, O.av.join(' | '));
    await O.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
