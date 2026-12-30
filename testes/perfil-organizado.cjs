/* Perfil organizado no celular (inspirado no Instagram, sem mudar a identidade do perfil):
   - ☰ no canto superior direito do meu perfil abre "Configurações e atividade" (tela própria, busca e grupos);
     as Configurações saem do fim do perfil e todos os atalhos de hoje continuam lá; voltar fecha um passo;
     o que abre de dentro das Configurações volta para elas;
   - aba Salvos no perfil, só para o dono, com as mesmas linhas da tela de Salvos;
   - "Editar perfil" em grupos, com atalhos no topo; salvar continua funcionando;
   - cabeçalho sem o convite de hobbies repetido; na tela de 360 "Editar perfil" e "Compartilhar perfil"
     ocupam a largura toda sem cortar o texto;
   - computador (1280): o perfil fica como era (Configurações no fim, sem ☰).
   Os toques são de verdade (tela de toque do aparelho), não clique de mouse.
   Antes: falha (não há ☰, nem aba Salvos, nem grupos). Depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/perfil-organizado.cjs */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + String(i).slice(0, 300) : '')); };
const sqlj = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--command', q], { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `porg${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou ' + JSON.stringify(r).slice(0, 200));
    sql(`UPDATE users SET verified = 1 WHERE id = '${r.d.user.id}'`);
    return { c, pg, id: r.d.user.id };
  };
  const A = await conta('Conta Exemplo Perfil'), V = await conta('Conta Exemplo Visita');
  await api(A.pg, 'PATCH', '/api/me', { bio: 'Técnica em radiologia de exemplo', workplace: 'Local de exemplo' });
  const pv = await api(V.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post de exemplo que vai para os salvos da conta' });
  await api(A.pg, 'POST', `/api/posts/${pv.d.id}/save`);
  await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Meu post de exemplo no perfil' });

  const tela = async (P, larg) => {
    const dev = larg === 360 ? { ...devices['iPhone 13'], viewport: { width: 360, height: 780 }, screen: { width: 360, height: 780 } } : larg === 1280 ? { viewport: { width: 1280, height: 900 } } : devices['iPhone 13'];
    const cx = await br.newContext({ ...dev, serviceWorkers: 'block', reducedMotion: 'reduce' }); await cx.addCookies(await P.c.cookies());
    await cx.addInitScript(() => { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); });
    const pg = await cx.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1200);
    return { cx, pg, erros };
  };
  const toca = async (pg, sel) => { const e = await pg.$(sel); if (!e) throw new Error('não achei ' + sel); await e.scrollIntoViewIfNeeded(); const b = await e.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  const perfil = async (pg) => { await pg.evaluate(() => document.querySelector('nav.nav [data-t="perfil"]').click()); await sleep(1800); await pg.evaluate(() => scrollTo(0, 0)); await sleep(200); };

  /* ===== celular 390 ===== */
  let t = await tela(A, 390);
  await perfil(t.pg);
  const m = await t.pg.evaluate(() => {
    const b = document.querySelector('.phero .pmenu'), h = document.querySelector('.phero'), st = document.querySelector('.phero .pstats');
    if (!b) return null; const r = b.getBoundingClientRect(), rh = h.getBoundingClientRect(), rs = st ? st.getBoundingClientRect() : null;
    const toca = (a, c) => !(a.right <= c.left || a.left >= c.right || a.bottom <= c.top || a.top >= c.bottom);
    const nums = []; if (st) { const w = document.createTreeWalker(st, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width) nums.push(q); } } /* o texto de verdade (números e rótulos) */
    return { canto: rh.right - r.right <= 12 && r.top - rh.top <= 12, tam: r.width >= 40 && r.height >= 40, encosta: nums.some((x) => toca(r, x)), stats: !!rs, menu: [r.left, r.top, r.right, r.bottom].map(Math.round), perto: nums.filter((x) => toca(r, x)).map((x) => [x.left, x.top, x.right, x.bottom].map(Math.round)) };
  });
  check('☰ no canto superior direito do meu perfil (alvo de 44 px)', m && m.canto && m.tam, JSON.stringify(m));
  check('☰ não fica por cima dos contadores', m && !m.encosta, JSON.stringify(m));
  check('Configurações não ficam mais no fim do perfil (só um atalho)', await t.pg.evaluate(() => !document.querySelector('main .themerow') && !!document.querySelector('main .cfgatalho')));
  await toca(t.pg, '.phero .pmenu'); await sleep(900);
  const cf = await t.pg.evaluate(() => { const sh = document.querySelector('.sheet'); return sh ? { tit: (sh.querySelector('h2, h3, .shtitle') || {}).innerText || sh.innerText.slice(0, 40), busca: !!document.getElementById('cfgBusca'), grupos: [...sh.querySelectorAll('.cfgg')].map((x) => x.innerText), acoes: [...sh.querySelectorAll('[data-action]')].map((x) => x.dataset.action), sw: [...sh.querySelectorAll('input.sw')].length, links: [...sh.querySelectorAll('a.lrow')].length } : null; });
  check('tocar no ☰ abre "Configurações e atividade" com busca', cf && /Configurações e atividade/.test(cf.tit) && cf.busca, JSON.stringify(cf && { tit: cf.tit, busca: cf.busca }));
  check('Configurações em grupos', cf && cf.grupos.length >= 5 && cf.grupos.includes('Privacidade e segurança') && cf.grupos.includes('Conta'), JSON.stringify(cf && cf.grupos));
  const PRECISA = ['toggle-anon', 'open-fb', 'open-saved', 'open-people', 'open-followers', 'open-blocked', 'copy-link', 'show-terms', 'logout', 'ask-delete', 'open-guide', 'senha-open', 'crtrfix-open'];
  check('todos os atalhos de hoje continuam nas Configurações', cf && PRECISA.every((x) => cf.acoes.includes(x)) && cf.links >= 4, JSON.stringify(cf && PRECISA.filter((x) => !cf.acoes.includes(x))));
  /* busca */
  await toca(t.pg, '#cfgBusca'); await t.pg.keyboard.type('senha'); await sleep(300);
  const bz = await t.pg.evaluate(() => ({ vis: [...document.querySelectorAll('.cfglist .lrow')].filter((r) => r.offsetParent).map((r) => r.innerText.split('\n')[0]), g: [...document.querySelectorAll('.cfgg')].filter((x) => x.offsetParent).map((x) => x.innerText) }));
  check('busca "senha": só "Trocar senha" e o grupo dele', bz.vis.length === 1 && /Trocar senha/.test(bz.vis[0]) && bz.g.join() === 'Privacidade e segurança', JSON.stringify(bz));
  await t.pg.fill('#cfgBusca', 'SAIDA'); await sleep(200); await t.pg.fill('#cfgBusca', 'aparencia'); await sleep(300);
  check('busca sem acento e sem maiúscula acha "Aparência"', await t.pg.evaluate(() => [...document.querySelectorAll('.cfglist .lrow')].filter((r) => r.offsetParent).some((r) => /Aparência/.test(r.innerText))));
  await t.pg.fill('#cfgBusca', 'zzzz'); await sleep(300);
  check('busca sem resultado mostra "Nada encontrado."', await t.pg.evaluate(() => { const z = document.getElementById('cfgNada'); return !!z && !z.hidden && z.offsetParent !== null; }));
  /* voltar */
  await t.pg.goBack(); await sleep(800);
  check('voltar fecha as Configurações e fica no perfil', await t.pg.evaluate(() => !document.querySelector('.sheet') && !!document.querySelector('main.prof')));
  await toca(t.pg, '.phero .pmenu'); await sleep(800);
  await toca(t.pg, '.sheet [data-action="open-saved"]'); await sleep(1300);
  check('de dentro das Configurações abre "Posts salvos"', await t.pg.evaluate(() => /Posts salvos/.test((document.querySelector('.sheet') || {}).innerText || '')));
  await t.pg.goBack(); await sleep(800);
  check('voltar dos Salvos volta para as Configurações (um passo)', await t.pg.evaluate(() => !!document.getElementById('cfgBusca')));
  await t.pg.goBack(); await sleep(800);
  check('voltar de novo fecha tudo', await t.pg.evaluate(() => !document.querySelector('.sheet') && !!document.querySelector('main.prof')));
  /* deslizar para fechar */
  await toca(t.pg, '.phero .pmenu'); await sleep(800);
  const cdp = await t.cx.newCDPSession(t.pg);
  const al = await t.pg.evaluate(() => { const g = document.querySelector('.sheet .grab, .sheet .handle, .sheet .sgrab') || document.querySelector('.sheet'); const r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 12 }; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: al.x, y: al.y }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: al.x, y: al.y + i * 45 }] }); await sleep(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(900);
  check('deslizar para baixo fecha as Configurações, como as outras janelas', await t.pg.evaluate(() => !document.getElementById('cfgBusca')));
  /* aba Salvos */
  await perfil(t.pg);
  check('aba Salvos aparece no meu perfil', await t.pg.evaluate(() => !!document.querySelector('[data-action="prof-tab"][data-v="salvos"]')));
  await t.pg.evaluate(() => { const e = document.querySelector('.ptabs'); e.scrollIntoView({ block: 'center' }); }); await sleep(400);
  await toca(t.pg, '[data-action="prof-tab"][data-v="salvos"]'); await sleep(1600);
  const sv = await t.pg.evaluate(() => ({ on: (document.querySelector('[data-action="prof-tab"].on') || {}).dataset?.v, linhas: [...document.querySelectorAll('.myposts .svrow')].map((x) => x.innerText.slice(0, 80)), aviso: !!document.querySelector('.myposts .salvoinfo') }));
  check('aba Salvos mostra o post salvo, com as linhas da tela de Salvos e "Só você vê"', sv.on === 'salvos' && sv.linhas.length === 1 && /vai para os salvos/.test(sv.linhas[0]) && sv.aviso, JSON.stringify(sv));
  /* editar perfil em grupos */
  await perfil(t.pg);
  await toca(t.pg, '[data-action="edit-profile"]'); await sleep(1200);
  const ed = await t.pg.evaluate(() => ({ g: [...document.querySelectorAll('form[data-form="profile"] .edg')].map((x) => x.id), at: [...document.querySelectorAll('.edatal button')].map((x) => x.innerText), campos: ['dname', 'bio', 'workplace', 'trainings', 'experience'].every((n) => !!document.querySelector(`form[data-form="profile"] [name="${n}"]`)) }));
  check('"Editar perfil" em grupos com atalhos no topo e os mesmos campos', ed.g.filter((x) => x !== 'ed-niver').join() === 'ed-nome,ed-bio,ed-prof,ed-capa' && ed.at.length === 4 && ed.campos, JSON.stringify(ed));
  await toca(t.pg, '.edatal button[data-id="ed-prof"]'); await sleep(900);
  check('atalho "Profissional" leva ao grupo de informações profissionais', await t.pg.evaluate(() => { const g = document.getElementById('ed-prof').getBoundingClientRect(), sh = document.querySelector('.sheet').getBoundingClientRect(); return g.top >= sh.top - 2 && g.top < sh.top + 260; }));
  await t.pg.fill('form[data-form="profile"] [name="workplace"]', 'Outro local de exemplo');
  await toca(t.pg, 'form[data-form="profile"] button[type="submit"]'); await sleep(1500);
  check('salvar pelo editar em grupos grava no servidor', sqlj(`SELECT workplace FROM users WHERE id = '${A.id}'`)[0].workplace === 'Outro local de exemplo');
  check('celular 390 sem erro de JS', t.erros.length === 0, t.erros.join(' | '));
  await t.cx.close();

  /* ===== 360: botões inteiros, sem convite de hobbies repetido ===== */
  t = await tela(A, 360); await perfil(t.pg);
  const bt = await t.pg.evaluate(() => { const r = document.querySelector('.phero .prow:has(>[data-action=edit-profile])'); if (!r) return null; const bs = [...r.querySelectorAll('.btn')]; const rr = r.getBoundingClientRect(); return { n: bs.length, larg: bs.map((b) => Math.round(b.getBoundingClientRect().width)), cheio: Math.round(bs.reduce((s, b) => s + b.getBoundingClientRect().width, 0) + 8 * (bs.length - 1)) >= Math.round(rr.width) - 2, corta: bs.some((b) => b.scrollWidth > b.clientWidth + 1) }; });
  check('360: "Editar perfil" e "Compartilhar perfil" lado a lado na largura toda, sem cortar', bt && bt.n === 2 && Math.abs(bt.larg[0] - bt.larg[1]) <= 2 && bt.cheio && !bt.corta, JSON.stringify(bt));
  check('360: ☰ visível no canto', await t.pg.evaluate(() => { const b = document.querySelector('.phero .pmenu'); if (!b) return false; const r = b.getBoundingClientRect(); return r.right <= innerWidth && r.width >= 40; }));
  const hb = await t.pg.evaluate(() => ({ conv: !!document.querySelector('.phero .gconv'), passo: /Hobbies/.test((document.querySelector('.pcomp') || {}).innerText || '') }));
  check('cabeçalho sem o convite de hobbies repetido', !hb.conv, JSON.stringify(hb));
  check('360 sem erro de JS', t.erros.length === 0, t.erros.join(' | '));
  await t.cx.close();

  /* ===== perfil de outra pessoa: sem ☰ e sem Salvos ===== */
  t = await tela(V, 390);
  await t.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, A.id); await sleep(2200);
  check('perfil de outra pessoa: sem ☰ e sem aba Salvos', await t.pg.evaluate(() => !document.querySelector('.pmenu') && !document.querySelector('[data-v="salvos"]') && !!document.querySelector('.ptabs')));
  await t.cx.close();

  /* ===== computador: como era ===== */
  t = await tela(A, 1280); await perfil(t.pg);
  const dk = await t.pg.evaluate(() => ({ menu: !!document.querySelector('.pmenu'), lista: !!document.querySelector('main .themerow'), salvos: !!document.querySelector('[data-v="salvos"]'), grupos: null }));
  check('computador: perfil como era (Configurações no fim, sem ☰, sem aba Salvos)', !dk.menu && dk.lista && !dk.salvos, JSON.stringify(dk));
  await t.pg.click('[data-action="edit-profile"]'); await sleep(1000);
  check('computador: editar perfil como era (sem grupos)', await t.pg.evaluate(() => !!document.querySelector('form[data-form="profile"]') && !document.querySelector('.edg')));
  await t.cx.close();

  console.log(`\n${ok} OK, ${fail} FALHA`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
