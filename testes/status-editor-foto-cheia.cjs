/* Editor de status, PR C: foto minha em tela cheia, como no Instagram. Toque de verdade pela tela de toque do navegador.
   iPhone 13 (claro e escuro). Confere: foto deitada preenche a largura toda, inteira e centralizada (o fundo desfocado
   preenche o resto); foto em pé 3:4 preenche quase toda a altura acima da parte de baixo, sem cortar; as ferramentas à
   direita e o voltar ficam por cima da foto; tocar na foto abre o texto e o adesivo fica por cima; a foto arrasta e vai
   para a lixeira; a legenda e a parte de baixo continuam. Uso: node testes/status-editor-foto-cheia.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
/* tamanho de um JPEG (lido do cabeçalho) */
const jpegTam = (b) => { let i = 2; while (i < b.length) { if (b[i] !== 0xff) return null; const m = b[i + 1], L = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + L; } return null; };

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v251 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 251);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `fc${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Torres');
  /* fotos desenhadas no navegador (2000×1500 e 900×1600), como se viessem da galeria */
  const foto = (w, h, cor) => EU.pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 4, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); }, { w, h, cor });
  const DEIT = { name: 'deitada.png', mimeType: 'image/png', buffer: Buffer.from(await foto(2000, 1000, '#2d6cdf'), 'base64') };
  const PE34 = { name: 'empe.png', mimeType: 'image/png', buffer: Buffer.from(await foto(1200, 1600, '#c0392b'), 'base64') };

  const CAP = process.env.CAPTURA; const fotos = {};
  for (const tema of ['claro', 'escuro']) {
    const n = `iPhone 13, ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const bloqueios = [], erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) bloqueios.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    const arrasta = async (de, para, passos = 14) => { await tq('touchStart', [de]); for (let i = 1; i <= passos; i++) { await tq('touchMove', [[de[0] + (para[0] - de[0]) * i / passos, de[1] + (para[1] - de[1]) * i / passos]]); await sleep(16); } await tq('touchEnd', []); await sleep(350); };
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(450); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const abre = async (arq) => { await pg.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 8000 }); await sleep(500); await pg.setInputFiles('#snFile', arq); await pg.waitForSelector('#sed .sed-minha:not(.sem-ar) img', { timeout: 10000 }); await sleep(600); };
    const med = () => pg.evaluate(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; }; return { img: r('#sedCartao img'), palco: r('#sedPalco'), W: innerWidth, fundo: getComputedStyle(document.querySelector('#sed .sed-fundo img')).filter }; });
    /* 1. foto deitada (2:1): largura toda, inteira, centralizada; o fundo desfocado preenche o resto */
    await abre(DEIT); let m = await med();
    check(`${n}: foto deitada preenche a largura toda da tela, inteira (sem cortar) e centralizada`, Math.abs(m.img.w - m.W) < 1.5 && Math.abs(m.img.w / m.img.h - 2) < 0.02 && m.img.t >= m.palco.t && m.img.b <= m.palco.b && Math.abs((m.img.t + m.img.b) / 2 - (m.palco.t + m.palco.b) / 2) < 2 && /blur/.test(m.fundo), JSON.stringify(m));
    if (CAP) fotos[tema + '-deitada'] = await pg.screenshot();
    /* 2. as ferramentas à direita e o voltar ficam por cima da foto */
    const cima = await pg.evaluate(() => [...document.querySelectorAll('#sed .sed-ferr button, #sed .sed-voltar')].map((b) => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === b || b.contains(e)); }));
    check(`${n}: as ferramentas à direita e o voltar ficam por cima da foto (nada cobre)`, cima.length === 4 && cima.every(Boolean), JSON.stringify(cima));
    /* 3. tocar na foto abre o texto; o adesivo fica por cima da foto */
    const ci = await centro('#sedCartao'); await pg.touchscreen.tap(ci[0] - 60, ci[1] + 30); await sleep(500);
    const ted = await pg.evaluate(() => ({ ted: !!document.querySelector('#sed .sed-ted'), foco: document.activeElement.id }));
    check(`${n}: tocar na foto abre a tela de texto`, ted.ted && ted.foco === 'sttextin', JSON.stringify(ted));
    await pg.keyboard.type('Bom dia', { delay: 15 }); await tap('#sed [data-action="stedit-text-ok"]');
    const ad = await pg.evaluate(() => { const a = document.querySelector('#sed .sed-atxt'); if (!a) return null; const r = a.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { t: a.textContent, cima: e === a || a.contains(e) }; });
    check(`${n}: o texto vira adesivo por cima da foto`, ad && ad.t === 'Bom dia' && ad.cima, JSON.stringify(ad));
    /* 4. legenda e parte de baixo continuam */
    await tap('#sed .sed-legbtn'); await pg.waitForFunction(() => document.activeElement && document.activeElement.id === 'stcapin'); await pg.keyboard.type('Sol de manhã', { delay: 10 }); await tap('#stlegok');
    const lg = await pg.evaluate(() => ({ b: (document.querySelector('#sed .sed-legbol span') || {}).textContent, chips: document.querySelectorAll('#sed .sed-anon').length + document.querySelectorAll('#sed [data-action="stedit-refazer"]').length * 10, env: !!document.querySelector('#sed .sed-enviar') }));
    check(`${n}: legenda, Anônimo e a seta continuam (sem Refazer, desde o editor 9:16)`, lg.b === 'Sol de manhã' && lg.chips === 1 && lg.env, JSON.stringify(lg));
    /* 5. a foto arrasta; na lixeira volta para a câmera (pergunta nada: lixeira é escolha) */
    const c0 = await centro('#sedCartao'); await arrasta([c0[0] - 80, c0[1] + 40], [c0[0] - 110, c0[1] + 80]); const c1 = await centro('#sedCartao');
    check(`${n}: a foto cheia arrasta com o dedo`, Math.abs(c1[0] - c0[0] + 30) < 3 && Math.abs(c1[1] - c0[1] - 40) < 3, JSON.stringify({ c0, c1 }));
    const lx = await pg.evaluate(() => { const r = document.querySelector('#sed .sed-lixo b').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const c2 = await centro('#sedCartao'); await arrasta([c2[0] - 80, c2[1]], lx, 18); await sleep(400);
    const lv = await pg.evaluate(() => ({ sed: !!document.getElementById('sed'), cam: !!document.querySelector('#snew .sn-ctl') }));
    check(`${n}: arrastar a foto cheia para a lixeira volta para a câmera`, !lv.sed && lv.cam, JSON.stringify(lv));
    /* 6. foto em pé 3:4: quase toda a altura acima da parte de baixo, inteira */
    await pg.setInputFiles('#snFile', PE34); await pg.waitForSelector('#sed .sed-minha:not(.sem-ar) img', { timeout: 10000 }); await sleep(600); m = await med();
    check(`${n}: foto em pé (3:4) preenche a largura ou a altura da área da foto, inteira e sem passar da largura`, (m.img.h >= m.palco.h - 10 || m.img.w >= m.W - 1) && m.img.b <= m.palco.b && m.img.t >= m.palco.t && m.img.w <= m.W && Math.abs(m.img.w / m.img.h - 0.75) < 0.02, JSON.stringify(m));
    if (CAP) fotos[tema + '-empe'] = await pg.screenshot();
    check(`${n}: nenhum bloqueio da regra de segurança e nenhum erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | '));
    await c.close();
  }
  if (CAP) { for (const [k2, v] of Object.entries(fotos)) fs.writeFileSync(`${CAP}-${k2}.png`, v); }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
