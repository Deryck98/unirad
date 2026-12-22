/* Editor de status: folha Marcar igual ao Instagram (vídeo 0:23 a 0:33). Toque simulado, iPhone 13, claro e escuro.
   Tocar na pessoa marca; tocar de novo desmarca e apaga "Adicionar"; depois de "Adicionar" NENHUM nome aparece sobre a imagem;
   ao reabrir, a pessoa continua marcada por dentro. Precisa do wrangler dev em :8787. Uso: node testes/status-editor-marcar.cjs */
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
  check('sw.js v242 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 242);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `mk${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Irene Valadares'), AUT = await conta('Otávio Brandão'), P1 = await conta('Aarão Prates'), P2 = await conta('Caio Fontoura');
  for (const x of [AUT, P1, P2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  /* imagem desenhada no navegador, deitada (1000×700) e em pé (600×1000), para provar que não corta nem aumenta */
  const sobe = (w, h) => AUT.pg.evaluate(async ({ w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa9e6'); g.addColorStop(1, '#d9bf86'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c00'; x.fillRect(0, 0, 40, 40); x.fillRect(w - 40, h - 40, 40, 40); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h });
  const posts = {};
  for (const [nome, w, h] of [['deitada', 1000, 700]]) posts[nome] = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: await sobe(w, h), text: `Imagem ${nome} para o teste do editor de status ${stamp}. Texto longo o bastante para a mini descrição cortar com reticências no fim.` })).d.id;

  for (const tema of ['claro', 'escuro']) {
    const n = `iPhone 13, ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) erros.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const pid = posts.deitada;
    await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="share-post"]`, { timeout: 15000 });
    await pg.$eval(`article.post[data-pid="${pid}"] [data-action="share-post"]`, (e) => e.click()); await sleep(500);
    await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
    const toca = async (sel) => { const b = await (await pg.$(sel)).boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(450); };
    const abreMarcar = async () => { await toca('#sed [data-action="sx-fig"]'); await toca('#sxFig [data-action="stedit-mention"]'); await pg.waitForSelector(pessoa, { state: 'attached', timeout: 8000 }); await pg.fill('#stmin', 'Aarão Prat'); await sleep(300); };
    const pessoa = '#stplist .sed-pes[data-name="Aarão Prates"]';
    const estado = () => pg.evaluate((sel) => { const p = document.querySelector(sel), ad = document.querySelector('#sed .sed-azul');
      const texto = [...document.querySelectorAll('#sed .sed-ades, #sed .sed-palco *')].map((e) => e.textContent).join(' ');
      return { marcada: !!p && p.getAttribute('aria-pressed') === 'true', azul: !!ad && !ad.disabled, nomeNaImagem: /@\s*Aarão|Aarão Prates/.test(texto) && !document.querySelector('#sed .sed-folha')?.contains(document.querySelector('#sed .sed-amar')) && !!document.querySelector('#sed .sed-amar') || /@Aarão/.test(texto) }; }, pessoa);
    await abreMarcar();
    let e = await estado(); check(`${n}: folha Marcar abre com "Adicionar" apagado`, !e.marcada && !e.azul, JSON.stringify(e));
    await toca(pessoa); e = await estado(); check(`${n}: tocar na pessoa marca a caixinha e acende "Adicionar"`, e.marcada && e.azul, JSON.stringify(e));
    await toca(pessoa); e = await estado(); check(`${n}: tocar de novo desmarca e apaga "Adicionar"`, !e.marcada && !e.azul, JSON.stringify(e));
    await toca(pessoa); await toca('#sed .sed-azul');
    const fora = await pg.evaluate(() => ({ folha: !!document.querySelector('#sed .sed-folha'), ades: [...document.querySelectorAll('#sed .sed-ades')].map((x) => x.textContent), arroba: /@/.test([...document.querySelectorAll('#sedPalco ~ *, #sed .sed-ades')].filter((x) => !x.matches('.sed-baixo, .sed-baixo *, .sed-ferr, .sed-ferr *, .sed-voltar')).map((x) => x.textContent).join(' ')) }));
    check(`${n}: depois de "Adicionar" a folha fecha e NENHUM nome aparece sobre a imagem`, !fora.folha && !fora.ades.length && !fora.arroba, JSON.stringify(fora));
    if (tema === 'claro' && process.env.CAPTURA) { await pg.screenshot({ path: process.env.CAPTURA + '-depois.png' }); }
    await abreMarcar();
    e = await estado(); check(`${n}: ao reabrir, a pessoa continua marcada por dentro`, e.marcada && e.azul, JSON.stringify(e));
    if (tema === 'claro' && process.env.CAPTURA) { await pg.screenshot({ path: process.env.CAPTURA + '-reaberta.png' }); }
    await toca(pessoa); e = await estado(); check(`${n}: ao reabrir, tocar desmarca e apaga "Adicionar"`, !e.marcada && !e.azul, JSON.stringify(e));
    /* o caso do celular: marcar, Adicionar, reabrir, desmarcar (Adicionar apaga), fechar com o voltar: ao reabrir, continua desmarcada */
    await toca(pessoa); await toca('#sed .sed-azul'); await abreMarcar(); await toca(pessoa);
    await pg.goBack(); await sleep(600);
    const fechou = await pg.evaluate(() => !document.querySelector('#sed .sed-folha') && !!document.getElementById('sedCartao'));
    await abreMarcar(); e = await estado();
    check(`${n}: desmarcar depois de "Adicionar" e fechar com o voltar deixa a pessoa desmarcada de verdade`, fechou && !e.marcada && !e.azul, JSON.stringify({ fechou, ...e }));
    await pg.goBack(); await sleep(500);
    check(`${n}: sem bloqueio da regra de segurança e sem erro`, !erros.length, erros.join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
