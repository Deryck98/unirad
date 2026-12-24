/* PR 3 (Fase 5): emoji solto, foto por cima e hashtag tocável na folha de Figurinhas. Arrastam, vão para a lixeira,
   respeitam o máximo de figurinhas, ficam salvos no status e aparecem para quem vê (a hashtag abre a página do tema).
   Toque de verdade, 390 claro e 360 escuro. Uso: node testes/status-figurinhas2.cjs (CAPTURA=1 salva as prévias em previas/status-figurinhas2) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'status-figurinhas2');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v280 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 280);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sf2${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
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

  const png2 = Buffer.from(await EU.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 800; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#f5b301'; x.fillRect(0, 0, 800, 600); x.fillStyle = '#7a3e00'; x.fillRect(250, 150, 300, 300); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); }), 'base64');
  const figura = async (T, acao) => { await T.tap('#sed [data-action="sx-fig"]'); await T.tap(`#sxFig [data-action="${acao}"]`); };
  const pos = (pg, sel) => pg.$eval(sel, (e) => e.style.transform).catch(() => '');
  const toastTxt = (pg) => pg.evaluate(() => [...document.querySelectorAll('#toast')].map((t) => t.textContent).join(' | '));

  const TELAS = [['390 claro', 390, 844, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    sql(`DELETE FROM stories WHERE user_id = '${EU.id}'`);
    const T = await tela(EU, W, H, tema), pg = T.pg;
    await T.editor();
    await T.tap('#sed [data-action="sx-fig"]');
    const ps = await pills(pg);
    check(`${n}: a folha de Figurinhas tem Emoji, Foto e Hashtag`, ['Emoji', 'Foto', 'Hashtag'].every((x) => ps.includes(x)), ps.join());
    await T.tap('#sxFigQ'); await pg.keyboard.type('hash'); await sleep(200);
    check(`${n}: "Pesquisar" acha a Hashtag`, (await pills(pg)).join() === 'Hashtag', (await pills(pg)).join());
    await pg.goBack(); await sleep(600);

    /* emoji: grade de emojis que já existe, na folha escura */
    await figura(T, 'sx-emo');
    const ge = await pg.evaluate(() => ({ grab: !!document.querySelector('#sxEmo .grab i'), q: !!document.querySelector('#sxEmo #emq'), n: document.querySelectorAll('#sxEmo .emgrid button[data-action="sx-emo-ok"]').length, abas: document.querySelectorAll('#sxEmo .emtabs button').length }));
    check(`${n}: Emoji abre a grade de emojis (pesquisa, abas) numa folha que desliza`, ge.grab && ge.q && ge.n > 50 && ge.abas > 3, JSON.stringify(ge));
    if (n === '360 escuro') await T.foto('emoji-360-escuro');
    await pg.goBack(); await sleep(600);
    check(`${n}: o voltar do aparelho fecha só a folha de emojis`, !(await pg.$('#sxEmo')) && !!(await pg.$('#sed')), '');
    await figura(T, 'sx-emo');
    await T.tap('#emq'); await pg.keyboard.type('fogo'); await sleep(300);
    const fogo = await pg.$$eval('#sxEmo .emgrid button', (b) => b.map((x) => x.dataset.e));
    check(`${n}: a pesquisa da grade continua funcionando aqui (fogo → 🔥)`, fogo.includes('🔥'), fogo.slice(0, 6).join(''));
    await T.tap('#sxEmo .emgrid button[data-e="🔥"]');
    check(`${n}: o emoji vira figurinha grande no editor`, !(await pg.$('#sxEmo')) && (await pg.$eval('#sed .sed-aemo', (e) => e.textContent.trim()).catch(() => '')) === '🔥', '');
    const e0 = await pos(pg, '#sed .sed-aemo'), ce = await T.centro('#sed .sed-aemo'); await T.arrasta(ce, [ce[0] + 40, ce[1] + 120]);
    check(`${n}: o emoji arrasta`, (await pos(pg, '#sed .sed-aemo')) !== e0, await pos(pg, '#sed .sed-aemo'));

    /* foto por cima: mesmo preparo das fotos */
    await figura(T, 'sx-foto');
    await pg.setInputFiles('#sxFotoIn', { name: 'cafe.png', mimeType: 'image/png', buffer: png2 }); await pg.waitForSelector('#sed .sed-afoto img', { timeout: 8000 }).catch(() => {}); await sleep(500);
    const fo = await pg.$eval('#sed .sed-afoto img', (i) => ({ w: i.getBoundingClientRect().width, nat: i.naturalWidth, blob: i.src.startsWith('blob:') })).catch(() => ({}));
    check(`${n}: Foto põe outra foto da galeria por cima`, fo.nat > 0 && fo.w > 100 && fo.blob, JSON.stringify(fo));
    const f0 = await pos(pg, '#sed .sed-afoto'), cf = await T.centro('#sed .sed-afoto'); await T.arrasta(cf, [cf[0] - 30, cf[1] - 140]);
    check(`${n}: a foto por cima arrasta`, (await pos(pg, '#sed .sed-afoto')) !== f0, await pos(pg, '#sed .sed-afoto'));

    /* hashtag */
    await figura(T, 'sx-tag');
    await T.tap('#sxTag'); await pg.keyboard.type('raio x'); await T.tap('[data-action="sx-tag-ok"]');
    check(`${n}: hashtag com espaço é recusada com explicação`, /2 a 30 letras/.test(await pg.$eval('#sxTagErr', (e) => e.textContent).catch(() => '')), '');
    if (n === '390 claro') await T.foto('hashtag-erro-390-claro');
    await T.tap('#sxTag'); await pg.keyboard.press('Control+A'); await pg.keyboard.press('Backspace'); await pg.keyboard.type('#tomografia'); await T.tap('[data-action="sx-tag-ok"]');
    check(`${n}: a hashtag vira figurinha (#tomografia)`, (await pg.$eval('#sed .sed-atag', (e) => e.textContent).catch(() => '')) === '#tomografia', '');

    if (n === '390 claro') {
      /* máximo de figurinhas (6, contando a foto do status): com 6, uma nova não entra e avisa */
      await figura(T, 'sx-ask'); await T.tap('[data-action="sx-ask-ok"]');
      await figura(T, 'sx-link'); await T.tap('#sxLink'); await pg.keyboard.type('exemplo.com'); await T.tap('.sxlk [data-action="sx-link-ok"]');
      await figura(T, 'sx-tag'); /* troca: já existe, pode abrir */
      check(`${n}: com 6 figurinhas, trocar a hashtag ainda abre`, !!(await pg.$('#sxTag')), '');
      await pg.goBack(); await sleep(500);
      await T.tap('#sed .sed-atag'); /* toque não apaga nem abre nada */
      const lx = await pg.evaluate(() => { const r = document.querySelector('#sed .sed-lixo b').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await T.arrasta(await T.centro('#sed .sed-aemo'), lx);
      check(`${n}: arrastar o emoji até a lixeira tira a figurinha`, !(await pg.$('#sed .sed-aemo')), '');
      await T.tap('#sed [data-action="stedit-text"]'); await pg.keyboard.type('Plantão'); await T.tap('#sed .sed-tedok');
      await figura(T, 'sx-emo');
      check(`${n}: com 6 figurinhas, uma nova não entra e o aviso explica`, !(await pg.$('#sxEmo')) && /máximo de figurinhas/.test(await toastTxt(pg)), (await toastTxt(pg)) + ' ' + (await pg.evaluate(() => [...document.querySelectorAll('#sed .sed-ades, #sed .stask, #sed .stlink, #sed [role=dialog]')].map((e) => e.className).join(','))));
      { const ct = await T.centro('#sed .sed-atag'); await T.arrasta(ct, [ct[0], ct[1] - 330]); } /* o link fica fixo embaixo: a hashtag sobe para não ficar por baixo dele */
      await T.foto('editor-390-claro-cheio');
    } else await T.foto('editor-360-escuro');

    const env = []; await pg.route('**/api/stories', async (rt) => { if (rt.request().method() === 'POST') env.push(JSON.parse(rt.request().postData())); return rt.continue(); });
    await T.tap('#sed .sed-enviar'); await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 20000 }).catch(() => {}); await sleep(800);
    const its = ((env[0] || {}).stickers || {}).items || [];
    const st = sql(`SELECT stickers FROM stories WHERE user_id = '${EU.id}' ORDER BY created_at DESC LIMIT 1`)[0] || {};
    const sv = (JSON.parse(st.stickers || '{}').items) || [], k = (x) => sv.find((y) => y.k === x) || {};
    check(`${n}: publicou com a foto por cima já enviada (chave de foto)`, /^[0-9a-f-]{36}_\d+x\d+\.jpg$/.test(k('foto').key || ''), JSON.stringify(k('foto')));
    check(`${n}: o servidor guarda a hashtag e a posição de cada figurinha`, k('tag').t === 'tomografia' && Math.abs(k('foto').y - (its.find((y) => y.k === 'foto') || {}).y) < 0.001, JSON.stringify(k('tag')));
    if (n === '390 claro') check(`${n}: sem o emoji (foi para a lixeira), com o texto, a caixinha e o link`, !k('emo').k && k('text').t === 'Plantão' && k('ask').k && /^https:\/\/exemplo\.com\/?$/.test(k('link').u || '') && sv.length === 6, sv.map((x) => x.k).join());
    else check(`${n}: o servidor guarda o emoji 🔥`, k('emo').e === '🔥', JSON.stringify(k('emo')));
    const up = sql(`SELECT user_id FROM uploads WHERE key = '${k('foto').key}'`)[0] || {};
    check(`${n}: a foto por cima é da própria pessoa (pasta de envios)`, up.user_id === EU.id, JSON.stringify(up));
    check(`${n}: sem erros nem bloqueios no editor`, !T.av.length, T.av.join(' | '));
    await T.c.close();

    /* quem vê */
    const V = await tela(VE, W, H, tema), pv = V.pg;
    await pv.$eval('.stbar [data-action="st-open"][aria-label="Status de Lívia Torres"]', (x) => x.click()); await pv.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1800);
    const vv = await pv.evaluate(() => { const q = (s) => document.querySelector(s); const f = q('#stv .stad-foto'); return { emo: (q('#stv .stad-emo') || {}).textContent, foto: !!(f && f.naturalWidth), tag: (q('#stv .stad-tag') || {}).textContent }; });
    check(`${n}: quem vê enxerga ${n === '390 claro' ? '' : 'o emoji, '}a foto por cima e a hashtag`, vv.foto && vv.tag === '#tomografia' && (n === '390 claro' ? !vv.emo : vv.emo === '🔥'), JSON.stringify(vv));
    if (n === '360 escuro') await V.foto('visualizador-360-escuro');
    await V.tap('#stv .stad-tag');
    const bu = await pv.evaluate(() => ({ stv: !!document.getElementById('stv'), q: (document.getElementById('srq') || {}).value, m: document.querySelector('[role=dialog]') && document.querySelector('[role=dialog]').getAttribute('aria-label') }));
    check(`${n}: tocar na hashtag abre a página do tema no feed`, !bu.stv && bu.q === '#tomografia', JSON.stringify(bu));
    check(`${n}: sem erros nem bloqueios para quem vê`, !V.av.length, V.av.join(' | '));
    await V.c.close();
  }

  /* servidor: só o que é válido entra; a foto por cima tem de ser da pessoa; o máximo continua 6 */
  console.log('\n== servidor ==');
  sql(`DELETE FROM stories WHERE user_id IN ('${EU.id}','${AN.id}')`);
  const up = async (P) => P.pg.evaluate(async (b64) => { const a = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const r = await fetch('/api/upload?w=800&h=600', { method: 'POST', body: new Blob([a], { type: 'image/png' }) }); return (await r.json()).key; }, png2.toString('base64'));
  const kEU = await up(EU), kAN = await up(AN), kEU2 = await up(EU);
  const base = (items) => ({ image: kEU, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, ...items] } });
  const ruins = [['emoji com código', [{ k: 'emo', x: 0, y: 0, s: 1, r: 0, e: '<b>' }]], ['texto no lugar do emoji', [{ k: 'emo', x: 0, y: 0, s: 1, r: 0, e: 'oi' }]], ['hashtag com espaço', [{ k: 'tag', x: 0, y: 0, s: 1, r: 0, t: 'raio x' }]], ['hashtag com código', [{ k: 'tag', x: 0, y: 0, s: 1, r: 0, t: '<i>x</i>' }]], ['chave de foto inventada', [{ k: 'foto', x: 0, y: 0, s: 1, r: 0, key: '../x.jpg' }]]];
  for (const [nm, it] of ruins) { const r = await api(EU.pg, 'POST', '/api/stories', base(it)); check(`servidor recusa ${nm}`, r.s === 400, r.s + ' ' + r.tx.slice(0, 80)); }
  const alheia = await api(EU.pg, 'POST', '/api/stories', base([{ k: 'foto', x: 0, y: 0, s: 1, r: 0, key: kAN }]));
  check('servidor recusa foto por cima de outra pessoa', [400, 403, 404].includes(alheia.s) && /Foto inválida|permiss/i.test(alheia.tx), alheia.s + ' ' + alheia.tx.slice(0, 80));
  const sete = await api(EU.pg, 'POST', '/api/stories', base([{ k: 'emo', x: 0, y: 0, s: 1, r: 0, e: '🔥' }, { k: 'tag', x: 0, y: 0, s: 1, r: 0, t: 'tc' }, { k: 'foto', x: 0, y: 0, s: 1, r: 0, key: kEU2 }, { k: 'text', x: 0, y: 0, s: 1, r: 0, t: 'a' }, { k: 'link', x: 0, y: 0, s: 1, r: 0, u: 'https://exemplo.com' }, { k: 'ask', x: 0, y: 0, s: 1, r: 0, q: 'Pergunta aí' }]));
  check('o máximo continua 6 figurinhas por status (7 é recusado)', sete.s === 400 && /demais/.test(sete.tx), sete.s + ' ' + sete.tx.slice(0, 80));
  const bom = await api(EU.pg, 'POST', '/api/stories', base([{ k: 'emo', x: 0.1, y: 0.1, s: 2, r: 10, e: '❤️' }, { k: 'tag', x: 0, y: 0.2, s: 1, r: 0, t: '#Ressonância_Magnética' }, { k: 'foto', x: -0.1, y: 0, s: 1, r: 0, key: kEU2 }]));
  const sb = sql(`SELECT stickers FROM stories WHERE id = '${bom.d && bom.d.id}'`)[0] || {}, it = (JSON.parse(sb.stickers || '{}').items) || [];
  check('servidor aceita emoji, hashtag com acento (sem o #) e foto própria', bom.s === 201 && it.find((x) => x.k === 'emo').e === '❤️' && it.find((x) => x.k === 'tag').t === 'Ressonância_Magnética' && it.find((x) => x.k === 'foto').key === kEU2, bom.s + ' ' + it.map((x) => x.k).join());
  /* apagar o status apaga a foto por cima junto */
  const del = await api(EU.pg, 'DELETE', `/api/stories/${bom.d && bom.d.id}`);
  const ainda = sql(`SELECT key FROM uploads WHERE key = '${kEU2}'`).length;
  check('apagar o status apaga também a foto por cima', del.s === 200 && !ainda, del.s + ' uploads=' + ainda);
  /* vencer o status (24 h) também apaga a foto por cima */
  const kEU3 = await up(EU), kEU4 = await up(EU); const vence = await api(EU.pg, 'POST', '/api/stories', { ...base([{ k: 'foto', x: 0, y: 0, s: 1, r: 0, key: kEU3 }]), image: kEU4 });
  sql(`UPDATE stories SET created_at = created_at - 90000000 WHERE id = '${vence.d && vence.d.id}'`);
  await fetch(B + '/__scheduled?cron=' + encodeURIComponent('0 7 * * *')).catch(() => {});
  for (let i = 0; i < 20 && sql(`SELECT key FROM uploads WHERE key = '${kEU3}'`).length; i++) await sleep(1000);
  check('quando o status vence, a foto por cima sai junto', !sql(`SELECT key FROM uploads WHERE key = '${kEU3}'`).length && !sql(`SELECT id FROM stories WHERE id = '${vence.d && vence.d.id}'`).length && vence.s === 201, vence.s + ' ' + vence.tx.slice(0, 80) + ' ' + kEU3);

  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
