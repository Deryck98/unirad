/* Toque (v381): nenhuma borda azul depois de tocar (nem depois de digitar e voltar); leve ampliada enquanto aperta (5 a 6%; botão largo 2%;
   abas nada), sem empurrar nem cortar; Tab mantém a marca de foco; "reduzir movimento" só escurece ou clareia o fundo. Nomes inventados.
   Uso: node testes/toque-sem-borda.cjs (servidor local ligado). TEMA=claro|escuro, LARGURA=360|390, CAPTURA=pasta */
const { chromium, devices } = require('playwright'), { execSync } = require('child_process'), path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '', W = Number(process.env.LARGURA || 390), sleep = (m) => new Promise((r) => setTimeout(r, m));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' });
let ok = 0, ruim = 0; const check = (n, c, x) => { if (c) ok++; else ruim++; console.log(`${c ? 'OK   ' : 'FALHA'} ${n}${c || x === undefined ? '' : ` — ${JSON.stringify(x).slice(0, 300)}`}`); };
if (CAP) fs.mkdirSync(CAP, { recursive: true });
/* [nome, seletor, quanto amplia] */
const ITENS = [['logo', '.homebtn', 1.05], ...['Pessoas', 'Cursos', 'Agenda', 'Comunidades', 'Vagas'].map((t, i) => ['atalho ' + t, `.atlin button:nth-child(${i + 1})`, 1.05]), ['anel do status', '.stitem:nth-child(2) .stav', 1.05], ['lupa', '.top [data-action=open-search]', 1.06], ['avisos', '.top [data-action=open-notifs]', 1.06], ['mensagens', '.top [data-action=open-inbox]', 1.06], ['barra: Início', '.nav [data-t=inicio]', 1.05], ['barra: Perfil', '.nav [data-t=perfil]', 1.05], ['barra: mais', '.nav .navplus', 1.05], ['aba Minha região', '.vtabs button:nth-child(1)', 1], ['aba Brasil todo', '.vtabs button:nth-child(2)', 1], ['aba Região', '.vtabs>:last-child', 1]];
(async () => {
  const br = await chromium.launch(), st = Date.now(); let n = 0; const erros = []; sql('DELETE FROM pw_log');
  const conta = async (nome) => { const c = await br.newContext(); for (let i = 0; i < 6; i++) { const r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `tq${n++}x${st}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 8e4)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (r.status() !== 201) continue; const ck = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.addCookies([{ name: 'unirad_session', value: ck, url: B }]); return { c, ck, id: (await r.json()).user.id }; } throw Error('conta'); };
  const N = await conta('Celeste Moringa'), P = await conta('Bento Graviola');
  sql(`UPDATE users SET verified = 1, email_ok_at = 1 WHERE id IN ('${N.id}','${P.id}'); INSERT OR IGNORE INTO follows (follower_id, followee_id, status, created_at) VALUES ('${N.id}', '${P.id}', 'ok', ${st})`);
  await P.c.request.post(B + '/api/stories', { data: { text: 'Bom plantão a todos', bg: 1 } });
  const abre = async (tema, m = {}) => {
    const c = await br.newContext(m.pc ? { viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' } : { ...devices['iPhone 13'], viewport: { width: W, height: W < 380 ? 740 : 844 }, serviceWorkers: 'block', reducedMotion: m.red ? 'reduce' : 'no-preference' }); c.setDefaultTimeout(9000); await c.addCookies([{ name: 'unirad_session', value: N.ck, url: B }]);
    await c.addInitScript(([t, ef]) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), 'unirad-onb': '1', unirad_inst_hide: '9999999999999', unirad_feliz_visto: '2027', unirad_retro2026_x: '1', ...(ef ? {} : { unirad_efeitos_off: '1' }) })) localStorage.setItem(k, v); window.addEventListener('click', (e) => { if (window.__para) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); }, [tema, m.efeito]);
    const p = await c.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.goto(B + '/'); await p.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('.homebtn') && document.querySelectorAll('.stitem').length > 1); await sleep(1500);
    if (!m.livre) await p.evaluate(() => { window.__para = 1; });
    p.cd = await c.newCDPSession(p); p.aperta = async (s) => { const b = await p.locator(s).first().boundingBox(); if (!b) throw Error('sem ' + s); await p.cd.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); await sleep(260); }; p.solta = async () => { await p.cd.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(330); };
    p.ve = (s) => p.evaluate((q) => { const e = document.querySelector(q), c = getComputedStyle(e), r = e.getBoundingClientRect(); return { esc: c.scale === 'none' ? 1 : Number(c.scale), borda: c.outlineStyle !== 'none', tr: c.transform, op: c.opacity, l: r.left, d: r.right, t: r.top, w: innerWidth, fundo: c.backgroundColor, filtro: c.filter, sw: document.documentElement.scrollWidth, x: scrollX }; }, s);
    p.resto = (s) => p.evaluate((q) => { const a = document.querySelector(q); return [...document.querySelectorAll('.top,.top *,.stbar *,.atlin *,.vtabs *,main>*,.nav *')].filter((e) => !a.contains(e) && !e.closest('.tmpst,svg')).map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => v.toFixed(1)).join(); }).join(';'); }, s);
    p.foto = async (nome) => { if (CAP) await p.screenshot({ path: path.join(CAP, `${nome}-${W}-${tema}.png`) }); };
    return p;
  };
  const parte = process.env.PARTE || 'tudo', faz = (k) => parte === 'tudo' || parte === k;
  for (const tema of process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro']) {
    const T = tema + ': '; let p;
    if (faz('toque')) {
      p = await abre(tema);
      for (const [nome, s, q] of ITENS) {
        await p.locator(s).first().focus().catch(() => {}); const a = await p.resto(s); await p.keyboard.press('Shift'); await p.aperta(s); const d = await p.ve(s), b = await p.resto(s); await p.solta(); await p.keyboard.press('Shift'); await sleep(60); const f = await p.ve(s);
        check(`${T}${nome}: ${q === 1 ? 'não amplia' : 'amplia ' + Math.round(q * 100 - 100) + '%'}, volta ao soltar, sem borda, nada empurrado nem cortado`, Math.abs(d.esc - q) < 0.002 && f.esc === 1 && !d.borda && !f.borda && d.tr === 'none' && d.op === '1' && a === b && d.l >= -0.01 && d.d <= d.w + 0.01 && d.t >= 0 && d.sw <= d.w && !d.x, { d, f, igual: a === b });
      }
      /* rolar com o dedo em cima não deixa nada ampliado */
      await p.evaluate(() => { document.querySelector('.homebtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); document.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })); }); check(T + 'virou rolagem: volta na hora', !(await p.$('[data-ap]')));
      await p.context().close();
      /* o caminho real: digitar na busca e voltar */
      p = await abre(tema, { livre: 1 }); await p.locator('.top [data-action=open-search]').tap(); await sleep(700); await p.locator('input[type=search]:visible, .srin:visible, input:visible').first().tap(); await p.keyboard.type('raio'); await sleep(400); await p.goBack(); await sleep(700); if (await p.$('.srhfs, .chatfs')) { await p.goBack(); await sleep(600); } await p.keyboard.press('Shift');
      const v = await p.evaluate(() => { const e = document.activeElement; return { q: e.dataset.action || e.tagName, borda: e !== document.body && getComputedStyle(e).outlineStyle !== 'none' }; }); check(T + 'digitar na busca e voltar: sem borda na lupa', !v.borda, v);
      /* botão largo */
      await p.evaluate(() => document.querySelector('[data-t=perfil]').click()); await p.waitForSelector('.gselo.pgent'); await p.locator('.gselo.pgent').tap(); await p.waitForSelector('.plpe .btn'); await sleep(400); await p.evaluate(() => { window.__para = 1; }); await p.aperta('.plpe .btn'); const g = await p.ve('.plpe .btn'); await p.foto('botao-largo-durante'); await p.solta(); const g2 = await p.ve('.plpe .btn'); check(T + 'botão largo: só 2%, sem cortar', Math.abs(g.esc - 1.02) < 0.002 && g.l >= 0 && g.d <= g.w && g2.esc === 1 && !g2.borda, { g, g2 }); await p.context().close();
    }
    if (faz('tecla')) {
      p = await abre(tema); const falta = new Map(ITENS.filter((x) => x[0] !== 'aba Região').map((x) => [x[0], x[1]])); await p.evaluate(() => window.scrollTo(0, 0)); const sem = [];
      await p.locator('.homebtn').tap(); await sleep(200);
      for (let i = 0; i < 60 && falta.size; i++) { await p.keyboard.press('Tab'); const r = await p.evaluate((l) => { const e = document.activeElement, k = l.find(([, s]) => document.querySelector(s) === e); const c = getComputedStyle(e); return { k: k && k[0], borda: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2, q: e.className + e.tagName }; }, [...falta]); if (r.k) falta.delete(r.k); if (!r.borda && !/BODY$/.test(r.q) && !/SELECT|INPUT|TEXTAREA/.test(r.q)) sem.push(r.q); if (r.k === 'logo') await p.foto('teclado-logo'); }
      check(T + 'Tab: todos os itens recebem a marca de foco, mesmo depois de um toque', !falta.size && !sem.length, { falta: [...falta.keys()], sem }); await p.context().close();
      p = await abre(tema, { red: 1 }); const r = {}; for (const [nome, s] of ITENS) { const a = await p.ve(s); await p.aperta(s); const d = await p.ve(s); if (nome === 'logo') await p.foto('reduzir-logo'); await p.solta(); const f = await p.ve(s); if (d.esc !== 1 || (d.fundo === a.fundo && d.filtro === a.filtro) || f.fundo !== a.fundo || f.filtro !== a.filtro || f.borda) r[nome] = { a, d, f }; }
      check(T + 'reduzir movimento: nada amplia; só o fundo muda e volta', !Object.keys(r).length, r); await p.context().close();
      /* logo com o efeito da virada ligado (só na época dele) */
      p = await abre(tema, { efeito: 1 }); if (await p.$('.top.tmp')) { const e0 = await p.evaluate(() => document.querySelector('.homebtn').innerText); await p.foto('logo-efeito-antes'); await p.aperta('.homebtn'); const d = await p.ve('.homebtn'); await p.foto('logo-efeito-durante'); await p.solta(); await p.foto('logo-efeito-depois'); check(T + 'logo com o efeito ligado: amplia, volta e o texto continua', Math.abs(d.esc - 1.05) < 0.002 && !(await p.ve('.homebtn')).borda && await p.evaluate(() => document.querySelector('.homebtn').innerText) === e0); } await p.context().close();
    }
  }
  if (faz('tecla') && process.env.TEMA !== 'escuro') {
    const p = await abre('claro', { pc: 1 }), h = async (s, alvo = s) => { await p.locator(s).first().hover(); await sleep(300); const v = await p.locator(alvo).first().evaluate((e) => getComputedStyle(e).scale); await p.mouse.move(700, 790); await sleep(300); return [v, await p.locator(alvo).first().evaluate((e) => getComputedStyle(e).scale)]; };
    const a = await h('.nav [data-t=perfil]', '.nav [data-t=perfil]>svg'), b = await h('.stitem:nth-child(2) .stav'); check('computador: passar o mouse amplia e sair volta', a[0] === '1.06' && b[0] === '1.05' && a[1] === 'none' && b[1] === 'none', { a, b }); await p.context().close();
  }
  check('sem erro na página', !erros.length, erros);
  console.log(`\n${ok} OK, ${ruim} falha(s)`); await br.close(); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('PAROU: ' + e.stack); console.log(`${ok} OK, ${ruim} falha(s) e o teste parou`); process.exit(1); });
