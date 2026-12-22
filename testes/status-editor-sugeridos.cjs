/* Editor de status, folha Marcar: aviso rápido ao marcar e desmarcar (o mesmo aviso do app, no alto, sem empilhar);
   Sugeridos antes de digitar (quem mais interage comigo, até 20, numa consulta só); bloqueados (nos dois sentidos) e conta
   privada que eu não sigo ficam fora dos Sugeridos e da busca; a busca continua achando quem fica depois da 200ª.
   Toque simulado, iPhone 13, claro e escuro. Precisa do wrangler dev em :8787. Uso: node testes/status-editor-sugeridos.cjs */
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
  check('sw.js v244 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 244);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sg${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  /* nomes inventados */
  const EU = await conta('Rosana Mirante'), CONV = await conta('Zélio Quaresma'), SEG = await conta('Bento Sales'),
    BLQ = await conta('Abel Tavares'), BLQ2 = await conta('Abílio Torres'), PRIV = await conta('Abigail Teles'), TARDE = await conta('Zenaide Ôlmo');
  const r1 = await api(EU.pg, 'POST', '/api/chats', { userId: CONV.id }); /* conversa recente, sem seguir */
  for (const x of [SEG, BLQ, BLQ2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  await api(EU.pg, 'POST', '/api/chats', { userId: BLQ.id }); await api(EU.pg, 'POST', '/api/chats', { userId: BLQ2.id });
  const meu = (await api(EU.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Post para os sugeridos ${stamp}` })).d.id;
  await api(PRIV.pg, 'POST', `/api/posts/${meu}/comments`, { text: 'Comentário de quem vai ficar privado' });
  await api(PRIV.pg, 'PATCH', '/api/me', { private: true });
  await api(EU.pg, 'POST', `/api/users/${BLQ.id}/block`); await api(BLQ2.pg, 'POST', `/api/users/${EU.id}/block`);
  check('preparação: conversa criada', r1.s < 300, r1.tx.slice(0, 120));
  const pid = (await api(SEG.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Post do status ${stamp}` })).d.id;

  /* servidor: sugeridos e busca */
  const sugP = (await api(EU.pg, 'GET', '/api/chats/people?sug=1')).d.people; const sug = sugP.map((u) => u.id); const nm = JSON.stringify(sugP.map((u) => u.name));
  check('Sugeridos: no máximo 20', sug.length <= 20, nm);
  check('Sugeridos: quem tem conversa recente vem entre os primeiros (3 primeiros)', sug.slice(0, 3).includes(CONV.id), nm);
  check('Sugeridos: quem segue e é seguido aparece', sug.includes(SEG.id), nm);
  check('Sugeridos: não mostra quem eu bloqueei nem quem me bloqueou', !sug.includes(BLQ.id) && !sug.includes(BLQ2.id), nm);
  check('Sugeridos: conta privada que eu não sigo não aparece (mesmo tendo comentado)', !sug.includes(PRIV.id), nm);
  const busca = async (q) => (await api(EU.pg, 'GET', '/api/chats/people?q=' + encodeURIComponent(q))).d.people.map((u) => u.id);
  check('Busca: não acha quem eu bloqueei nem quem me bloqueou', !(await busca('Abel Tav')).includes(BLQ.id) && !(await busca('Abilio Torr')).includes(BLQ2.id));
  check('Busca: conta privada que eu não sigo não aparece', !(await busca('Abigail Tel')).includes(PRIV.id));
  const pos = JSON.parse(sql(`SELECT COUNT(*) AS n FROM users WHERE suspended = 0 AND name < 'Zenaide Ôlmo'`))[0].results[0].n;
  check('Busca: quem fica depois da 200ª continua sendo achado ("OLMO")', pos >= 200 && (await busca('OLMO')).includes(TARDE.id), `posição ${pos + 1}`);

  for (const tema of ['claro', 'escuro']) {
    const n = `iPhone 13, ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) erros.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="share-post"]`, { timeout: 15000 });
    await pg.$eval(`article.post[data-pid="${pid}"] [data-action="share-post"]`, (e) => e.click()); await sleep(500);
    await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
    const toca = async (sel) => { const b = await (await pg.$(sel)).boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    await toca('#sed [data-action="sx-fig"]'); await toca('#sxFig [data-action="stedit-mention"]'); await pg.waitForSelector('#stplist .sed-pes', { timeout: 8000 }); await sleep(500);
    const nomes = await pg.$$eval('#stplist .sed-pes', (b) => b.map((x) => x.dataset.id));
    check(`${n}: antes de digitar, a lista é dos Sugeridos (até 20), com a conversa recente entre os 3 primeiros`, nomes.length <= 20 && nomes.slice(0, 3).includes(CONV.id), JSON.stringify(nomes));
    check(`${n}: bloqueados e privada não seguida fora da lista`, !nomes.some((x) => [BLQ.id, BLQ2.id, PRIV.id].includes(x)));
    const aviso = () => pg.evaluate(() => { const t = document.getElementById('toast'); if (!t) return { vis: false };
      const r = t.getBoundingClientRect(), f = document.querySelector('#sed .sed-folha').getBoundingClientRect(), cs = getComputedStyle(t);
      t.style.pointerEvents = 'auto'; const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); t.style.pointerEvents = '';
      return { vis: t.classList.contains('show') && +cs.opacity > 0.5, txt: t.textContent, foraDaFolha: r.bottom <= f.top, naFrente: !!topo && (topo === t || t.contains(topo)), qtd: document.querySelectorAll('#toast').length }; });
    const alvo = `#stplist .sed-pes[data-id="${CONV.id}"]`;
    await toca(alvo); await sleep(350); let a = await aviso();
    check(`${n}: ao marcar, aparece "Você marcou Zélio Quaresma", visível, acima da folha (não cobre a lista nem o "Adicionar")`, a.vis && a.txt === 'Você marcou Zélio Quaresma' && a.foraDaFolha && a.naFrente, JSON.stringify(a));
    if (tema === 'claro' && process.env.CAPTURA) await pg.screenshot({ path: process.env.CAPTURA + '.png' });
    await sleep(2400); a = await aviso();
    check(`${n}: o aviso some sozinho em cerca de 2 segundos`, !a.vis, JSON.stringify(a));
    await toca(alvo); await sleep(350); a = await aviso();
    check(`${n}: ao desmarcar, aparece "Marcação removida"`, a.vis && a.txt === 'Marcação removida' && a.foraDaFolha, JSON.stringify(a));
    /* toques rápidos: um aviso só, e o último substitui o anterior */
    await toca(alvo); await sleep(120); await toca(alvo); await sleep(120); await toca(alvo); await sleep(300); a = await aviso();
    check(`${n}: toques rápidos não empilham avisos; fica o último ("Você marcou...")`, a.qtd === 1 && a.vis && a.txt === 'Você marcou Zélio Quaresma', JSON.stringify(a));
    await sleep(1000); a = await aviso();
    check(`${n}: o último aviso ganha os seus 2 segundos inteiros (ainda visível 1,3 s depois)`, a.vis, JSON.stringify(a));
    /* busca: depois da 200ª, e sugeridos que combinam primeiro */
    await pg.tap('#stmin'); await pg.keyboard.type('OLMO', { delay: 60 });
    await pg.waitForSelector(`#stplist .sed-pes[data-id="${TARDE.id}"]`, { timeout: 5000 }).catch(() => {});
    check(`${n}: buscar "OLMO" acha Zenaide Ôlmo (depois da 200ª)`, !!(await pg.$(`#stplist .sed-pes[data-id="${TARDE.id}"]:not([hidden])`)));
    await pg.fill('#stmin', ''); await pg.keyboard.type('Ze', { delay: 60 }); await sleep(900);
    const ze = await pg.$$eval('#stplist .sed-pes:not([hidden])', (b) => b.map((x) => x.dataset.id));
    check(`${n}: digitando "Ze", o sugerido que combina (Zélio Quaresma) vem primeiro`, ze[0] === CONV.id, JSON.stringify(ze.slice(0, 3)));
    await pg.fill('#stmin', ''); await pg.keyboard.type('Abel Tav', { delay: 40 }); await sleep(900);
    const bl = await pg.$$eval('#stplist .sed-pes:not([hidden])', (b) => b.map((x) => x.dataset.id));
    check(`${n}: buscar a pessoa bloqueada não mostra ela`, !bl.includes(BLQ.id) && bl.length >= 0, JSON.stringify(bl));
    check(`${n}: sem bloqueio da regra de segurança e sem erro`, !erros.length, erros.join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
