/* Editor de status, PR 2: gestos, guias e lixeira (itens 2 e 3 da Fase 1). Toque de verdade pela tela de toque do
   navegador (um e dois dedos), iPhone 13, claro e escuro: arrastar a imagem e o texto; pinça e giro ao mesmo tempo;
   bolinhas e parte de baixo somem enquanto mexe; guias do centro e da borda aparecem, grudam e somem; lixeira muda ao
   passar por cima e exclui o adesivo; imagem na lixeira volta para "Compartilhar"; toque simples ainda mostra a descrição;
   nenhum bloqueio da regra de segurança. Precisa do wrangler dev em :8787. Uso: node testes/status-editor-gestos.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const TELAS = [['iPhone 13', { ...devices['iPhone 13'] }], ['360 px', { ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 } }]];

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v245 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 245);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ge${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Celina Varjão'), AUT = await conta('Murilo Assunção'), P1 = await conta('Paula Rezende'), P2 = await conta('Teodoro Lins');
  for (const x of [AUT, P1, P2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  /* imagem desenhada no navegador, deitada (1000×700) e em pé (600×1000), para provar que não corta nem aumenta */
  const sobe = (w, h) => AUT.pg.evaluate(async ({ w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa9e6'); g.addColorStop(1, '#d9bf86'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c00'; x.fillRect(0, 0, 40, 40); x.fillRect(w - 40, h - 40, 40, 40); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h });
  const posts = {};
  for (const [nome, w, h] of [['deitada', 1000, 700]]) posts[nome] = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: await sobe(w, h), text: `Imagem ${nome} para o teste do editor de status ${stamp}. Texto longo o bastante para a mini descrição cortar com reticências no fim.` })).d.id;

  const CAP = process.env.CAPTURA; const fotos = {};
  for (const tema of ['claro', 'escuro']) {
    const n = `iPhone 13, ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const bloqueios = [], erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) bloqueios.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    /* toque de verdade pela tela de toque do navegador (um ou dois dedos) */
    const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    const arrasta = async (de, para, passos = 12, meio) => { await tq('touchStart', [de]); for (let i = 1; i <= passos; i++) { await tq('touchMove', [[de[0] + (para[0] - de[0]) * i / passos, de[1] + (para[1] - de[1]) * i / passos]]); await sleep(16); } if (meio) await meio(); await tq('touchEnd', []); await sleep(250); };
    const pinca = async (c0, d0, a0, d1, a1, passos = 12, meio) => {
      const pts = (d, a) => { const r = a * Math.PI / 180, dx = Math.cos(r) * d / 2, dy = Math.sin(r) * d / 2; return [[c0[0] - dx, c0[1] - dy], [c0[0] + dx, c0[1] + dy]]; };
      await tq('touchStart', [pts(d0, a0)[0]]); await tq('touchStart', pts(d0, a0));
      for (let i = 1; i <= passos; i++) { await tq('touchMove', pts(d0 + (d1 - d0) * i / passos, a0 + (a1 - a0) * i / passos)); await sleep(16); }
      if (meio) await meio(); await tq('touchEnd', []); await sleep(250);
    };
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tf = (sel) => pg.$eval(sel, (e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return { s: Math.hypot(m.a, m.b), r: Math.atan2(m.b, m.a) * 180 / Math.PI }; });
    const tela = () => pg.evaluate(() => { const ov = document.getElementById('sed'); if (!ov) return { sed: false };
      const op = (s) => { const e = ov.querySelector(s); return e ? +getComputedStyle(e).opacity : -1; };
      const P = document.getElementById('sedPalco').getBoundingClientRect(), C = document.getElementById('sedCartao').getBoundingClientRect();
      return { sed: true, arr: ov.classList.contains('arrastando'), ferr: op('.sed-ferr'), voltar: op('.sed-voltar'), baixo: op('.sed-baixo'), lixo: op('.sed-lixo'), lixoTxt: (ov.querySelector('.sed-lixo span') || {}).textContent, lixoOn: ov.querySelector('.sed-lixo').classList.contains('on'),
        guias: [...ov.querySelectorAll('.sed-guias i')].filter((i) => +getComputedStyle(i).opacity > 0.5).map((i) => i.className.replace(' on', '')),
        dc: [C.left + C.width / 2 - (P.left + P.width / 2), C.top + C.height / 2 - (P.top + P.height / 2)], desc: document.getElementById('sedCartao').classList.contains('desc'), esq: C.left - P.left }; });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const abre = async () => {
      await pg.waitForSelector(`article.post[data-pid="${posts.deitada}"] [data-action="share-post"]`, { timeout: 15000 });
      await pg.$eval(`article.post[data-pid="${posts.deitada}"] [data-action="share-post"]`, (e) => e.click()); await sleep(500);
      await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
    };
    await abre();
    let t0 = await tela();
    check(`${n}: ao abrir, nada de lixeira nem guias, bolinhas visíveis`, !t0.arr && t0.lixo === 0 && !t0.guias.length && t0.ferr === 1, JSON.stringify(t0));
    /* 1. arrastar a imagem com um dedo */
    const c0 = await centro('#sedCartao');
    let meio1;
    await arrasta(c0, [c0[0] + 40, c0[1] + 90], 12, async () => { await sleep(250); meio1 = await tela(); });
    check(`${n}: arrastando: somem as bolinhas, o voltar e a parte de baixo; aparece "Arraste para excluir" com a lixeira`, meio1.arr && meio1.ferr === 0 && meio1.voltar === 0 && meio1.baixo === 0 && meio1.lixo === 1 && meio1.lixoTxt === 'Arraste para excluir', JSON.stringify(meio1));
    let t1 = await tela();
    check(`${n}: a imagem foi junto com o dedo (40, 90)`, Math.abs(t1.dc[0] - 40) < 2 && Math.abs(t1.dc[1] - 90) < 2, JSON.stringify(t1.dc));
    check(`${n}: ao soltar, voltam as bolinhas e somem lixeira e guias`, !t1.arr && t1.ferr === 1 && t1.lixo === 0 && !t1.guias.length, JSON.stringify(t1));
    check(`${n}: arrastar não abre a descrição`, !t1.desc);
    /* 2. guias e grude no centro: chega a 5 px do centro */
    const c1 = await centro('#sedCartao'); let meio2;
    await arrasta(c1, [c1[0] - 40 + 5, c1[1] - 90 + 4], 12, async () => { await sleep(200); meio2 = await tela(); if (tema === 'claro' && CAP) fotos.guias = await pg.screenshot(); else if (CAP) fotos.guiasE = await pg.screenshot(); });
    check(`${n}: perto do centro aparecem as guias do centro (vertical e horizontal) e a imagem gruda no meio`, meio2.guias.includes('sed-gv') && meio2.guias.includes('sed-gh') && Math.abs(meio2.dc[0]) < 0.6 && Math.abs(meio2.dc[1]) < 0.6, JSON.stringify(meio2));
    let t2 = await tela(); check(`${n}: soltou: guias somem e a imagem fica no centro`, !t2.guias.length && Math.abs(t2.dc[0]) < 0.6 && Math.abs(t2.dc[1]) < 0.6, JSON.stringify(t2));
    /* 3. guia da borda esquerda */
    const c2 = await centro('#sedCartao'); let meio3;
    await arrasta(c2, [c2[0] - (t2.esq - 8) - 4, c2[1] + 40], 14, async () => { await sleep(200); meio3 = await tela(); });
    check(`${n}: encostando na borda esquerda aparece a guia da borda e a imagem gruda nela`, meio3.guias.includes('sed-gl') && Math.abs(meio3.esq - 8) < 0.6, JSON.stringify(meio3));
    /* volta ao centro */
    const c3 = await centro('#sedCartao'); const t3 = await tela(); await arrasta(c3, [c3[0] - t3.dc[0], c3[1] - t3.dc[1]]);
    /* 4. tocar sem arrastar continua alternando a descrição */
    await sleep(400); const c4 = await centro('#sedCartao');
    await pg.touchscreen.tap(c4[0], c4[1]); await sleep(400); const t4 = await tela();
    await pg.touchscreen.tap(c4[0], c4[1]); await sleep(400); const t5 = await tela();
    check(`${n}: tocar sem arrastar mostra e esconde a descrição (como no PR #111)`, t4.desc && !t5.desc, JSON.stringify([t4.desc, t5.desc]));
    /* 5. pinça e giro na imagem: dois dedos afastam (80 → 140) e giram 30° ao mesmo tempo */
    const c5 = await centro('#sedCartao'); let meio5;
    await pinca(c5, 80, 0, 140, 30, 14, async () => { meio5 = await tela(); });
    const f5 = await tf('#sedCartao');
    check(`${n}: pinça e giro na imagem: aumenta 1,75× e gira 30° juntos`, Math.abs(f5.s - 1.75) < 0.06 && Math.abs(f5.r - 30) < 2, JSON.stringify(f5));
    check(`${n}: durante a pinça também somem as bolinhas`, meio5.arr && meio5.ferr === 0, JSON.stringify(meio5));
    const c6 = await centro('#sedCartao');
    await pinca(c6, 140, 30, 80, 0); const f6 = await tf('#sedCartao');
    check(`${n}: pinça de volta: diminui e desgira`, Math.abs(f6.s - 1) < 0.06 && Math.abs(f6.r) < 2, JSON.stringify(f6));
    /* 6. texto: escreve, pinça e gira, depois arrasta até a lixeira */
    await pg.touchscreen.tap(...(await centro('#sed [data-action="stedit-text"]'))); await sleep(300);
    await pg.keyboard.type('Plantão tranquilo', { delay: 30 }); await pg.touchscreen.tap(...(await centro('#sed [data-action="stedit-text-ok"]'))); await sleep(500);
    check(`${n}: o texto virou adesivo`, !!(await pg.$('#sed .sed-atxt')));
    const ct = await centro('#sed .sed-atxt');
    await pinca(ct, 60, 0, 90, -20); const ft = await tf('#sed .sed-atxt');
    check(`${n}: pinça e giro no adesivo de texto: 1,5× e −20°`, Math.abs(ft.s - 1.5) < 0.06 && Math.abs(ft.r + 20) < 2, JSON.stringify(ft));
    if (CAP) fotos[tema === 'claro' ? 'giro' : 'giroE'] = await pg.screenshot();
    const ct2 = await centro('#sed .sed-atxt'); const lx = await centro('#sed .sed-lixo b'); let meio6;
    await arrasta(ct2, lx, 16, async () => { await sleep(200); meio6 = await pg.evaluate(() => ({ on: document.querySelector('#sed .sed-lixo').classList.contains('on'), esc: getComputedStyle(document.querySelector('#sed .sed-lixo b')).transform, meio: getComputedStyle(document.querySelector('#sed .sed-atxt')).opacity })); if (CAP) fotos[tema === 'claro' ? 'lixo' : 'lixoE'] = await pg.screenshot(); });
    check(`${n}: sobre a lixeira ela muda (aumenta e fica branca) e o adesivo fica meio apagado`, meio6.on && meio6.esc !== 'none' && +meio6.meio < 1, JSON.stringify(meio6));
    check(`${n}: soltar na lixeira exclui o adesivo de texto`, !(await pg.$('#sed .sed-atxt')) && !!(await pg.$('#sed #sedCartao')));
    /* 7. a imagem do post na lixeira fecha o editor e volta para a folha "Compartilhar" */
    const ci = await centro('#sedCartao'); const lx2 = await centro('#sed .sed-lixo b');
    await arrasta(ci, lx2, 16); await sleep(400);
    const volta = await pg.evaluate(() => ({ sed: !!document.getElementById('sed'), folha: !!document.querySelector('[data-action="post-to-status"]') }));
    check(`${n}: a imagem do post na lixeira fecha o editor e volta para "Compartilhar"`, !volta.sed && volta.folha, JSON.stringify(volta));
    check(`${n}: nenhum código dentro do HTML do editor e nenhum bloqueio da regra de segurança`, !bloqueios.length, bloqueios.join(' | '));
    check(`${n}: sem erro de JS`, !erros.length, erros.join(' | '));
    await c.close();
  }
  if (CAP) { for (const [k, v] of Object.entries(fotos)) fs.writeFileSync(`${CAP}-${k}.png`, v); }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
