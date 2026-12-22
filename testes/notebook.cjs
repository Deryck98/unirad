// PR 1 do notebook: menu lateral, coluna central, Esc fecha janelas, foco dourado.
// No celular (abaixo de 1024 px) nada muda. Roda com o servidor local: npx wrangler dev --port 8787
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
  await p.goto(B + '/'); await p.waitForSelector('nav.nav'); await p.waitForTimeout(1200);
  for (let i = 0; i < 3; i++) { const b = await p.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await p.waitForTimeout(300); }
  await p.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); }); await p.waitForTimeout(400);
  return { ctx, p };
}
// toca no botão do menu; se não existir (versão antiga), usa o da barra de cima
const clk = (p, a) => p.evaluate((a) => { const e = [...document.querySelectorAll(`nav.nav [data-action="${a}"], .top [data-action="${a}"], [data-action="${a}"]`)][0]; if (e) e.click(); }, a);
const aberto = (p) => p.evaluate(() => !!document.querySelector('.overlay, .chatfs'));

(async () => {
  const st = Date.now(), ea = 'nba' + st + '@ex.com', eb = 'nbb' + st + '@ex.com';
  const a = await su('a', 'Ana Notebook', ea), b = await su('b', 'Bruno Notebook', eb);
  check(a.s === 201 && b.s === 201, 'contas de teste criadas');
  await call('a', 'POST', `/api/users/${b.d.user.id}/follow`); await call('b', 'POST', `/api/users/${a.d.user.id}/follow`);
  const c = await call('b', 'POST', '/api/chats', { userId: a.d.user.id });
  const br = await chromium.launch();

  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    await call('b', 'POST', `/api/chats/${c.d.id}/messages`, { text: 'Oi Ana, mensagem para o contador ' + w });
    const { ctx, p } = await entrar(br, { viewport: { width: w, height: h } }, ea);
    const L = `${w} px`;
    const menu = await p.evaluate(() => [...document.querySelectorAll('nav.nav button')].filter((e) => e.offsetParent && e.getBoundingClientRect().width > 0).map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    const quer = ['Início', 'Buscar', 'Atrasos', 'Direitos', 'Mensagens', 'Avisos', 'Perfil', 'Publicar'];
    check(quer.every((q) => menu.some((m) => m.startsWith(q))), `${L}: menu lateral com nome em cada item`, menu.join(' | '));
    const pos = await p.evaluate(() => { const n = document.querySelector('nav.nav').getBoundingClientRect(), m = document.querySelector('.col>main').getBoundingClientRect(), r = document.querySelector('.rcol'); /* com a coluna da direita (PR 2), o conjunto feed + coluna fica no meio */ const right = r ? r.getBoundingClientRect().right : m.right; return { nw: n.width, nh: n.height, mw: m.width, ml: m.left, mr: innerWidth - right, sb: n.right }; });
    check(pos.nw === 244 && pos.nh >= h - 1, `${L}: menu fixo à esquerda, de 244 px, na altura toda`, `${pos.nw}x${pos.nh}`);
    check(pos.mw <= 600 && Math.abs((pos.ml - pos.sb) - pos.mr) <= 2, `${L}: conteúdo numa coluna de até 600 px, centralizada`, `largura ${pos.mw}`);
    check(await p.evaluate(() => getComputedStyle(document.querySelector('.col>.top')).display === 'none'), `${L}: sem a barra de cima (busca, avisos, mensagens e tema estão no menu)`);
    const bd = await p.evaluate(() => { const e = document.getElementById('dmbadge2'); return e && !e.hidden ? e.textContent : ''; });
    check(bd === '1', `${L}: contador de mensagens no menu`, `mostra "${bd}"`);

    // Esc fecha e devolve o foco
    await clk(p, 'open-inbox'); await p.waitForTimeout(700);
    /* marcado = fundo destacado na tela */
    const on = await p.evaluate(() => [...document.querySelectorAll('nav.nav button')].filter((e) => e.getBoundingClientRect().width > 0 && !e.classList.contains('navplus') && getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)').map((e) => e.innerText.trim().split('\n')[0]));
    check(await aberto(p) && on.length === 1 && on[0].startsWith('Mensagens'), `${L}: Mensagens abre e só ela fica marcada no menu`, on.join(','));
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    check(!(await aberto(p)), `${L}: Esc fecha Mensagens`);
    check(await p.evaluate(() => document.activeElement && document.activeElement.matches('nav.nav [data-action="open-inbox"]')), `${L}: o foco volta ao botão Mensagens`);

    await clk(p, 'open-search'); await p.waitForTimeout(600);
    const campo = await p.$('.overlay input'); if (campo) await campo.fill('raio');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    check(await aberto(p), `${L}: digitando na busca, o 1º Esc não fecha (não perde o texto)`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    check(!(await aberto(p)), `${L}: o 2º Esc fecha a busca`);

    await clk(p, 'open-agenda'); await p.waitForTimeout(600);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    check(!(await aberto(p)), `${L}: Esc fecha a Agenda`);
    check(await p.evaluate(() => document.activeElement && document.activeElement.matches('[data-action="open-agenda"]')), `${L}: o foco volta ao botão Agenda`);

    await clk(p, 'open-inbox'); await p.waitForTimeout(700);
    await clk(p, 'chat-open'); await p.waitForTimeout(900);
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    check(await p.evaluate(() => !!document.querySelector('[data-action="chat-open"]')), `${L}: na conversa, Esc volta para a lista de conversas`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    check(!(await aberto(p)), `${L}: mais um Esc fecha Mensagens`);

    // foco do teclado dourado
    await p.click('body', { position: { x: w - 5, y: h - 5 } }).catch(() => {});
    await p.locator('nav.nav [data-t="atrasos"]').focus().catch(() => {}); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab');
    const oc = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineColor; });
    check(/solid rgb\(245, 179, 1\)/.test(oc), `${L}: foco do teclado aparece em dourado`, oc);

    await p.locator('nav.nav [data-t="perfil"]').evaluate((e) => e.click()); await p.waitForTimeout(800);
    check(await p.evaluate(() => document.querySelector('nav.nav [data-t="perfil"]').classList.contains('on')), `${L}: Perfil abre pelo menu`);
    await ctx.close();
  }

  // celular: nada do computador aparece e o Esc não faz nada (como antes)
  for (const dev of ['iPhone SE', 'iPhone 13', 'Pixel 7']) {
    const { ctx, p } = await entrar(br, devices[dev], ea);
    const r = await p.evaluate(() => ({ dk: [...document.querySelectorAll('nav.nav .dk, nav.nav .dkl')].some((e) => e.getBoundingClientRect().width > 0), top: getComputedStyle(document.querySelector('.col>.top')).display !== 'none', navb: Math.round(innerHeight - document.querySelector('nav.nav').getBoundingClientRect().bottom) }));
    check(!r.dk && r.top && r.navb <= 1, `${dev}: menu de baixo e barra de cima como antes, sem itens do computador`);
    await p.locator('[data-action="open-agenda"]').first().evaluate((e) => e.click()); await p.waitForTimeout(600);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    check(await aberto(p), `${dev}: Esc não muda nada no celular`);
    await ctx.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${bad} falhas`); process.exit(bad ? 1 : 0);
})();
