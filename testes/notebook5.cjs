// PR 5 do notebook: janelas como caixas no meio da tela, painel do fundador largo, perfil do colega,
// status com teclado (← → passam, espaço pausa, Esc fecha) e o campo de comentário da janela do post sem corte.
// No celular nada muda. Roda com o servidor local: npx wrangler dev --port 8787
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, bad = 0;
const check = (c, nome, extra = '') => { c ? ok++ : bad++; console.log(`${c ? 'OK   ' : 'FALHA'} ${nome}${extra ? '  — ' + extra : ''}`); };
const crtr = () => String(100000 + Math.floor(Math.random() * 800000)) + 'T';
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: 'ignore' });
const jar = {};
async function call(who, m, u, b) { const r = await fetch(B + u, { method: m, headers: { 'content-type': 'application/json', origin: B, cookie: jar[who] || '' }, body: b ? JSON.stringify(b) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) jar[who] = sc.split(';')[0]; return { s: r.status, d: await r.json().catch(() => null) }; }
async function su(who, name, email) { for (let i = 0; i < 5; i++) { const body = { idade: true, name, email, crtr: crtr(), role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, terms: true, fill: 9000 }; const r = await call(who, 'POST', '/api/signup', body); if (r.s !== 409) { r.crtr = body.crtr; return r; } } }

async function entrar(br, ctxOpts, email) {
  const ctx = await br.newContext({ ...ctxOpts, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.goto(B + '/api/health');
  await p.evaluate(async (e) => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'senha12345' }) }), email);
  await p.goto(B + '/'); await p.waitForSelector('nav.nav'); await p.waitForTimeout(1500);
  for (let i = 0; i < 3; i++) { const b = await p.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await p.waitForTimeout(300); }
  await p.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); }); await p.waitForTimeout(400);
  return { ctx, p };
}
const clk = (p, sel) => p.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getBoundingClientRect().width > 0) || document.querySelector(s); if (e) e.click(); }, sel);
const vis = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }), sel);
const sttxt = (p) => p.evaluate(() => ((document.querySelector('#stv .sttext') || {}).textContent || ''));
const tryc = async (L, nome, f) => { try { await f(); } catch (e) { check(false, `${L}: ${nome} não pôde rodar`, e.message.split('\n')[0]); } };
const caixa = (p) => p.evaluate(() => { const s = document.querySelector('.overlay > .sheet'); if (!s) return null; const r = s.getBoundingClientRect(), cs = getComputedStyle(s), g = s.querySelector(':scope > .grab'); return { cx: Math.round(r.left + r.width / 2 - innerWidth / 2), cy: Math.round(r.top + r.height / 2 - innerHeight / 2), fundo: Math.round(innerHeight - r.bottom), w: Math.round(r.width), canto: cs.borderBottomLeftRadius, alca: !!g && g.getBoundingClientRect().height > 0 }; });

