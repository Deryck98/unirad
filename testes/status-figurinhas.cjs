/* PR 2: editor limpo (Aa, Figurinhas, Desenho), folha de Figurinhas com "Pesquisar", "Sua vez" como figurinha (pílula
   com repetir, miniaturas, +N e botão azul; arrasta; fica onde a pessoa deixou) e a tela "Adicionar link" (completa
   https://, recusa http, javascript, data e ftp com o motivo; texto da figurinha). Toque de verdade, 390 e 360 px,
   claro e escuro. Uso: node testes/status-figurinhas.cjs (CAPTURA=1 salva as prévias em previas/status-figurinhas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'status-figurinhas');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v279 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 279);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sfg${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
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

  /* ---------- 1. editor + folha + link + Sua vez (cada tela) ---------- */
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  let enviado = null;
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    sql(`DELETE FROM stories WHERE user_id = '${EU.id}'`);
    const T = await tela(EU, W, H, tema), pg = T.pg, cap = n.replace(' ', '-');
    await T.editor();
    const col = await pg.$$eval('#sed .sed-ferr button', (b) => b.map((x) => x.getAttribute('aria-label')));
    check(`${n}: coluna da direita com Texto, Figurinhas, Desenho, Raio-X e Revelar`, col.join() === 'Texto,Figurinhas,Desenhar,Filtro Raio-X,Revelar a chapa', col.join());
    await T.tap('#sed [data-action="sx-fig"]');
    const f = await pg.evaluate(() => ({ folha: !!document.querySelector('#sxFig .grab i'), q: (document.getElementById('sxFigQ') || {}).placeholder, ic: [...document.querySelectorAll('#sxFig .sxpil')].every((b) => b.querySelector('.sxpi svg, .sxpi b')) }));
    check(`${n}: Figurinhas abre a folha de baixo com alça, "Pesquisar" e pílulas com ícone`, f.folha && f.q === 'Pesquisar' && f.ic, JSON.stringify(f));
    check(`${n}: opções: Sua vez, Pergunta aí, Link, Enquete, Marcar pessoas, Emoji, Foto, Hashtag, Deslizante, Termômetro, Contagem`, (await pills(pg)).join() === 'Sua vez,Pergunta aí,Link,Enquete,Marcar pessoas,Emoji,Foto,Hashtag,Deslizante,Termômetro,Contagem', (await pills(pg)).join());
    if (n === '390 claro') await T.foto('figurinhas-390-claro');
    await T.tap('#sxFigQ'); await pg.keyboard.type('pergu'); await sleep(200);
    check(`${n}: "Pesquisar" filtra (sem acento também)`, (await pills(pg)).join() === 'Pergunta aí', (await pills(pg)).join());
    await pg.keyboard.type('xyz'); await sleep(200);
    check(`${n}: nada encontrado mostra o aviso`, !(await pills(pg)).length && !(await pg.$eval('#sxFig .sxfig0', (e) => e.hidden)), '');
    await pg.goBack(); await sleep(600);
    check(`${n}: o voltar do aparelho fecha só a folha (o editor continua)`, !(await pg.$('#sxFig')) && !!(await pg.$('#sed')), '');
    await T.tap('#sed [data-action="sx-fig"]'); const g = await T.centro('#sxFig .grab'); await T.arrasta(g, [g[0], g[1] + 300]);
    check(`${n}: deslizar a folha para baixo fecha`, !(await pg.$('#sxFig')) && !!(await pg.$('#sed')), '');
    /* link */
    await T.tap('#sed [data-action="sx-fig"]'); await T.tap('#sxFig [data-action="sx-link"]');
    const L = await pg.evaluate(() => { const q = (s) => document.querySelector(s); return { t: (q('.sxlk .sxlkh b') || {}).textContent, volta: !!q('.sxlk [data-action="sx-cancel"]'), ok: !!q('.sxlk [data-action="sx-link-ok"]'), rot: (q('.sxlk label[for="sxLink"]') || {}).textContent, ph: (q('#sxLink') || {}).placeholder, txt: (q('.sxlk p.muted') || {}).textContent, pers: (q('.sxlk [data-action="sx-link-txt"]') || {}).textContent }; });
    check(`${n}: tela "Adicionar link" com voltar, ✓, URL, exemplo, explicação e "Personalizar"`, L.t === 'Adicionar link' && L.volta && L.ok && L.rot === 'URL' && L.ph === 'https://exemplo.com' && L.txt === 'As pessoas que virem o seu status poderão tocar na figurinha para acessar esse link.' && /Personalizar o texto da figurinha/.test(L.pers), JSON.stringify(L));
    for (const [u, re] of [['http://meusite.com.br', /http:\/\/ não são aceitos/], ['javascript:alert(1)', /"javascript:" não são aceitos/], ['data:text/html,oi', /"data:" não são aceitos/], ['ftp://arquivos.com.br', /"ftp:" não são aceitos/], ['meusite', /não parece um site/]]) {
      await T.tap('#sxLink'); await pg.keyboard.press('Control+A'); await pg.keyboard.press('Backspace'); await pg.keyboard.type(u); await T.tap('.sxlk [data-action="sx-link-ok"]');
      const e = await pg.$eval('#sxErr', (x) => x.textContent).catch(() => '(fechou)');
      check(`${n}: "${u}" é recusado com mensagem clara`, re.test(e) && !!(await pg.$('.sxlk')), e);
    }
    if (n === '390 escuro') await T.foto('link-erro-390-escuro');
    await T.tap('#sxLink'); await pg.keyboard.press('Control+A'); await pg.keyboard.press('Backspace'); await pg.keyboard.type('meusite.com.br/curso');
    await T.tap('.sxlk [data-action="sx-link-txt"]'); await T.tap('#sxLinkT'); await pg.keyboard.type('Inscreva-se');
    check(`${n}: abrir "Personalizar" não apaga o endereço digitado`, (await pg.$eval('#sxLink', (x) => x.value)) === 'meusite.com.br/curso', '');
    await T.tap('.sxlk [data-action="sx-link-ok"]');
    const pv = await pg.$eval('#sed .stlink.prev', (x) => x.textContent).catch(() => '');
    check(`${n}: sem https:// o app completa sozinho e a figurinha mostra o texto escolhido`, !(await pg.$('.sxlk')) && pv === 'Inscreva-se', pv);
    /* Sua vez como figurinha */
    await T.tap('#sed [data-action="sx-fig"]'); await T.tap('#sxFig [data-action="sn-vez"]');
    await T.tap('#vezQ'); await pg.keyboard.type('Mostre o seu plantão'); await T.tap('[data-action="sn-vez-ok"]');
    const v = await pg.evaluate(() => { const e = document.querySelector('#sed .sed-avez'); return e && { q: e.querySelector('.stvzq').textContent, rep: !!e.querySelector('.stvzi svg'), sep: !!e.querySelector('.stvzsep'), b: (e.querySelector('.stvzb') || {}).textContent, g: e.dataset.g, tf: e.style.transform }; });
    check(`${n}: "Sua vez" vira figurinha (pergunta em cima, repetir, divisória e "Sua vez")`, v && v.q === 'Mostre o seu plantão' && v.rep && v.sep && v.b === 'Sua vez' && v.g === 'vez', JSON.stringify(v));
    const c0 = await T.centro('#sed .sed-avez .stvzp'); await T.arrasta(c0, [c0[0] - 40, c0[1] - 160]);
    const tf = await pg.$eval('#sed .sed-avez', (e) => e.style.transform);
    check(`${n}: a figurinha "Sua vez" arrasta como as outras`, !!v && tf !== v.tf, tf);
    check(`${n}: a folha não oferece "Sua vez" de novo`, await (async () => { await T.tap('#sed [data-action="sx-fig"]'); const p = await pills(pg); await pg.goBack(); await sleep(500); return !p.includes('Sua vez'); })(), '');
    if (n === '360 claro') await T.foto('vez-editor-360-claro');
    const env = []; await pg.route('**/api/stories', async (rt) => { if (rt.request().method() === 'POST') env.push(JSON.parse(rt.request().postData())); return rt.continue(); });
    await T.tap('#sed .sed-enviar'); await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 15000 }).catch(() => {}); await sleep(800);
    const e0 = env[0] || {}, its = (e0.stickers && e0.stickers.items) || [], vz = its.find((x) => x.k === 'vez') || {}, lk = its.find((x) => x.k === 'link') || {};
    check(`${n}: publicar leva a posição da "Sua vez" e o link completado com o texto`, e0.vez && e0.vez.q === 'Mostre o seu plantão' && Math.abs(vz.y - 190 / (e0.stickers.h || 693)) > 0.1 && lk.u === 'https://meusite.com.br/curso' && lk.t === 'Inscreva-se', JSON.stringify({ vez: e0.vez, vz, lk }));
    const st = sql(`SELECT stickers FROM stories WHERE user_id = '${EU.id}' ORDER BY created_at DESC LIMIT 1`)[0] || {};
    const sv = ((JSON.parse(st.stickers || '{}').items) || []).find((x) => x.k === 'vez') || {};
    check(`${n}: o servidor guarda a figurinha onde a pessoa deixou, com a pergunta e a corrente`, sv.q === 'Mostre o seu plantão' && /^[0-9a-f-]{36}$/.test(sv.m || '') && Math.abs(sv.y - vz.y) < 0.001 && Math.abs(sv.x - vz.x) < 0.001, JSON.stringify(sv));
    enviado = { m: sv.m };
    check(`${n}: sem erros nem bloqueios`, !T.av.length, T.av.join(' | '));
    await T.c.close();

    /* ---------- 2. quem vê ---------- */
    if (n === '390 claro' || n === '360 escuro') {
      const R = await api(AN.pg, 'POST', '/api/stories', { text: 'Minha resposta anônima', bg: 3, anon: true, vez: { m: enviado.m } });
      const V = await tela(VE, W, H, tema === 'claro' ? 'escuro' : 'claro'), pv2 = V.pg;
      await pv2.$eval('.stbar [data-action="st-open"][aria-label="Status de Lívia Torres"]', (x) => x.click()); await pv2.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1500);
      const vv = await pv2.evaluate(() => { const p = document.querySelector('#stv .stvzl .stvz'); return { p: !!p, q: p && p.querySelector('.stvzq').textContent, mini: p ? p.querySelectorAll('.stvzth > *').length : 0, an: p ? p.querySelectorAll('.stvzth .stvzan').length : 0, mais: p && (p.querySelector('.stvzi small') || {}).textContent, b: p && (p.querySelector('.stvzb') || {}).textContent, linha: (document.querySelector('#stv .sthead .stvezl') || {}).textContent }; });
      check(`${n}: quem vê: figurinha na posição salva, 2 miniaturas (anônimo = círculo), "+2" e "Sua vez"`, vv.p && vv.q === 'Mostre o seu plantão' && vv.mini === 2 && vv.an === 1 && vv.mais === '+2' && vv.b === 'Sua vez', JSON.stringify(vv));
      check(`${n}: linha "Modelo · 2 status" sob o nome`, vv.linha === 'Modelo · 2 status', vv.linha);
      const r2 = await api(VE.pg, 'GET', `/api/stories/vez/${enviado.m}`);
      check(`${n}: as miniaturas não revelam o anônimo (sem nome nem foto)`, r2.d && r2.d.ult && r2.d.ult.length === 2 && r2.d.ult.some((x) => x.anon && !x.name && !x.avatar) && !r2.tx.includes('Bruna') && !r2.tx.includes(AN.id), r2.tx.slice(0, 200));
      if (n === '390 claro') await V.foto('vez-visualizador-390-escuro');
      await V.tap('#stv .sthead .stvezl'); await sleep(900);
      check(`${n}: tocar na linha abre o mural da corrente`, (await pv2.evaluate(() => (document.getElementById('gsheet') || {}).ariaLabel)) === 'Sua vez', '');
      await pv2.goBack(); await sleep(700);
      await V.tap('#stv .stvzl .stvzb'); await sleep(700);
      check(`${n}: "Sua vez" na figurinha (status com foto) abre o editor com a mesma foto e a pergunta`, !(await pv2.$('#snew')) && !!(await pv2.$('#sed .sed-troca')) && (await pv2.$eval('#sed .sed-avez .stvzq', (e) => e.textContent).catch(() => '')) === 'Mostre o seu plantão', '');
      check(`${n}: quem vê sem erros`, !V.av.length, V.av.join(' | '));
      await V.c.close();
      sql(`DELETE FROM stories WHERE id = '${R.d && R.d.id}'`);
    }
  }
  /* ---------- 3. servidor: figurinha "vez" sem corrente não entra ---------- */
  const r = await api(EU.pg, 'POST', '/api/stories', { text: 'Sem corrente', bg: 2, stickers: { w: 390, h: 693, items: [{ k: 'vez', x: 0.1, y: 0.2, s: 1, r: 0 }] } });
  const st = sql(`SELECT stickers FROM stories WHERE id = '${r.d && r.d.id}'`)[0] || {};
  check('figurinha "Sua vez" sem pergunta não é gravada', r.s === 201 && !(st.stickers || '').includes('"vez"'), JSON.stringify(st));
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
