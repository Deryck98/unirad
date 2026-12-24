/* Etiqueta "Cursos" no post e tela "Planos UniRad".
   - Servidor: post (agora ou agendado) com a etiqueta Cursos é recusado para quem não é do Painel; repost de post antigo
     de Cursos também (desfazer o repost continua valendo). O fundador/Painel publica normalmente.
   - Compositor: ao escolher "Curso", aparece "Para divulgar curso, cadastre na aba Cursos" + "Ir para Cursos", e Publicar
     fica desligado.
   - Planos UniRad: um cartão por plano. Básico com o botão de sempre; Plus "Em breve", SEM botão de assinar.
     Quem tem o Básico vê "Seu plano".
   Antes: falha (o servidor aceita o post de Cursos; a tela mostra só o Básico). Depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/cursos-post-e-planos.cjs. Só contas de exemplo. */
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
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* ok */ } return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `cpp${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou ' + JSON.stringify(r).slice(0, 200));
    return { c, pg, id: r.d.user.id };
  };
  const M = await conta('Conta Exemplo Um'), P = await conta('Conta Exemplo Dois'), ADM = await conta('Conta Exemplo Painel');
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${M.id}','${P.id}','${ADM.id}')`);
  sql(`UPDATE users SET selo_plano = 'basico', selo_ate = ${stamp + 20 * 86400000} WHERE id = '${P.id}'`);
  const contaPosts = (uid) => sqlj(`SELECT COUNT(*) AS n FROM posts WHERE user_id = '${uid}' AND cat = 'cursos'`)[0].n;

  /* ===== servidor: a etiqueta Cursos ===== */
  const p1 = await api(M.pg, 'POST', '/api/posts', { cat: 'cursos', scope: 'brasil', anon: false, text: 'Curso de exemplo com inscrição aberta' });
  check('post com a etiqueta Cursos é recusado, com mensagem clara', p1.s === 400 && /cadastre na aba Cursos/.test((p1.d || {}).error || ''), JSON.stringify(p1));
  check('nada foi gravado', contaPosts(M.id) === 0);
  const p1b = await api(M.pg, 'POST', '/api/posts', { cat: 'cursos', scope: 'regiao', anon: true, text: 'Curso de exemplo anônimo' });
  check('anônimo e só na região também é recusado', p1b.s === 400 && contaPosts(M.id) === 0, JSON.stringify(p1b));
  const p2 = await api(M.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post comum continua normal' });
  check('post comum continua normal', p2.s === 201, JSON.stringify(p2));
  const ag = await api(P.pg, 'POST', '/api/agendados', { cat: 'cursos', scope: 'brasil', anon: false, text: 'Curso agendado de exemplo', quando: Date.now() + 3600e3 });
  check('post agendado com a etiqueta Cursos também é recusado', ag.s === 400 && /cadastre na aba Cursos/.test((ag.d || {}).error || ''), JSON.stringify(ag));
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${ADM.id}'`);
  try {
    const pa = await api(ADM.pg, 'POST', '/api/posts', { cat: 'cursos', scope: 'brasil', anon: false, text: 'Curso indicado pela equipe (exemplo)' });
    check('fundador/Painel continua podendo usar a etiqueta Cursos', pa.s === 201, JSON.stringify(pa));
  } finally { sql(`UPDATE users SET is_admin = 0 WHERE id = '${ADM.id}'`); }
  /* repost de um post antigo de Cursos (criado direto no banco, como os que já existem) */
  const old = require('crypto').randomUUID();
  sql(`INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, created_at) VALUES ('${old}', '${ADM.id}', 'cursos', 'brasil', 7, 0, 'Conta Exemplo Painel', 'Post antigo de curso (exemplo)', ${stamp - 86400000})`);
  const rp = await api(M.pg, 'POST', `/api/posts/${old}/repost`);
  check('repost de post antigo de Cursos é recusado', rp.s === 400 && sqlj(`SELECT COUNT(*) AS n FROM reposts WHERE post_id = '${old}'`)[0].n === 0, JSON.stringify(rp));
  sql(`INSERT INTO reposts (post_id, user_id, created_at) VALUES ('${old}', '${P.id}', ${stamp})`);
  const un = await api(P.pg, 'POST', `/api/posts/${old}/repost`);
  check('quem já tinha repostado consegue desfazer', un.s === 200 && sqlj(`SELECT COUNT(*) AS n FROM reposts WHERE post_id = '${old}'`)[0].n === 0, JSON.stringify(un));
  check('o post antigo continua no banco, sem mudança', sqlj(`SELECT cat FROM posts WHERE id = '${old}'`)[0].cat === 'cursos');

  /* ===== servidor: vitrine dos planos ===== */
  const vc = await api(M.pg, 'GET', '/api/selo/compra');
  const vit = (vc.d && vc.d.vitrine) || [], vb = vit.find((x) => x.k === 'basico'), vp = vit.find((x) => x.k === 'plus');
  check('tela de planos recebe os dois planos: Básico aberto e Plus fechado', vb && vb.aberto === true && vb.centavos === 990 && vp && vp.aberto === false && vp.centavos === 1990, JSON.stringify(vit));
  check('Plus continua fora da lista de compra', !(vc.d.planos || {}).plus, JSON.stringify(vc.d.planos));

  /* ===== telas (iPhone 13) ===== */
  const tela = async (Pc, tema = 'claro') => {
    const cx = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await cx.addCookies(await Pc.c.cookies());
    await cx.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch { /* ok */ } }, tema);
    const pg = await cx.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1500);
    return { cx, pg, erros };
  };
  let t = await tela(M);
  /* compositor */
  await t.pg.click('[data-action="new-post"]'); await sleep(900);
  check('compositor: o aviso começa escondido', await t.pg.evaluate(() => document.getElementById('cuAviso').hidden && !document.getElementById('postGo').disabled));
  await t.pg.click('form[data-form="post"] .chip2[data-v="cursos"]'); await sleep(400);
  const cv = await t.pg.evaluate(() => ({ av: !document.getElementById('cuAviso').hidden, txt: document.getElementById('cuAviso').innerText, go: document.getElementById('postGo').disabled }));
  check('ao escolher "Curso": aviso "Para divulgar curso, cadastre na aba Cursos" e Publicar desligado', cv.av && /Para divulgar curso, cadastre na aba Cursos/.test(cv.txt) && /Ir para Cursos/.test(cv.txt) && cv.go, JSON.stringify(cv));
  await t.pg.click('form[data-form="post"] .chip2[data-v="geral"]'); await sleep(300);
  check('voltando para "Geral": o aviso some e Publicar volta', await t.pg.evaluate(() => document.getElementById('cuAviso').hidden && !document.getElementById('postGo').disabled));
  await t.pg.click('form[data-form="post"] .chip2[data-v="cursos"]'); await sleep(300);
  await t.pg.click('[data-action="post-ir-cursos"]'); await sleep(1500);
  check('"Ir para Cursos" abre a aba Cursos', await t.pg.evaluate(() => /Cursos/.test((document.querySelector('.sheet h3, .sheet h2') || {}).innerText || '') && !document.querySelector('form[data-form="post"]')), await t.pg.evaluate(() => ((document.querySelector('.sheet') || {}).innerText || '').slice(0, 80)));
  await t.pg.goBack(); await sleep(700);
  check('voltar fecha a aba Cursos', await t.pg.evaluate(() => !document.querySelector('.sheet')));
  /* Planos UniRad pelo selo pontilhado */
  await t.pg.evaluate(() => document.querySelector('nav.nav [data-t="perfil"]').click()); await sleep(1500);
  await t.pg.click('h2.pname .sghost'); await sleep(1500);
  const pl = await t.pg.evaluate(() => { const cs = [...document.querySelectorAll('.sheet .pgcard')]; return { tit: (document.querySelector('.sheet h3') || {}).innerText, n: cs.length, cards: cs.map((c) => ({ t: c.querySelector('.pgchead b').innerText, tag: (c.querySelector('.pgtag') || {}).innerText || '', preco: c.querySelector('.pgpreco').innerText, bts: [...c.querySelectorAll('button')].map((b) => b.innerText), ben: c.querySelectorAll('.pgben li').length })) }; });
  const cb = pl.cards.find((c) => /Básico/.test(c.t)), cp = pl.cards.find((c) => /Plus/.test(c.t));
  check('selo pontilhado abre "Planos UniRad" com os dois cartões', pl.tit === 'Planos UniRad' && pl.n === 2 && cb && cp, JSON.stringify(pl));
  check('Básico: R$ 9,90, benefícios e o botão de sempre', cb && /9,90/.test(cb.preco) && cb.ben >= 5 && cb.bts.length >= 1, JSON.stringify(cb));
  check('Plus: R$ 19,90, benefícios e a etiqueta "Em breve"', cp && /19,90/.test(cp.preco) && cp.ben >= 3 && cp.tag === 'Em breve', JSON.stringify(cp));
  check('Plus: SEM botão de assinar (nenhum botão no cartão)', cp && cp.bts.length === 0, JSON.stringify(cp));
  check('nenhum caminho de compra do Plus na tela', await t.pg.evaluate(() => !document.querySelector('.sheet [data-action="pg-plus"]')));
  await t.pg.goBack(); await sleep(700);
  /* o mesmo pelo botão "Planos UniRad" do perfil */
  await t.pg.click('.gselo.pgent[data-action="pg-basico"]'); await sleep(1500);
  check('botão "Planos UniRad" do perfil abre a mesma tela', await t.pg.evaluate(() => (document.querySelector('.sheet h3') || {}).innerText === 'Planos UniRad' && document.querySelectorAll('.sheet .pgcard').length === 2));
  check('sem erro de JS', t.erros.length === 0, t.erros.join(' | '));
  await t.cx.close();
  /* quem já tem o Básico */
  t = await tela(P, 'escuro');
  await t.pg.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'pg-basico'; document.body.appendChild(b); b.click(); b.remove(); }); await sleep(1600);
  const pp = await t.pg.evaluate(() => [...document.querySelectorAll('.sheet .pgcard')].map((c) => ({ t: c.querySelector('.pgchead b').innerText, tag: (c.querySelector('.pgtag') || {}).innerText || '', bts: c.querySelectorAll('button').length })));
  check('com o Básico: cartão do Básico mostra "Seu plano"; o Plus segue "Em breve", sem botão', pp.length === 2 && pp[0].tag === 'Seu plano' && pp[1].tag === 'Em breve' && pp[1].bts === 0, JSON.stringify(pp));
  await t.cx.close();

  console.log(`\n${ok} OK, ${fail} FALHA`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
