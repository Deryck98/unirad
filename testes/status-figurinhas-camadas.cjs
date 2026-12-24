/* Correção: figurinhas de Link e Pergunta aí ficavam fixas (fora da camada de figurinhas): não arrastavam, não pinçavam,
   não giravam nem iam para a lixeira. Bateria com TODAS as figurinhas novas (Link, Pergunta aí, Emoji, Foto por cima,
   Hashtag, Deslizante, Contagem e Sua vez): arrasta, pinça e gira no editor; publica; outra conta toca no visualizador.
   E o ajuste: pergunta opcional na enquete e no deslizante. Toque de verdade, 390 e 360 px, claro e escuro.
   Uso: node testes/status-figurinhas-camadas.cjs (CAPTURA=1 salva as prévias em previas/status-figurinhas-camadas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'status-figurinhas-camadas');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v282 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 282);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sfc${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Torres'), VE = await conta('Caio Menezes'), AN = await conta('Bruna Sales');
  await api(VE.pg, 'POST', `/api/users/${EU.id}/follow`);
  const png = Buffer.from(await EU.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d'); x.fillStyle = '#2d6cdf'; x.fillRect(0, 0, 1080, 1920); x.fillStyle = '#fff'; x.beginPath(); x.arc(540, 960, 260, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); }), 'base64');

  const tela = async (P, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await pg.addStyleTag({ content: '.stprog i.cur b{animation-duration:900s!important}' });
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(450); };
    const cdp = await c.newCDPSession(pg);
    const arrasta = async (de, para) => { const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 })) }); await tq('touchStart', [de]); for (let i = 1; i <= 14; i++) { await tq('touchMove', [[de[0] + (para[0] - de[0]) * i / 14, de[1] + (para[1] - de[1]) * i / 14]]); await sleep(16); } await tq('touchEnd', []); await sleep(500); };
    const foto = async (n) => { if (CAP) { fs.mkdirSync(DIR, { recursive: true }); await pg.screenshot({ path: path.join(DIR, n + '.png') }); } };
    const editor = async () => { await pg.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 8000 }); await sleep(500); await pg.setInputFiles('#snFile', { name: 'plantao.png', mimeType: 'image/png', buffer: png }); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700); };
    return { c, pg, av, tap, centro, arrasta, foto, editor };
  };
  const pills = (pg) => pg.$$eval('#sxFig .sxpil', (b) => b.filter((x) => !x.hidden).map((x) => x.lastChild.textContent.trim()));

  const figura = async (T, acao) => { await T.tap('#sed [data-action="sx-fig"]'); await T.tap(`#sxFig [data-action="${acao}"]`); };
  /* gestos de verdade: um dedo arrasta; dois dedos afastam e giram */
  const gestos = (T) => {
    const tq = (type, pts) => T.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    const pinca = async (c0, d0, a0, d1, a1, passos = 12) => {
      const pts = (d, a) => { const r = a * Math.PI / 180, dx = Math.cos(r) * d / 2, dy = Math.sin(r) * d / 2; return [[c0[0] - dx, c0[1] - dy], [c0[0] + dx, c0[1] + dy]]; };
      await tq('touchStart', [pts(d0, a0)[0]]); await tq('touchStart', pts(d0, a0));
      for (let i = 1; i <= passos; i++) { await tq('touchMove', pts(d0 + (d1 - d0) * i / passos, a0 + (a1 - a0) * i / passos)); await sleep(16); }
      await tq('touchEnd', []); await sleep(350);
    };
    return { pinca };
  };
  const tf = (pg, sel) => pg.$eval(sel, (e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return { x: m.e, y: m.f, s: Math.hypot(m.a, m.b), r: Math.atan2(m.b, m.a) * 180 / Math.PI }; }).catch(() => null);
  /* arrasta, pinça e gira uma figurinha do editor; devolve se cada gesto mexeu nela */
  const bateria = async (T, sel, nome, n, alvo) => {
    const pg = T.pg, G = gestos(T), vp = pg.viewportSize();
    const t0 = await tf(pg, sel); if (!t0) { check(`${n}: ${nome} aparece no editor`, false, sel); return; }
    const c0 = await T.centro(sel); await T.arrasta(c0, [vp.width * alvo[0], vp.height * alvo[1]]);
    const t1 = await tf(pg, sel);
    const c1 = await T.centro(sel); await G.pinca(c1, 70, 0, 100, 25);
    const t2 = await tf(pg, sel);
    check(`${n}: ${nome} arrasta, pinça e gira no editor`, t1 && Math.hypot(t1.x - t0.x, t1.y - t0.y) > 40 && t2 && t2.s > t1.s * 1.25 && Math.abs(t2.r - t1.r) > 15, JSON.stringify({ t0, t1, t2 }) + ' topo:' + (await pg.evaluate((c) => { const t = document.elementFromPoint(c[0], c[1]); const g = t && t.closest('[data-g]'); return g ? g.dataset.g : t && t.tagName; }, c0)));
  };
  const lixo = async (T, sel) => { const lx = await T.pg.evaluate(() => { const r = document.querySelector('#sed .sed-lixo b').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await T.arrasta(await T.centro(sel), lx); };
  const publica = async (T) => { await T.tap('#sed .sed-enviar'); await T.pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 20000 }).catch(() => {}); await sleep(900); return !(await T.pg.$('#sed')); };
  const abreVe = async (W, H, tema) => { const V = await tela(VE, W, H, tema); await V.pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Lívia Torres"]', (x) => x.click()); await V.pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1600); return V; };
  const ultimo = () => (JSON.parse((sql(`SELECT stickers FROM stories WHERE user_id = '${EU.id}' ORDER BY created_at DESC LIMIT 1`)[0] || {}).stickers || '{}').items) || [];

  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    /* ---------- status A: Link, Pergunta aí, Emoji, Foto por cima, Hashtag (com a foto: 6, o máximo) ---------- */
    sql(`DELETE FROM stories WHERE user_id = '${EU.id}'`);
    let T = await tela(EU, W, H, tema), pg = T.pg; T.cdp = await T.c.newCDPSession(pg);
    await T.editor();
    await figura(T, 'sx-link'); await T.tap('#sxLink'); await pg.keyboard.type('exemplo.com/curso'); await T.tap('.sxlk [data-action="sx-link-txt"]'); await T.tap('#sxLinkT'); await pg.keyboard.type('Meu curso'); await T.tap('.sxlk [data-action="sx-link-ok"]');
    await bateria(T, '#sed .stlink', 'Link', n, [0.5, 0.3]);
    await lixo(T, '#sed .stlink');
    check(`${n}: Link vai para a lixeira`, !(await pg.$('#sed .stlink')), '');
    await figura(T, 'sx-link'); await T.tap('#sxLink'); await pg.keyboard.type('exemplo.com/curso'); await T.tap('.sxlk [data-action="sx-link-ok"]');
    await bateria(T, '#sed .stlink', 'Link (de novo)', n, [0.32, 0.12]);
    await figura(T, 'sx-ask'); await T.tap('[data-action="sx-ask-ok"]');
    await bateria(T, '#sed .stask', 'Pergunta aí', n, [0.5, 0.68]);
    await figura(T, 'sx-emo'); await T.tap('#emq'); await pg.keyboard.type('fogo'); await sleep(300); await T.tap('#sxEmo .emgrid button[data-e="🔥"]');
    await bateria(T, '#sed .sed-aemo', 'Emoji', n, [0.82, 0.25]);
    await figura(T, 'sx-foto'); await pg.setInputFiles('#sxFotoIn', { name: 'cafe.png', mimeType: 'image/png', buffer: png }); await pg.waitForSelector('#sed .sed-afoto img', { timeout: 8000 }).catch(() => {}); await sleep(400);
    await bateria(T, '#sed .sed-afoto', 'Foto por cima', n, [0.25, 0.36]);
    await figura(T, 'sx-tag'); await T.tap('#sxTag'); await pg.keyboard.type('#tomografia'); await T.tap('[data-action="sx-tag-ok"]');
    await bateria(T, '#sed .sed-atag', 'Hashtag', n, [0.68, 0.47]);
    if (n === '390 escuro') await T.foto('editor-a-390-escuro');
    check(`${n}: publica o status A`, await publica(T), '');
    const A = ultimo(), lk = A.find((x) => x.k === 'link') || {}, ak = A.find((x) => x.k === 'ask') || {};
    check(`${n}: Link e Pergunta aí entram nas camadas com a posição, o tamanho e o giro do editor`, lk.u === 'https://exemplo.com/curso' && (Math.abs(lk.x) > 0.01 || Math.abs(lk.y) > 0.01) && lk.s > 1.2 && Math.abs(lk.r) > 10 && ak.s > 1.2 && Math.abs(ak.r) > 10, JSON.stringify({ k: A.map((x) => x.k), lk, ak }));
    check(`${n}: sem erros no editor`, !T.av.length, T.av.join(' | ')); await T.c.close();
    let V = await abreVe(W, H, tema), pv = V.pg;
    await V.tap('#stv .stlink'); await sleep(400);
    const av = await pv.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog]')].find((x) => /saindo do UniRad/.test(x.textContent)); if (!d) return null; const a = d.querySelector('a.btn'); return { abrir: a && a.textContent.trim(), rel: a && a.rel, href: a && a.getAttribute('href'), cancelar: !!d.querySelector('[data-action="close-modal"]') }; });
    check(`${n}: tocar no link publicado abre "Você está saindo do UniRad" com Abrir o link e Cancelar`, av && av.abrir === 'Abrir o link' && av.rel === 'noopener noreferrer' && av.href === 'https://exemplo.com/curso' && av.cancelar, JSON.stringify(av));
    if (n === '360 claro') await V.foto('aviso-link-360-claro');
    await pv.goBack(); await sleep(600);
    await V.tap('#stv .stask'); await sleep(500);
    check(`${n}: tocar na Pergunta aí abre o campo da pergunta`, !!(await pv.$('#stv #stcin')), '');
    check(`${n}: sem erros para quem vê (link e caixinha)`, !V.av.length, V.av.join(' | ')); await V.c.close(); V = await abreVe(W, H, tema); pv = V.pg;
    check(`${n}: emoji e foto por cima aparecem para quem vê`, !!(await pv.$('#stv .stad-emo')) && !!(await pv.$('#stv .stad-foto')), await pv.evaluate(() => [...document.querySelectorAll('#stv .stad')].map((e) => e.className).join(',') + ' modal:' + !!document.getElementById('stv')));
    await V.tap('#stv .stad-tag'); await sleep(500);
    check(`${n}: tocar na hashtag abre a página do tema`, (await pv.$eval('#srq', (e) => e.value).catch(() => '')) === '#tomografia', '');
    check(`${n}: sem erros para quem vê (A)`, !V.av.length, V.av.join(' | ')); await V.c.close();

    /* ---------- status B: Sua vez, Deslizante SEM pergunta, Contagem e Enquete SEM pergunta ---------- */
    sql(`DELETE FROM stories WHERE user_id = '${EU.id}'`);
    T = await tela(EU, W, H, tema); pg = T.pg; T.cdp = await T.c.newCDPSession(pg);
    await T.editor();
    await figura(T, 'sn-vez'); await T.tap('#vezQ'); await pg.keyboard.type('Mostre o seu plantão'); await T.tap('[data-action="sn-vez-ok"]');
    await bateria(T, '#sed .sed-avez', 'Sua vez', n, [0.5, 0.1]);
    await figura(T, 'sx-sld'); await T.tap('.sxsldemo [data-e="😍"]'); await T.tap('[data-action="sx-sld-ok"]');
    const sl = await pg.evaluate(() => { const e = document.querySelector('#sed .stsld'); return e && { b: !!e.querySelector(':scope > b'), h: e.getBoundingClientRect().height, w: e.offsetWidth }; });
    check(`${n}: deslizante sem pergunta: só a barra e o emoji, sem buraco, mesma largura`, sl && !sl.b && sl.h < 90 && sl.w === 240, JSON.stringify(sl));
    await bateria(T, '#sed .stsld', 'Deslizante', n, [0.5, 0.56]);
    await figura(T, 'sx-cnt'); await T.tap('#sxCntT'); await pg.keyboard.type('Prova');
    await pg.fill('#sxCntD', await pg.evaluate(() => { const d = new Date(Date.now() + 3 * 86400000), z = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; }));
    await T.tap('[data-action="sx-cnt-ok"]');
    await bateria(T, '#sed .stcnt', 'Contagem', n, [0.3, 0.3]);
    await figura(T, 'stedit-poll'); await sleep(300);
    await T.tap('#sed .sed-opadd .sed-opin'); await pg.keyboard.type('Madrugada'); await sleep(200);
    const ops = await pg.$$eval('#sed .sed-opin', (l) => l.map((i) => i.value));
    if (ops.filter((x) => x.trim()).length < 2) { await T.tap('#sed .sed-opadd .sed-opin'); await pg.keyboard.type('Plantão diurno'); }
    check(`${n}: enquete sem pergunta pode ser concluída (2 alternativas)`, !(await pg.$eval('#stpok', (b) => b.disabled)), '');
    await T.tap('#stpok'); await sleep(500);
    const eq = await pg.evaluate(() => { const e = document.querySelector('#sed .sed-aenq'); return e && { b: !!e.querySelector(':scope > b'), ops: e.querySelectorAll('span').length, w: e.offsetWidth }; });
    await bateria(T, '#sed .sed-aenq', 'Enquete', n, [0.5, 0.74]);
    check(`${n}: enquete sem pergunta mostra só as alternativas`, eq && !eq.b && eq.ops >= 2, JSON.stringify(eq));
    if (n === '390 claro') await T.foto('editor-b-390-claro');
    check(`${n}: publica o status B`, await publica(T), '');
    const B2 = ultimo(), k = (x) => B2.find((y) => y.k === x) || {};
    check(`${n}: cada figurinha fica onde foi deixada (Sua vez < contagem < deslizante < enquete, de cima para baixo)`, k('vez').y < k('cnt').y && k('cnt').y < k('sld').y && k('sld').y < k('poll').y, B2.map((x) => x.k + ':' + (x.y || 0).toFixed(2)).join(' '));
    check(`${n}: Sua vez, deslizante, contagem e enquete salvos (pergunta vazia aceita)`, k('vez').m && k('sld').e === '😍' && !k('sld').q && k('cnt').t === 'Prova' && k('poll').ops && !k('poll').q && Math.abs(k('vez').y - 190 / 693) > 0.05, B2.map((x) => x.k).join());
    check(`${n}: sem erros no editor (B)`, !T.av.length, T.av.join(' | ')); await T.c.close();
    V = await abreVe(W, H, tema); pv = V.pg;
    const vb = await pv.evaluate(() => ({ enqB: !!document.querySelector('#stv .stenq > b'), enqOps: document.querySelectorAll('#stv .stenq .stvo').length, sldB: !!document.querySelector('#stv .stsld > b'), sldW: (document.querySelector('#stv .stsld') || {}).offsetWidth, vez: !!document.querySelector('#stv .stvzl') }));
    check(`${n}: quem vê: enquete e deslizante sem pergunta (sem buraco), Sua vez na camada`, !vb.enqB && vb.enqOps >= 2 && !vb.sldB && vb.sldW === 240 && vb.vez, JSON.stringify(vb));
    await V.tap('#stv .stenq .stvo'); await sleep(700);
    check(`${n}: votar na enquete sem pergunta funciona`, sql(`SELECT COUNT(*) AS n FROM story_votes WHERE user_id = '${VE.id}' AND story_id IN (SELECT id FROM stories WHERE user_id = '${EU.id}')`)[0].n === 1, '');
    { const r = await pv.$eval('#stv .stsld .stsldt', (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top + b.height / 2, b.width]; }); await V.arrasta(await V.centro('#stv .stsld .stsldk'), [r[0] + r[2] * 0.6, r[1]]); await sleep(500); }
    check(`${n}: responder o deslizante sem pergunta funciona`, sql(`SELECT COUNT(*) AS n FROM story_deslizes WHERE user_id = '${VE.id}'`)[0].n >= 1 && /Média/.test(await pv.$eval('#stv .stsldl', (e) => e.textContent).catch(() => '')), '');
    await V.tap('#stv [data-action="st-cnt-av"]'); await sleep(500);
    check(`${n}: Lembrar da contagem funciona`, /Vou lembrar/.test(await pv.$eval('#stv .stcntav', (e) => e.textContent).catch(() => '')), '');
    if (n === '360 escuro') await V.foto('visualizador-b-360-escuro');
    await V.tap('#stv .stvz [data-action="st-vez"]');
    check(`${n}: tocar em "Sua vez" (status com foto) abre o editor com a mesma foto e a pergunta`, !(await pv.$('#snew')) && !!(await pv.$('#sed .sed-troca')), '');
    check(`${n}: sem erros para quem vê (B)`, !V.av.length, V.av.join(' | ')); await V.c.close();
    sql(`DELETE FROM story_deslizes WHERE user_id = '${VE.id}'`); sql(`DELETE FROM story_votes WHERE user_id = '${VE.id}'`); sql(`DELETE FROM story_contagem_avisos WHERE user_id = '${VE.id}'`);
  }

  /* servidor: pergunta vazia aceita; o resto continua sendo conferido */
  console.log('\n== servidor ==');
  const b = (it) => ({ text: 'Status de teste', bg: 2, stickers: { w: 390, h: 693, items: [it] } });
  const P = { x: 0, y: 0, s: 1, r: 0 };
  for (const [nm, it, st] of [['enquete sem pergunta', { k: 'poll', ...P, q: '', ops: ['Sim', 'Não'] }, 201], ['resultado sem pergunta', { k: 'res', ...P, q: '', ops: ['Sim', 'Não'], pct: [60, 40] }, 201], ['deslizante sem pergunta', { k: 'sld', ...P, q: '', e: '🔥' }, 201],
    ['enquete com 1 alternativa', { k: 'poll', ...P, q: '', ops: ['Sim'] }, 400], ['enquete com alternativa vazia', { k: 'poll', ...P, q: 'Oi?', ops: ['Sim', ''] }, 400], ['deslizante com emoji inválido', { k: 'sld', ...P, q: '', e: '<b>' }, 400]]) {
    const r = await api(EU.pg, 'POST', '/api/stories', b(it)); check(`servidor: ${nm} → ${st}`, r.s === st, r.s + ' ' + r.tx.slice(0, 80));
  }
  const lg = await api(EU.pg, 'POST', '/api/stories', b({ k: 'poll', ...P, q: '', ops: ['a'.repeat(40), 'b'] }));
  const sv = JSON.parse((sql(`SELECT stickers FROM stories WHERE id = '${lg.d && lg.d.id}'`)[0] || {}).stickers || '{}');
  check('servidor: o tamanho máximo das alternativas continua (25)', lg.s === 201 && sv.items[0].ops[0].length === 25, lg.s + ' ' + JSON.stringify(sv.items && sv.items[0].ops));
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