(async () => {
  const st = Date.now(), ea = 'n5a' + st + '@ex.com', ec = 'n5c' + st + '@ex.com', ed = 'n5d' + st + '@ex.com';
  const a = await su('a', 'Ana Caixa', ea), c = await su('c', 'Carla Status Teclado', ec), d = await su('d', 'Davi Fundador Teste', ed);
  check(a.s === 201 && c.s === 201 && d.s === 201, 'contas de teste criadas');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${d.d.user.id}'`);
  await call('a', 'POST', `/api/users/${c.d.user.id}/follow`); await call('c', 'POST', `/api/users/${a.d.user.id}/follow`);
  for (const t of ['Primeiro status ' + st, 'Segundo status ' + st, 'Terceiro status ' + st]) await call('c', 'POST', '/api/stories', { text: t, bg: 1 });
  const pt = await call('c', 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post para o campo de comentário ' + st });
  const idt = pt.d.post ? pt.d.post.id : pt.d.id;
  const br = await chromium.launch();
  const abrirStatus = (p) => p.evaluate((n) => { const e = [...document.querySelectorAll('[data-action="st-open"]')].find((x) => (x.getAttribute('aria-label') || '').includes(n)); if (e) e.click(); }, 'Carla Status Teclado');

  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const L = `${w} px`;
    /* quem olha os status é uma conta nova em cada largura (status já vistos abrem no último) */
    const ew = 'n5a' + w + st + '@ex.com', aw = await su('a' + w, w > 1500 ? 'Ana Caixa Grande' : 'Ana Caixa Media', ew); check(aw.s === 201, `${L}: conta de teste criada`, String(aw.s)); await call('a' + w, 'POST', `/api/users/${c.d.user.id}/follow`);
    const { ctx, p } = await entrar(br, { viewport: { width: w, height: h } }, ew);
    // janelas como caixas no meio da tela
    for (const [nome, sel] of [['Agenda', '[data-action="open-agenda"]'], ['Avisos', 'nav.nav [data-action="open-notifs"]'], ['Buscar', 'nav.nav [data-action="open-search"]'], ['Nova publicação', '[data-action="new-post"]']]) {
      await clk(p, sel); await p.waitForTimeout(800);
      const k = await caixa(p);
      check(k && Math.abs(k.cx) <= 2 && Math.abs(k.cy) <= 2 && k.fundo > 20 && parseFloat(k.canto) >= 14 && !k.alca, `${L}: ${nome} abre como caixa no meio da tela, com cantos arredondados e sem a alça de arrastar`, JSON.stringify(k));
      await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      if (await p.$('.overlay')) { await p.keyboard.press('Escape'); await p.waitForTimeout(500); }
    }
    await clk(p, '[data-action="open-agenda"]'); await p.waitForTimeout(800);
    await p.mouse.click(w - 12, h - 12); await p.waitForTimeout(500);
    check(!(await p.$('.overlay')), `${L}: clicar fora da caixa fecha`);
    // perfil do colega
    await p.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, c.d.user.id); await p.waitForTimeout(1500);
    const kp = await caixa(p);
    check(kp && kp.w === 640 && Math.abs(kp.cx) <= 2 && await p.evaluate(() => /Carla Status Teclado/.test((document.querySelector('.overlay .sheet') || {}).innerText || '')), `${L}: perfil do colega numa caixa de 640 px no meio da tela`, JSON.stringify(kp));
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    // status com teclado
    await abrirStatus(p); await p.waitForTimeout(900);
    await tryc(L, 'status com teclado', async () => {
      const g = await p.evaluate(() => { const r = document.querySelector('#stv .stwrap').getBoundingClientRect(); return { cx: Math.round(r.left + r.width / 2 - innerWidth / 2), prop: +(r.width / r.height).toFixed(2), h: Math.round(r.height), H: innerHeight }; });
      check(Math.abs(g.cx) <= 2 && Math.abs(g.prop - 0.56) <= 0.02 && g.h < g.H, `${L}: status numa moldura em pé, no meio da tela`, JSON.stringify(g));
      check(await vis(p, '#stv .starr.prev') && await vis(p, '#stv .starr.next') && await vis(p, '#stv .kbhint'), `${L}: setas ao lado e dica "← → passa · espaço pausa"`);
      const t0 = await sttxt(p);
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400); const t1 = await sttxt(p);
      check(t0.startsWith('Primeiro status') && t1.startsWith('Segundo status'), `${L}: tecla → passa para o próximo status`, `${t0} → ${t1}`);
      await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400);
      check((await sttxt(p)) === t0, `${L}: tecla ← volta para o anterior`);
      await p.keyboard.press(' '); await p.waitForTimeout(200);
      const pausou = await p.evaluate(() => document.getElementById('stv').classList.contains('paused'));
      await p.keyboard.press(' '); await p.waitForTimeout(200);
      const voltou = await p.evaluate(() => !document.getElementById('stv').classList.contains('paused'));
      check(pausou && voltou, `${L}: espaço pausa e espaço de novo continua`);
      await p.locator('#stv .starr.next').click(); await p.waitForTimeout(400);
      check((await sttxt(p)).startsWith('Segundo status'), `${L}: a seta da tela passa o status`);
      const r = await p.evaluate(() => document.querySelector('#stv .stwrap').getBoundingClientRect().toJSON());
      await p.mouse.click(Math.round(r.left + r.width * 0.15), Math.round(r.top + r.height / 2)); await p.waitForTimeout(400);
      check((await sttxt(p)).startsWith('Primeiro status'), `${L}: clicar no lado esquerdo do status volta (antes avançava)`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(600);
      check(!(await p.$('#stv')), `${L}: Esc fecha o status`);
    });
    // campo de comentário da janela do post
    await p.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'open-comments'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, idt); await p.waitForTimeout(1500);
    const cf = await p.evaluate(() => { const i = document.querySelector('.pvwin #cin'); if (!i) return null; const cs = getComputedStyle(i), cv = document.createElement('canvas').getContext('2d'); cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const an = document.querySelector('.pvwin #canon').getBoundingClientRect(), ir = i.getBoundingClientRect(); return { texto: Math.ceil(cv.measureText(i.placeholder).width), campo: Math.floor(i.clientWidth), sobrepoe: ir.left + cv.measureText(i.placeholder).width > an.left }; });
    check(cf && cf.texto <= cf.campo && !cf.sobrepoe, `${L}: "Adicione um comentário…" aparece inteiro, sem ficar embaixo do botão "anônimo"`, JSON.stringify(cf));
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (await p.$('.overlay')) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
    await ctx.close();

    // painel do fundador largo
    const { ctx: cx2, p: pa } = await entrar(br, { viewport: { width: w, height: h } }, ed);
    await clk(pa, '[data-action="open-admin"]'); await pa.waitForTimeout(2500);
    await tryc(L, 'painel do fundador', async () => {
      const k = await caixa(pa);
      check(k && k.w === Math.min(1000, w - 64) && Math.abs(k.cx) <= 2, `${L}: painel do fundador numa caixa larga`, JSON.stringify(k));
      const nums = await pa.evaluate(() => { const t = [...document.querySelectorAll('.adm2 .agrid .astat')].map((e) => Math.round(e.getBoundingClientRect().top)); return { n: t.length, linhas: new Set(t).size }; });
      check((nums.n === 6 || nums.n === 7) && nums.linhas === 1, `${L}: os números (6, ou 7 com "Estudantes novos") numa linha só`, JSON.stringify(nums));
      check(await pa.evaluate(() => { const c = document.querySelectorAll('.adm2 .a2col > .acard'); return c.length === 2 && Math.round(c[0].getBoundingClientRect().top) === Math.round(c[1].getBoundingClientRect().top) && c[0].getBoundingClientRect().right < c[1].getBoundingClientRect().left; }), `${L}: crescimento e regiões lado a lado`);
      await clk(pa, '[data-action="adm-tab"][data-v="usr"]'); await pa.waitForTimeout(800);
      await clk(pa, '[data-action="adm-f"][data-v="all"]'); await pa.waitForTimeout(400);
      await pa.fill('#admq', 'Davi Fundador Teste'); await pa.waitForTimeout(1800);
      const tb = await pa.evaluate(() => { const hd = document.querySelector('.adm2 .authead'), r = document.querySelector('.adm2 .aurow.tbl'); return { cab: hd ? hd.innerText.replace(/\s+/g, ' ').trim() : '', cel: r ? [...r.children].map((x) => x.innerText.trim()) : [] }; });
      check(tb.cab === 'Nome CRTR Região Visto Situação' && tb.cel.includes(d.crtr) && tb.cel.includes('1ª Região'), `${L}: usuários numa tabela (Nome, CRTR, Região, Visto, Situação)`, JSON.stringify(tb));
      await clk(pa, '[data-action="adm-tab"][data-v="avi"]'); await pa.waitForTimeout(2500);
      check(await pa.evaluate(() => { const ls = new Set([...document.querySelectorAll('.adm2 .acols > .acard')].map((e) => Math.round(e.getBoundingClientRect().left))); return ls.size === 2; }), `${L}: em "Mais", os cartões ficam em duas colunas`);
    });
    await cx2.close();
  }

  // celular: janelas de baixo com a alça, status em tela cheia, painel como antes
  for (const dev of ['iPhone SE', 'iPhone 13', 'Pixel 7']) {
    const { ctx, p } = await entrar(br, devices[dev], ea);
    await clk(p, '[data-action="open-agenda"]'); await p.waitForTimeout(900);
    const k = await caixa(p);
    check(k && k.fundo === 0 && k.alca && k.canto === '0px', `${dev}: Agenda sobe de baixo, com a alça, como antes`, JSON.stringify(k));
    await p.evaluate(() => history.back()); await p.waitForTimeout(700);
    await abrirStatus(p); await p.waitForTimeout(900);
    const t0 = await sttxt(p);
    check(await vis(p, '#stv') && !(await p.$('#stv .starr, #stv .kbhint')), `${dev}: status em tela cheia, sem setas nem dica de teclado`);
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
    check((await sttxt(p)) === t0, `${dev}: teclas de seta não mudam o status no celular`);
    await ctx.close();
    const { ctx: c2, p: pa } = await entrar(br, devices[dev], ed);
    await clk(pa, '[data-action="open-admin"]'); await pa.waitForTimeout(2000);
    check(await vis(pa, '.overlay .sheet') && !(await pa.$('.adm2, .a2col, .authead, .acols')), `${dev}: painel do fundador como antes`);
    await c2.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${bad} falhas`); process.exit(bad ? 1 : 0);
})();
