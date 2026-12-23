/* Status: o MESMO gesto em todo tipo de status (foto, texto, enquete, post compartilhado com e sem foto, contagem,
   caixinha de perguntas, link). Para cada um, em cima do elemento principal (cartão do post, adesivo, link):
   - segurar pausa e esconde tudo; soltar não abre nada nem passa o status;
   - deslizar para baixo fecha o visualizador;
   - toque curto no cartão do post continua mostrando "Veja o post";
   - toque na lateral direita continua passando.
   Defeito antigo: no post compartilhado (e nos adesivos), segurar não pausava e deslizar não fechava.
   Antes: falha. Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/status-gestos-todos-tipos.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome, mobile) => {
    const c = await br.newContext({ serviceWorkers: 'block', ...(mobile ? devices['iPhone 13'] : {}) }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `gs${Math.random().toString(36).slice(2, 9)}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const tag = [...Array(5)].map(() => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
  const A = await conta('Autora Gestos ' + tag), V = await conta('Visitante Gestos ' + tag, true);
  sql(`UPDATE users SET is_private = 0 WHERE id = '${A.id}'`);
  await api(V.pg, 'POST', `/api/users/${A.id}/follow`);
  const foto = (pg, cor) => pg.evaluate(async (cor) => { const c = document.createElement('canvas'); c.width = 390; c.height = 693; const g = c.getContext('2d'); g.fillStyle = cor; g.fillRect(0, 0, 390, 693); const b = await new Promise((r) => c.toBlob(r, 'image/png')); return (await (await fetch('/api/upload?w=390&h=693', { method: 'POST', body: b })).json()).key; }, cor);
  const W = (items) => ({ w: 390, h: 693, items });
  const P0 = { x: 0, y: 0, s: 1, r: 0 };
  const pImg = (await api(A.pg, 'POST', '/api/posts', { text: 'Post com foto para o status ' + tag, image: await foto(A.pg, '#3a6ea5'), cat: 'geral', anon: false })).d;
  const pTxt = (await api(A.pg, 'POST', '/api/posts', { text: 'Post só de texto para o status ' + tag, cat: 'geral', anon: false })).d;
  const pid = (p) => p.id || (p.post && p.post.id);
  /* [nome, corpo do status, seletor do elemento principal] na ordem em que aparecem */
  const tipos = [
    ['foto', { image: await foto(A.pg, '#556b2f') }, '#stcanvas'],
    ['texto', { text: 'Status de texto ' + tag, bg: 2 }, '#stcanvas'],
    ['enquete', { image: await foto(A.pg, '#6b2f55'), stickers: W([{ k: 'poll', ...P0, y: 0.1, q: 'Gosta do plantão?', ops: ['Sim', 'Não'] }]) }, '.cvote, .stvo'],
    ['post compartilhado com foto', { fromPost: pid(pImg) }, '.stcard'],
    ['post compartilhado só texto', { fromPost: pid(pTxt) }, '.stcard'],
    ['contagem regressiva', { image: await foto(A.pg, '#2f556b'), stickers: W([{ k: 'cnt', ...P0, t: 'Prova do conselho', at: Date.now() + 3 * 86400000 }]) }, '.stcnt'],
    ['caixinha de perguntas', { image: await foto(A.pg, '#6b552f'), stickers: W([{ k: 'ask', ...P0, q: 'Me pergunte sobre o plantão' }]) }, '.stask'],
    ['link', { image: await foto(A.pg, '#2f6b55'), stickers: W([{ k: 'link', ...P0, u: 'https://exemplo.com.br/aula' }]) }, '.stlink']
  ];
  for (const [n, b] of tipos) { const r = await api(A.pg, 'POST', '/api/stories', b); if (r.s !== 201) console.log('status não criado:', n, r.s, JSON.stringify(r.d)); }

  const pg = V.pg;
  const abre = async (k) => {
    await pg.goto(B + '/'); await pg.waitForSelector('.stbar', { timeout: 20000 });
    await pg.waitForSelector(`[data-action="st-open"][aria-label="Status de Autora Gestos ${tag}"]`, { timeout: 15000 });
    await pg.click(`[data-action="st-open"][aria-label="Status de Autora Gestos ${tag}"]`); await pg.waitForSelector('#stv', { timeout: 8000 });
    /* começa no primeiro (os não vistos vêm primeiro; todos começam não vistos e voltamos com toques à esquerda) */
    for (let i = 0; i < 10 && (await pg.locator('#stv .stprog i.done').count()) > 0; i++) { await pg.mouse.click(15, 420); await pg.waitForTimeout(120); }
    for (let i = 0; i < k; i++) { await pg.mouse.click(378, 420); await pg.waitForTimeout(150); }
    await pg.waitForTimeout(250);
    return pg.locator('#stv .stprog i.done').count();
  };
  const centro = async (sel) => pg.evaluate((sel) => { const e = document.querySelector('#stv ' + sel.split(', ').join(', #stv ')); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; }, sel);

  for (let k = 0; k < tipos.length; k++) {
    const [nome, , sel] = tipos[k];
    let idx = await abre(k);
    const c = await centro(sel);
    if (!c || idx !== k) { check(`${nome}: abre o status certo`, false, `${idx} / ${JSON.stringify(c)}`); continue; }
    /* segurar */
    await pg.mouse.move(c.x, c.y); await pg.mouse.down(); await pg.waitForTimeout(450);
    const seg = await pg.evaluate(() => { const o = document.getElementById('stv'); return !!(o && o.classList.contains('segura')); });
    await pg.mouse.up(); await pg.waitForTimeout(350);
    const depois = await pg.evaluate(() => ({ aberto: !!document.getElementById('stv'), idx: document.querySelectorAll('#stv .stprog i.done').length, cta: !!document.querySelector('#stv .stcw.cta'), link: !!document.querySelector('.stlinkover, [aria-label="Abrir link"], #stlinkdlg'), pv: !!document.querySelector('.pview, #pview') }));
    check(`${nome}: segurar pausa e esconde tudo`, seg);
    check(`${nome}: soltar não abre nada nem passa o status`, depois.aberto && depois.idx === k && !depois.cta && !depois.pv, JSON.stringify(depois));
    /* deslizar para baixo */
    await pg.mouse.move(c.x, c.y); await pg.mouse.down();
    for (let d = 20; d <= 320; d += 25) { await pg.mouse.move(c.x, c.y + d); await pg.waitForTimeout(12); }
    await pg.mouse.up();
    await pg.waitForTimeout(500);
    check(`${nome}: deslizar para baixo fecha`, await pg.locator('#stv').count() === 0);
  }
  /* toque curto no cartão do post continua funcionando; toque na lateral continua passando */
  let idx = await abre(3); const cc = await centro('.stcard');
  if (cc) { await pg.mouse.click(cc.x, cc.y); await pg.waitForTimeout(300); }
  check('post compartilhado: toque curto no cartão mostra "Veja o post"', idx === 3 && await pg.locator('#stv .stcw.cta').count() === 1);
  idx = await abre(0); await pg.mouse.click(378, 420); await pg.waitForTimeout(300);
  check('toque na lateral direita passa para o próximo', await pg.locator('#stv .stprog i.done').count() === 1);

  await br.close();
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
