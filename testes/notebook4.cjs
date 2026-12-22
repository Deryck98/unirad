// PR 4 do notebook: post aberto numa janela (foto à esquerda, comentários à direita), "comentários" abre o post,
// foto ampliada com Esc e setas (teclado e tela). No celular nada muda.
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
const vis = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }), sel);
const zsrc = (p) => p.evaluate(() => { const i = document.querySelector('.overlay.zoom img'); return i ? i.getAttribute('src') : ''; });
const tryc = async (L, nome, f) => { try { await f(); } catch (e) { check(false, `${L}: ${nome} não pôde rodar`, e.message.split('\n')[0]); } };

(async () => {
  const st = Date.now(), ea = 'n4a' + st + '@ex.com', eb = 'n4b' + st + '@ex.com';
  const a = await su('a', 'Ana Janela', ea), b = await su('b', 'Bruno Janela', eb);
  check(a.s === 201 && b.s === 201, 'contas de teste criadas');
  await call('a', 'POST', `/api/users/${b.d.user.id}/follow`); await call('b', 'POST', `/api/users/${a.d.user.id}/follow`);
  const br = await chromium.launch();
  // Bruno publica 2 posts com foto (sobe a foto pelo navegador) e 1 só com texto
  const pb = await (await br.newContext()).newPage(); await pb.goto(B + '/api/health');
  await pb.evaluate(async (e) => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'senha12345' }) }), eb);
  const foto = (w, h, cor) => pb.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); const bl = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); return (await (await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: bl })).json()).key; }, { w, h, cor });
  const k2 = await foto(800, 1000, '#0f766e'), k1 = await foto(1200, 800, '#1d4ed8');
  const p2 = await call('b', 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Segunda foto da janela ' + st, image: k2 });
  const p1 = await call('b', 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Primeira foto da janela ' + st, image: k1 });
  const pt = await call('b', 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post só com texto ' + st });
  const id1 = p1.d.post ? p1.d.post.id : p1.d.id, idt = pt.d.post ? pt.d.post.id : pt.d.id;
  check(p1.s === 201 && p2.s === 201 && pt.s === 201, 'posts de teste criados (2 com foto, 1 só texto)');
  await call('a', 'POST', `/api/posts/${id1}/comments`, { text: 'Comentário que já estava ' + st, anon: false });

  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const { ctx, p } = await entrar(br, { viewport: { width: w, height: h } }, ea);
    const L = `${w} px`;
    const card = `main .post[data-pid="${id1}"]`;
    await p.waitForSelector(card, { timeout: 8000 }).catch(() => {});
    // "comentários" abre o post numa janela
    await p.evaluate((s) => { const e = document.querySelector(s + ' [data-action="open-comments"]'); if (e) e.click(); }, card); await p.waitForTimeout(1500);
    check(await vis(p, '.overlay.pvwin .pvpage.pvpic'), `${L}: "comentários" abre o post numa janela no meio da tela`);
    const g = await p.evaluate(() => { const pg = document.querySelector('.pvwin .pvpage'), ph = document.querySelector('.pvwin .pvph img'), sd = document.querySelector('.pvwin .pvside'); if (!pg || !ph || !sd) return {}; const a = pg.getBoundingClientRect(), b = ph.getBoundingClientRect(), c = sd.getBoundingClientRect(); return { cx: Math.round(a.left + a.width / 2 - innerWidth / 2), fotoEsq: b.right <= c.left + 1, lado: Math.round(c.width), alt: Math.round(a.height), tela: innerHeight }; });
    check(g.fotoEsq && g.lado === 400 && Math.abs(g.cx) <= 2 && g.alt < g.tela, `${L}: foto à esquerda e comentários à direita (400 px)`, JSON.stringify(g));
    check(!(await vis(p, '.pvwin .pvside .pimgwrap')), `${L}: a foto não se repete na coluna dos comentários`);
    check(await p.evaluate((t) => ((document.querySelector('.pvwin .pvside') || {}).innerText || '').includes(t), 'Comentário que já estava ' + st), `${L}: os comentários aparecem ao lado da foto`);
    check(await p.evaluate(() => document.activeElement && document.activeElement.id === 'cin'), `${L}: o campo de comentário já fica pronto para escrever`);
    check(await vis(p, '.pvwin .kbhint'), `${L}: dica "Esc fecha · clique fora fecha"`);
    // comentar pela janela
    const txt = 'Comentário pela janela ' + w + ' ' + st;
    await p.fill('#cin', txt).catch(() => {}); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
    check(await p.evaluate((t) => ((document.getElementById('clist') || {}).innerText || '').includes(t), txt), `${L}: comentar pela janela funciona`);
    // Esc com texto: só sai do campo; o 2º fecha e o foco volta ao botão
    await p.fill('#cin', 'rascunho').catch(() => {}); await p.focus('#cin').catch(() => {});
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    check(await vis(p, '.pvwin'), `${L}: digitando, o 1º Esc não fecha a janela`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    check(!(await p.$('.overlay')), `${L}: o 2º Esc fecha a janela`);
    check(await p.evaluate((id) => document.activeElement && document.activeElement.matches(`[data-action="open-comments"][data-id="${id}"]`), id1), `${L}: o foco volta ao botão de comentários`);
    // clique fora fecha; clique dentro não
    await p.evaluate((s) => { const e = document.querySelector(s + ' [data-action="open-comments"]'); if (e) e.click(); }, card); await p.waitForTimeout(1500);
    await p.locator('.pvwin .pvhead b').click().catch(() => {}); await p.waitForTimeout(400);
    check(await vis(p, '.pvwin') && !(await p.$('.overlay.zoom')), `${L}: clicar dentro da janela não fecha`);
    await p.mouse.click(w - 10, h - 10); await p.waitForTimeout(600);
    check(!(await p.$('.overlay')), `${L}: clicar fora da janela fecha`);
    // foto dentro da janela amplia; Esc volta para a janela
    await p.evaluate((s) => { const e = document.querySelector(s + ' [data-action="open-comments"]'); if (e) e.click(); }, card); await p.waitForTimeout(1500);
    await tryc(L, 'ampliar pela janela', async () => {
      await p.locator('.pvwin .pvimg').click({ timeout: 3000 }); await p.waitForTimeout(700);
      check(await vis(p, '.overlay.zoom'), `${L}: clicar na foto da janela amplia a foto`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(700);
      check(await vis(p, '.pvwin'), `${L}: Esc na foto ampliada volta para a janela do post`);
    });
    await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    // post só com texto: janela estreita, sem a área da foto
    await p.evaluate((id) => { const e = document.querySelector(`main .post[data-pid="${id}"] [data-action="open-comments"]`); if (e) e.click(); }, idt); await p.waitForTimeout(1500);
    const gt = await p.evaluate(() => { const pg = document.querySelector('.pvwin .pvpage'); return pg ? { w: Math.round(pg.getBoundingClientRect().width), foto: !!document.querySelector('.pvwin .pvph') } : {}; });
    check(gt.w === 600 && gt.foto === false, `${L}: post sem foto abre numa janela de 600 px, sem área de foto`, JSON.stringify(gt));
    await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    // foto do feed: setas
    await tryc(L, 'setas da foto', async () => {
      await p.locator(`${card} .pimgwrap`).click({ timeout: 3000 }); await p.waitForTimeout(900);
      const s0 = await zsrc(p);
      check(await vis(p, '.overlay.zoom .kbhint') && await vis(p, '.overlay.zoom .zarr.next') && !(await vis(p, '.overlay.zoom .zarr.prev')), `${L}: foto ampliada com dica de teclado e seta para a próxima`);
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400);
      const s1 = await zsrc(p);
      check(s1 && s1 !== s0 && s1.includes(k2.split('.')[0]), `${L}: tecla → mostra a próxima foto do feed`);
      check(await vis(p, '.overlay.zoom .zarr.prev'), `${L}: aparece a seta para voltar`);
      await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400);
      check(await zsrc(p) === s0, `${L}: tecla ← volta para a foto anterior`);
      await p.locator('.overlay.zoom .zarr.next').click(); await p.waitForTimeout(400);
      check(await zsrc(p) === s1 && await vis(p, '.overlay.zoom'), `${L}: a seta da tela também passa a foto (sem fechar)`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(600);
      check(!(await p.$('.overlay')), `${L}: Esc fecha a foto ampliada`);
    });
    await ctx.close();
  }

  // celular: comentários na folha de baixo, foto ampliada sem setas, como antes
  for (const dev of ['iPhone SE', 'iPhone 13', 'Pixel 7']) {
    const { ctx, p } = await entrar(br, devices[dev], ea);
    const card = `main .post[data-pid="${id1}"]`;
    await p.evaluate((s) => { const e = document.querySelector(s + ' [data-action="open-comments"]'); if (e) e.click(); }, card); await p.waitForTimeout(1200);
    check(await vis(p, '.csheet') && !(await p.$('.pvwin')), `${dev}: "comentários" abre a folha de comentários, como antes`);
    await p.evaluate(() => history.back()); await p.waitForTimeout(800);
    await p.evaluate((s) => { const e = document.querySelector(s + ' .pimgwrap'); if (e) e.click(); }, card); await p.waitForTimeout(900);
    const s0 = await zsrc(p);
    check(await vis(p, '.overlay.zoom') && !(await p.$('.zarr, .kbhint, .zwide')), `${dev}: foto ampliada como antes (sem setas nem dica de teclado)`);
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400);
    check(await zsrc(p) === s0, `${dev}: teclas de seta não mudam nada no celular`);
    await ctx.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${bad} falhas`); process.exit(bad ? 1 : 0);
})();
