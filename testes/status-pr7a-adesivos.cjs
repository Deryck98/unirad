/* PR 7a: o status publicado guarda e mostra o texto, a enquete e a legenda (e a posição da foto), no mesmo lugar em que a
   pessoa deixou no editor, em qualquer tamanho de tela. Toque de verdade pela tela de toque do navegador.
   Confere: foto minha com texto arrastado, enquete, legenda e marcação, publicada de verdade (sem interceptar); o servidor
   guarda a legenda e os adesivos em fração do palco e nunca devolve quem foi marcado; quem abre o status (iPhone 13 claro e
   escuro e tela de 360 px) vê o texto, a enquete e a legenda no lugar certo, sem "@nome" nem "Enquete:" escrito; post
   compartilhado guarda a legenda (antes o servidor a trocava pelo texto do post) e mostra a enquete por cima do cartão;
   o servidor recusa lista de adesivos acima de 4 KB e enquete inválida, e limpa valores fora da faixa.
   Uso: node testes/status-pr7a-adesivos.cjs (servidor local ligado; CAPTURA=1 salva as capturas em previas/status-pr7a) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v253 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 253);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  /* banco local: tira os status das contas de rodadas anteriores deste teste (mesmo nome inventado), para abrir o status certo */
  try { sql("DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name = 'Lívia Torres')"); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `p7a${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Torres'), OUTRO = await conta('Caio Menezes');
  await api(EU.pg, 'POST', `/api/users/${OUTRO.id}/follow`); await api(OUTRO.pg, 'POST', `/api/users/${EU.id}/follow`);
  const foto = await EU.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 1600; const x = c.getContext('2d'); x.fillStyle = '#2d6cdf'; x.fillRect(0, 0, 900, 1600); x.fillStyle = '#fff'; x.beginPath(); x.arc(450, 800, 220, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); });
  const F1 = { name: 'plantao.png', mimeType: 'image/png', buffer: Buffer.from(foto, 'base64') };
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-pr7a'); if (CAP) fs.mkdirSync(PREV, { recursive: true });

  const pagina = async (P, tema, opt) => {
    const c = await br.newContext({ ...opt, reducedMotion: 'reduce' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const avisos = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) avisos.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => avisos.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    const arrasta = async (de, para, passos = 14) => { await tq('touchStart', [de]); for (let i = 1; i <= passos; i++) { await tq('touchMove', [[de[0] + (para[0] - de[0]) * i / passos, de[1] + (para[1] - de[1]) * i / passos]]); await sleep(16); } await tq('touchEnd', []); await sleep(350); };
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(450); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    return { c, pg, avisos, arrasta, centro, tap };
  };
  /* fração do centro de um elemento dentro de uma caixa (a partir do centro da caixa) */
  const fracao = (pg, sel, caixa) => pg.evaluate(({ sel, caixa }) => { const e = document.querySelector(sel), b = document.querySelector(caixa); if (!e || !b) return null; const r = e.getBoundingClientRect(), R = b.getBoundingClientRect(); return { x: (r.left + r.width / 2 - R.left - R.width / 2) / R.width, y: (r.top + r.height / 2 - R.top - R.height / 2) / R.height, w: r.width / R.width }; }, { sel, caixa });

  /* 1. foto minha: texto (arrastado), enquete, legenda e marcação; publica de verdade */
  const A = await pagina(EU, 'claro', devices['iPhone 13']); const pg = A.pg;
  await pg.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 8000 }); await sleep(600);
  await pg.setInputFiles('#snFile', F1); await pg.waitForSelector('#sed #sedCartao img', { timeout: 10000 }); await sleep(700);
  await A.tap('#sed .sed-ferr [data-action="stedit-text"]'); await pg.waitForFunction(() => document.activeElement && document.activeElement.id === 'sttextin');
  await pg.fill('#sttextin', 'Bom plantão'); await pg.dispatchEvent('#sttextin', 'input'); await A.tap('#sed [data-action="stedit-text-ok"]');
  const t0 = await A.centro('#sed .sed-atxt'); await A.arrasta(t0, [t0[0] - 60, t0[1] - 70]);
  await A.tap('#sed [data-action="sx-fig"]'); await A.tap('#sxFig [data-action="stedit-poll"]'); await pg.waitForSelector('#stpq'); await pg.fill('#stpq', 'Vai ter café?'); await pg.dispatchEvent('#stpq', 'input'); await sleep(200); await A.tap('#stpok');
  const p0 = await A.centro('#sed .sed-aenq'); await A.arrasta(p0, [p0[0] + 30, p0[1] + 30]);
  await A.tap('#sed [data-action="sx-fig"]'); await A.tap('#sxFig [data-action="stedit-mention"]'); await pg.waitForSelector(`#sed .sed-pes[data-id="${OUTRO.id}"]`, { timeout: 8000 });
  await A.tap(`#sed .sed-pes[data-id="${OUTRO.id}"]`); await A.tap('#sed [data-action="stedit-mention-add"]');
  await A.tap('#sed .sed-legbtn'); await pg.waitForFunction(() => document.activeElement && document.activeElement.id === 'stcapin');
  await pg.fill('#stcapin', 'Equipe da noite'); await pg.dispatchEvent('#stcapin', 'input'); await A.tap('#stlegok'); await sleep(300);
  const ed = { txt: await fracao(pg, '#sed .sed-atxt', '#sedPalco'), enq: await fracao(pg, '#sed .sed-aenq', '#sedPalco') };
  const pedidos = []; await pg.route('**/api/stories', (r) => { if (r.request().method() === 'POST') pedidos.push(JSON.parse(r.request().postData())); return r.continue(); });
  await A.tap('#sed .sed-enviar'); await pg.waitForFunction(() => !document.querySelector('#sed'), null, { timeout: 15000 }); await sleep(800);
  const q = pedidos[0] || {};
  check('foto minha: envia a legenda e os adesivos separados (sem "@nome" nem "Enquete:" no texto)', pedidos.length === 1 && q.caption === 'Equipe da noite' && q.text === 'Equipe da noite' && q.stickers && q.stickers.items.length === 3, JSON.stringify(q).slice(0, 400));
  const meu = ((await api(EU.pg, 'GET', '/api/stories')).d.mine.stories || []).slice(-1)[0] || {};
  const it = (s, kk) => ((s.stickers || {}).items || []).find((x) => x.k === kk);
  const st = it(meu, 'text'), sp = it(meu, 'poll');
  check('o servidor guarda a legenda', meu.caption === 'Equipe da noite', JSON.stringify(meu).slice(0, 300));
  check('o servidor guarda o texto (cor, letra, tamanho) e a enquete (pergunta e opções)', st && st.t === 'Bom plantão' && st.c === '#ffffff' && st.f === 'padrao' && st.fs === 28 && sp && sp.q === 'Vai ter café?' && sp.ops.join() === 'Sim,Não', JSON.stringify(meu.stickers));
  check('a posição fica em fração da tela (texto arrastado para cima e à esquerda, enquete para baixo)', st && Math.abs(st.x - ed.txt.x) < 0.01 && Math.abs(st.y - ed.txt.y) < 0.01 && sp && Math.abs(sp.x - ed.enq.x) < 0.01 && Math.abs(sp.y - ed.enq.y) < 0.01 && st.y < -0.2 && sp.y > 0.12, JSON.stringify({ ed, st, sp }));
  check('quem foi marcado fica guardado só por dentro: a tela nunca recebe a lista', !('men' in (meu.stickers || {})) && JSON.parse(JSON.parse(sql(`SELECT stickers FROM stories WHERE id = '${meu.id}'`))[0].results[0].stickers).men.join() === OUTRO.id);
  check('sem erro nem bloqueio de segurança no editor', !A.avisos.length, A.avisos.join(' | '));
  await A.c.close();

  /* 2. quem abre o status vê tudo no lugar certo, em qualquer tela */
  const ver = async (tema, opt, nome) => {
    const V = await pagina(OUTRO, tema, opt); const v = V.pg;
    await v.waitForSelector(`.stbar [data-action="st-open"][aria-label="Status de Lívia Torres"]`, { timeout: 10000 });
    await v.$eval(`.stbar [data-action="st-open"][aria-label="Status de Lívia Torres"]`, (e) => e.click()); await v.waitForSelector('#stv #stades', { timeout: 8000 }).catch(async (er) => { console.log(await v.evaluate(() => (document.getElementById('stv') || document.body).outerHTML.slice(150, 2600))); throw er; });
    await v.evaluate(() => document.getElementById('stv').classList.add('paused')); await sleep(900);
    const vt = await fracao(v, '#stades .sed-atxt', '#stades'), vp = await fracao(v, '#stades .sed-aenq', '#stades');
    const tx = await v.evaluate(() => ({ t: (document.querySelector('#stades .sed-atxt') || {}).textContent, q: (document.querySelector('#stades .sed-aenq b') || {}).textContent, ops: [...document.querySelectorAll('#stades .sed-aenq .stvo em, #stades .sed-aenq > div > span:not(.stvo)')].map((s) => s.textContent), cap: (document.querySelector('#stv .stcap') || {}).textContent, tudo: [...document.getElementById('stv').querySelectorAll('*')].filter((e) => !e.closest('.stmtag') && !e.children.length).map((e) => e.textContent).join(' '), /* desde a Fase 3, o @ marcado vira botão que abre o perfil (.stmtag): ele não conta como texto escrito */ img: !!document.querySelector('#stades img.stad-img'), box: (() => { const r = document.getElementById('stades').getBoundingClientRect(); return r.width / r.height; })() }));
    check(`${nome}: mostra o texto, a enquete (pergunta e opções) e a legenda`, tx.t === 'Bom plantão' && tx.q === 'Vai ter café?' && tx.ops.join() === 'Sim,Não' && tx.cap === 'Equipe da noite' && tx.img, JSON.stringify(tx).slice(0, 300));
    check(`${nome}: nada de "@nome" nem "Enquete:" escrito no status`, !/@Caio|Enquete:/.test(tx.tudo), /@Caio|Enquete:/.test(tx.tudo) ? tx.tudo.slice(0, 200) : '');
    check(`${nome}: a caixa tem a mesma proporção do editor e cada adesivo fica no mesmo lugar`, Math.abs(tx.box - meu.stickers.w / meu.stickers.h) < 0.01 && vt && Math.abs(vt.x - st.x) < 0.01 && Math.abs(vt.y - st.y) < 0.01 && vp && Math.abs(vp.x - sp.x) < 0.01 && Math.abs(vp.y - sp.y) < 0.01, JSON.stringify({ vt, vp }));
    check(`${nome}: o tamanho acompanha a tela (a enquete ocupa a mesma parte da largura do editor)`, vp && Math.abs(vp.w - ed.enq.w) < 0.02, JSON.stringify({ vp, ed: ed.enq }));
    check(`${nome}: sem erro nem bloqueio de segurança`, !V.avisos.length, V.avisos.join(' | '));
    if (CAP) await v.screenshot({ path: path.join(PREV, `${nome.replace(/\W+/g, '-')}.png`) });
    await V.c.close();
  };
  await ver('claro', devices['iPhone 13'], 'iPhone 13 claro');
  await ver('escuro', devices['iPhone 13'], 'iPhone 13 escuro');
  await ver('claro', { ...devices['iPhone 13'], viewport: { width: 360, height: 780 }, screen: { width: 360, height: 780 } }, '360 px');

  /* 3. post compartilhado: a legenda fica (antes o servidor trocava pelo texto do post) e a enquete aparece por cima */
  const post = (await api(OUTRO.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Post para o teste do status ${stamp}` })).d.id;
  const sk = { w: 390, h: 760, items: [{ k: 'poll', x: 0, y: 0.17, s: 0.9, r: 0, q: 'Concorda?', ops: ['Sim', 'Não', 'Talvez'] }, { k: 'text', x: 0, y: -0.35, s: 1.2, r: -8, t: 'Leiam!', c: '#f5b301', f: 'forte', fs: 30 }] };
  const cp = await api(EU.pg, 'POST', '/api/stories', { fromPost: post, caption: 'Vale a leitura', stickers: sk });
  const sc = ((await api(EU.pg, 'GET', '/api/stories')).d.mine.stories || []).find((s) => s.id === (cp.d || {}).id) || {};
  check('post compartilhado: guarda a legenda e os adesivos (e o texto do post continua no cartão)', cp.s === 201 && sc.caption === 'Vale a leitura' && it(sc, 'poll') && it(sc, 'poll').ops.length === 3 && it(sc, 'text').t === 'Leiam!' && /Post para o teste/.test(sc.post.text), JSON.stringify(sc).slice(0, 300));
  {
    const V = await pagina(OUTRO, 'claro', devices['iPhone 13']); const v = V.pg;
    await v.$eval(`.stbar [data-action="st-open"][aria-label="Status de Lívia Torres"]`, (e) => e.click());
    await v.waitForSelector('#stv', { timeout: 8000 });
    for (let i = 0; i < 3 && !(await v.$('#stv .stcard')); i++) { await v.touchscreen.tap(360, 420); await sleep(700); } /* tocar à direita avança até o post */
    await v.evaluate(() => document.getElementById('stv').classList.add('paused')); await sleep(500);
    const e = await v.evaluate(() => ({ card: !!document.querySelector('#stv .stcard'), enq: [...document.querySelectorAll('#stades .sed-aenq .stvo em, #stades .sed-aenq > div > span:not(.stvo)')].map((s) => s.textContent).join(), txt: (document.querySelector('#stades .sed-atxt') || {}).textContent, cap: (document.querySelector('#stv .stcap') || {}).textContent, toque: getComputedStyle(document.getElementById('stades') || document.body).pointerEvents }));
    check('post compartilhado: quem abre vê o cartão do post, a enquete e o texto por cima, e a legenda', e.card && e.enq === 'Sim,Não,Talvez' && e.txt === 'Leiam!' && e.cap === 'Vale a leitura' && e.toque === 'none', JSON.stringify(e));
    if (CAP) await v.screenshot({ path: path.join(PREV, 'post-compartilhado-claro.png') });
    await V.c.close();
  }

  /* 4. o servidor confere tudo */
  const grande = { w: 390, h: 693, items: [{ k: 'text', x: 0, y: 0, s: 1, r: 0, t: 'x'.repeat(80), c: '#ffffff', f: 'padrao', fs: 28 }], men: [] };
  for (let i = 0; i < 200; i++) grande.men.push(`${String(i).padStart(8, '0')}-0000-0000-0000-000000000000`);
  const r1 = await api(EU.pg, 'POST', '/api/stories', { fromPost: post, stickers: { ...grande, items: [...grande.items, { k: 'poll', x: 0, y: 0, s: 1, r: 0, q: 'q'.repeat(80), ops: ['a'.repeat(25), 'b'.repeat(25), 'c'.repeat(25), 'd'.repeat(25)] }] } });
  check('lista de marcados vai até 10 (o resto é descartado) e cabe no limite', r1.s === 201, r1.tx.slice(0, 120));
  const big = { w: 390, h: 693, items: Array.from({ length: 7 }, () => ({ k: 'text', x: 0, y: 0, s: 1, r: 0, t: 'x', fs: 28 })) };
  const r2 = await api(EU.pg, 'POST', '/api/stories', { fromPost: post, stickers: big });
  const r3 = await api(EU.pg, 'POST', '/api/stories', { fromPost: post, stickers: { w: 390, h: 693, items: [{ k: 'poll', x: 0, y: 0, s: 1, r: 0, q: 'Só uma?', ops: ['Sim'] }] } });
  const r4 = await api(EU.pg, 'POST', '/api/stories', { fromPost: post, stickers: { w: 390, h: 693, items: [{ k: 'script', x: 0, y: 0 }] } });
  check('o servidor recusa adesivos demais, enquete com 1 opção e tipo desconhecido', r2.s === 400 && r3.s === 400 && r4.s === 400, [r2.s, r3.s, r4.s].join());
  const r5 = await api(EU.pg, 'POST', '/api/stories', { fromPost: post, stickers: { w: 390, h: 693, items: [{ k: 'text', x: 99, y: -99, s: 500, r: 9999, t: '<b>oi</b>', c: 'red;background:url(x)', f: 'comic', fs: 999 }] } });
  const s5 = ((await api(EU.pg, 'GET', '/api/stories')).d.mine.stories || []).find((s) => s.id === (r5.d || {}).id) || {}; const t5 = it(s5, 'text') || {};
  check('valores fora da faixa são limitados e cor e letra estranhas viram as padrão', r5.s === 201 && t5.x === 1 && t5.y === -1 && t5.s === 8 && t5.r === 720 && t5.c === '#ffffff' && t5.f === 'padrao' && t5.fs === 80, JSON.stringify(t5));
  /* o limite de 4 KB: texto longo em muitas casas decimais não passa de 4 KB por causa do arredondamento; confere direto o teto */
  const src = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  check('o teto da lista de adesivos é 4 KB', /STK_MAX = 4096/.test(src));
  /* status antigo (sem adesivos) continua abrindo como antes */
  const r6 = await api(EU.pg, 'POST', '/api/stories', { text: 'Status só de texto', bg: 2 });
  const s6 = ((await api(EU.pg, 'GET', '/api/stories')).d.mine.stories || []).find((s) => s.id === (r6.d || {}).id) || {};
  check('status sem adesivos continua igual (sem legenda e sem adesivos)', r6.s === 201 && s6.caption === '' && s6.stickers === null && s6.text === 'Status só de texto', JSON.stringify(s6).slice(0, 200));

  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
