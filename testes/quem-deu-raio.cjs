/* A) "Quem deu raio": tocar no número de raios abre a lista (30 em 30, só quando abre), com Pesquisar, selo, região,
      botão Mensagem, toque no nome/foto que abre o perfil. Anônimo (perfil em modo anônimo) nunca mostra nome, foto,
      perfil nem mensagem; votos de enquete não aparecem; suspenso e conta apagada não aparecem; o raio da UniRad
      aparece como UniRad com o selo oficial. Só raio: "raio(s)"; nunca "curtida".
   B) Raio dado atuando como UniRad é da UniRad (separado do raio pessoal do fundador), nos posts e nos comentários.
   Precisa do wrangler dev em :8787. Uso: node testes/quem-deu-raio.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const errs = [];
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b, h });
  let k = 0;
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); const pg = await c.newPage();
    pg.on('pageerror', (e) => errs.push(nome + ': ' + e.message));
    await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `qr${k++}x${stamp}@ex.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null;
    return { c, pg, r, id: me && me.id };
  };
  const ATU = { 'x-atuar': 'unirad' };
  const F = await conta('Fundador Raio'); rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  const A = await conta('Autora Post'), V = await conta('Vera Verificada'), An = await conta('Anita Escondida', { anon: true });
  const E = await conta('Estela Estudante', { kind: 'estudante', mat: `QR${tag.toUpperCase()}1`, school: 'Escola Técnica Teste', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  const Ea = await conta('Eduarda Estanon', { kind: 'estudante', mat: `QR${tag.toUpperCase()}2`, school: 'Escola Técnica Teste', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined, anon: true });
  const S = await conta('Sergio Suspenso'), D = await conta('Davi Apagado'), Bk = await conta('Bia Bloqueou'), O = await conta('Olavo Olhador');
  check('dados prontos', [F, A, V, An, E, Ea, S, D, Bk, O].every((x) => x.r.s === 201), [F, A, V, An, E, Ea, S, D, Bk, O].map((x) => x.r.s).join(' '));
  rows(`UPDATE users SET verified = 1 WHERE id = '${V.id}'`);
  const foto = (rows("SELECT avatar FROM users WHERE avatar LIKE 'av-%' LIMIT 1")[0] || {}).avatar || 'av-teste.jpg';
  rows(`UPDATE users SET avatar = '${foto}' WHERE id IN ('${V.id}', '${An.id}')`);
  const post = (await api(A.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', anon: false, text: `Enquete com raios ${tag}`, poll: ['Manhã', 'Noite'] })).d.id;

  /* ===== B) raio pessoal x raio da UniRad ===== */
  check('fundador dá raio na conta pessoal', (await api(F.pg, 'POST', `/api/posts/${post}/like`)).s === 200);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const feedOf = async (h) => ((await api(F.pg, 'GET', `/api/posts?scope=brasil&cat=tudo`, null, h)).d.posts || []).find((p) => p.id === post);
  const pOfc0 = await feedOf(ATU), pMe0 = await feedOf({});
  check('ERRO B corrigido: atuando como UniRad, o raio pessoal NÃO aparece como dado', pOfc0 && pOfc0.liked === false, JSON.stringify(pOfc0 && { l: pOfc0.liked, n: pOfc0.likes }));
  check('na conta pessoal continua dado', pMe0 && pMe0.liked === true);
  check('raio como UniRad', (await api(F.pg, 'POST', `/api/posts/${post}/like`, null, ATU)).s === 200);
  const lk = rows(`SELECT user_id FROM likes WHERE post_id = '${post}' ORDER BY user_id`).map((r) => r.user_id);
  check('o raio da UniRad é gravado como UniRad, separado do pessoal', lk.includes('unirad') && lk.includes(F.id) && lk.length === 2, lk.join(','));
  const pOfc1 = await feedOf(ATU);
  check('como UniRad: aparece dado, contagem 2', pOfc1.liked === true && pOfc1.likes === 2);
  check('tirar o raio da UniRad não mexe no pessoal', (await api(F.pg, 'POST', `/api/posts/${post}/like`, null, ATU)).s === 200 && (await feedOf({})).liked === true && (await feedOf(ATU)).liked === false);
  await api(F.pg, 'POST', `/api/posts/${post}/like`, null, ATU);
  /* comentário */
  const cm = (await api(A.pg, 'POST', `/api/posts/${post}/comments`, { text: `comentário ${tag}` })).d.id;
  await api(F.pg, 'POST', `/api/comments/${cm}/like`, null, ATU);
  check('raio em comentário como UniRad também é da UniRad', rows(`SELECT user_id FROM comment_likes WHERE comment_id = '${cm}'`).map((r) => r.user_id).join() === 'unirad');

  /* ===== A) quem deu raio ===== */
  for (const x of [V, An, E, Ea, S, D, Bk]) await api(x.pg, 'POST', `/api/posts/${post}/like`, { reaction: 'raio' });
  await api(O.pg, 'POST', `/api/posts/${post}/vote`, { opt: 0 }); /* votou, não deu raio */
  rows(`UPDATE users SET suspended = 1 WHERE id = '${S.id}'`);
  await api(D.pg, 'DELETE', '/api/me', { password: 'senha12345' });
  await api(Bk.pg, 'POST', '/api/chats', { userId: O.id });
  rows(`INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES ('${Bk.id}', '${O.id}', 1)`);
  const L = await api(O.pg, 'GET', `/api/posts/${post}/likers`);
  const ppl = L.d.people || [];
  const byName = (n) => ppl.find((x) => x.name && x.name.startsWith(n));
  check('a lista abre para quem vê o post', L.s === 200, L.s);
  check('UniRad aparece como UniRad (oficial)', ppl.some((x) => x.official && x.name === 'UniRad' && x.id === 'unirad'));
  check('o fundador (conta pessoal) aparece com o próprio nome', !!byName('Fundador Raio'));
  const v = byName('Vera');
  check('pessoa comum: nome, foto, função, região e selo azul', v && v.avatar === foto && v.role === 'Técnico em Radiologia' && v.region === 7 && v.verified === true && v.id === V.id, JSON.stringify(v || {}).slice(0, 160));
  const e = byName('Estela');
  check('estudante: selo amarelo (student)', e && e.student === true && !e.verified);
  const anon = ppl.filter((x) => x.anon);
  check('perfil anônimo: "Profissional anônimo", sem id, foto ou nome', anon.some((x) => x.name === 'Profissional anônimo' && !x.id && !x.avatar) && !JSON.stringify(L.d).includes('Anita') && !JSON.stringify(L.d).includes(An.id), JSON.stringify(anon));
  check('estudante anônima: "Estudante anônimo"', anon.some((x) => x.name === 'Estudante anônimo' && !x.id) && !JSON.stringify(L.d).includes('Eduarda'));
  check('suspenso não aparece', !JSON.stringify(L.d).includes(S.id));
  check('conta apagada não aparece', !JSON.stringify(L.d).includes('Davi'));
  check('bloqueio (nos dois sentidos) esconde a pessoa', !JSON.stringify(L.d).includes(Bk.id));
  check('quem só votou na enquete não aparece', !JSON.stringify(L.d).includes(O.id));
  check('contagem total no topo e só raio', L.d.total >= 7 && Object.keys(L.d.rx).join() === 'raio', JSON.stringify({ t: L.d.total, rx: L.d.rx }));
  const Lq = await api(O.pg, 'GET', `/api/posts/${post}/likers?q=Vera`);
  check('Pesquisar acha pelo nome', (Lq.d.people || []).length === 1 && Lq.d.people[0].id === V.id);
  const Lqa = await api(O.pg, 'GET', `/api/posts/${post}/likers?q=Anita`);
  check('Pesquisar NÃO acha anônimo pelo nome verdadeiro', (Lqa.d.people || []).length === 0);
  const Lqu = await api(O.pg, 'GET', `/api/posts/${post}/likers?q=unirad`);
  check('Pesquisar acha a UniRad', (Lqu.d.people || []).some((x) => x.official));
  /* 30 em 30 */
  const nInit = rows(`SELECT COUNT(*) AS n FROM likes WHERE post_id = '${post}'`)[0].n;
  rows(`INSERT OR IGNORE INTO likes (post_id, user_id, reaction) SELECT '${post}', id, 'raio' FROM users WHERE suspended = 0 AND anon_default = 0 AND is_admin = 0 AND id NOT IN ('${O.id}','${Bk.id}') AND id NOT IN (SELECT user_id FROM likes WHERE post_id = '${post}') LIMIT 40`);
  const nAll = rows(`SELECT COUNT(*) AS n FROM likes WHERE post_id = '${post}'`)[0].n;
  const p1 = await api(O.pg, 'GET', `/api/posts/${post}/likers`);
  check('primeira página: 30 e "tem mais"', p1.d.people.length === 30 && p1.d.more === true && p1.d.next > 0, `${p1.d.people.length} ${p1.d.more}`);
  const p2 = await api(O.pg, 'GET', `/api/posts/${post}/likers?before=${p1.d.next}`);
  const ids1 = new Set(p1.d.people.map((x) => x.id || x.name + Math.random()));
  check('segunda página continua sem repetir', p2.s === 200 && p2.d.people.length > 0 && !p2.d.people.some((x) => x.id && ids1.has(x.id)), `${p2.d.people.length} (total ${nAll}, antes ${nInit})`);
  /* post privado: quem não segue não vê a lista */
  const Pv = await conta('Pri Privada'); rows(`UPDATE users SET is_private = 1 WHERE id = '${Pv.id}'`);
  const pvPost = (await api(Pv.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post privado ${tag}` })).d.id;
  await api(Pv.pg, 'POST', `/api/posts/${pvPost}/like`);
  check('post de perfil privado: quem não segue não vê quem deu raio', (await api(O.pg, 'GET', `/api/posts/${pvPost}/likers`)).s === 403);
  const post2 = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Só raio ${tag}` })).d.id;
  await api(V.pg, 'POST', `/api/posts/${post2}/like`);
  /* post com pessoas variadas (para a tela) e uma reação diferente: o texto vira "reações" */
  const post3 = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Variado ${tag}` })).d.id;
  for (const x of [V, An, E]) await api(x.pg, 'POST', `/api/posts/${post3}/like`);
  await api(Ea.pg, 'POST', `/api/posts/${post3}/like`, { reaction: 'apoio' });
  await api(F.pg, 'POST', `/api/posts/${post3}/like`, null, ATU);

  /* ===== tela ===== */
  await O.pg.goto(B + '/'); await O.pg.waitForTimeout(2500);
  await O.pg.evaluate(() => document.querySelector('main .vtabs button[data-v="brasil"]')?.click()); await O.pg.waitForTimeout(2000);
  const reqs = []; O.pg.on('request', (r) => { if (r.url().includes('/likers')) reqs.push(r.url()); });
  await O.pg.waitForTimeout(500);
  check('nada carregado antes de abrir', reqs.length === 0);
  const num = await O.pg.evaluate((id) => { const s = document.querySelector(`.act[data-action="like"][data-id="${id}"] .qrn`); return s ? s.textContent : null; }, post2);
  check('o número de raios fica no mesmo lugar', num === '1', num);
  await O.pg.evaluate((id) => document.querySelector(`.act[data-action="like"][data-id="${id}"] .qrn`).click(), post2); await O.pg.waitForTimeout(1500);
  const t1 = await O.pg.evaluate(() => ({ title: document.querySelector('#gsheet h3')?.textContent, top: document.querySelector('.qrtop')?.textContent, rows: document.querySelectorAll('.qrrow').length, search: document.querySelector('#qrq')?.placeholder, body: document.body.innerText }));
  check('tocar no número abre "Quem deu raio"', t1.title === 'Quem deu raio', t1.title);
  check('só raio: "1 raio" (nunca "curtida")', t1.top === '1 raio' && !/curtid/i.test(t1.body), t1.top);
  check('campo "Pesquisar"', t1.search === 'Pesquisar');
  check('carregou ao abrir (um pedido)', reqs.length === 1, reqs.length);
  check('tocar no número não deu raio', rows(`SELECT COUNT(*) AS n FROM likes WHERE post_id = '${post2}' AND user_id = '${O.id}'`)[0].n === 0);
  await O.pg.evaluate(() => document.querySelector('[data-action="close-modal"]').click()); await O.pg.waitForTimeout(400);
  /* post com pessoas variadas */
  await O.pg.evaluate((id) => document.querySelector(`.act[data-action="like"][data-id="${id}"] .qrn`).click(), post3); await O.pg.waitForTimeout(1800);
  const t2 = await O.pg.evaluate((ids) => {
    const rs = [...document.querySelectorAll('.qrrow')];
    const v = rs.find((r) => r.querySelector(`[data-id="${ids.v}"]`));
    const an = rs.find((r) => r.textContent.includes('Profissional anônimo'));
    const of = rs.find((r) => r.textContent.includes('UniRad'));
    return { n: rs.length, top: document.querySelector('.qrtop')?.textContent,
      v: v && { img: !!v.querySelector('img.avatar'), selo: !!v.querySelector('.vchk'), msg: !!v.querySelector('[data-action="lk-msg"]'), tap: !!v.querySelector(`[data-action="view-user"][data-id="${ids.v}"]`), sub: v.querySelector('small')?.textContent },
      an: an && { act: !!an.querySelector('[data-action]'), img: !!an.querySelector('img') },
      of: of && { logo: !!of.querySelector('.avofc svg'), selo: !!of.querySelector('.ochk'), msg: !!of.querySelector('[data-action="lk-msg"]') },
      apoio: rs.some((r) => r.textContent.includes('Estudante anônimo') && r.querySelector('.qrrx img[alt="🤝"]')), top2: document.querySelector('.qrtop')?.textContent, topE: !!document.querySelector('.qrtop img[alt="🤝"]') };
  }, { v: V.id });
  check('5 reações, uma delas apoio: "5 reações" com os emojis', t2.n === 5 && /^5 reações/.test(t2.top2 || '') && t2.topE && t2.apoio, JSON.stringify({ n: t2.n, t: t2.top2 }));
  check('linha: foto, nome, selo, função · região e botão Mensagem', t2.v && t2.v.img && t2.v.selo && t2.v.msg && t2.v.tap && /Técnico em Radiologia · /.test(t2.v.sub || ''), JSON.stringify(t2.v));
  check('linha anônima: sem foto, sem perfil, sem mensagem', t2.an && !t2.an.act && !t2.an.img, JSON.stringify(t2.an));
  check('UniRad com a logo e o selo oficial, sem Mensagem', t2.of && t2.of.logo && t2.of.selo && !t2.of.msg, JSON.stringify(t2.of));
  await O.pg.fill('#qrq', 'Vera'); await O.pg.waitForTimeout(1500);
  check('Pesquisar na tela', await O.pg.evaluate(() => { const r = [...document.querySelectorAll('.qrrow')]; return r.length === 1 && r[0].textContent.includes('Vera'); }));
  await O.pg.evaluate((id) => document.querySelector(`.qrrow .fname[data-id="${id}"]`).click(), V.id); await O.pg.waitForTimeout(1500);
  check('tocar no nome abre o perfil', await O.pg.evaluate((id) => !!document.querySelector(`[data-action="chat-with"][data-id="${id}"]`), V.id));
  await O.pg.evaluate(() => document.querySelector('[data-action="close-modal"]').click()); await O.pg.waitForTimeout(600);
  await O.pg.evaluate(() => document.querySelector('[data-action="lk-msg"]').click()); await O.pg.waitForTimeout(1500);
  check('"Mensagem" abre a conversa', await O.pg.evaluate(() => !!document.querySelector('.chatfs.chat') && /Vera/.test(document.querySelector('.chatfs.chat .chwho')?.textContent || '')));
  /* a enquete com muitos raios: 30 de cada vez */
  await O.pg.goto(B + '/'); await O.pg.waitForTimeout(2500);
  await O.pg.evaluate(() => document.querySelector('main .vtabs button[data-v="brasil"]')?.click()); await O.pg.waitForTimeout(2000);
  await O.pg.evaluate((id) => document.querySelector(`.act[data-action="like"][data-id="${id}"] .qrn`).click(), post); await O.pg.waitForTimeout(1800);
  check('lista: 30 de cada vez', await O.pg.evaluate(() => document.querySelectorAll('.qrrow').length) === 30);
  check('quem só votou não aparece na tela', await O.pg.evaluate(() => ![...document.querySelectorAll('.qrrow')].some((r) => r.textContent.includes('Olavo'))));
  await O.pg.evaluate(() => { const s = document.querySelector('#gsheet'); s.scrollTop = s.scrollHeight; document.getElementById('qrmore')?.scrollIntoView(); }); await O.pg.waitForTimeout(2000);
  check('rolar carrega mais 30', await O.pg.evaluate(() => document.querySelectorAll('.qrrow').length) > 30);
  /* tocar no raio (fora do número) continua dando raio */
  await O.pg.goto(B + '/'); await O.pg.waitForTimeout(2500);
  await O.pg.evaluate(() => document.querySelector('main .vtabs button[data-v="brasil"]')?.click()); await O.pg.waitForTimeout(2000);
  await O.pg.evaluate((id) => document.querySelector(`.act[data-action="like"][data-id="${id}"] svg`).dispatchEvent(new MouseEvent('click', { bubbles: true })), post2); await O.pg.waitForTimeout(1200);
  check('tocar no ícone do raio continua dando raio', rows(`SELECT COUNT(*) AS n FROM likes WHERE post_id = '${post2}' AND user_id = '${O.id}'`)[0].n === 1);

  check('sem erros de JavaScript', !errs.length, errs.slice(0, 3).join(' | '));
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
