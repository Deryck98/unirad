/* Revisão etapa 2, PR 1: o feed não encolhe nem pula depois de votar, denunciar, apagar, fixar, editar e voltar ao app.
   Roda igual antes e depois da correção (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/feed-estavel.cjs */
const { chromium } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  /* cadastro de teste: o CRTR é sorteado; se já existir (409), sorteia de novo */
  const signup = async (pg, name) => {
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return r.d.user; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d)}`);
    }
    throw new Error('cadastro de teste: CRTR repetido 5 vezes');
  };
  const mkApi = async (name) => { const c = await br.newContext(); const p = await c.newPage(); await p.goto(B + '/api/health'); return { p, u: await signup(p, name) }; };

  /* celular; a Ana publica primeiro (posts dela ficam lá embaixo, na 3ª página) e três colegas publicam 51 posts por cima */
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  pg.on('dialog', (d) => d.accept());
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
  await pg.goto(B + '/api/health');
  const uA = await signup(pg, 'Ana Estavel Teste');
  const Bo = await mkApi('Bia Estavel Teste'), Ca = await mkApi('Caio Estavel Teste'), Du = await mkApi('Duda Estavel Teste');
  const post = async (p, text, extra = {}) => (await api(p, 'POST', '/api/posts', { cat: extra.poll ? 'enquete' : 'geral', scope: 'brasil', anon: false, text, ...extra })).d.id;
  const aPoll = await post(pg, `enquete da Ana ${stamp}`, { poll: ['Sim', 'Não'] });
  const aEdit = await post(pg, `post para editar ${stamp}`);
  const aPin = await post(pg, `post para fixar ${stamp}`);
  const aDel = await post(pg, `post para apagar ${stamp}`);
  const bRep = await post(Bo.p, `post para denunciar ${stamp}`);
  const bCom = await post(Bo.p, `post com comentário ${stamp}`);
  const cHide = await post(Ca.p, `post que some com 3 denúncias ${stamp}`);
  const aCid = (await api(pg, 'POST', `/api/posts/${bCom}/comments`, { text: `comentário da Ana ${stamp}`, anon: false })).d.id;
  for (let i = 0; i < 17; i++) for (const x of [Bo, Ca, Du]) await post(x.p, `post ${x.u.name} ${i} ${stamp}`);
  await api(Bo.p, 'POST', `/api/posts/${cHide}/report`); await api(Du.p, 'POST', `/api/posts/${cHide}/report`); /* já tem 2 denúncias; a da Ana é a 3ª */

  await pg.goto(B + '/'); await pg.waitForSelector('nav.nav'); await sleep(1200);
  await pg.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  await pg.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"]'); if (b) b.click(); });
  await pg.waitForSelector('main.feed article.post'); await sleep(800);
  const count = () => pg.$$eval('main.feed article.post', (a) => a.length);
  const has = (id) => pg.$(`main.feed article.post[data-pid="${id}"]`).then(Boolean);
  /* rola até carregar os posts da Ana (3ª página) */
  for (let i = 0; i < 30 && !(await has(aPoll)); i++) { await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(500); }
  check('rolou até os posts antigos (mais de 40 posts carregados)', (await has(aPoll)) && (await count()) > 40, await count());

  /* põe o post no meio da tela e devolve onde ele está */
  const center = async (id) => { for (let i = 0; i < 30 && !(await has(id)); i++) { await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(500); } await pg.evaluate((id) => document.querySelector(`main.feed article.post[data-pid="${id}"]`).scrollIntoView({ block: 'center' }), id); await sleep(400); };
  const where = (id) => pg.evaluate((id) => { const el = document.querySelector(`main.feed article.post[data-pid="${id}"]`); return { n: document.querySelectorAll('main.feed article.post').length, y: Math.round(scrollY), top: el ? Math.round(el.getBoundingClientRect().top) : null }; }, id);
  const stays = (nome, a, b, dn = 0) => {
    check(`${nome}: o feed não encolhe`, b.n === a.n + dn, `${a.n} → ${b.n}`);
    check(`${nome}: a tela não pula (o post continua no mesmo lugar)`, b.top !== null && Math.abs(b.top - a.top) <= 4, `topo ${a.top} → ${b.top}, rolagem ${a.y} → ${b.y}`);
  };
  const menu = async (id, act) => { await pg.click(`main.feed article.post[data-pid="${id}"] [data-action="menu-post"]`); await pg.waitForSelector(`[data-action="${act}"]`); await pg.click(`[data-action="${act}"]`); };

  console.log('--- 1) votar numa enquete lá embaixo');
  await center(aPoll); let a = await where(aPoll);
  await pg.click(`main.feed article.post[data-pid="${aPoll}"] [data-action="vote"][data-i="0"]`); await sleep(2500);
  stays('votar', a, await where(aPoll));
  const pv = await api(pg, 'GET', '/api/posts?one=' + aPoll);
  check('o voto foi gravado no servidor', pv.d && pv.d.posts[0].poll.voted === 0, pv.d && JSON.stringify(pv.d.posts[0].poll.voted));
  check('a enquete na tela mostra o voto', await pg.$eval(`main.feed article.post[data-pid="${aPoll}"]`, (el) => /1 voto|100\s?%/.test(el.textContent)).catch(() => false));

  console.log('--- 2) editar um post lá embaixo');
  await center(aEdit); a = await where(aEdit);
  await menu(aEdit, 'menu-edit'); await pg.waitForSelector('form[data-form="edit"] textarea');
  await pg.fill('form[data-form="edit"] textarea', `post editado ${stamp}`); await pg.click('form[data-form="edit"] [type="submit"]'); await sleep(2500);
  stays('editar post', a, await where(aEdit));
  check('o texto novo aparece no cartão', await pg.$eval(`main.feed article.post[data-pid="${aEdit}"]`, (el, s) => el.textContent.includes('post editado ' + s), stamp).catch(() => false));

  console.log('--- 3) editar meu comentário num post lá embaixo');
  await center(bCom); a = await where(bCom);
  await pg.click(`main.feed article.post[data-pid="${bCom}"] [data-action="open-comments"]`); await pg.waitForSelector(`[data-action="menu-comment"][data-id="${aCid}"]`);
  await pg.click(`[data-action="menu-comment"][data-id="${aCid}"]`); await pg.waitForSelector('[data-action="menu-edit"]'); await pg.click('[data-action="menu-edit"]');
  await pg.waitForSelector('form[data-form="edit"] textarea');
  await pg.fill('form[data-form="edit"] textarea', `comentário editado ${stamp}`); await pg.click('form[data-form="edit"] [type="submit"]'); await sleep(2500);
  await pg.evaluate(() => { const o = document.getElementById('cov'); if (o) o.click(); }); await sleep(800); /* fecha os comentários tocando fora */
  stays('editar comentário', a, await where(bCom));
  const pc = await api(pg, 'GET', '/api/posts?one=' + bCom);
  check('o comentário editado foi gravado', JSON.stringify(pc.d).includes('comentário editado ' + stamp));

  console.log('--- 4) fixar no perfil um post lá embaixo');
  await center(aPin); a = await where(aPin);
  await menu(aPin, 'menu-pin'); await sleep(2500);
  stays('fixar', a, await where(aPin));
  const pp = await api(pg, 'GET', `/api/posts?author=${uA.id}`);
  check('o post ficou fixado no perfil', pp.d && pp.d.posts[0].id === aPin && pp.d.posts[0].pinned);

  console.log('--- 5) denunciar um post lá embaixo');
  const motivo = async () => { await pg.waitForSelector('.reasonbox [data-why="Outro"]'); await pg.click('.reasonbox [data-why="Outro"]'); }; /* v330: "Qual o motivo?" no lugar da pergunta do navegador */
  await center(bRep); a = await where(bRep);
  await menu(bRep, 'menu-report'); await motivo(); await sleep(2500);
  stays('denunciar', a, await where(bRep));

  console.log('--- 5b) a 3ª denúncia esconde o post: só ele sai da tela');
  await center(cHide); const hideNext = await pg.evaluate((id) => { let n = document.querySelector(`main.feed article.post[data-pid="${id}"]`).nextElementSibling; while (n && !(n.matches && n.matches('article.post'))) n = n.nextElementSibling; return n ? n.dataset.pid : null; }, cHide);
  a = await where(hideNext);
  await menu(cHide, 'menu-report'); await motivo(); await sleep(2500);
  let h = await where(hideNext);
  check('denúncia que esconde: o post sai da tela', !(await has(cHide)));
  check('denúncia que esconde: só ele sai (o feed não encolhe)', h.n === a.n - 1, `${a.n} → ${h.n}`);
  check('denúncia que esconde: o post de baixo continua por perto (a tela não pula)', h.top !== null && Math.abs(a.top - h.top) < 700, `topo ${a.top} → ${h.top}`);

  console.log('--- 6) apagar meu post lá embaixo (o de baixo dele fica no lugar)');
  await center(aDel);
  const nextId = await pg.evaluate((id) => { const el = document.querySelector(`main.feed article.post[data-pid="${id}"]`); let n = el.nextElementSibling; while (n && !(n.matches && n.matches('article.post'))) n = n.nextElementSibling; return n ? n.dataset.pid : null; }, aDel);
  const delH = await pg.$eval(`main.feed article.post[data-pid="${aDel}"]`, (el) => el.getBoundingClientRect().height + parseFloat(getComputedStyle(el).marginBottom || 0));
  a = await where(nextId);
  await menu(aDel, 'menu-delete'); await pg.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); /* v342: a pergunta é uma janela do app */ await sleep(2500);
  const b = await where(nextId);
  check('apagar: some só o post apagado', b.n === a.n - 1 && !(await has(aDel)), `${a.n} → ${b.n}`);
  check('apagar: o post de baixo sobe só o espaço do apagado (sem pular para outro lugar)', b.top !== null && Math.abs((a.top - b.top) - delH) <= 30, `topo ${a.top} → ${b.top}, altura do apagado ${Math.round(delH)}`);

  console.log('--- 7) sair do app por mais de 2 minutos e voltar');
  await center(bCom); a = await where(bCom);
  const newer = await post(Ca.p, `post novo enquanto a Ana estava fora ${stamp}`);
  await pg.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
    const real = Date.now.bind(Date); Date.now = () => real() + 130000;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
  });
  await sleep(3000);
  stays('voltar ao app', a, await where(bCom));
  check('voltar ao app: o post novo não entra sozinho (avisa com "1 nova publicação")', !(await has(newer)) && !!(await pg.$('#freshpill')), (await pg.$('#freshpill')) ? 'aviso aparece' : 'sem aviso');

  check('sem erros na página', !errs.length, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
