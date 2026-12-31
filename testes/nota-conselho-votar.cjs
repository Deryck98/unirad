/* Votar dentro do compartilhamento da nota do CRTR/CONTER (dez/2026).
   "Compartilhar nota" → "Publicar no feed": o post traz o quadro com os 5 assuntos e as notas de 1 a 5; quem é da região
   vota ali mesmo, no feed. "Publicar como status": o status traz o adesivo com o mesmo quadro; quem vê vota no status.
   Estudante e quem é de outra região veem a nota, sem botões. Anônimo: ninguém vê quem votou.
   Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/nota-conselho-votar.cjs (servidor local ligado; CAPTURA=1 salva em previas/mural-compartilhar) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = !!process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'mural-compartilhar');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const REG = 14, CID = `crtr-${REG}`;

(async () => {
  try { sql('DELETE FROM pw_log'); } catch {}
  try { sql(`DELETE FROM council_rates WHERE council = '${CID}'`); sql("DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN ('Lia Vale', 'Rui Vale', 'Ana Vale', 'Ivo Outro', 'Edu Estudante'))"); } catch {}
  if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `nv${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d; if (!me || !me.user) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user && me.user.id, nome };
  };
  const L = await conta('Lia Vale'), R = await conta('Rui Vale'), A = await conta('Ana Vale'), O = await conta('Ivo Outro', { region: 3 });
  const E = await conta('Edu Estudante', { kind: 'estudante', mat: `NV${stamp % 100000}3`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  /* respostas: Lia 5, Rui 4, Ana 2 → 67% bom ou ótimo; fiscalização: todos 2 → 0% */
  for (const [w, v] of [[L, 5], [R, 4], [A, 2]]) { await api(w.pg, 'PUT', `/api/councils/${CID}/rate`, { topic: 'cresp', value: v }); await api(w.pg, 'PUT', `/api/councils/${CID}/rate`, { topic: 'cfisc', value: 2 }); }
  for (const w of [R, A, O]) await api(w.pg, 'POST', `/api/users/${L.id}/follow`);

  /* servidor: nota de um conselho, com "pode" */
  let r = await api(R.pg, 'GET', `/api/councils/${CID}`);
  check('nota de um CRTR: da região pode avaliar', r.s === 200 && r.d.pode === true && r.d.geral != null && r.d.raters === 3, r.tx.slice(0, 200));
  check('percentual de cada assunto: 67% e 0% com 3 respostas; vazio com poucas', r.d.topics && r.d.topics.cresp.pct === 67 && r.d.topics.cfisc.pct === 0 && !r.d.topics.couve, JSON.stringify(r.d.topics));
  r = await api(O.pg, 'GET', `/api/councils/${CID}`);
  check('nota de um CRTR: outra região vê, sem avaliar', r.s === 200 && r.d.pode === false && r.d.geral != null, r.tx.slice(0, 120));
  r = await api(E.pg, 'GET', '/api/councils/conter');
  check('estudante vê a nota do CONTER, sem avaliar', r.s === 200 && r.d.pode === false, r.tx.slice(0, 120));
  r = await api(L.pg, 'POST', '/api/stories', { bg: 0, text: 'x', stickers: { w: 390, h: 693, items: [{ k: 'nota', x: 0, y: 0.1, s: 1, r: 0, id: 'crtr-99x' }] } });
  check('adesivo "nota" com conselho inválido é recusado', r.s === 400, r.tx.slice(0, 120));

  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const ctx = async (who, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    await c.addCookies(await who.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_relatou', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    const tap = async (sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await sleep(200); const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(600); };
    return { c, pg, av, tap };
  };
  const quadro = (pg, raiz) => pg.evaluate((raiz) => { const q = document.querySelector(`${raiz} .cvote`); if (!q) return null; const r = q.getBoundingClientRect(); return { t: q.textContent.replace(/\s+/g, ' '), bts: q.querySelectorAll('button.cvb').length, rows: q.querySelectorAll('.cvr').length, dentro: r.left >= 0 && r.right <= innerWidth + 0.5, larg: document.documentElement.scrollWidth - innerWidth }; }, raiz);

  for (const [n, W, H, tema] of TELAS) {
    sql(`DELETE FROM posts WHERE user_id = '${L.id}'`); sql(`DELETE FROM stories WHERE user_id = '${L.id}'`);
    sql(`DELETE FROM council_rates WHERE council = '${CID}' AND user_id = '${R.id}' AND topic = 'couve'`);
    /* Lia compartilha a nota: no feed e no status */
    const X = await ctx(L, W, H, tema), pg = X.pg;
    await X.tap('nav [data-action="tab"][data-t="direitos"]'); await pg.waitForSelector(`[data-action="open-council"][data-id="${CID}"]`, { timeout: 8000 }).catch(() => {});
    await X.tap(`[data-action="open-council"][data-id="${CID}"]`); await pg.waitForSelector('[data-action="council-share"]', { timeout: 6000 }).catch(() => {});
    await X.tap('[data-action="council-share"]'); await pg.waitForSelector('.sheet [data-action="so-feed"]', { timeout: 10000 }).catch(() => {});
    const op = await pg.evaluate(() => ({ feed: !!document.querySelector('.sheet [data-action="so-feed"]'), st: !!document.querySelector('.sheet [data-action="so-status"]') }));
    check(`${n}: compartilhar a nota tem "Publicar no feed" e "Publicar como status"`, op.feed && op.st, JSON.stringify(op));
    await X.tap('.sheet [data-action="so-feed"]'); await pg.waitForSelector('form[data-form="post"] textarea', { timeout: 6000 }).catch(() => {});
    const tx = await pg.$eval('form[data-form="post"] textarea', (t) => t.value).catch(() => '');
    check(`${n}: "Publicar no feed" abre a publicação com o convite e o link da nota`, /Como você avalia o CRTR/.test(tx) && new RegExp(`\\?go=nota:${CID}`).test(tx), tx);
    await X.tap('form[data-form="post"] button[type="submit"]'); await sleep(2000);
    const post = rows(`SELECT id FROM posts WHERE user_id = '${L.id}' ORDER BY created_at DESC LIMIT 1`)[0];
    check(`${n}: post publicado e a tela volta sem janelas abertas`, !!post && !(await pg.$('.sheet')), JSON.stringify(post));
    /* status */
    await X.tap('nav [data-action="tab"][data-t="direitos"]'); await sleep(800);
    await X.tap(`[data-action="open-council"][data-id="${CID}"]`); await pg.waitForSelector('[data-action="council-share"]', { timeout: 6000 }).catch(() => {});
    await X.tap('[data-action="council-share"]'); await pg.waitForSelector('.sheet [data-action="so-status"]', { timeout: 10000 }).catch(() => {}); await sleep(800);
    await X.tap('.sheet [data-action="so-status"]'); await pg.waitForSelector('#sed .sed-anota', { timeout: 10000 }).catch(() => {}); await sleep(800);
    const ed = await pg.evaluate(() => { const a = document.querySelector('#sed .sed-anota'), p = document.getElementById('sedPalco'); if (!a || !p) return null; const r = a.getBoundingClientRect(), rp = p.getBoundingClientRect(); return { w: r.width / rp.width, dentro: r.left >= rp.left - 1 && r.right <= rp.right + 1 && r.top >= rp.top - 1 && r.bottom <= rp.bottom + 1, t: a.textContent.slice(0, 60) }; });
    check(`${n}: editor de status com o adesivo "Avalie o CRTR" dentro da tela`, !!ed && ed.dentro && ed.w > 0.6 && ed.w < 0.8 && /Avalie o CRTR/.test(ed.t), JSON.stringify(ed));
    if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, 'nota-status-editor-390-claro.png') });
    const pub = await pg.$('#sed [data-action="stedit-pub"], #sed .sed-pub, #sed [data-action="stedit-send"]');
    if (pub) { await pub.click(); } else { await pg.evaluate(() => { const b = [...document.querySelectorAll('#sed button')].find((x) => /Seus stories|Publicar|Compartilhar/i.test(x.textContent)); if (b) b.click(); }); }
    await sleep(3000);
    const st = rows(`SELECT stickers FROM stories WHERE user_id = '${L.id}' ORDER BY created_at DESC LIMIT 1`)[0];
    check(`${n}: status publicado com o adesivo de votar`, !!st && /"k":"nota"/.test(st.stickers) && st.stickers.includes(CID), JSON.stringify(st));
    check(`${n}: sem erro nem bloqueio (quem compartilha)`, !X.av.length, X.av.join(' | '));
    await X.c.close();

    /* Rui (mesma região) vota dentro do post e dentro do status */
    const Y = await ctx(R, W, H, tema), py = Y.pg;
    await py.waitForSelector(`article.post[data-pid="${post && post.id}"] .cvote button.cvb`, { timeout: 10000 }).catch(() => {});
    let q = await quadro(py, `article.post[data-pid="${post && post.id}"]`);
    const corpo = await py.$eval(`article.post[data-pid="${post && post.id}"] p.body`, (b) => b.textContent).catch(() => '');
    check(`${n}: no feed, o post mostra o quadro com 5 assuntos e notas de 1 a 5, sem o link cru`, !!q && q.rows === 5 && q.bts === 25 && /Avalie o CRTR/.test(q.t) && /Nota \d,?\d* de 5/.test(q.t) && q.dentro && q.larg <= 0 && !/go=nota/.test(corpo), JSON.stringify(q) + ' ' + corpo);
    const pc = await py.$eval(`article.post[data-pid="${post && post.id}"] .cvote`, (c) => [...c.querySelectorAll('.cvr')].map((r) => [r.querySelector('.cvp') ? r.querySelector('.cvp').textContent : '', r.querySelector('.cvbar>i') ? r.querySelector('.cvbar>i').getBoundingClientRect().width / r.querySelector('.cvbar').getBoundingClientRect().width : -1])).catch(() => []);
    check(`${n}: no post, cada assunto mostra o percentual (67%, 0%) e a barra do tamanho certo`, pc.length === 5 && pc[0][0] === '67% bom ou ótimo' && Math.abs(pc[0][1] - 0.67) < 0.03 && pc[1][0] === '0% bom ou ótimo' && pc[2][0] === 'poucas respostas' && pc[2][1] === -1, JSON.stringify(pc));
    await Y.tap(`article.post[data-pid="${post && post.id}"] .cvote button.cvb[data-t="couve"][data-v="4"]`); await sleep(1200);
    let g = rows(`SELECT value FROM council_rates WHERE council = '${CID}' AND user_id = '${R.id}' AND topic = 'couve'`)[0];
    const on = await py.$eval(`article.post[data-pid="${post && post.id}"] .cvote button.cvb[data-t="couve"][data-v="4"]`, (b) => b.classList.contains('on')).catch(() => false);
    check(`${n}: votar dentro do post grava a nota e marca o botão`, !!g && g.value === 4 && on, JSON.stringify(g));
    if (CAP && (n === '390 claro' || n === '360 escuro')) { await py.$eval(`article.post[data-pid="${post && post.id}"] .cvote`, (e) => e.scrollIntoView({ block: 'center' })); await sleep(300); await py.screenshot({ path: path.join(PREV, `nota-post-${n.replace(' ', '-')}.png`) }); }
    /* status */
    await py.$eval('.stbar [data-action="st-open"][aria-label="Status de Lia Vale"]', (e) => e.click()).catch(() => {});
    await py.waitForSelector('#stv .cvote button.cvb', { timeout: 10000 }).catch(() => {});
    await py.evaluate(() => { window.__pausa = setInterval(() => { const o = document.getElementById('stv'); if (o) o.classList.add('paused'); }, 30); }); await sleep(400);
    q = await quadro(py, '#stv');
    check(`${n}: no status, o adesivo mostra o quadro com notas de 1 a 5`, !!q && q.rows === 5 && q.bts === 25 && q.dentro, JSON.stringify(q));
    const ps = await py.$$eval('#stv .cvote .cvp', (e) => e.map((x) => x.textContent)).catch(() => []);
    check(`${n}: no status, cada assunto mostra o percentual`, ps.length === 5 && ps[0] === '67% bom ou ótimo' && ps[1] === '0% bom ou ótimo', JSON.stringify(ps));
    const sid = rows(`SELECT id FROM stories WHERE user_id = '${L.id}' ORDER BY created_at DESC LIMIT 1`)[0];
    if (q) { const pt = await py.$eval('#stv .cvote button.cvb[data-t="couve"][data-v="2"]', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await py.touchscreen.tap(pt[0], pt[1]); } await sleep(1200);
    const cor = await py.$eval('#stv .cvote button.cvb[data-t="couve"][data-v="2"]', (b) => [getComputedStyle(b).backgroundColor, getComputedStyle(b).color, getComputedStyle(b.closest('.cvote')).backgroundColor]).catch(() => null);
    check(`${n}: no status, o adesivo é branco e a nota escolhida fica azul`, !!cor && cor[2] === 'rgb(255, 255, 255)' && cor[0] === 'rgb(10, 108, 255)' && cor[1] === 'rgb(255, 255, 255)', JSON.stringify(cor));
    g = rows(`SELECT value FROM council_rates WHERE council = '${CID}' AND user_id = '${R.id}' AND topic = 'couve'`)[0];
    const mesmo = await py.evaluate(() => !!document.getElementById('stv'));
    check(`${n}: votar dentro do status troca a nota e o status continua aberto (não passa)`, !!g && g.value === 2 && mesmo, JSON.stringify(g));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await py.screenshot({ path: path.join(PREV, `nota-status-${n.replace(' ', '-')}.png`) });
    check(`${n}: sem erro nem bloqueio (quem vota)`, !Y.av.length, Y.av.join(' | '));
    await Y.c.close();

    /* outra região e estudante: veem a nota, sem botões */
    for (const [who, rot] of [[O, 'outra região'], [E, 'estudante']]) {
      if (who === E) await api(E.pg, 'POST', `/api/users/${L.id}/follow`);
      const Z = await ctx(who, W, H, tema);
      await Z.pg.goto(`${B}/?post=${post && post.id}`); await Z.pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
      await Z.pg.waitForSelector(`.post[data-pid="${post && post.id}"] .cvote .cvw`, { timeout: 10000 }).catch(() => {});
      const z = await quadro(Z.pg, `.post[data-pid="${post && post.id}"]`);
      const zp = await Z.pg.$$eval(`.post[data-pid="${post && post.id}"] .cvote .cvp`, (e) => e.map((x) => x.textContent)).catch(() => []);
      check(`${n}: ${rot} vê o percentual de cada assunto`, zp[0] === '67% bom ou ótimo', JSON.stringify(zp));
      check(`${n}: ${rot} vê a nota no post, sem botões, com o aviso`, !!z && z.bts === 0 && z.rows === 5 && (who === E ? /Estudante acompanha/.test(z.t) : /Só quem é da 14ª Região/.test(z.t)), JSON.stringify(z));
      await Z.c.close();
    }
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
