/* Editor de status, folha Marcar: (1) marcar e desmarcar mudam a caixinha e o botão "Adicionar" na hora, sem a lista pular;
   (2) a busca acha qualquer pessoa da UniRad (também depois da 200ª em ordem alfabética), por parte do nome, sem diferenciar
   maiúscula, minúscula ou acento, com uma consulta só depois de parar de digitar. Toque simulado, iPhone 13, claro e escuro.
   Precisa do wrangler dev em :8787. Uso: node testes/status-editor-marcar-busca.cjs */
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
  check('sw.js v243 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 243);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `mb${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Noêmia Castanho'), AUT = await conta('Heitor Lameira'), P1 = await conta('Aarão Pires'), P2 = await conta('Zuleica Ébano');
  for (const x of [AUT, P1, P2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  /* imagem desenhada no navegador, deitada (1000×700) e em pé (600×1000), para provar que não corta nem aumenta */
  const sobe = (w, h) => AUT.pg.evaluate(async ({ w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa9e6'); g.addColorStop(1, '#d9bf86'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c00'; x.fillRect(0, 0, 40, 40); x.fillRect(w - 40, h - 40, 40, 40); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h });
  const posts = {};
  for (const [nome, w, h] of [['deitada', 1000, 700]]) posts[nome] = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: await sobe(w, h), text: `Imagem ${nome} para o teste do editor de status ${stamp}. Texto longo o bastante para a mini descrição cortar com reticências no fim.` })).d.id;


  /* a pessoa procurada fica depois da 200ª na ordem alfabética */
  const pos = JSON.parse(sql(`SELECT COUNT(*) AS n FROM users WHERE suspended = 0 AND name < 'Zuleica Ébano'`))[0].results[0].n;
  check('Zuleica Ébano fica depois da 200ª pessoa em ordem alfabética', pos >= 200, `posição ${pos + 1}`);
  const lista0 = (await api(EU.pg, 'GET', '/api/chats/people')).d;
  check('a lista inicial vem em páginas (até 30), com o ponto da próxima', lista0.people.length === 30 && !!lista0.next, `${lista0.people.length} pessoas`);
  const bq = (await api(EU.pg, 'GET', '/api/chats/people?q=' + encodeURIComponent('EBANO'))).d;
  check('o servidor acha por parte do nome, sem maiúscula nem acento ("EBANO"), no máximo 20', bq && bq.people.some((u) => u.name === 'Zuleica Ébano') && bq.people.length <= 20, JSON.stringify(bq && bq.people.map((u) => u.name)));
  const b1 = (await api(EU.pg, 'GET', '/api/chats/people?q=z')).d;
  check('uma letra só não busca no servidor', b1 && b1.people.length === 0);

  for (const tema of ['claro', 'escuro']) {
    const n = `iPhone 13, ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const erros = []; let buscas = 0;
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) erros.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    pg.on('request', (r) => { if (/\/api\/chats\/people\?q=/.test(r.url())) buscas++; });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const pid = posts.deitada;
    await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="share-post"]`, { timeout: 15000 });
    await pg.$eval(`article.post[data-pid="${pid}"] [data-action="share-post"]`, (e) => e.click()); await sleep(500);
    await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
    const toca = async (sel) => { const b = await (await pg.$(sel)).boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(450); };
    const estado = (nome) => pg.evaluate((nome) => { const p = document.querySelector(`#stplist .sed-pes[data-name="${nome}"]`), ck = p && p.querySelector('.sed-ck'), sv = ck && ck.querySelector('svg'), ad = document.querySelector('#sed .sed-azul');
      const cs = ck && getComputedStyle(ck), as = ad && getComputedStyle(ad);
      return { marcada: !!p && p.getAttribute('aria-pressed') === 'true', fundo: cs && cs.backgroundColor, visto: !!sv && getComputedStyle(sv).visibility === 'visible', azul: !!ad && !ad.disabled, fundoBotao: as && as.backgroundColor, topo: document.getElementById('stplist').scrollTop }; }, nome);
    await toca('#sed [data-action="sx-fig"]'); await toca('#sxFig [data-action="stedit-mention"]'); await pg.waitForSelector('#stplist .sed-pes', { timeout: 8000 }); await sleep(400);
    /* marcar e desmarcar alguém no meio da lista: a caixinha e o botão mudam na hora, e a lista não volta para o topo */
    await pg.$eval('#stplist', (l) => { l.scrollTop = 300; }); await sleep(200);
    const meio = await pg.evaluate(() => { const l = document.getElementById('stplist').getBoundingClientRect(); const b = [...document.querySelectorAll('#stplist .sed-pes')].find((x) => { const r = x.getBoundingClientRect(); return r.top > l.top + 10 && r.bottom < l.bottom - 10; }); return b && b.dataset.name; });
    const sel = `#stplist .sed-pes[data-name="${meio}"]`;
    let e0 = await estado(meio);
    await toca(sel); let e1 = await estado(meio);
    check(`${n}: tocar marca: caixinha azul com o visto, "Adicionar" azul, lista no mesmo lugar`, e1.marcada && /11, 94, 215/.test(e1.fundo) && e1.visto && e1.azul && /11, 94, 215/.test(e1.fundoBotao) && Math.abs(e1.topo - e0.topo) < 2, JSON.stringify({ e0, e1 }));
    if (tema === 'claro' && process.env.CAPTURA) await pg.screenshot({ path: process.env.CAPTURA + '-marcada.png' });
    await toca(sel); const e2 = await estado(meio);
    check(`${n}: tocar de novo desmarca: caixinha vazia, sem visto, "Adicionar" cinza e apagado, lista no mesmo lugar`, !e2.marcada && !/11, 94, 215/.test(e2.fundo) && !e2.visto && !e2.azul && !/11, 94, 215/.test(e2.fundoBotao) && Math.abs(e2.topo - e0.topo) < 2, JSON.stringify(e2));
    /* busca: quem fica depois da 200ª aparece, digitando parte do nome, sem acento e em maiúsculas */
    await pg.tap('#stmin'); await pg.keyboard.type('EBANO', { delay: 60 });
    await pg.waitForSelector('#stplist .sed-pes[data-name="Zuleica Ébano"]', { timeout: 5000 }).catch(() => {});
    await sleep(700); /* ela pode já estar nos Sugeridos (aparece na hora); a consulta ao servidor vem 350 ms depois */
    const achou = await pg.$('#stplist .sed-pes[data-name="Zuleica Ébano"]:not([hidden])');
    check(`${n}: buscar "EBANO" mostra Zuleica Ébano (depois da 200ª)`, !!achou);
    check(`${n}: a busca espera parar de digitar (uma consulta só para 5 letras)`, buscas === 1, `${buscas} consultas`);
    if (achou) { await toca('#stplist .sed-pes[data-name="Zuleica Ébano"]'); const e3 = await estado('Zuleica Ébano'); check(`${n}: dá para marcar quem veio da busca`, e3.marcada && e3.visto && e3.azul, JSON.stringify(e3)); }
    if (tema === 'claro' && process.env.CAPTURA) { await pg.evaluate(() => document.activeElement && document.activeElement.blur()); await sleep(300); await pg.screenshot({ path: process.env.CAPTURA + '-busca.png' }); }
    check(`${n}: sem bloqueio da regra de segurança e sem erro`, !erros.length, erros.join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
