// PR 3 do notebook: mensagens em duas colunas (lista à esquerda, conversa à direita), Enter envia,
// "Responder" e "⋯" ao passar o mouse, botão direito abre o menu. No celular nada muda.
// Roda com o servidor local: npx wrangler dev --port 8787
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, bad = 0;
const check = (c, nome, extra = '') => { c ? ok++ : bad++; console.log(`${c ? 'OK   ' : 'FALHA'} ${nome}${extra ? '  — ' + extra : ''}`); };
const crtr = () => String(100000 + Math.floor(Math.random() * 800000)) + 'T';
const jar = {};
async function call(who, m, u, b) { const r = await fetch(B + u, { method: m, headers: { 'content-type': 'application/json', origin: B, cookie: jar[who] || '' }, body: b ? JSON.stringify(b) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) jar[who] = sc.split(';')[0]; return { s: r.status, d: await r.json().catch(() => null) }; }
async function su(who, name, email) { for (let i = 0; i < 5; i++) { const r = await call(who, 'POST', '/api/signup', { idade: true, name, email, crtr: crtr(), role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, terms: true, fill: 9000 }); if (r.s !== 409) return r; } }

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
const n = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getBoundingClientRect().width > 0).length, sel);

(async () => {
  const st = Date.now(), ea = 'n3a' + st + '@ex.com';
  const a = await su('a', 'Ana Duas Colunas', ea), b = await su('b', 'Bruno Duas Colunas', 'n3b' + st + '@ex.com'), c = await su('c', 'Carla Duas Colunas', 'n3c' + st + '@ex.com');
  check(a.s === 201 && b.s === 201 && c.s === 201, 'contas de teste criadas');
  for (const w of ['b', 'c']) { await call('a', 'POST', `/api/users/${(w === 'b' ? b : c).d.user.id}/follow`); await call(w, 'POST', `/api/users/${a.d.user.id}/follow`); }
  const cb = await call('b', 'POST', '/api/chats', { userId: a.d.user.id }); await call('b', 'POST', `/api/chats/${cb.d.id}/messages`, { text: 'Oi Ana, aqui é o Bruno' });
  const cc = await call('c', 'POST', '/api/chats', { userId: a.d.user.id }); await call('c', 'POST', `/api/chats/${cc.d.id}/messages`, { text: 'Oi Ana, aqui é a Carla' });
  const br = await chromium.launch();

  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const { ctx, p } = await entrar(br, { viewport: { width: w, height: h } }, ea);
    const L = `${w} px`;
    await clk(p, 'nav.nav [data-action="open-inbox"]'); await p.waitForTimeout(900);
    check(await n(p, '.chat2 > .chatfs') === 2, `${L}: Mensagens abre em duas colunas`);
    check(await vis(p, '.chempty'), `${L}: sem conversa escolhida, a direita convida a escolher uma`);
    const g = await p.evaluate(() => { const l = document.querySelector('.chat2 > .chatfs:first-child'), r = document.querySelector('.chat2 > .chatfs:nth-child(2)'), nv = document.querySelector('nav.nav').getBoundingClientRect(); if (!l || !r) return {}; const a = l.getBoundingClientRect(), b = r.getBoundingClientRect(); return { lw: a.width, rw: b.width, esq: a.left - nv.right, dir: innerWidth - b.right }; });
    check(g.lw === 340 && g.rw > 400 && g.rw <= 620 && Math.abs(g.esq - g.dir) <= 2, `${L}: lista de 340 px e conversa ao lado, no meio da tela`, JSON.stringify(g));
    // abre a conversa com Bruno
    await clk(p, `.chrow[data-id="${cb.d.id}"]`); await p.waitForTimeout(1200);
    check(await vis(p, '.chat2 .chrow') && await vis(p, '#chmsgs'), `${L}: a conversa abre à direita e a lista continua à esquerda`);
    check(await p.evaluate((id) => !!document.querySelector(`.chrow.cur[data-id="${id}"]`), cb.d.id), `${L}: a conversa aberta fica marcada na lista`);
    check(await p.evaluate(() => /Bruno Duas Colunas/.test(((document.querySelector('.chat .chh') || {}).innerText || ''))), `${L}: cabeçalho com o nome da pessoa`);
    check(await vis(p, '.chat .chvp'), `${L}: botão "Ver perfil" no cabeçalho`);
    // troca para Carla sem empilhar
    await clk(p, `.chrow[data-id="${cc.d.id}"]`); await p.waitForTimeout(1200);
    check(await p.evaluate(() => /Carla Duas Colunas/.test(((document.querySelector('.chat .chh') || {}).innerText || ''))), `${L}: clicar em outra conversa troca a da direita`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    check(await vis(p, '.chempty') && await vis(p, '.chat2 .chrow'), `${L}: Esc fecha a conversa e volta à lista (não volta para a anterior)`);
    await clk(p, `.chrow[data-id="${cb.d.id}"]`); await p.waitForTimeout(1200);
    // Enter envia; Shift+Enter quebra linha
    const txt = 'Enviado com Enter ' + w + ' ' + st;
    await p.click('#chin', { timeout: 3000 }).catch(() => {}); await p.keyboard.type('linha 1'); await p.keyboard.press('Shift+Enter'); await p.keyboard.type('linha 2');
    check(await p.evaluate(() => (document.getElementById('chin') || {}).value === 'linha 1\nlinha 2'), `${L}: Shift+Enter quebra a linha sem enviar`);
    await p.fill('#chin', txt, { timeout: 3000 }).catch(() => {}); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
    check(await p.evaluate((t) => ((document.getElementById('chmsgs') || {}).innerText || '').includes(t) && (document.getElementById('chin') || {}).value === '', txt), `${L}: Enter envia a mensagem`);
    await p.waitForFunction((t) => (document.getElementById('chlist') || {}).innerText.includes(t), txt, { timeout: 15000 }).catch(() => {});
    check(await p.evaluate((t) => ((document.getElementById('chlist') || {}).innerText || '').includes(t), txt), `${L}: a lista à esquerda mostra a última mensagem`);
    // passar o mouse: Responder e ⋯
    try {
    const bub = p.locator('.chmsgs .bub.ot[data-action=chat-bub]').first();
    await bub.hover(); await p.waitForTimeout(300);
    check(await vis(p, '.bubtools [data-bt="reply"]') && await vis(p, '.bubtools [data-bt="menu"]'), `${L}: passar o mouse na mensagem mostra "Responder" e "⋯"`);
    const bb = await bub.boundingBox(), tb = await p.locator('.bubtools').boundingBox();
    await p.mouse.move(bb.x + bb.width - 2, bb.y + bb.height / 2); await p.mouse.move(tb.x + 10, tb.y + tb.height / 2, { steps: 6 });
    await p.locator('.bubtools [data-bt="reply"]').click(); await p.waitForTimeout(400);
    check(await p.evaluate(() => /Respondendo a/.test((document.querySelector('.chedit') || {}).innerText || '')), `${L}: "Responder" prepara a resposta àquela mensagem`);
    await clk(p, '[data-action="chat-reply-cancel"]'); await p.waitForTimeout(300);
    await bub.hover(); await p.waitForTimeout(300);
    const tb2 = await p.locator('.bubtools').boundingBox(); await p.mouse.move(tb2.x + tb2.width - 12, tb2.y + tb2.height / 2, { steps: 6 });
    await p.locator('.bubtools [data-bt="menu"]').click(); await p.waitForTimeout(500);
    check(await p.evaluate(() => /Responder|Copiar/.test((document.querySelector('.overlay .sheet') || {}).innerText || '')), `${L}: "⋯" abre o menu da mensagem`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    check(await vis(p, '#chmsgs') && !(await p.$('.overlay .sheet')), `${L}: Esc fecha o menu e a conversa continua aberta`);
    // botão direito
    await bub.click({ button: 'right' }); await p.waitForTimeout(500);
    check(await p.evaluate(() => /Copiar/.test((document.querySelector('.overlay .sheet') || {}).innerText || '')), `${L}: botão direito na mensagem abre o menu`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.locator(`.chrow[data-id="${cc.d.id}"]`).click({ button: 'right' }); await p.waitForTimeout(500);
    check(await p.evaluate(() => /Silenciar|Reativar/.test((document.querySelector('.overlay .sheet') || {}).innerText || '')) && await vis(p, '.chat2 .chrow'), `${L}: botão direito numa conversa da lista abre excluir/silenciar`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    } catch (e) { check(false, `${L}: parte do mouse e do botão direito não pôde rodar`, e.message.split('\n')[0]); }
    await clk(p, '.chat .chvp'); await p.waitForTimeout(1200);
    check(await p.evaluate(() => /Bruno Duas Colunas/.test((document.querySelector('.overlay') || {}).innerText || '')), `${L}: "Ver perfil" abre o perfil da pessoa`);
    await ctx.close();
  }

  // celular: lista e conversa continuam em telas separadas, sem os recursos de mouse
  for (const dev of ['iPhone SE', 'iPhone 13', 'Pixel 7']) {
    const { ctx, p } = await entrar(br, devices[dev], ea);
    await clk(p, '.top [data-action="open-inbox"]'); await p.waitForTimeout(900);
    check(!(await p.$('.chat2')) && await n(p, '.chatfs') === 1 && await p.evaluate(() => /Segure uma conversa/.test(((document.querySelector('.chhint') || {}).innerText || ''))), `${dev}: Mensagens como antes (só a lista, mesma dica)`);
    await clk(p, `.chrow[data-id="${cb.d.id}"]`); await p.waitForTimeout(1200);
    check(await n(p, '.chatfs') === 1 && !(await vis(p, '.chrow')) && !(await p.$('.chvp')), `${dev}: a conversa abre sozinha na tela, como antes`);
    check(await p.evaluate(() => (document.getElementById('chin') || {}).placeholder === 'Escreva uma mensagem...' || !/Enter envia/.test((document.getElementById('chin') || {}).placeholder)), `${dev}: campo de mensagem sem a dica de teclado`);
    await ctx.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${bad} falhas`); process.exit(bad ? 1 : 0);
})();
