/* PR D: várias fotos no status. Escolher mais de uma foto pergunta "Publicar uma por uma" ou "Colagem num status só".
   Uma por uma: o editor mostra "1 de N", Próxima e Publicar todas; uma só escolha de Anônimo para todas; voltar volta
   para a foto anterior; se uma falhar, só ela é reenviada (sem mandar a foto de novo). Colagem: até 4 fotos numa imagem só
   (1080×1920), um status. Toque de verdade; 390 e 360 px, claro e escuro.
   Uso: node testes/status-varias-fotos.cjs (servidor local ligado; CAPTURA=1 salva em previas/status-varias-fotos) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const sqlJ = (q) => JSON.parse(sql(q))[0].results;
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const NOMES = ['Nina Couto', 'Otávio Lins', 'Paula Vidal', 'Quim Ferraz']; /* inventados */

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v259 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 259);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `svf${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  const P = []; for (const n of NOMES) P.push(await conta(n));
  const foto = (w, h, cor) => P[0].pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 4, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); }, { w, h, cor });
  const CORES = ['#2d6cdf', '#d6455d', '#2f9e6a', '#8a5cd0', '#e0912f'];
  const F = []; for (let i = 0; i < 5; i++) F.push({ name: `foto${i + 1}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(await foto(i % 2 ? 1200 : 1600, i % 2 ? 1600 : 1200, CORES[i]), 'base64') });
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-varias-fotos'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro', 'fila'], ['390 escuro', 390, 844, 'escuro', 'col'], ['360 claro', 360, 780, 'claro', 'col'], ['360 escuro', 360, 780, 'escuro', 'fila']];
  let ti = 0; const tam = {};
  for (const [n, W, H, tema, modo] of TELAS) {
    const U = P[ti++];
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await U.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const av = [], ups = [], pubs = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    pg.on('request', (q) => { if (q.method() === 'POST' && /\/api\/upload/.test(q.url())) ups.push((q.postDataBuffer() || Buffer.alloc(0)).length); });
    let falhar = modo === 'fila' ? 2 : 0, np = 0;
    await pg.route('**/api/stories', async (route) => { const q = route.request(); if (q.method() !== 'POST') return route.continue(); np++; pubs.push(JSON.parse(q.postData() || '{}')); if (np === falhar) return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Falha de rede simulada.' }) }); return route.continue(); });
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(350); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    await pg.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 8000 }); await sleep(400);
    /* escolher 3 fotos: pergunta */
    await pg.setInputFiles('#snFile', F.slice(0, 3)); await pg.waitForSelector('#snew .sn-esc', { timeout: 6000 }).catch(() => {}); await sleep(300);
    let e = await pg.evaluate(() => { const d = document.querySelector('#snew .sn-esc'); return d && { t: d.innerText.replace(/\s+/g, ' '), b: [...d.querySelectorAll('[data-action="sn-esc"]')].map((x) => x.textContent) }; });
    check(`${n}: mais de uma foto: pergunta "Publicar uma por uma" ou "Colagem num status só"`, e && /3 fotos escolhidas/.test(e.t) && e.b.join('|') === 'Publicar uma por uma|Colagem num status só', JSON.stringify(e));
    if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, 'escolha-390-claro.png') });
    await pg.goBack(); await sleep(500);
    e = await pg.evaluate(() => ({ esc: !!document.querySelector('.sn-esc'), snew: !!document.getElementById('snew') }));
    check(`${n}: voltar fecha só a pergunta (continua na câmera)`, !e.esc && e.snew, JSON.stringify(e));
    if (modo === 'fila') {
      await pg.setInputFiles('#snFile', F.slice(0, 3)); await pg.waitForSelector('#snew .sn-esc'); await tap('[data-action="sn-esc"][data-v="uma"]');
      await pg.waitForSelector('#sed .sed-fila', { timeout: 10000 }); await sleep(600);
      const st = () => pg.evaluate(() => ({ fila: (document.querySelector('#sed .sed-fila') || {}).textContent, prox: !!document.querySelector('#sed [data-action="sn-fila-prox"]'), todas: (document.querySelector('#sed [data-action="sn-fila-pub"]') || {}).textContent, anon: document.querySelector('#sed .sed-anon') && document.querySelector('#sed .sed-anon').getAttribute('aria-checked'), img: (document.querySelector('#sed .sed-img') || {}).src }));
      e = await st();
      check(`${n}: uma por uma: o editor mostra "1 de 3", Próxima e Publicar todas`, e.fila === '1 de 3' && e.prox && e.todas === 'Publicar todas', JSON.stringify(e));
      await tap('#sed .sed-anon'); const img1 = (await st()).img;
      if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, 'uma-por-uma-390-claro.png') });
      await tap('#sed [data-action="sn-fila-prox"]'); e = await st();
      check(`${n}: Próxima mostra "2 de 3" com outra foto e o mesmo Anônimo ligado`, e.fila === '2 de 3' && e.img !== img1 && e.anon === 'true', JSON.stringify(e));
      await pg.goBack(); await sleep(500); e = await st();
      check(`${n}: voltar volta um passo: para a foto anterior ("1 de 3")`, e.fila === '1 de 3' && e.img === img1, JSON.stringify(e));
      await tap('#sed [data-action="sn-fila-prox"]'); await tap('#sed [data-action="sn-fila-prox"]'); e = await st();
      check(`${n}: na última ("3 de 3") só fica Publicar todas`, e.fila === '3 de 3' && !e.prox, JSON.stringify(e));
      await tap('#sed [data-action="sn-fila-pub"]'); await pg.waitForFunction(() => /falhou/.test((document.querySelector('#sed [data-action="sn-fila-pub"]') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {}); await sleep(400);
      e = await st();
      check(`${n}: uma falhou: o editor mostra a que não foi enviada e o botão "Reenviar a que falhou"`, e.fila === '2 de 3 · não foi enviada' && e.todas === 'Reenviar a que falhou' && ups.length === 3 && sqlJ(`SELECT COUNT(*) AS n FROM stories WHERE user_id = '${U.id}'`)[0].n === 2, JSON.stringify({ e, ups: ups.length }));
      if (CAP && n === '360 escuro') await pg.screenshot({ path: path.join(PREV, 'falhou-360-escuro.png') });
      const ups0 = ups.length, pubs0 = pubs.length;
      await tap('#sed [data-action="sn-fila-pub"]'); await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 15000 }).catch(() => {}); await sleep(500);
      const rows = sqlJ(`SELECT anon, image FROM stories WHERE user_id = '${U.id}'`);
      check(`${n}: reenviar manda só a que falhou (sem enviar a foto de novo) e fecha o editor`, !(await pg.$('#sed')) && pubs.length - pubs0 === 1 && ups.length === ups0 && rows.length === 3 && new Set(rows.map((r) => r.image)).size === 3, JSON.stringify({ pubs: pubs.length - pubs0, ups: ups.length - ups0, rows: rows.length }));
      check(`${n}: uma só escolha de Anônimo vale para todas`, rows.every((r) => r.anon === 1), JSON.stringify(rows.map((r) => r.anon)));
      tam.uma = ups.slice(0, 3);
    } else {
      await pg.setInputFiles('#snFile', F); await pg.waitForSelector('#snew .sn-esc'); await tap('[data-action="sn-esc"][data-v="col"]');
      await pg.waitForSelector('#sed .sn-strip', { timeout: 15000 }).catch(() => {}); await sleep(800);
      e = await pg.evaluate(() => ({ th: document.querySelectorAll('#sed .sn-strip .sn-th:not(.add)').length, add: !!document.querySelector('#sed .sn-strip .sn-th.add'), fila: !!document.querySelector('#sed .sed-fila'), txt: document.body.innerText }));
      check(`${n}: colagem: entram até 4 fotos (das 5 escolhidas), sem "+" para a 5ª`, e.th === 4 && !e.add && !e.fila, JSON.stringify({ th: e.th, add: e.add }));
      if (CAP && n === '390 escuro') await pg.screenshot({ path: path.join(PREV, 'colagem-390-escuro.png') });
      await tap('#sed .sed-enviar'); await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 15000 }).catch(() => {}); await sleep(500);
      const rows = sqlJ(`SELECT image FROM stories WHERE user_id = '${U.id}'`);
      check(`${n}: a colagem vira um status só (uma imagem, um envio)`, rows.length === 1 && ups.length === 1 && pubs.length === 1, JSON.stringify({ rows: rows.length, ups: ups.length }));
      const dim = await pg.evaluate(async (k) => { const im = new Image(); im.src = '/api/img/' + k; try { await im.decode(); } catch { /* sem imagem */ } return [im.naturalWidth, im.naturalHeight]; }, rows[0] && rows[0].image);
      check(`${n}: colagem em 1080×1920 e abaixo do limite de 1,5 MB (${Math.round(ups[0] / 1024)} KB)`, ups[0] > 0 && ups[0] < 1500000 && dim[0] === 1080 && dim[1] === 1920, JSON.stringify({ kb: Math.round(ups[0] / 1024), dim }));
      tam.col = ups[0];
    }
    check(`${n}: sem erro nem bloqueio de segurança`, !av.length, av.join(' | '));
    await c.close();
  }
  console.log(`tamanhos (KB): uma por uma ${JSON.stringify((tam.uma || []).map((x) => Math.round(x / 1024)))}, colagem ${Math.round((tam.col || 0) / 1024)}`);
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
