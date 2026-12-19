/* Capturas REAIS do editor de status depois do PR 1 (cartão e imagem). iPhone 13 simulado, claro e escuro.
   Contas e imagem INVENTADAS (imagem desenhada no próprio navegador), só no banco LOCAL.
   Precisa do servidor local (npx wrangler dev --port 8787). Uso: node previas/status-editor-pr1/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'st-atual'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results;
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
/* imagem desenhada: céu, mar, areia e um "raio X" de mão estilizado (nada de foto real) */
const desenha = (pg) => pg.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 720; c.height = 900; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#5aa9e6'); g.addColorStop(0.55, '#bfe3ff'); g.addColorStop(0.56, '#2f7fb5'); g.addColorStop(0.72, '#7fc4e8'); g.addColorStop(0.73, '#ecd9a8'); g.addColorStop(1, '#d9bf86');
  x.fillStyle = g; x.fillRect(0, 0, 720, 900);
  x.fillStyle = '#2f6b3a'; x.beginPath(); x.moveTo(0, 500); x.quadraticCurveTo(200, 330, 420, 500); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.fillText('Plantão na praia?', 360, 120);
  x.strokeStyle = '#f4f1e8'; x.lineWidth = 16; x.lineCap = 'round';
  for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(470 + i * 40, 760); x.lineTo(450 + i * 48, 560 - (i === 1 ? 30 : 0)); x.stroke(); }
  x.beginPath(); x.moveTo(470, 770); x.lineTo(400, 660); x.stroke();
  x.fillStyle = '#f4f1e8'; x.beginPath(); x.ellipse(540, 800, 90, 50, 0, 0, Math.PI * 2); x.fill();
  const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  const r = await fetch('/api/upload?w=720&h=900', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key;
});

(async () => {
  for (const q of ['DELETE FROM pw_log', "UPDATE users SET is_admin = 0 WHERE email LIKE '%@exemplo.com'"]) { try { sql(q); } catch (e) { console.log('aviso:', String(e).slice(0, 120)); } }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `sq${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 4, password: 'senha12345', fill: 5000, anon: false });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null; if (!id) console.log('cadastro falhou', nome, r.s, JSON.stringify(r.d));
    return { c, pg, id };
  };
  /* nomes inventados */
  const EU = await conta('Renata Quintela'), AUT = await conta('Bruno Sarmento'), P1 = await conta('Clara Medeiros'), P2 = await conta('Davi Albuquerque');
  for (const x of [AUT, P1, P2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  const pTxt = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Dica rápida: confira o dosímetro antes de cada plantão e anote a leitura. Pequeno hábito, grande proteção.' })).d.id;
  const pImg = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: await desenha(AUT.pg), text: 'Quem mais já fez plantão em clínica de praia? Conta aqui a história mais curiosa do seu setor.' })).d.id;
  const fotos = [];
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    await c.addCookies(await EU.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tema, String(e)));
    const foto = async (n) => { const f = path.join(OUT, `${n}-${tema}.png`); await sleep(400); await pg.screenshot({ path: f }); fotos.push(f); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const abre = async (pid) => {
      await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="share-post"]`, { timeout: 15000 });
      await pg.$eval(`article.post[data-pid="${pid}"] [data-action="share-post"]`, (e) => e.click()); await sleep(600);
      await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sedCartao', { timeout: 8000 }); await sleep(900);
    };
    await abre(pImg);
    await foto('01-cartao-com-imagem');
    const bb = await (await pg.$('#sedCartao')).boundingBox(); await pg.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(500);
    await foto('02-depois-do-toque-descricao');
    await pg.tap('[data-action="stedit-mention"]'); await pg.waitForFunction(() => document.querySelectorAll('#stplist .sed-pes').length >= 2, null, { timeout: 8000 });
    await pg.tap('#stmin'); await pg.keyboard.type('Clara', { delay: 15 }); await sleep(400);
    await foto('03-marcar-busca-filtrando');
    await pg.goBack(); await sleep(500);
    await pg.tap('[data-action="stedit-text"]'); await pg.waitForSelector('#sttextin'); await sleep(300); await pg.keyboard.type('Bom plantão a todos', { delay: 10 }); await sleep(300);
    await foto('04-texto-digitando');
    await pg.tap('[data-action="stedit-text-ok"]'); await sleep(600);
    await foto('05-texto-sobre-a-imagem');
    await pg.goBack(); await sleep(700);
    await abre(pTxt);
    await foto('06-post-sem-foto');
    await c.close();
  }
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length);
  await br.close();
})().catch((e) => { console.log('ERRO', String(e && e.stack || e).slice(0, 600)); process.exit(1); });
