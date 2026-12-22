/* Editor de status: imã suave dos gestos. Toque de verdade (um e dois dedos) pela tela de toque do navegador, iPhone 13,
   claro e escuro. Giro: perto de 90° (4°) para no ângulo reto com a linha azul; além disso solta e fica torto.
   Arrastar: a 8 px do centro para na linha; segura até 12 px; depois solta e avança (nunca fica preso). Vale para a imagem
   e para o adesivo. Vibração curta ao encaixar. Precisa do wrangler dev em :8787. Uso: node testes/status-editor-ima.cjs */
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
  check('sw.js v246 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 246);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `im${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Dalva Serrano'), AUT = await conta('Ícaro Valente'), P1 = await conta('Rute Siqueira'), P2 = await conta('Gaspar Rolim');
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
    await c.addInitScript(() => { window.__vib = 0; try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: () => { window.__vib++; return true; } }); } catch {} });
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
    const vib = () => pg.evaluate(() => window.__vib);
    const guiasOn = () => pg.$$eval('#sed .sed-guias i', (l) => l.filter((i) => +getComputedStyle(i).opacity > 0.5).map((i) => i.className.replace(' on', '')));
    /* dois dedos que giram passando por vários ângulos, 1° por passo; em cada parada, uma conferência */
    const gira = async (c0, d, angs, cb) => {
      const pts = (a) => { const r = a * Math.PI / 180, dx = Math.cos(r) * d / 2, dy = Math.sin(r) * d / 2; return [[c0[0] - dx, c0[1] - dy], [c0[0] + dx, c0[1] + dy]]; };
      await tq('touchStart', [pts(angs[0])[0]]); await tq('touchStart', pts(angs[0]));
      let a = angs[0];
      for (let i = 1; i < angs.length; i++) { const st = Math.sign(angs[i] - a); while (Math.abs(angs[i] - a) > 0.01) { a += st * Math.min(1, Math.abs(angs[i] - a)); await tq('touchMove', pts(a)); await sleep(8); } await sleep(60); if (cb) await cb(angs[i]); }
      await tq('touchEnd', []); await sleep(250);
    };
    const caminho = async (pts, cb) => {
      await tq('touchStart', [pts[0]]); let p = pts[0];
      for (let i = 1; i < pts.length; i++) { const q = pts[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2)); for (let k = 1; k <= n; k++) { await tq('touchMove', [[p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]]); await sleep(8); } p = q; await sleep(60); if (cb) await cb(i); }
      await tq('touchEnd', []); await sleep(250);
    };
    /* 1. giro na imagem: 0° → 87° encaixa em 90° com a linha; → 93° continua preso; → 100° solta e segue o dedo; solta torto */
    const ci = await centro('#sedCartao'); const v0 = await vib(); const giro = {};
    await gira(ci, 100, [0, 60, 87, 93, 100], async (a) => { giro[a] = { ...(await tf('#sedCartao')), g: await guiasOn() }; if (a === 87 && CAP) fotos[tema] = await pg.screenshot(); });
    check(`${n}: girando a 60° não encaixa (segue o dedo, sem linha de ângulo)`, Math.abs(giro[60].r - 60) < 1.5 && !giro[60].g.includes('sed-ga'), JSON.stringify(giro[60]));
    check(`${n}: chegando a 87° o objeto para em 90° e aparece a linha azul do ângulo`, Math.abs(giro[87].r - 90) < 0.5 && giro[87].g.includes('sed-ga'), JSON.stringify(giro[87]));
    check(`${n}: a 93° (dentro da folga) continua em 90°`, Math.abs(giro[93].r - 90) < 0.5 && giro[93].g.includes('sed-ga'), JSON.stringify(giro[93]));
    check(`${n}: a 100° (além da folga) solta e segue o dedo; a linha some`, Math.abs(giro[100].r - 100) < 1.5 && !giro[100].g.includes('sed-ga'), JSON.stringify(giro[100]));
    const fim1 = await tf('#sedCartao'); const g1 = await guiasOn();
    check(`${n}: soltou fora do encaixe: fica torto (100°) e nenhuma linha azul`, Math.abs(fim1.r - 100) < 1.5 && !g1.length, JSON.stringify({ fim1, g1 }));
    check(`${n}: ao encaixar, uma vibração curta (onde o aparelho permite)`, (await vib()) - v0 >= 1, `vibrações: ${(await vib()) - v0}`);
    /* volta reto: 100° → 2° encaixa em 0° e fica ao soltar */
    await gira(await centro('#sedCartao'), 100, [100, 2]); const f2 = await tf('#sedCartao');
    check(`${n}: girando de volta até 2° e soltando, fica reto em 0°`, Math.abs(f2.r) < 0.5, JSON.stringify(f2));
    /* 2. arrastar: o cartão está no centro. +5 px encaixa; +10 px continua; +16 px solta e avança; +60 px segue normal */
    const c0 = await centro('#sedCartao'); const arr = {};
    await caminho([c0, [c0[0] + 10, c0[1]], [c0[0] + 5, c0[1]], [c0[0] + 10, c0[1]], [c0[0] + 16, c0[1]], [c0[0] + 40, c0[1]]], async (i) => { const t = await tela(); arr[i] = { dx: t.dc[0], g: t.guias }; });
    check(`${n}: arrastando a 5 px do centro, para na linha azul do centro`, Math.abs(arr[2].dx) < 0.6 && arr[2].g.includes('sed-gv'), JSON.stringify(arr[2]));
    check(`${n}: a 10 px (menos de 12) continua parado no centro`, Math.abs(arr[3].dx) < 0.6 && arr[3].g.includes('sed-gv'), JSON.stringify(arr[3]));
    check(`${n}: a 16 px (além de 12) solta e avança junto com o dedo; a linha some`, Math.abs(arr[4].dx - 16) < 1 && !arr[4].g.includes('sed-gv'), JSON.stringify(arr[4]));
    check(`${n}: depois segue normal até 40 px (nunca fica preso)`, Math.abs(arr[5].dx - 40) < 1, JSON.stringify(arr[5]));
    const t9 = await tela(); check(`${n}: ao soltar, nenhuma linha azul`, !t9.guias.length && Math.abs(t9.dc[0] - 40) < 1, JSON.stringify(t9));
    /* 3. o imã também vale para o adesivo de texto (giro perto de −90°) */
    await pg.touchscreen.tap(...(await centro('#sed [data-action="stedit-text"]'))); await sleep(300);
    await pg.keyboard.type('Bom plantão', { delay: 30 }); await pg.touchscreen.tap(...(await centro('#sed [data-action="stedit-text-ok"]'))); await sleep(500);
    let tx = {}; await gira(await centro('#sed .sed-atxt'), 70, [0, -88], async () => { tx = { ...(await tf('#sed .sed-atxt')), g: await guiasOn() }; });
    check(`${n}: no adesivo de texto, girar até −88° encaixa em −90° com a linha`, Math.abs(tx.r + 90) < 0.5 && tx.g.includes('sed-ga'), JSON.stringify(tx));
    check(`${n}: nenhum bloqueio da regra de segurança e nenhum erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | '));
    await c.close();
  }
  if (CAP) { for (const [k, v] of Object.entries(fotos)) fs.writeFileSync(`${CAP}-${k}.png`, v); }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
