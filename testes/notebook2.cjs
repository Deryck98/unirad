// PR 2 do notebook: coluna da direita (1280 px ou mais) e setas nos carrosséis (1024 px ou mais).
// No celular nada disso existe e não há pedidos a mais ao servidor. Roda com: npx wrangler dev --port 8787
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
  const reqs = []; p.on('request', (r) => reqs.push(r.url()));
  await p.goto(B + '/api/health');
  await p.evaluate(async (e) => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'senha12345' }) }), email);
  await p.goto(B + '/'); await p.waitForSelector('nav.nav'); await p.waitForTimeout(2000);
  for (let i = 0; i < 3; i++) { const b = await p.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await p.waitForTimeout(300); }
  await p.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); }); await p.waitForTimeout(600);
  return { ctx, p, reqs };
}
const clk = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); }, sel);
const vis = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden'), sel);

(async () => {
  const st = Date.now(), ea = 'n2a' + st + '@ex.com';
  const a = await su('a', 'Ana Coluna', ea), b = await su('b', 'Bruno Coluna', 'n2b' + st + '@ex.com');
  check(a.s === 201 && b.s === 201, 'contas de teste criadas');
  await call('b', 'POST', `/api/users/${a.d.user.id}/follow`); // gera um aviso para a Ana
  const d = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
  const ev = await call('b', 'POST', '/api/events', { title: 'Curso coluna ' + st, kind: 'Curso', date: d, time: '09:00', place: 'Brasília', scope: 'regiao' });
  check(ev.s === 201, 'evento de teste criado');
  const br = await chromium.launch();

  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const cw = 'c' + w; await su(cw, 'Carla Coluna', 'n2c' + w + st + '@ex.com'); await call(cw, 'POST', `/api/users/${a.d.user.id}/follow`); // aviso novo, não lido
    const { ctx, p } = await entrar(br, { viewport: { width: w, height: h } }, ea);
    const L = `${w} px`;
    check(await vis(p, '.rcol'), `${L}: coluna da direita aparece`);
    const t = await p.evaluate(() => [...document.querySelectorAll('.rcol h3')].map((x) => x.textContent));
    check(['Colegas que você pode conhecer', 'Avisos', 'Agenda'].every((x) => t.includes(x)), `${L}: colegas, avisos e agenda`, t.join(' | '));
    const pos = await p.evaluate(() => { const m = document.querySelector('.col>main').getBoundingClientRect(), rr = document.querySelector('.rcol'); if (!rr) return { mw: m.width }; const r = rr.getBoundingClientRect(); return { mw: m.width, rw: r.width, gap: r.left - m.right, top: Math.round(r.top) }; });
    check(pos.mw === 600 && pos.rw === 300 && pos.gap >= 20, `${L}: feed de 600 px e coluna de 300 px lado a lado`, JSON.stringify(pos));
    check(!(await vis(p, 'main.feed .sgbar')), `${L}: os colegas sugeridos saem do meio do feed`);
    check(await p.evaluate(() => /Bruno Coluna/.test((document.querySelector('.rcol') || { innerText: '' }).innerText)), `${L}: o aviso recente aparece (Bruno seguiu)`);
    const prox = await p.evaluate(async () => ((await (await fetch('/api/events?scope=regiao')).json()).events || [])[0]);
    check(!!prox && await p.evaluate((t) => (document.querySelector('.rcol') || { innerText: '' }).innerText.includes(t), prox.title), `${L}: o próximo evento da região aparece na agenda`, prox ? prox.title : 'sem eventos');
    check(await p.evaluate(() => { const e = document.getElementById('bbadge2'); return !!e && !e.hidden; }), `${L}: ver os avisos na coluna não marca como lidos (contador continua)`);
    // rolar a página: a coluna fica parada
    await p.mouse.wheel(0, 1500); await p.waitForTimeout(500);
    check(await p.evaluate(() => !!document.querySelector('.rcol') && Math.round(document.querySelector('.rcol').getBoundingClientRect().top) === 0), `${L}: rolando o feed, a coluna da direita fica fixa`);
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
    // seguir pela coluna
    const nome = await p.evaluate(() => { const r = document.querySelector('.rcol .rcf'); return r ? r.dataset.id : ''; });
    if (nome && await p.$('.rcol .rcf')) {
      await clk(p, '.rcol .rcf'); await p.waitForTimeout(900);
      check(await p.evaluate((n) => !document.querySelector(`.rcol .rcf[data-id="${n}"]`), nome), `${L}: Seguir na coluna funciona e tira a pessoa da lista`, nome);
    } else check(false, `${L}: havia colega sugerido para seguir`);
    await clk(p, '.rcol .rcmore[data-action="open-notifs"]'); await p.waitForTimeout(700);
    check(await p.evaluate(() => !!document.querySelector('.overlay [aria-label="Avisos"]')), `${L}: "Ver todos" dos avisos abre as notificações`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await clk(p, '.rcol .rcmore[data-action="open-agenda"]'); await p.waitForTimeout(700);
    check(await p.evaluate(() => /Agenda/.test((document.querySelector('.overlay') || {}).innerText || '')), `${L}: "Ver agenda" abre a agenda`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    // outras abas: sem coluna, conteúdo centralizado
    await clk(p, 'nav.nav [data-t="atrasos"]'); await p.waitForTimeout(800);
    const c = await p.evaluate(() => { const n = document.querySelector('nav.nav').getBoundingClientRect(), m = document.querySelector('.col>main').getBoundingClientRect(); return { rc: !!document.querySelector('.rcol'), l: m.left - n.right, r: innerWidth - m.right }; });
    check(!c.rc && Math.abs(c.l - c.r) <= 2, `${L}: em Atrasos não há coluna e o conteúdo fica no meio`, JSON.stringify(c));
    // setas no carrossel de status
    await clk(p, 'nav.nav [data-t="inicio"]'); await p.waitForTimeout(1200);
    const sb = await p.evaluate(() => { const s = document.querySelector('.stbar'); return s ? { over: s.scrollWidth > s.clientWidth } : null; });
    if (sb && sb.over) {
      check(await vis(p, '.scrst .carr.next') && !(await vis(p, '.scrst .carr.prev')), `${L}: status com seta para a direita (sem seta para a esquerda no começo)`);
      await clk(p, '.scrst .carr.next'); await p.waitForTimeout(700);
      check(await p.evaluate(() => (document.querySelector('.stbar') || {}).scrollLeft > 50) && await vis(p, '.scrst .carr.prev'), `${L}: a seta passa os status e aparece a seta de voltar`);
    } else check(true, `${L}: status cabem na tela (sem setas)`);
    await ctx.close();
  }

  // entre 1024 e 1279 px: sem coluna; colegas no feed com setas
  {
    const { ctx, p } = await entrar(br, { viewport: { width: 1180, height: 800 } }, ea);
    check(!(await p.$('.rcol')), '1180 px: sem a coluna da direita');
    check(await vis(p, 'main.feed .sgbar'), '1180 px: colegas sugeridos continuam no feed');
    check(await vis(p, '.scrsg .carr.next'), '1180 px: carrossel de colegas com seta');
    await clk(p, '.scrsg .carr.next'); await p.waitForTimeout(700);
    check(await p.evaluate(() => (document.querySelector('.sgrow') || {}).scrollLeft > 50), '1180 px: a seta passa os colegas');
    await ctx.close();
  }

  // celular: nada disso existe e não há pedidos a mais
  for (const dev of ['iPhone SE', 'iPhone 13', 'Pixel 7']) {
    const { ctx, p, reqs } = await entrar(br, devices[dev], ea);
    const r = await p.evaluate(() => ({ rc: !!document.querySelector('.rcol'), sw: !!document.querySelector('.scrw, .carr'), sg: !!document.querySelector('main.feed .sgbar') }));
    check(!r.rc && !r.sw, `${dev}: sem coluna da direita e sem setas`);
    check(r.sg, `${dev}: colegas sugeridos continuam no feed`);
    const extra = reqs.filter((u) => /\/api\/events/.test(u) || (/\/api\/notifications(\?|$)/.test(u) && !/count=1/.test(u)));
    check(extra.length === 0, `${dev}: nenhum pedido a mais ao servidor (avisos e agenda só no computador)`, extra.join(' '));
    await ctx.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${bad} falhas`); process.exit(bad ? 1 : 0);
})();
