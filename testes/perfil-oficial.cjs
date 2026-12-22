/* Perfil da conta oficial do UniRad.
   - Tocar na foto ou no nome "UniRad" num post oficial abre o perfil: selo verde, descrição, posts e seguidores.
   - Seguir / Seguindo igual aos outros perfis.
   - Quem segue recebe aviso quando o UniRad publica; várias publicações não lidas viram um aviso só.
   - Quem se cadastra já começa seguindo; quem já tinha conta vê uma sugestão discreta (sem seguir sozinho).
   - "Seguindo" do perfil da pessoa não conta a conta oficial.
   Antes: falha; depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/perfil-oficial.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: path.join(__dirname, '..'), stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, dev) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `of${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me };
  };
  const notifs = async (pg) => ((await api(pg, 'GET', '/api/notifications')).d.items || []).filter((x) => x.type === 'official');

  const A = await conta('Fundador Teste'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${A.me.id}'`);
  const N = await conta('Nova Pessoa', devices['iPhone 13']);
  const O = await conta('Conta Antiga', devices['Pixel 7']);
  sql(`DELETE FROM follows WHERE follower_id = '${O.me.id}' AND followee_id = 'unirad'`); /* simula quem já tinha conta antes */

  /* cadastro novo já segue */
  let pr = await api(N.pg, 'GET', '/api/users/unirad');
  check('perfil oficial existe na API', pr.s === 200 && pr.d.user && pr.d.user.official && pr.d.user.name === 'UniRad', String(pr.s));
  check('quem acabou de se cadastrar já segue o UniRad', pr.d && pr.d.user && pr.d.user.state === 'ok', pr.d && pr.d.user ? pr.d.user.state : '');
  const pO = await api(O.pg, 'GET', '/api/users/unirad');
  check('quem já tinha conta não foi seguido sozinho', pO.d && pO.d.user && pO.d.user.state === 'none', pO.d && pO.d.user ? pO.d.user.state : '');
  const meN = (await api(N.pg, 'GET', '/api/me')).d.user;
  check('"seguindo" da pessoa não conta a conta oficial', meN.following === 0, String(meN.following));

  /* aviso ao publicar */
  const p1 = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Novidade oficial um ${tag}` })).d.id;
  let nn = await notifs(N.pg);
  check('quem segue recebe aviso quando o UniRad publica', nn.length === 1 && nn[0].ref === p1 && nn[0].type === 'official' && /publicaç/.test(nn[0].text), JSON.stringify(nn.map((x) => x.text)));
  check('quem não segue não recebe aviso', (await notifs(O.pg)).length === 0);
  const p2 = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Novidade oficial dois ${tag}` })).d.id;
  nn = await notifs(N.pg);
  check('duas publicações seguidas, não lidas, viram um aviso só', nn.length === 1 && nn[0].ref === p2 && /2 novas/.test(nn[0].text), JSON.stringify(nn.map((x) => x.text)));

  /* telas nos dois aparelhos */
  for (const [dn, X] of [['iPhone 13', N], ['Pixel 7', O]]) {
    await X.pg.goto(B + '/'); await sleep(4000);
    const av = X.pg.locator(`article.post[data-pid="${p2}"] .pcol [data-action="view-user"][data-id="unirad"]`);
    check(`${dn}: foto do UniRad no post oficial é um botão`, (await av.count()) === 1);
    if (await av.count()) {
      await av.tap(); await sleep(1500);
      const s = await X.pg.evaluate(() => { const sh = document.querySelector('.sheet'); if (!sh) return null; const st = [...sh.querySelectorAll('.ustats > *')].map((d) => d.textContent.trim()); const f = sh.querySelector('#ufollow'); return { t: sh.textContent, selo: !!sh.querySelector('.pname .ochk'), st, btn: f ? f.textContent.trim() : '', bio: (sh.querySelector('.ubio') || {}).textContent || '', posts: sh.querySelectorAll('#uposts .upost').length, msg: !!sh.querySelector('[data-action="chat-with"]'), rep: !!sh.querySelector('[data-action="report-user"]') }; });
      check(`${dn}: tocar na foto abre o perfil do UniRad com selo verde`, !!s && /UniRad/.test(s.t) && s.selo, s ? `selo ${s.selo}` : 'não abriu');
      check(`${dn}: perfil mostra descrição, posts e seguidores`, !!s && s.bio.length > 20 && s.st.some((x) => /posts/.test(x)) && s.st.some((x) => /seguidores/.test(x)) && s.posts >= 2, s ? JSON.stringify({ st: s.st, posts: s.posts }) : '');
      check(`${dn}: sem botão de mensagem nem de denúncia`, !!s && !s.msg && !s.rep);
      const esperado = X === N ? 'Seguindo' : 'Seguir';
      check(`${dn}: botão mostra "${esperado}"`, !!s && s.btn === esperado, s ? s.btn : '');
      const f0 = Number((await X.pg.textContent('#ufollowers')) || 0);
      await X.pg.locator('#ufollow').tap(); await sleep(1500);
      const f1 = Number((await X.pg.textContent('#ufollowers')) || 0), b1 = (await X.pg.textContent('#ufollow')).trim();
      const st = (await api(X.pg, 'GET', '/api/users/unirad')).d.user.state;
      check(`${dn}: tocar no botão troca Seguir/Seguindo e o número de seguidores`, b1 === (X === N ? 'Seguir' : 'Seguindo') && f1 === f0 + (X === N ? -1 : 1) && st === (X === N ? 'none' : 'ok'), `${b1}, ${f0}→${f1}, ${st}`);
      await X.pg.keyboard.press('Escape'); await sleep(500);
    }
    const nm = X.pg.locator(`article.post[data-pid="${p2}"] .pwho [data-action="view-user"][data-id="unirad"]`);
    check(`${dn}: o nome "UniRad" no post também abre o perfil`, (await nm.count()) === 1);
  }

  /* sugestão discreta para conta antiga */
  const V = await conta('Outra Antiga', devices['Pixel 7']);
  sql(`DELETE FROM follows WHERE follower_id = '${V.me.id}' AND followee_id = 'unirad'`);
  await V.pg.goto(B + '/'); await sleep(4000);
  check('conta antiga vê a sugestão de seguir o UniRad', (await V.pg.$$('.ofcsg')).length === 1);
  await V.pg.locator('.ofcsg [data-action="ofc-follow"]').tap(); await sleep(1500);
  check('tocar em Seguir na sugestão segue e a sugestão some', (await api(V.pg, 'GET', '/api/users/unirad')).d.user.state === 'ok' && (await V.pg.$$('.ofcsg')).length === 0);
  const W = await conta('Mais Antiga', devices['iPhone 13']);
  sql(`DELETE FROM follows WHERE follower_id = '${W.me.id}' AND followee_id = 'unirad'`);
  await W.pg.goto(B + '/'); await sleep(4000);
  await W.pg.locator('.ofcsg [data-action="ofc-sg-hide"]').tap(); await sleep(600);
  await W.pg.reload(); await sleep(4000);
  check('dispensar a sugestão some e não volta, sem seguir', (await W.pg.$$('.ofcsg')).length === 0 && (await api(W.pg, 'GET', '/api/users/unirad')).d.user.state === 'none');
  const Z = await conta('Recem Chegada', devices['iPhone 13']);
  await Z.pg.goto(B + '/'); await sleep(4000);
  check('quem acabou de se cadastrar (já segue) não vê a sugestão', (await Z.pg.$$('.ofcsg')).length === 0 && (await Z.pg.$$('article.post')).length > 0);
  await Z.c.close();

  /* deixou de seguir: não recebe mais */
  await api(N.pg, 'POST', '/api/notifications/read', {});
  const nAntes = (await notifs(N.pg)).length;
  await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Novidade oficial tres ${tag}` });
  const nDepois = await notifs(N.pg);
  check('quem deixou de seguir não recebe mais aviso', nDepois.length === nAntes, `${nAntes} → ${nDepois.length}`);
  check('quem passou a seguir pela sugestão recebe o aviso', (await notifs(V.pg)).length === 1);

  /* aviso na lista com a marca do UniRad e abrindo o post */
  await V.pg.goto(B + '/'); await sleep(3500);
  await V.pg.evaluate(() => { const b = document.querySelector('[data-action=open-notifs]'); if (b) b.click(); }); await sleep(1500);
  const row = await V.pg.evaluate(() => { const r = [...document.querySelectorAll('.nrow')].find((x) => /UniRad/.test((x.querySelector('.nofc') || {}).textContent || '') && /publicaç/.test(x.textContent)); return r ? { logo: !!r.querySelector('.nlogo') && !!r.querySelector('.nofc .ochk'), act: (r.querySelector('.nbody') || {}).dataset ? r.querySelector('.nbody').dataset.action : '' } : null; });
  check('aviso aparece na lista com a marca do UniRad e abre a publicação', !!row && row.logo && row.act === 'st-post', JSON.stringify(row));

  sql(`UPDATE users SET is_admin = 0 WHERE id = '${A.me.id}'`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
