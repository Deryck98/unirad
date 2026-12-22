/* Compartilhar posts do UniRad nos Stories e em outras redes (imagem + link /s/ID).
   Regras de privacidade conferidas NO SERVIDOR, não só na tela:
   - post público de perfil aberto: gera link público (página com prévia) e o botão "Stories e outras redes" aparece;
   - post anônimo, de perfil privado ou de quem bloqueou/foi bloqueado: nada é revelado (404), e o botão não aparece;
   - a página de um post não compartilhável não mostra nome, foto nem texto.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/compartilhar-stories.cjs */
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null, t = ''; try { t = await r.text(); d = JSON.parse(t); } catch {} return { s: r.status, d, t }; }, { m, u, b });
  const pessoa = async (nome, k) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let id = null;
    for (let i = 0; i < 5 && !id; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `${k}${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) id = (await api(pg, 'GET', '/api/me')).d.user.id; }
    return { c, pg, id, nome: `${nome} ${tag}` };
  };
  const A = await pessoa('Alice Aberta', 'aa'), P = await pessoa('Paulo Privado', 'pp'), V = await pessoa('Vera Visita', 'vv');
  const pub = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post publico para os Stories ${tag}` })).d.id;
  const anon = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Post anonimo secreto ${tag}` })).d.id;
  const priv = (await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post de perfil privado ${tag}` })).d.id;
  await api(P.pg, 'PATCH', '/api/me', { private: true });
  check('posts de teste criados', !!(pub && anon && priv));

  /* visitante sem conta */
  const fora = await br.newContext({ serviceWorkers: 'block' }); const fp = await fora.newPage(); await fp.goto(B + '/api/health');
  const g1 = await api(fp, 'GET', `/api/pub/post/${pub}`);
  check('post público: o servidor entrega o post para quem não tem conta', g1.s === 200 && g1.d && g1.d.post && g1.d.post.author === A.nome, `status ${g1.s}`);
  const h1 = await api(fp, 'GET', `/s/${pub}`);
  check('link /s/ID de post público tem prévia com o texto do post (og:description)', h1.s === 200 && /og:description" content="[^"]*Stories/.test(h1.t), `status ${h1.s}`);
  for (const [nome, id, autor, txt] of [['anônimo', anon, A.nome, 'secreto'], ['de perfil privado', priv, P.nome, 'privado']]) {
    const g = await api(fp, 'GET', `/api/pub/post/${id}`);
    check(`post ${nome}: o servidor nega (404)`, g.s === 404, `status ${g.s}`);
    const h = await api(fp, 'GET', `/s/${id}`);
    check(`post ${nome}: a página /s/ID não mostra o nome nem o texto`, !h.t.includes(autor) && !h.t.includes(txt), `status ${h.s}`);
    const f = await api(fp, 'GET', `/s/${id}/autor`);
    check(`post ${nome}: a foto do autor não sai pelo link`, f.s === 404, `status ${f.s}`);
  }
  /* bloqueio: quem bloqueou não vê pelo link */
  await api(V.pg, 'POST', `/api/users/${A.id}/block`);
  const gb = await api(V.pg, 'GET', `/api/pub/post/${pub}`);
  check('bloqueio: quem bloqueou o autor não recebe o post pelo link', gb.s === 404, `status ${gb.s}`);
  await api(V.pg, 'DELETE', `/api/users/${A.id}/block`);

  /* na tela: o botão só aparece para post público */
  await A.pg.goto(B + '/'); await sleep(4000);
  const tem = async (id) => { await A.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'share-post'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, id); await sleep(700); const r = !!(await A.pg.$('.sheet [data-action="share-out"]')); await A.pg.keyboard.press('Escape'); await sleep(500); return r; };
  check('na tela: post público tem "Stories e outras redes"', await tem(pub));
  check('na tela: post anônimo NÃO tem "Stories e outras redes"', !(await tem(anon)));
  const lista = (await api(A.pg, 'GET', '/api/posts?view=brasil')).d;
  const pp = lista && lista.posts ? lista.posts : [];
  const a1 = pp.find((x) => x.id === anon);
  check('no feed, o post anônimo vem marcado como não compartilhável', !!a1 && a1.pub === false, a1 ? `pub=${a1.pub}` : 'fora da lista');

  /* o botão a mais na fila do post não pode alargar a página nos celulares estreitos */
  const ckA = await A.c.cookies();
  for (const w of [320, 360, 390]) {
    const c = await br.newContext({ viewport: { width: w, height: 700 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await c.addCookies(ckA);
    const pg = await c.newPage(); await pg.goto(B + '/'); await sleep(3500);
    const r = await pg.evaluate((id) => { const a = document.querySelector(`article.post[data-pid="${id}"] .actions`); const vis = a ? [...a.children].filter((b) => b.offsetWidth) : []; const last = vis.length ? vis[vis.length - 1].getBoundingClientRect().right : 0; return { iw: innerWidth, n: vis.length, cabe: a ? last <= a.getBoundingClientRect().right + 1 : false }; }, pub);
    check(`${w} px: a página não fica mais larga que a tela`, r.iw === w, `largura ${r.iw}`);
    if (w >= 390) check(`${w} px: os 6 botões do post cabem na fila`, r.n === 6 && r.cabe, `${r.n} botões, cabe ${r.cabe}`);
    await c.close();
  }
  for (const x of [A, P, V]) await x.c.close(); await fora.close(); await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
