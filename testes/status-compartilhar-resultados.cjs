/* PR 8: "Compartilhar resultados". O dono, nos resultados da enquete (deslizar para cima no próprio status), toca em
   "Compartilhar resultados": abre o editor com a MESMA foto do status (sem enviar a foto de novo) e a enquete como adesivo
   com o resultado (pergunta, barras e só as porcentagens; sem número de votos e sem nomes). Publica como status novo.
   Voltar do editor volta para o status. Quem vê o status novo vê o resultado parado (sem votar). Servidor confere o adesivo.
   Toque de verdade; 390 e 360 px, claro e escuro. Uso: node testes/status-compartilhar-resultados.cjs (CAPTURA=1 salva capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const NOMES = ['Joana Pires', 'Kauã Dias', 'Lara Mota', 'Murilo Reis']; /* inventados */

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v258 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 258);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `scr${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const AUT = await conta('Joana Pires'), V1 = await conta('Kauã Dias'), V2 = await conta('Lara Mota'), V3 = await conta('Murilo Reis');
  const key = await AUT.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); x.fillStyle = '#5b3a8c'; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#9be7c4'; x.beginPath(); x.arc(360, 420, 180, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; });
  const st = await api(AUT.pg, 'POST', '/api/stories', { image: key, bg: 0, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, { k: 'poll', x: 0, y: 0.15, s: 1, r: 0, q: 'Prefere plantão de dia?', ops: ['Sim', 'Não'] }] } });
  check('status com enquete publicado', st.s === 201, st.tx);
  await api(V1.pg, 'POST', `/api/stories/${st.d.id}/vote`, { opt: 0 }); await api(V2.pg, 'POST', `/api/stories/${st.d.id}/vote`, { opt: 1 }); await api(V3.pg, 'POST', `/api/stories/${st.d.id}/vote`, { opt: 1 });
  /* servidor */
  let r = await api(AUT.pg, 'POST', '/api/stories', { image: key, bg: 0, stickers: { w: 390, h: 693, items: [{ k: 'res', x: 0, y: 0, s: 1, r: 0, q: 'Teste?', ops: ['A', 'B'], pct: [50] }] } });
  check('servidor recusa resultado com porcentagens faltando', r.s === 400, r.tx);
  r = await api(AUT.pg, 'POST', '/api/stories', { image: key, bg: 0, stickers: { w: 390, h: 693, items: [{ k: 'res', x: 0, y: 0, s: 1, r: 0, q: 'Teste?', ops: ['A', 'B'], pct: [150, -3] }] } });
  const sr = r.s === 201 && JSON.parse(sql(`SELECT stickers FROM stories WHERE id = '${r.d.id}'`))[0].results[0].stickers;
  check('servidor guarda só pergunta, opções e porcentagens (0 a 100)', sr && JSON.parse(sr).items[0].pct.join() === '100,0' && !/voter|nome|"n"/.test(sr), String(sr));
  if (r.d) await api(AUT.pg, 'DELETE', `/api/stories/${r.d.id}`);

  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-compartilhar-resultados'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro', 1], ['390 escuro', 390, 844, 'escuro', 0], ['360 claro', 360, 780, 'claro', 0], ['360 escuro', 360, 780, 'escuro', 1]];
  for (const [n, W, H, tema, publica] of TELAS) {
    const ctx = async (who) => { const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await who.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema); const pg = await c.newPage(); const av = [], reqs = []; pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); }); pg.on('request', (q) => { if (q.method() === 'POST') reqs.push({ u: q.url(), b: q.postData() || '' }); }); await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500); return { c, pg, av, reqs }; };
    const tapEm = async (pg, sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); };
    const D = await ctx(AUT), pd = D.pg;
    await pd.$eval('.stbar [data-action="st-open"]', (e) => e.click()); await pd.waitForSelector('#stv .stenq', { timeout: 8000 });
    await pd.evaluate(() => document.getElementById('stv').classList.add('paused'));
    await pd.waitForFunction(() => document.querySelectorAll('#stv .stenq .stvo small').length === 2, null, { timeout: 6000 }).catch(() => {});
    const cv = await pd.$eval('#stcanvas', (x) => { const r = x.getBoundingClientRect(); return [r.left + r.width * 0.15, r.top + r.height * 0.75]; });
    const cdp = await pd.context().newCDPSession(pd);
    const tp = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: cv[0], y }] });
    await tp('touchStart', cv[1]); for (let i = 1; i <= 8; i++) { await tp('touchMove', cv[1] - i * 20); await sleep(16); } await tp('touchEnd');
    await pd.waitForSelector('.stpanel [data-action="st-res-share"]', { timeout: 8000 }).catch(() => {});
    check(`${n}: nos resultados do dono aparece "Compartilhar resultados"`, !!(await pd.$('.stpanel [data-action="st-res-share"]')));
    await pd.waitForFunction(() => document.querySelectorAll('.stpanel .stvt').length === 3, null, { timeout: 8000 }).catch(() => {}); await sleep(300);
    await tapEm(pd, '.stpanel [data-action="st-res-share"]'); await pd.waitForSelector('#sed .sed-aenq.stresul', { timeout: 8000 }).catch(() => {}); await sleep(600);
    let e = await pd.evaluate(() => { const a = document.querySelector('#sed .sed-aenq.stresul'); const img = document.querySelector('#sed .sed-img'); return a ? { q: a.querySelector('b').textContent, ops: [...a.querySelectorAll('.stvo')].map((o) => o.innerText.replace(/\s+/g, ' ').trim()), txt: document.getElementById('sed').innerText, img: img && img.getAttribute('src'), btns: a.querySelectorAll('button').length, enqTool: !!document.querySelector('#sed [data-action="stedit-poll"]') } : null; });
    check(`${n}: abre o editor com a mesma foto e o adesivo do resultado (só porcentagens: 33% e 67%)`, e && e.q === 'Prefere plantão de dia?' && e.ops.join('|') === 'Sim 33%|Não 67%' && e.img && e.img.includes(key) && !e.btns && !e.enqTool, JSON.stringify(e));
    check(`${n}: no editor não aparece número de votos nem nome de quem votou`, e && !/voto|Kauã|Lara|Murilo/.test(e.txt), e && e.txt);
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pd.screenshot({ path: path.join(PREV, `editor-${n.replace(' ', '-')}.png`) });
    if (!publica) {
      await pd.goBack(); await sleep(700);
      e = await pd.evaluate(() => ({ sed: !!document.getElementById('sed'), stv: !!document.getElementById('stv') }));
      check(`${n}: voltar do editor volta para o status`, !e.sed && e.stv, JSON.stringify(e));
    } else {
      await tapEm(pd, '#sed .sed-enviar'); await pd.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 10000 }).catch(() => {}); await sleep(800);
      const pub = D.reqs.filter((q) => /\/api\/stories$/.test(q.u)).map((q) => JSON.parse(q.b)), up = D.reqs.filter((q) => /\/api\/upload/.test(q.u));
      const it = pub[0] && pub[0].stickers && pub[0].stickers.items.find((x) => x.k === 'res');
      check(`${n}: publicar cria um status novo com a mesma foto, sem enviar a foto de novo`, pub.length === 1 && pub[0].image === key && !up.length, JSON.stringify({ pub: pub.map((p) => p.image), up: up.length }));
      check(`${n}: o adesivo publicado leva só pergunta, opções e porcentagens`, it && it.pct.join() === '33,67' && it.q === 'Prefere plantão de dia?' && !('n' in it) && !JSON.stringify(pub[0]).match(/Kauã|Lara|Murilo|voters/), JSON.stringify(it));
      /* quem vê o status novo: resultado parado, sem votar */
      const V = await ctx(V1), pv = V.pg;
      await pv.$eval('.stbar [data-action="st-open"][aria-label="Status de Joana Pires"]', (x) => x.click()); await pv.waitForSelector('#stv', { timeout: 8000 });
      await pv.evaluate(() => document.getElementById('stv').classList.add('paused'));
      for (let i = 0; i < 4 && !(await pv.$('#stv .stenq.stresul')); i++) { await pv.evaluate(() => document.getElementById('stv').classList.remove('paused')); await tapEm(pv, '#stcanvas'); await sleep(500); await pv.evaluate(() => document.getElementById('stv') && document.getElementById('stv').classList.add('paused')); }
      e = await pv.evaluate(() => { const a = document.querySelector('#stv .stenq.stresul'); return a ? { ops: [...a.querySelectorAll('.stvo')].map((o) => o.innerText.replace(/\s+/g, ' ').trim()), btns: a.querySelectorAll('button').length, html: document.getElementById('stv').innerHTML } : null; });
      check(`${n}: quem vê o status novo vê o resultado (33% e 67%) sem poder votar e sem nomes`, e && e.ops.join('|') === 'Sim 33%|Não 67%' && !e.btns && !/Lara|Murilo/.test(e.html), JSON.stringify(e && { ops: e.ops, btns: e.btns, nomes: (e.html.match(/Lara|Murilo/g) || []).length }));
      if (CAP && n === '390 claro') await pv.screenshot({ path: path.join(PREV, 'status-novo-390-claro.png') });
      check(`${n}: sem erro nem bloqueio de segurança (quem vê)`, !V.av.length, V.av.join(' | '));
      await V.c.close();
      sql(`DELETE FROM stories WHERE user_id = '${AUT.id}' AND id != '${st.d.id}'`);
    }
    check(`${n}: sem erro nem bloqueio de segurança (dono)`, !D.av.length, D.av.join(' | '));
    await D.c.close();
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
