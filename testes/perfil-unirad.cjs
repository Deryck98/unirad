/* Perfil do UniRad (atuar como UniRad, parte 2 — dez/2026): com o modo "Atuando como UniRad" ligado, a aba Perfil
   mostra o perfil do UniRad, e não a conta pessoal do fundador.
   Confere:
   1) API: os posts do UniRad saem do mais novo para o mais antigo, 20 por vez (com "more" e cursor), sem os posts
      pessoais do fundador; a contagem de posts do perfil do UniRad bate com a lista; a lista e a contagem usam o
      índice de autor (idx_posts_user), sem varrer a tabela de posts;
   2) app (iPhone 13), fundador com o modo ligado: capa, logo, "UniRad" com selo e seta, "Conta oficial",
      só posts e seguidores (sem "seguindo"), Publicar aviso, Editar perfil, Caixa do UniRad, Mensagens recebidas
      (abre "Problemas e sugestões" no Painel), Compartilhar, Sair do modo; Configurações pessoais escondidas;
      "Ver mais publicações" traz a página seguinte; sair do modo devolve o Perfil pessoal;
   3) computador (1280 px): o mesmo perfil, com a faixa verde no topo da coluna do meio;
   4) pessoa comum: Perfil pessoal de sempre, mesmo forçando o modo; sem nada do Perfil do UniRad;
   5) sw.js v201 ou mais nova; sem estouro e sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/perfil-unirad.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };

(async () => {
  check('sw.js v201 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 201);
  const W = fs.readFileSync(path.join(ROOT, 'worker/index.js'), 'utf8');
  check('lista e contagem de posts do UniRad pelo índice de autor', (W.match(/INDEXED BY idx_posts_user WHERE user_id IN \(SELECT id FROM users WHERE is_admin = 1\) AND official = 1/g) || []).length >= 1 && /idx: 'idx_posts_user'/.test(W));
  const plan = JSON.stringify(rows("EXPLAIN QUERY PLAN SELECT id FROM posts INDEXED BY idx_posts_user WHERE user_id IN (SELECT id FROM users WHERE is_admin = 1) AND official = 1 ORDER BY created_at DESC LIMIT 21"));
  check('plano da consulta: busca pelo índice, sem varrer posts', /idx_posts_user/.test(plan) && !/SCAN p(osts)?\b(?! USING)/.test(plan), plan.slice(0, 160));

  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b, h });
  let n = 0;
  const prep = (t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); };
  const conta = async (nome, region) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `pfu${n++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const abre = async (st, dev, on) => {
    const c = await br.newContext({ ...dev, serviceWorkers: 'block', storageState: st });
    await c.addInitScript(prep, 'claro'); if (on) await c.addInitScript(() => sessionStorage.setItem('unirad-atuar', '1'));
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(600);
    return { c, pg, errs };
  };
  const perfil = async (pg) => { await pg.locator('[data-action="tab"][data-t="perfil"]:visible').first().click(); await sleep(1500); };

  const F = await conta('Fundador Perfil', 19);
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const A = await conta('Ana Perfil', 19);
  /* 22 posts oficiais + 2 posts pessoais do fundador */
  const ids = [];
  for (let i = 1; i <= 22; i++) {
    try { sql('DELETE FROM pw_log'); } catch {}
    const r = await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Oficial ${tag} n${i}` });
    if (r.s === 201) { ids.push(r.d.id); rows(`UPDATE posts SET created_at = created_at - 90000000 WHERE id = '${r.d.id}'`); }
  }
  /* o limite é de 20 posts por dia: cada post foi para ontem ao ser criado; agora voltam a ser os mais novos, na ordem */
  const t0 = Date.now() - 30000;
  ids.forEach((id, i) => rows(`UPDATE posts SET created_at = ${t0 + i * 1000} WHERE id = '${id}'`));
  check('22 posts oficiais criados', ids.length === 22, String(ids.length));
  for (let i = 1; i <= 2; i++) { try { sql('DELETE FROM pw_log'); } catch {} await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Pessoal ${tag} p${i}` }); }
  rows(`UPDATE posts SET created_at = created_at - 90000000 WHERE text LIKE 'Pessoal ${tag}%'`);

  /* 1) API */
  const p1 = (await api(A.pg, 'GET', '/api/posts?author=unirad')).d || {};
  const l1 = p1.posts || [];
  check('1ª página: 20 posts, com mais para carregar', l1.length === 20 && p1.more === true, `${l1.length} ${p1.more}`);
  check('do mais novo para o mais antigo', l1.slice(0, 20).map((p) => p.id).join() === ids.slice(2).reverse().join(), l1.slice(0, 3).map((p) => p.text).join(' | '));
  check('sem os posts pessoais do fundador', !l1.some((p) => /Pessoal /.test(p.text)) && l1.every((p) => p.official));
  const last = l1[l1.length - 1] || {};
  const p2 = (await api(A.pg, 'GET', `/api/posts?author=unirad&before=${encodeURIComponent(last.ck ? `${last.t}~${last.ck}` : last.t)}`)).d || {};
  const l2 = (p2.posts || []).map((p) => p.id);
  check('2ª página pelo cursor: continua de onde parou', l2[0] === ids[1] && l2[1] === ids[0] && !l2.some((x) => l1.some((p) => p.id === x)), l2.slice(0, 2).join());
  const uu = (await api(A.pg, 'GET', '/api/users/unirad')).d || {};
  const u = uu.user || uu;
  const tot = rows('SELECT COUNT(*) AS n FROM posts WHERE official = 1 AND user_id IN (SELECT id FROM users WHERE is_admin = 1)')[0].n;
  check('contagem de posts do UniRad = posts oficiais publicados', u.posts === tot, `${u.posts} x ${tot}`);

  /* 2) app no celular, fundador com o modo ligado */
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const st = await F.c.storageState();
  const M = await abre(st, devices['iPhone 13'], true);
  await perfil(M.pg);
  const v = await M.pg.evaluate(() => {
    const q = (s) => document.querySelector(s); const t = (s) => (q(s) ? q(s).textContent.replace(/\s+/g, ' ').trim() : '');
    return {
      prof: !!q('main.ofcprof'), capa: !!q('.ofcprof .pcover'), logo: !!q('.ofcprof .pav .avofc'), nome: t('.ofcprof .pname'), selo: !!q('.ofcprof .pname .atusel svg'),
      oficial: [...document.querySelectorAll('.ofcprof .muted')].some((e) => e.textContent.trim() === 'Conta oficial'),
      stats: [...document.querySelectorAll('.ofcprof .pstats span')].map((e) => e.textContent.trim()),
      pub: !!q('.ofcprof [data-action="open-announce"]'), edit: !!q('.ofcprof [data-action="ofc-edit"]'),
      caixa: !!q('.ofcatl [data-action="open-notifs"]'), msg: t('.ofcatl [data-action="ofc-fb"]'), share: !!q('.ofcatl [data-action="share-profile"][data-id="unirad"]'), sair: !!q('.ofcatl [data-action="atu-off"]'),
      config: !!q('[data-action="open-saved"]') || /Posts salvos|Pessoas bloqueadas/.test(document.querySelector('main').textContent),
      pessoal: !!q('[data-action="edit-profile"]'), faixa: !!q('.atubar'), posts: document.querySelectorAll('.ofcprof .myposts .card, .ofcprof .myposts article').length,
      txt: document.querySelector('main').textContent,
    };
  });
  check('Perfil com o modo ligado: perfil do UniRad', v.prof && v.faixa, JSON.stringify({ prof: v.prof, faixa: v.faixa }));
  check('capa, logo, nome "UniRad" com selo e linha "Conta oficial"', v.capa && v.logo && /^UniRad/.test(v.nome) && v.selo && v.oficial, v.nome);
  check('só posts e seguidores (sem "seguindo")', v.stats.join() === 'posts,seguidores', v.stats.join());
  check('botões Publicar aviso e Editar perfil', v.pub && v.edit);
  check('atalhos: Caixa do UniRad, Mensagens recebidas, Compartilhar, Sair do modo', v.caixa && /Mensagens recebidas/.test(v.msg) && /Fale com o UniRad/.test(v.msg) && v.share && v.sair, v.msg);
  check('Configurações pessoais escondidas no modo', !v.config && !v.pessoal);
  check('publicações do UniRad: 20 e sem posts pessoais', !/Pessoal /.test(v.txt) && new RegExp(`Oficial ${tag} n22`).test(v.txt) && !new RegExp(`Oficial ${tag} n1\\b`).test(v.txt));
  /* celular: a grade carrega o resto sozinha ao chegar perto do fim (perfil-grade); no computador continua o botão */
  check('mais publicações ao rolar a grade até o fim', !!(await M.pg.$('.ofcprof .g3mais')));
  await M.pg.evaluate(() => { const e = document.querySelector('.ofcprof .g3mais'); if (e) e.scrollIntoView({ block: 'center' }); }); await sleep(2500);
  const t2 = await M.pg.textContent('main');
  check('"Ver mais" traz os mais antigos', new RegExp(`Oficial ${tag} n1\\b`).test(t2) && new RegExp(`Oficial ${tag} n2\\b`).test(t2));
  check('celular: sem estouro', !(await M.pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  await M.pg.click('.ofcatl [data-action="ofc-fb"]'); await sleep(1800);
  const fb = await M.pg.evaluate(() => { const e = document.getElementById('admfb'); if (!e) return null; const r = e.getBoundingClientRect(); return { vis: r.top < innerHeight && r.bottom > 0, t: e.textContent.slice(0, 40) }; });
  check('"Mensagens recebidas" abre "Problemas e sugestões" no Painel', !!fb && fb.vis && /Problemas e sugestões/.test(fb.t), JSON.stringify(fb));
  await M.pg.keyboard.press('Escape'); await sleep(400);
  await M.pg.goto(B + '/'); await sleep(1500); await perfil(M.pg);
  await M.pg.click('.ofcatl [data-action="atu-off"]'); await sleep(1500);
  const back = await M.pg.evaluate(() => ({ ofc: !!document.querySelector('main.ofcprof'), faixa: !!document.querySelector('.atubar'), nome: (document.querySelector('.pname') || {}).textContent || '', cfg: /Posts salvos/.test(document.querySelector('main').textContent) || !!document.querySelector('main .phero .pmenu') })); /* celular: Configurações no ☰ */
  check('"Sair do modo": o Perfil volta a ser o pessoal', !back.ofc && !back.faixa && /Fundador Perfil/.test(back.nome) && back.cfg, JSON.stringify(back));
  check('celular: sem erro de JS', M.errs.length === 0, M.errs.join(' | '));
  await M.c.close();

  /* 3) computador */
  const D = await abre(st, { viewport: { width: 1280, height: 800 } }, true);
  await perfil(D.pg);
  const dk = await D.pg.evaluate(() => { const v = (s) => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().width > 0; }; return { prof: v('main.ofcprof'), faixa: v('main .atubar.d'), msg: v('.ofcatl [data-action="ofc-fb"]') }; });
  check('computador: perfil do UniRad com a faixa verde na coluna do meio', dk.prof && dk.faixa && dk.msg, JSON.stringify(dk));
  check('computador: sem estouro e sem erro de JS', !(await D.pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && D.errs.length === 0, D.errs.join(' | '));
  await D.c.close();

  /* 4) pessoa comum, mesmo forçando o modo */
  const P = await abre(await A.c.storageState(), devices['iPhone 13'], true);
  await perfil(P.pg);
  const pv = await P.pg.evaluate(() => ({ ofc: !!document.querySelector('.ofcprof, .ofcatl, [data-action="ofc-fb"], [data-action="ofc-more"]'), faixa: !!document.querySelector('.atubar'), nome: (document.querySelector('.pname') || {}).textContent || '' }));
  check('pessoa comum: Perfil pessoal, nada do Perfil do UniRad', !pv.ofc && !pv.faixa && /Ana Perfil/.test(pv.nome), JSON.stringify(pv));
  check('pessoa comum: sem erro de JS', P.errs.length === 0, P.errs.join(' | '));
  await P.c.close();

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
