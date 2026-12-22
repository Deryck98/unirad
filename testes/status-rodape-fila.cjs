/* PR A: rodapé do status sem o 😂 (fica na grade de emojis), balão de comentário com a contagem para o dono, e a fila
   "Pagamentos para conferir" sempre à vista do fundador no topo do Painel (Visão).
   Toque simulado em 390 e 360 px, claro e escuro. Uso: node testes/status-rodape-fila.cjs (servidor local ligado;
   CAPTURA=1 salva em previas/status-rodape-fila) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results;
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });

(async () => {
  try { sql('DELETE FROM pw_log'); sql('DELETE FROM story_views'); sql('DELETE FROM stories'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `srf${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const D = await conta('Lia Dona'), V = await conta('Rui Olha'), F = await conta('Ana Painel');
  await api(V.pg, 'POST', `/api/users/${D.id}/follow`); await api(D.pg, 'POST', `/api/users/${V.id}/follow`);
  const S = (await api(D.pg, 'POST', '/api/stories', { text: 'Plantão calmo', bg: 2 })).d; const sid = S && S.id;
  for (const t of ['Bom plantão', 'Força']) await api(V.pg, 'POST', `/api/stories/${sid}/comments`, { text: t });
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  sql(`DELETE FROM pedidos WHERE situacao = 'aguardando'`);
  sql(`INSERT INTO pedidos (id, user_id, produto, plano, meses, centavos, gratis, pagador, situacao, criado_em) VALUES ('PEDTESTE${stamp}', '${V.id}', 'selo', 'basico', 1, 990, 0, 'Pagador Inventado', 'aguardando', ${Date.now()})`);

  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-rodape-fila'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const abrir = async (who, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await who.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.removeItem('unirad_rxhist'); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await pg.addStyleTag({ content: '.stprog i.cur b{animation-duration:900s!important}' });
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(500); };
    return { c, pg, av, tap };
  };
  const cap = async (pg, nome, n) => { if (CAP) await pg.screenshot({ path: path.join(PREV, `${nome}-${n.replace(' ', '-')}.png`) }); };
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    /* quem vê */
    const T = await abrir(V, W, H, tema), pg = T.pg;
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Lia Dona"]', (e) => e.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(900);
    const ordem = await pg.$$eval('#stv .stfoot > *', (l) => l.map((e) => e.id || e.dataset.action + (e.dataset.r ? ':' + e.dataset.r : '') || e.className));
    check(`${n}: rodapé = Enviar mensagem, ⚡, balão de comentário, compartilhar (sem o 😂)`, ordem.join() === 'undefined,st-zap:raio,st-com,st-share' || ordem.join().replace(/^[^,]*,/, '') === 'st-zap:raio,st-com,st-share', ordem.join());
    check(`${n}: nenhum botão 😂 no rodapé`, !(await pg.$('#stv .stfoot [data-r="haha"]')));
    const campo = await pg.evaluate(() => { const i = document.getElementById('strin'), r = i.getBoundingClientRect(), nx = document.querySelector('#stv .stfoot [data-r="raio"]').getBoundingClientRect(); const c = document.createElement('canvas').getContext('2d'); const st = getComputedStyle(i); c.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; const pad = parseFloat(st.paddingLeft) + parseFloat(st.paddingRight); return { l: r.left, r: r.right, nx: nx.left, w: r.width, txt: c.measureText(i.placeholder).width + pad }; });
    check(`${n}: "Enviar mensagem" fica inteiro`, campo.l >= 0 && campo.r <= campo.nx + 0.5 && campo.w >= campo.txt + 30, JSON.stringify(campo));
    if (n === '390 claro' || n === '360 escuro') await cap(pg, 'rodape', n);
    await T.tap('#strin'); await sleep(400);
    const grade = await pg.$$eval('.stemo [data-action="st-quick"]', (l) => l.map((b) => b.dataset.e));
    check(`${n}: o 😂 continua na grade de emojis de "Enviar mensagem"`, grade.includes('😂') && grade.length === 6, grade.join(' '));
    check(`${n}: sem erro (quem vê)`, !T.av.length, T.av.join(' | '));
    await T.c.close();
    /* dono */
    const O = await abrir(D, W, H, tema), po = O.pg;
    await po.$eval('.stbar [data-action="st-open"]', (e) => e.click()); await po.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1200);
    const nb = await po.$eval('#stv .stfoot [data-action="st-com-lista"]', (e) => e.textContent.trim()).catch(() => null);
    check(`${n}: o dono vê o balão com a quantidade de comentários`, nb === '2', String(nb));
    await O.tap('#stv .stfoot [data-action="st-com-lista"]'); await po.waitForSelector('#stcjan .stcjrow', { timeout: 6000 }).catch(() => {}); await sleep(400);
    const lista = await po.$$eval('#stcjan .stcjrow', (l) => l.length);
    check(`${n}: tocar no balão abre a lista de comentários (com o × para apagar)`, lista === 2 && !!(await po.$('#stcjan .stcjrow .stcx')), String(lista));
    if (n === '390 escuro' || n === '360 claro') await cap(po, 'dono', n);
    check(`${n}: sem erro (dono)`, !O.av.length, O.av.join(' | '));
    await O.c.close();
  }
  /* fundador: a fila aparece no topo do Painel */
  for (const [n, W, H, tema] of [TELAS[0], TELAS[3]]) {
    const P = await abrir(F, W, H, tema), pp = P.pg;
    await pp.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'open-admin'; document.body.appendChild(b); b.click(); b.remove(); });
    await pp.waitForSelector('.admfila', { timeout: 8000 }).catch(() => {}); await sleep(600);
    const f = await pp.evaluate(() => { const e = document.querySelector('.admfila'); return e && { t: e.textContent, y: e.getBoundingClientRect().top }; });
    check(`${n}: Painel abre com "Pagamentos para conferir" no topo, com a contagem`, f && /Pagamentos para conferir/.test(f.t) && /1 aguardando/.test(f.t) && f.y < H, JSON.stringify(f));
    if (n === '390 claro') await cap(pp, 'painel', n);
    await P.tap('.admfila [data-action="adm-tab"]'); await pp.waitForSelector('.pgrow', { timeout: 6000 }).catch(() => {});
    check(`${n}: "Abrir a fila" leva à aba Selos com o pagamento`, !!(await pp.$('.utabs.adm button.on[data-v="selo"]')) && /Pagador Inventado/.test(await pp.$eval('.pgrow', (e) => e.textContent).catch(() => '')));
    check(`${n}: sem erro (Painel)`, !P.av.length, P.av.join(' | '));
    await P.c.close();
  }
  sql(`DELETE FROM pedidos WHERE id = 'PEDTESTE${stamp}'`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
