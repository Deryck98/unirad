/* Capturas REAIS do editor de status ATUAL (compartilhar post no status), em cada estado com defeito.
   iPhone 13 simulado, claro e escuro. Contas e imagem INVENTADAS (imagem desenhada no próprio navegador), só no banco LOCAL.
   Também guarda os avisos do navegador (bloqueios de segurança) em avisos-navegador.txt.
   Precisa do servidor local (npx wrangler dev --port 8787). Uso: node previas/status-editor/capturar-atual.cjs <pasta-png> */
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
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `se${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 6, password: 'senha12345', fill: 5000, anon: false });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null; if (!id) console.log('cadastro falhou', nome, r.s, JSON.stringify(r.d));
    return { c, pg, id };
  };
  /* nomes inventados */
  const EU = await conta('Renata Quintela'), AUT = await conta('Bruno Sarmento'), P1 = await conta('Clara Medeiros'), P2 = await conta('Davi Albuquerque');
  for (const x of [AUT, P1, P2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  const key = await desenha(AUT.pg);
  const po = await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: key, text: 'Quem mais já fez plantão em clínica de praia? Conta aqui a história mais curiosa do seu setor.' });
  const pid = po.d.id;
  const avisos = [];
  const fotos = [];
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    await c.addCookies(await EU.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage();
    pg.on('console', (m) => { const t = m.text(); if (/Content Security Policy|Refused|not defined/i.test(t)) avisos.push(`[${tema}] ${t.slice(0, 220)}`); });
    pg.on('pageerror', (e) => avisos.push(`[${tema}] ERRO DE JS: ${String(e).slice(0, 200)}`));
    const foto = async (n) => { const f = path.join(OUT, `${n}-${tema}.png`); await sleep(400); await pg.screenshot({ path: f }); fotos.push(f); };
    const abre = async () => {
      await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
      await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="share-post"]`, { timeout: 15000 });
      await pg.$eval(`article.post[data-pid="${pid}"] [data-action="share-post"]`, (e) => e.click()); await sleep(600);
      await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('.stv2', { timeout: 8000 }); await sleep(900);
    };
    await abre();
    await foto('01-editor-aberto');
    /* tocar no cartão: a mini descrição deveria aparecer */
    const card = await pg.$('.stcardbox'); const bb = await card.boundingBox();
    await pg.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(500);
    await foto('02-toque-no-cartao-sem-descricao');
    /* arrastar o cartão: deveria mover, mostrar guias e a lixeira */
    await pg.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await pg.mouse.down();
    for (let i = 1; i <= 8; i++) { await pg.mouse.move(bb.x + bb.width / 2 + i * 6, bb.y + bb.height / 2 + i * 18); await sleep(30); }
    await foto('03-arrastando-nada-se-move-sem-lixeira'); await pg.mouse.up(); await sleep(300);
    /* texto */
    await pg.click('[data-action="stedit-text"]'); await pg.waitForSelector('#sttextin', { timeout: 5000 }); await sleep(300);
    await pg.type('#sttextin', 'Bom plantão a todos', { delay: 20 }); await sleep(400);
    await foto('04-texto-painel-claro-embaixo-sem-previa');
    await pg.click('[data-action="stedit-text-ok"]'); await sleep(600);
    await foto('05-texto-confirmado');
    /* marcar */
    await pg.click('[data-action="stedit-mention"]'); await pg.waitForSelector('#stmin', { timeout: 5000 }); await sleep(1500);
    await pg.type('#stmin', 'Clara', { delay: 20 }); await sleep(900);
    await foto('06-marcar-busca-nao-filtra');
    const pick = await pg.$('[data-action="stedit-mention-pick"]'); if (pick) { await pick.click(); await sleep(400); }
    await pg.click('[data-action="stedit-mention-add"]').catch(() => {}); await sleep(600);
    /* enquete */
    await pg.click('[data-action="stedit-poll"]'); await pg.waitForSelector('#stpq', { timeout: 5000 }); await sleep(300);
    await pg.type('#stpq', 'Plantão de 12 ou de 24 horas?', { delay: 15 }); await sleep(300);
    await foto('07-enquete-painel');
    await pg.click('[data-action="stedit-poll-ok"]'); await sleep(700);
    await foto('08-tudo-sobre-a-imagem-ferramentas-e-adesivos');
    /* legenda */
    await pg.fill('#stcapin', 'Partiu plantão'); await sleep(300);
    /* voltar sem painel aberto: sai sem perguntar e perde tudo */
    await pg.goBack(); await sleep(900);
    await foto('09-voltar-sai-sem-perguntar');
    /* publicar: o que vai para o status */
    await abre();
    await pg.click('[data-action="stedit-text"]'); await pg.waitForSelector('#sttextin'); await pg.type('#sttextin', 'Bom plantão a todos', { delay: 10 }); await pg.click('[data-action="stedit-text-ok"]'); await sleep(400);
    await pg.click('[data-action="stedit-poll"]'); await pg.waitForSelector('#stpq'); await pg.type('#stpq', 'Plantão de 12 ou de 24 horas?', { delay: 10 }); await pg.click('[data-action="stedit-poll-ok"]'); await sleep(400);
    await pg.click('[data-action="stedit-send"]'); await sleep(1500);
    const st = sql(`SELECT text, post_id FROM stories WHERE user_id = '${EU.id}' ORDER BY created_at DESC LIMIT 1`)[0] || {};
    avisos.push(`[${tema}] texto salvo no status publicado: ${JSON.stringify(st.text)}`);
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const mine = await pg.$('.stitem [data-action="st-open"][data-g="0"], .stitem .stav.ring');
    if (mine) { await mine.click(); await sleep(1500); await foto('10-status-publicado-sem-texto-enquete-e-marcacao'); }
    await c.close();
    sql(`DELETE FROM stories WHERE user_id = '${EU.id}'`);
  }
  fs.writeFileSync(path.join(OUT, 'avisos-navegador.txt'), [...new Set(avisos)].join('\n'));
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length, '| avisos:', new Set(avisos).size);
  await br.close();
})().catch((e) => { console.log('ERRO', String(e && e.stack || e).slice(0, 600)); process.exit(1); });
