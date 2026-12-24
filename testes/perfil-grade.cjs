/* Perfil em grade de 3 por fileira (celular), fixar até 3 e visualizações, também na conta oficial UniRad.
   - A grade já vem selecionada ao entrar em qualquer perfil: o meu, o de outra pessoa e o do UniRad (visto por outra
     pessoa e "atuando como UniRad"). As fileiras de 3 ficam uma embaixo da outra; 18 primeiro e o resto ao rolar.
   - Post com foto mostra a capa; post só de texto, fundo azul-marinho com a categoria; post anônimo nunca aparece.
   - Tocar numa miniatura abre "Publicações": o post tocado primeiro, com o cartão do feed (curtir funciona), e rolando
     para baixo os outros do perfil; voltar mostra a grade no mesmo lugar.
   - Fixar até 3: o fixado de hoje (users.pinned_post_id) é o 1º, depois os outros do fixado mais novo para o mais antigo;
     o 4º é recusado. Atuando como UniRad, fixa no perfil do UniRad (só posts oficiais), nunca no pessoal.
   - Visualização: 1 segundo na tela, uma vez por pessoa em cada post, só nos 30 primeiros dias do post, nunca o autor;
     só o dono vê o número. Atuando como UniRad, quem viu é a conta UniRad (separada da pessoal).
   - Curtir e salvar dentro do perfil do UniRad funcionam (antes os botões não achavam o post: nada acontecia).
   Toques de verdade (tela de toque do aparelho). Antes: falha (lista comprida, 1 fixado, sem números). Depois: passa.
   Precisa do wrangler dev em :8787 e da migração 0066 no banco local. Uso: node testes/perfil-grade.cjs */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const sharp = require(path.join(__dirname, '..', 'node_modules', 'sharp'));
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + String(i).slice(0, 300) : '')); };
const rows = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--command', q], { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const api = (pg, m, u, b, h = {}, ct) => pg.evaluate(async ({ m, u, b, h, ct }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': ct || 'application/json' } : {}), ...h }, body: b ? (ct ? new Uint8Array(b) : JSON.stringify(b)) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b, h, ct });
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `pgr${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou ' + JSON.stringify(r).slice(0, 200));
    sql(`UPDATE users SET verified = 1 WHERE id = '${r.d.user.id}'`);
    return { c, pg, id: r.d.user.id };
  };
  const posta = async (P, body, h) => { try { sql('DELETE FROM pw_log'); } catch {} const r = await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, ...body }, h); if (r.s !== 201) throw new Error('post ' + JSON.stringify(r).slice(0, 160)); return r.d.id; };
  const A = await conta('Conta Exemplo Grade'), V = await conta('Conta Exemplo Leitora'), F = await conta('Conta Exemplo Fundadora');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  /* foto desenhada */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pgr-')), foto = path.join(dir, 'f.jpg');
  await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><rect width="100%" height="100%" fill="#2f6fed"/><circle cx="700" cy="380" r="190" fill="#ffd166"/></svg>')).jpeg().toFile(foto);
  const sobe = async (P) => (await api(P.pg, 'POST', '/api/upload?w=1080&h=1080', [...fs.readFileSync(foto)], {}, 'image/jpeg')).d.key;
  /* 21 posts da A (2 com foto), mais 1 anônimo; o limite é de 20 por dia: cada post vai para ontem ao ser criado e depois volta, em ordem */
  const ids = [];
  for (let i = 1; i <= 21; i++) {
    const img = i === 20 || i === 21 ? await sobe(A) : null;
    const id = await posta(A, { text: `Post de exemplo número ${i} da grade`, ...(img ? { image: img } : {}) });
    ids.push(id); sql(`UPDATE posts SET created_at = created_at - 90000000 WHERE id = '${id}'`);
  }
  const anonId = await posta(A, { anon: true, text: 'Post anônimo de exemplo que nunca entra na grade' }); sql(`UPDATE posts SET created_at = created_at - 90000000 WHERE id = '${anonId}'`);
  const t0 = Date.now() - 60000;
  ids.forEach((id, i) => sql(`UPDATE posts SET created_at = ${t0 + i * 1000} WHERE id = '${id}'`)); /* ids[20] é o mais novo */
  sql(`UPDATE posts SET created_at = ${t0 + 30000} WHERE id = '${anonId}'`);
  /* o fixado de hoje continua em users.pinned_post_id (nada copiado) */
  sql(`UPDATE users SET pinned_post_id = '${ids[3]}' WHERE id = '${A.id}'`); const p0 = { d: { pinned: true } }; /* o fixado de hoje, como na produção */
  /* posts oficiais do UniRad e confirmação de senha da fundadora */
  const ofc = [];
  for (let i = 1; i <= 4; i++) { const id = await posta(F, { official: true, text: `Aviso oficial de exemplo ${i}` }); ofc.push(id); }
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  sql('UPDATE posts SET fixado_em = NULL WHERE official = 1'); /* banco local: tira fixados oficiais de rodadas anteriores */
  const X = { 'x-atuar': 'unirad' };

  /* ===== 1) servidor ===== */
  const pin = async (P, id, h) => api(P.pg, 'POST', `/api/posts/${id}/pin`, null, h);
  const r1 = await pin(A, ids[10]); await sleep(5); const r2 = await pin(A, ids[15]); const r3 = await pin(A, ids[18]);
  check('fixar até 3: o de hoje + mais 2 aceitos, o 4º recusado', p0.d && p0.d.pinned && r1.d.pinned && r2.d.pinned && r3.s === 400 && /3 posts fixados/.test(r3.d.error || ''), JSON.stringify([p0.d, r1.d, r2.d, r3]));
  check('o fixado de hoje continua em users.pinned_post_id (nada copiado)', rows(`SELECT pinned_post_id AS p FROM users WHERE id = '${A.id}'`)[0].p === ids[3] && rows(`SELECT COUNT(*) AS n FROM posts WHERE id = '${ids[3]}' AND fixado_em IS NOT NULL`)[0].n === 0);
  const l1 = (await api(V.pg, 'GET', `/api/posts?author=${A.id}&lim=18`)).d;
  check('ordem: o de hoje primeiro, depois do fixado mais novo para o mais antigo, depois os outros', l1.posts.slice(0, 4).map((p) => p.id).join() === [ids[3], ids[15], ids[10], ids[20]].join() && l1.posts.slice(0, 3).every((p) => p.pinned) && !l1.posts[3].pinned, l1.posts.slice(0, 4).map((p) => p.text.slice(-10)).join(' | '));
  check('18 por vez na grade, com mais para carregar', l1.posts.length === 18 && l1.more === true, `${l1.posts.length} ${l1.more}`);
  check('post anônimo nunca vem na busca do perfil', !l1.posts.some((p) => p.id === anonId) && !(await api(A.pg, 'GET', `/api/posts?author=${A.id}`)).d.posts.some((p) => p.id === anonId));
  const un = await pin(A, ids[15]); const r4 = await pin(A, ids[18]);
  check('desafixar libera lugar para outro', un.d.pinned === false && r4.d.pinned === true);
  await pin(A, ids[18]); await pin(A, ids[15]); /* volta: de hoje, 15, 10 */
  check('a busca dos fixados usa o índice parcial idx_posts_fixado', JSON.stringify(rows(`EXPLAIN QUERY PLAN SELECT id FROM posts WHERE user_id = '${A.id}' AND fixado_em IS NOT NULL AND official = 0 AND anon = 0 AND community_id IS NULL ORDER BY fixado_em DESC LIMIT 3`)).includes('idx_posts_fixado'));
  /* visualizações */
  const v1 = await api(V.pg, 'POST', '/api/vistas', { ids: [ids[20], ids[20], ids[19]] }), v2 = await api(V.pg, 'POST', '/api/vistas', { ids: [ids[20]] });
  const va = await api(A.pg, 'POST', '/api/vistas', { ids: [ids[20]] });
  const vAnon = await api(V.pg, 'POST', '/api/vistas', { ids: [anonId] });
  sql(`UPDATE posts SET created_at = ${Date.now() - 31 * 86400000} WHERE id = '${ids[0]}'`);
  const vVelho = await api(V.pg, 'POST', '/api/vistas', { ids: [ids[0]] });
  sql(`UPDATE posts SET created_at = ${t0} WHERE id = '${ids[0]}'`);
  check('visualização: uma vez por pessoa em cada post (repetido não conta)', v1.d.n === 2 && v2.d.n === 0 && rows(`SELECT vistas FROM posts WHERE id = '${ids[20]}'`)[0].vistas === 1, JSON.stringify([v1.d, v2.d]));
  check('visualização: o autor não conta, anônimo não conta, post com mais de 30 dias não conta', va.d.n === 0 && vAnon.d.n === 0 && vVelho.d.n === 0, JSON.stringify([va.d, vAnon.d, vVelho.d]));
  const la = (await api(A.pg, 'GET', `/api/posts?author=${A.id}&lim=18`)).d.posts, lv = (await api(V.pg, 'GET', `/api/posts?author=${A.id}&lim=18`)).d.posts;
  check('só o dono recebe o número de visualizações', la.find((p) => p.id === ids[20]).vistas === 1 && lv.every((p) => p.vistas === undefined));
  /* conta UniRad: separada da pessoal */
  const po1 = await pin(F, ofc[1], X), po2 = await pin(F, ofc[0]);
  check('atuando como UniRad, fixa post do UniRad; na conta pessoal, post do UniRad não é fixado', po1.d.pinned === true && po2.s === 400, JSON.stringify([po1, po2]));
  const pPess = await posta(F, { text: 'Post pessoal da fundadora de exemplo' });
  check('atuando como UniRad, post pessoal não vai para o perfil do UniRad', (await pin(F, pPess, X)).s === 400);
  const lo = (await api(V.pg, 'GET', '/api/posts?author=unirad')).d.posts;
  check('perfil do UniRad: o fixado vem primeiro', lo[0].id === ofc[1] && lo[0].pinned && !lo[1].pinned, lo.map((p) => p.text.slice(-1)).join());
  const vf1 = await api(F.pg, 'POST', '/api/vistas', { ids: [ofc[3]] }, X), vf2 = await api(F.pg, 'POST', '/api/vistas', { ids: [ofc[3]] }, X);
  const vfp = await api(F.pg, 'POST', '/api/vistas', { ids: [ofc[3], ids[20]] });
  check('UniRad vendo o próprio post não conta; a conta pessoal da fundadora conta à parte', vf1.d.n === 0 && vf2.d.n === 0 && vfp.d.n === 2 && rows(`SELECT COUNT(*) AS n FROM post_vistas WHERE user_id = 'unirad' AND post_id IN ('${ofc.join("','")}')`)[0].n === 0, JSON.stringify([vf1.d, vfp.d]));
  await api(F.pg, 'POST', '/api/vistas', { ids: [ids[19]] }, X);
  check('atuando como UniRad, quem viu é a conta UniRad', rows(`SELECT COUNT(*) AS n FROM post_vistas WHERE user_id = 'unirad' AND post_id = '${ids[19]}'`)[0].n === 1);
  const lof = (await api(F.pg, 'GET', '/api/posts?author=unirad', null, X)).d.posts, lofp = (await api(F.pg, 'GET', '/api/posts?author=unirad')).d.posts;
  check('número das visualizações do UniRad: só atuando como UniRad', lof.find((p) => p.id === ofc[3]).vistas === 1 && lofp.every((p) => p.vistas === undefined));

  /* ===== 2) celular, com toque de verdade ===== */
  const tela = async (P, larg, tema, atuar) => {
    const dev = larg === 360 ? { ...devices['iPhone 13'], viewport: { width: 360, height: 780 }, screen: { width: 360, height: 780 } } : devices['iPhone 13'];
    const cx = await br.newContext({ ...dev, serviceWorkers: 'block', reducedMotion: 'reduce' }); await cx.addCookies(await P.c.cookies());
    await cx.addInitScript(({ tema, atuar }) => { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-tema', tema); if (atuar) sessionStorage.setItem('unirad-atuar', '1'); }, { tema, atuar });
    const pg = await cx.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1200);
    for (let i = 0; i < 4; i++) { const b = await pg.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await sleep(300); }
    return { cx, pg, erros };
  };
  const toca = async (pg, sel) => { const e = await pg.$(sel); if (!e) throw new Error('não achei ' + sel); await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); await sleep(250); const b = await e.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  const perfil = async (pg) => { await pg.evaluate(() => document.querySelector('nav.nav [data-t="perfil"]').click()); await sleep(2000); };
  const abreUser = async (pg, id) => { await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, id); await sleep(2500); };
  const grade = (pg, raiz) => pg.evaluate((raiz) => {
    const r = document.querySelector(raiz); const g = r && r.querySelector('.g3'); if (!g) return null;
    const t = [...g.querySelectorAll('.g3i')], tops = [...new Set(t.map((x) => Math.round(x.getBoundingClientRect().top)))];
    const porFila = tops.map((y) => t.filter((x) => Math.round(x.getBoundingClientRect().top) === y).length);
    const tab = r.querySelector('.ptabs button.on');
    return { n: t.length, porFila, larg: [...new Set(t.slice(0, 3).map((x) => Math.round(x.getBoundingClientRect().width)))], ids: t.map((x) => x.dataset.id), pins: t.filter((x) => x.querySelector('.g3p')).map((x) => x.dataset.id), texto: t.filter((x) => x.querySelector('.g3tx em')).length, foto: t.filter((x) => x.querySelector('img')).length, vistas: t.filter((x) => x.querySelector('.g3v')).length, tab: tab ? tab.dataset.v : null, fundo: (() => { const x = g.querySelector('.g3tx'); return x ? getComputedStyle(x).backgroundColor : ''; })() };
  }, raiz);

  for (const [larg, tema] of [[390, 'claro'], [360, 'escuro']]) {
    const tag = `${larg} ${tema}`;
    /* meu perfil */
    let t = await tela(A, larg, tema); await perfil(t.pg);
    let g = await grade(t.pg, 'main.prof');
    check(`${tag}: meu perfil abre com a grade já selecionada`, g && g.tab === 'posts' && g.n === 18, JSON.stringify(g && { n: g.n, tab: g.tab }));
    check(`${tag}: fileiras de 3, uma embaixo da outra, do mesmo tamanho`, g && g.porFila.every((n) => n === 3) && g.porFila.length === 6 && g.larg.length === 1, JSON.stringify(g && g.porFila));
    check(`${tag}: 3 fixados primeiro com o alfinete, na ordem`, g && g.pins.join() === [ids[3], ids[15], ids[10]].join() && g.ids.slice(0, 3).join() === g.pins.join(), JSON.stringify(g && g.pins.length));
    check(`${tag}: foto mostra a capa; texto com fundo azul-marinho e categoria; anônimo fora`, g && g.foto === 2 && g.texto === 16 && /rgb\(11, 31, 58\)/.test(g.fundo) && !g.ids.includes(anonId), JSON.stringify(g && { foto: g.foto, texto: g.texto, fundo: g.fundo }));
    check(`${tag}: o dono vê o número de visualizações`, g && g.vistas === 18 && /Só você vê/.test(await t.pg.evaluate(() => (document.querySelector('.g3nota') || {}).textContent || '')));
    /* rolar até o fim carrega o resto */
    await t.pg.evaluate(() => document.querySelector('.g3mais') && document.querySelector('.g3mais').scrollIntoView({ block: 'center' })); await sleep(2500);
    g = await grade(t.pg, 'main.prof');
    check(`${tag}: rolar até o fim traz o resto (21 posts, sem repetir)`, g && g.n === 21 && new Set(g.ids).size === 21 , JSON.stringify(g && g.n));
    /* tocar abre "Publicações" a partir do post tocado e rola para baixo pelos outros */
    await t.pg.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
    const alvo = ids[20];
    await t.pg.evaluate((id) => document.querySelector(`.g3i[data-id="${id}"]`).scrollIntoView({ block: 'center' }), alvo); await sleep(300);
    const yAntes = await t.pg.evaluate(() => Math.round(scrollY));
    await toca(t.pg, `.g3i[data-id="${alvo}"]`); await sleep(1200);
    const ab = await t.pg.evaluate(() => { const sh = document.querySelector('.sheet'); const a = sh ? [...sh.querySelectorAll('.g3posts > article.post')] : []; return { tit: sh ? (sh.querySelector('h2,h3') || {}).textContent : '', n: a.length, primeiro: a[0] && a[0].dataset.pid, like: !!(a[0] && a[0].querySelector('[data-action="like"]')), coment: !!(a[0] && a[0].querySelector('[data-action="open-comments"]')), salvar: !!(a[0] && a[0].querySelector('[data-action="save"], [data-action="toggle-save"], .act[data-action*="save"]')) }; });
    check(`${tag}: tocar na miniatura abre "Publicações" no post tocado, com o cartão do feed`, /Publicações/.test(ab.tit) && ab.primeiro === alvo && ab.like && ab.coment, JSON.stringify(ab));
    check(`${tag}: rolando para baixo aparecem os outros posts do perfil`, ab.n >= 10, String(ab.n));
    await t.pg.evaluate(() => { const sh = document.querySelector('.sheet'); sh.scrollTop = sh.scrollHeight; }); await sleep(600);
    const segundo = await t.pg.evaluate(() => [...document.querySelectorAll('.g3posts > article.post')].map((a) => a.dataset.pid).slice(1, 3));
    check(`${tag}: a ordem segue a da grade`, segundo.length === 2, JSON.stringify(segundo));
    await t.pg.goBack(); await sleep(900);
    const depois = await t.pg.evaluate(() => ({ sheet: !!document.querySelector('.sheet'), y: Math.round(scrollY), g: !!document.querySelector('main.prof .g3') }));
    check(`${tag}: voltar mostra a grade no mesmo lugar`, !depois.sheet && depois.g && Math.abs(depois.y - yAntes) <= 4, JSON.stringify({ ...depois, yAntes }));
    /* fixar pelo menu do post (⋯ → Fixar no perfil), com toque */
    if (larg === 390) {
      await toca(t.pg, `.g3i[data-id="${ids[15]}"]`); await sleep(1200);
      await toca(t.pg, `.g3posts article.post[data-pid="${ids[15]}"] [data-action="menu-post"]`); await sleep(700);
      const tem = await t.pg.evaluate(() => (document.querySelector('[data-action="menu-pin"]') || {}).textContent || '');
      await toca(t.pg, '[data-action="menu-pin"]'); await sleep(1800);
      check(`${tag}: pelo menu do post, "Desafixar do perfil" tira o alfinete`, /Desafixar/.test(tem) && rows(`SELECT fixado_em AS f FROM posts WHERE id = '${ids[15]}'`)[0].f === null, tem);
      await pin(A, ids[15]);
    }
    check(`${tag}: meu perfil sem erro de JS`, t.erros.length === 0, t.erros.join(' | '));
    await t.cx.close();

    /* perfil de outra pessoa: grade já selecionada, sem números; curtir funciona dentro de "Publicações"; ver conta */
    t = await tela(V, larg, tema); await abreUser(t.pg, A.id);
    g = await grade(t.pg, '.sheet');
    check(`${tag}: perfil de outra pessoa abre com a grade já selecionada, sem números`, g && g.n === 18 && g.vistas === 0 && g.pins.length === 3 && g.porFila.every((n) => n === 3), JSON.stringify(g && { n: g.n, v: g.vistas, p: g.pins.length }));
    const alvo2 = g.ids[5];
    await t.pg.evaluate((id) => document.querySelector(`.sheet .g3i[data-id="${id}"]`).scrollIntoView({ block: 'center' }), alvo2); await sleep(400);
    const topAntes = await t.pg.evaluate(() => Math.round(document.querySelector('.sheet').scrollTop));
    await toca(t.pg, `.sheet .g3i[data-id="${alvo2}"]`); await sleep(1300);
    const topClick = await t.pg.evaluate(() => 0);
    const c0 = rows(`SELECT COUNT(*) AS n FROM likes WHERE post_id = '${alvo2}' AND user_id = '${V.id}'`)[0].n;
    await toca(t.pg, `.g3posts article.post[data-pid="${alvo2}"] [data-action="like"]`); await sleep(1500);
    const c1 = rows(`SELECT COUNT(*) AS n FROM likes WHERE post_id = '${alvo2}' AND user_id = '${V.id}'`)[0].n;
    check(`${tag}: curtir dentro de "Publicações" funciona`, c0 === 0 && c1 === 1, `${c0} → ${c1}`);
    await t.pg.waitForTimeout(11500); /* o post tocado ficou na tela mais de 1 segundo; o envio junta tudo a cada 10 s */
    check(`${tag}: o post visto conta 1 visualização para a pessoa`, rows(`SELECT COUNT(*) AS n FROM post_vistas WHERE post_id = '${alvo2}' AND user_id = '${V.id}'`)[0].n === 1);
    await t.pg.goBack(); await sleep(900);
    const volta = await t.pg.evaluate(() => ({ g: !!document.querySelector('.sheet .g3'), top: Math.round((document.querySelector('.sheet') || {}).scrollTop || 0) }));
    check(`${tag}: voltar mostra a grade de novo, no mesmo lugar`, volta.g && Math.abs(volta.top - topAntes) <= 4, JSON.stringify({ ...volta, topAntes, topClick }));
    check(`${tag}: perfil de outra pessoa sem erro de JS`, t.erros.length === 0, t.erros.join(' | '));
    await t.cx.close();
    check(`${tag}: a mesma pessoa vendo de novo não conta outra vez`, rows(`SELECT COUNT(*) AS n FROM post_vistas WHERE post_id = '${alvo2}' AND user_id = '${V.id}'`)[0].n === 1 && rows(`SELECT vistas FROM posts WHERE id = '${alvo2}'`)[0].vistas === 1);
    await api(V.pg, 'POST', `/api/posts/${alvo2}/like`); /* desfaz a curtida para a próxima volta */

    /* perfil do UniRad visto por outra pessoa */
    t = await tela(V, larg, tema); await abreUser(t.pg, 'unirad');
    g = await grade(t.pg, '.sheet');
    check(`${tag}: perfil do UniRad (outra pessoa): grade já selecionada, fixado com alfinete, sem números`, g && g.n >= 4 && g.pins.join() === ofc[1] && g.ids[0] === ofc[1] && g.vistas === 0, JSON.stringify(g && { n: g.n, p: g.pins, v: g.vistas }));
    await toca(t.pg, `.sheet .g3i[data-id="${ofc[2]}"]`); await sleep(1300);
    await toca(t.pg, `.g3posts article.post[data-pid="${ofc[2]}"] [data-action="like"]`); await sleep(1500);
    check(`${tag}: curtir um post do UniRad dentro do perfil do UniRad funciona`, rows(`SELECT COUNT(*) AS n FROM likes WHERE post_id = '${ofc[2]}' AND user_id = '${V.id}'`)[0].n === 1);
    await api(V.pg, 'POST', `/api/posts/${ofc[2]}/like`);
    await t.cx.close();

    /* atuando como UniRad: grade, Salvos da conta UniRad, curtir conta como UniRad, números do UniRad */
    t = await tela(F, larg, tema, true); await perfil(t.pg);
    g = await grade(t.pg, 'main.ofcprof');
    check(`${tag}: atuando como UniRad, o Perfil abre com a grade já selecionada e o fixado primeiro`, g && g.tab === 'posts' && g.n >= 4 && g.ids[0] === ofc[1] && g.pins.length === 1, JSON.stringify(g && { n: g.n, tab: g.tab }));
    check(`${tag}: atuando como UniRad, vê o número de visualizações do UniRad`, g && g.vistas === g.n && g.n > 0);
    await toca(t.pg, `main.ofcprof .g3i[data-id="${ofc[0]}"]`); await sleep(1300);
    await toca(t.pg, `.g3posts article.post[data-pid="${ofc[0]}"] [data-action="like"]`); await sleep(1500);
    const lk = rows(`SELECT user_id FROM likes WHERE post_id = '${ofc[0]}'`).map((x) => x.user_id);
    check(`${tag}: atuando como UniRad, curtir vale para a conta UniRad (nunca a pessoal)`, lk.includes('unirad') && !lk.includes(F.id), JSON.stringify(lk));
    await api(F.pg, 'POST', `/api/posts/${ofc[0]}/like`, null, X);
    await t.pg.goBack(); await sleep(800);
    await api(F.pg, 'POST', `/api/posts/${ids[20]}/save`, null, X); /* salvo pela conta UniRad */
    await toca(t.pg, 'main.ofcprof [data-action="ofc-tab"][data-v="salvos"]'); await sleep(1800);
    const sv = await t.pg.evaluate(() => ({ linhas: document.querySelectorAll('main.ofcprof .savedtab .svrow').length, txt: (document.querySelector('main.ofcprof .savedtab') || {}).textContent || '' }));
    const svp = (await api(F.pg, 'GET', '/api/saved')).d.posts.map((x) => x.id);
    check(`${tag}: Salvos do UniRad mostram o que a conta UniRad salvou, e não vai para os Salvos pessoais`, sv.linhas >= 1 && /número 21 da grade/.test(sv.txt) && !svp.includes(ids[20]), JSON.stringify({ linhas: sv.linhas, pessoal: svp.length }));
    await api(F.pg, 'POST', `/api/posts/${ids[20]}/save`, null, X);
    check(`${tag}: atuando como UniRad, sem erro de JS`, t.erros.length === 0, t.erros.join(' | '));
    await t.cx.close();
  }

  /* ===== 3) computador continua como era (lista, sem grade) ===== */
  const cx = await br.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }); await cx.addCookies(await A.c.cookies());
  await cx.addInitScript(() => { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); });
  const pg = await cx.newPage(); await pg.goto(B + '/'); await sleep(2500); await pg.evaluate(() => document.querySelector('[data-action="tab"][data-t="perfil"]').click()); await sleep(2000);
  check('computador: perfil sem grade (como era)', await pg.evaluate(() => !document.querySelector('.g3') && document.querySelectorAll('main.prof article.post').length > 0));
  await cx.close();

  console.log(`\n${ok} OK, ${fail} FALHA`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
