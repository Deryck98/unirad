/* Correções do perfil (teste no celular do PR #57):
   1) @menção ao digitar (comentário, legenda e bio): "@" sozinho já lista quem eu sigo, primeiro por interação recente
      (mensagens, comentários, curtidas, status vistos; nada anônimo conta), depois A–Z; o UniRad entra como qualquer conta.
      Digitando, filtra quem eu sigo e depois outras contas. Bloqueio nos dois sentidos e perfil privado respeitados.
   2) @menção abre o perfil no comentário, na legenda e na bio (inclusive @UniRad); quem não existe ou está bloqueado fica texto.
   3) Perfil oficial igual a um comum: emblema centralizado (80% do círculo) também na foto ampliada; "posts" rola até a grade;
      "seguidores" e "seguindo" abrem a lista (em qualquer perfil público; privado só para quem segue; sem bloqueados);
      botão Compartilhar, inclusive pela conversa e pelo link /p/unirad.
   4) Links: no perfil aparece o TÍTULO do 1º link (sem título, o endereço sem https:// e www.); "e outros N" abre a lista com título e endereço.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/perfil-correcoes.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const mig = path.join(ROOT, 'migrations', '0034_perfil_links.sql');
  if (fs.existsSync(mig)) { try { sql('SELECT links FROM users LIMIT 1'); } catch { execSync(`npx wrangler d1 execute unirad-db --local --file "${mig}"`, { cwd: ROOT, stdio: 'pipe' }); } }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, dev, tema = 'claro') => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, tema);
    const pg = await c.newPage(); pg.setDefaultTimeout(5000); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `pc${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me, name: `${nome} ${tag}` };
  };
  const btn = (pg, action, data = {}) => pg.evaluate(({ action, data }) => { const b = document.createElement('button'); b.dataset.action = action; Object.assign(b.dataset, data); document.body.appendChild(b); b.click(); b.remove(); }, { action, data });
  const fecha = async (pg) => { for (let k = 0; k < 5; k++) { await pg.evaluate(() => { const b = document.querySelector('[data-action="close-modal"]'); if (b) b.click(); }); await sleep(300); } };

  const J = await conta('Juliana Menção', devices['iPhone 13']);
  const Ga = await conta('Gabriela Amiga');
  const Di = await conta('Diego Amigo');
  const Ca = await conta('Carla Amiga');
  const Ze = await conta('Zélia Amiga');
  const Bk = await conta('Bloqueado Porjuliana');
  const Bm = await conta('Bloqueador Dejuliana');
  const Pu = await conta('Bia Publica');
  const Pv = await conta('Bia Privada');
  await api(Pv.pg, 'PATCH', '/api/me/private', { private: true }).catch(() => {});
  sql(`UPDATE users SET is_private = 1 WHERE id = '${Pv.me.id}'`);
  for (const X of [Ga, Di, Ca, Ze, Bk, Bm]) await api(J.pg, 'POST', `/api/users/${X.me.id}/follow`);
  /* toda conta nova já segue o UniRad; a Bia Pública deixa de seguir (o mesmo botão alterna) */
  const ofc0 = (await api(J.pg, 'GET', '/api/users/unirad')).d.user; if (ofc0.state !== 'ok') await api(J.pg, 'POST', '/api/users/unirad/follow');
  if ((await api(Pu.pg, 'GET', '/api/users/unirad')).d.user.state === 'ok') await api(Pu.pg, 'POST', '/api/users/unirad/follow');
  await api(Bk.pg, 'POST', `/api/users/${Ze.me.id}/follow`);
  /* interações: 3 mensagens com a Gabriela (9), 1 comentário aberto na Zélia (2), 1 curtida no Diego (1); comentário ANÔNIMO na Carla não conta */
  await api(Ga.pg, 'POST', `/api/users/${J.me.id}/follow`);
  const ch = (await api(J.pg, 'POST', '/api/chats', { userId: Ga.me.id })).d;
  for (let i = 0; i < 3; i++) await api(J.pg, 'POST', `/api/chats/${ch.id}/messages`, { text: 'oi ' + i });
  const post = async (X, text, extra = {}) => { const r = await api(X.pg, 'POST', '/api/posts', { cat: 'geral', text, anon: false, scope: 'brasil', ...extra }); return r.d && (r.d.id || (r.d.post && r.d.post.id)); };
  const pDi = await post(Di, `Plantão na TC ${tag}`), pZe = await post(Ze, `Curso de RM ${tag}`), pCa = await post(Ca, `Escala ${tag}`);
  await api(J.pg, 'POST', `/api/posts/${pDi}/like`);
  await api(J.pg, 'POST', `/api/posts/${pZe}/comments`, { text: 'Boa!', anon: false });
  await api(J.pg, 'POST', `/api/posts/${pCa}/comments`, { text: 'Anônimo aqui', anon: true });
  await api(J.pg, 'POST', `/api/posts/${pCa}/comments`, { text: 'De novo', anon: true });
  await api(J.pg, 'POST', `/api/users/${Bk.me.id}/block`);
  await api(Bm.pg, 'POST', `/api/users/${J.me.id}/block`);

  /* ---------- 1) sugestões de @ (servidor) ---------- */
  try {
  const sg = await api(J.pg, 'GET', '/api/mention-suggest?q=');
  check('existe a lista de sugestões de @', sg.s === 200 && Array.isArray(sg.d && sg.d.people), String(sg.s));
  const L = (sg.d && sg.d.people) || [];
  const nm = L.map((x) => x.name);
  check('"@" sozinho: só quem eu sigo (5: 4 amigos + UniRad)', L.length === 5 && L.every((x) => x.f === 1), JSON.stringify(nm));
  check('ordem por interação: Gabriela (mensagens) > Zélia (comentário) > Diego (curtida)', nm[0] === Ga.name && nm[1] === Ze.name && nm[2] === Di.name, JSON.stringify(nm));
  check('depois em ordem alfabética, com o UniRad no meio (sem fixar no topo)', nm[3] === Ca.name && nm[4] === 'UniRad' && L[4].official === true, JSON.stringify(nm));
  check('comentário anônimo não conta como interação (Carla fica na ordem alfabética)', nm.indexOf(Ca.name) === 3);
  check('bloqueio nos dois sentidos: nem quem eu bloqueei nem quem me bloqueou', !nm.includes(Bk.name) && !nm.includes(Bm.name));
  const sGa = (await api(J.pg, 'GET', '/api/mention-suggest?q=gab')).d.people;
  check('digitando "@gab": quem eu sigo aparece primeiro', sGa.length >= 1 && sGa[0].name === Ga.name && sGa[0].f === 1, JSON.stringify(sGa.slice(0, 3).map((x) => x.name)));
  const sZe = (await api(J.pg, 'GET', '/api/mention-suggest?q=zel')).d.people;
  check('busca sem acento acha "Zélia"', sZe.some((x) => x.name === Ze.name && x.f === 1), JSON.stringify(sZe.slice(0, 3).map((x) => x.name)));
  const sBia = ((await api(J.pg, 'GET', `/api/mention-suggest?q=${encodeURIComponent('bia publica ' + tag)}`)).d?.people || []).concat(((await api(J.pg, 'GET', `/api/mention-suggest?q=${encodeURIComponent('bia privada ' + tag)}`)).d?.people || []));
  check('depois de quem eu sigo, outras contas da busca (perfil público)', sBia.some((x) => x.name === Pu.name && x.f === 0));
  check('perfil privado que eu não sigo não aparece', !sBia.some((x) => x.name === Pv.name));
  const sBl = ((await api(J.pg, 'GET', `/api/mention-suggest?q=bloque`)).d?.people || []);
  check('busca também esconde bloqueados', !sBl.some((x) => x.name === Bk.name || x.name === Bm.name), JSON.stringify(sBl.map((x) => x.name)));
  const sUr = (await api(Pu.pg, 'GET', '/api/mention-suggest?q=unir')).d.people;
  check('quem não segue o UniRad acha a conta oficial digitando', sUr.some((x) => x.official && x.f === 0));
  } catch (e) { check('1) sugestões de @ (servidor): parou com erro', false, String(e.message).split('\n')[0]); await fecha(J.pg).catch(() => {}); await fecha(Ze.pg).catch(() => {}); }

  /* ---------- 1) lista de @ na tela ---------- */
  try {
  await J.pg.goto(B + '/'); await sleep(3500);
  await btn(J.pg, 'open-comments', { id: pDi }); await sleep(1500);
  await J.pg.click('#cin'); await J.pg.keyboard.type('@', { delay: 30 }); await sleep(1500);
  const ml = await J.pg.evaluate(() => { const l = document.getElementById('mlist'); return l && !l.hidden ? { rows: [...l.querySelectorAll('.mrow')].map((r) => r.textContent), oy: getComputedStyle(l).overflowY, img: l.querySelectorAll('.avatar, .avofc').length } : null; });
  check('comentário: "@" sozinho abre a lista de quem eu sigo', !!ml && ml.rows.length === 5, JSON.stringify(ml));
  check('lista: foto, nome e @nome; primeiro a Gabriela', !!ml && ml.img === 5 && ml.rows[0].includes(Ga.name) && ml.rows[0].includes('@' + Ga.name), JSON.stringify(ml && ml.rows[0]));
  check('lista rola para ver mais', !!ml && ml.oy === 'auto');
  await J.pg.locator('#mlist .mrow').first().click(); await sleep(400);
  check('tocar na sugestão escreve "@Nome "', (await J.pg.inputValue('#cin')) === `@${Ga.name} `, await J.pg.inputValue('#cin'));
  await J.pg.fill('#cin', ''); await fecha(J.pg);
  await btn(J.pg, 'new-post'); await sleep(1200);
  await J.pg.click('form[data-form=post] textarea[name=text]'); await J.pg.keyboard.type('Oi @', { delay: 30 }); await sleep(1500);
  check('legenda do post: "@" sozinho abre a lista', await J.pg.evaluate(() => { const l = document.getElementById('pmlist'); return !!l && !l.hidden && l.querySelectorAll('.mrow').length === 5; }));
  await fecha(J.pg);
  await btn(J.pg, 'edit-profile'); await sleep(1200);
  await J.pg.click('form[data-form=profile] textarea[name=bio]'); await J.pg.keyboard.type(' @', { delay: 30 }); await sleep(1500);
  check('bio: "@" abre a lista', await J.pg.evaluate(() => { const l = document.getElementById('bmlist'); return !!l && !l.hidden && l.querySelectorAll('.mrow').length === 5; }));
  await fecha(J.pg);
  } catch (e) { check('1) lista de @ na tela: parou com erro', false, String(e.message).split('\n')[0]); await fecha(J.pg).catch(() => {}); await fecha(Ze.pg).catch(() => {}); }

  /* ---------- 2) @menção clicável ---------- */
  try {
  await api(J.pg, 'POST', `/api/posts/${pDi}/comments`, { text: `oi @${Ga.name} e @UniRad, @Ninguém Existe e @${Bk.name}`, anon: false });
  const fd = (await api(J.pg, 'GET', `/api/posts?one=${pDi}`)).d;
  const fp = fd && fd.posts && fd.posts.find((p) => p.id === pDi);
  const cmt = fp && fp.comments.find((c) => c.text.startsWith('oi @'));
  const cids = ((cmt && cmt.mentions) || []).map((x) => x.id);
  check('comentário: servidor resolve @Nome e @UniRad', cids.includes(Ga.me.id) && cids.includes('unirad'), JSON.stringify(cmt && cmt.mentions));
  check('comentário: bloqueado e inexistente não viram link', !cids.includes(Bk.me.id) && cids.length === 2, JSON.stringify(cids));
  await J.pg.goto(B + '/'); await sleep(3000);
  await btn(J.pg, 'open-comments', { id: pDi }); await sleep(1800);
  const cm = await J.pg.evaluate(() => [...document.querySelectorAll('.ctext button.mention')].map((b) => b.dataset.id + '|' + b.textContent));
  check('comentário: @Nome e @UniRad clicáveis na tela', cm.length === 2 && cm.some((x) => x.startsWith('unirad|@UniRad')), JSON.stringify(cm));
  await J.pg.click('#cin'); await J.pg.keyboard.type(`agora @${Ze.name} `, { delay: 10 }); await J.pg.keyboard.press('Enter'); await sleep(2500);
  check('comentário recém-enviado: @menção já clicável (sem recarregar)', await J.pg.evaluate((id) => [...document.querySelectorAll('.ctext button.mention')].some((b) => b.dataset.id === id), Ze.me.id));
  await J.pg.locator('.ctext button.mention[data-id="unirad"]').first().click(); await sleep(2000);
  check('tocar no @UniRad do comentário abre o perfil oficial', await J.pg.evaluate(() => !!document.querySelector('.ofcp')));
  await fecha(J.pg);
  const pJ = await post(J, `Valeu @UniRad e @${Di.name}!`, { mentions: [{ id: Di.me.id, name: Di.name }] });
  await J.pg.goto(B + '/'); await sleep(3500);
  const pm = await J.pg.evaluate((id) => { const a = document.querySelector(`[data-pid="${id}"], #p-${id}, article[data-id="${id}"]`); const root = a || document; return [...root.querySelectorAll('.body button.mention')].map((b) => b.dataset.id); }, pJ);
  check('legenda: @UniRad e @Nome clicáveis', pm.includes('unirad') && pm.includes(Di.me.id), JSON.stringify(pm));
  await J.pg.locator('.body button.mention[data-id="unirad"]').first().click(); await sleep(2000);
  check('tocar no @UniRad da legenda abre o perfil oficial', await J.pg.evaluate(() => !!document.querySelector('.ofcp')));
  await fecha(J.pg);
  await api(J.pg, 'PATCH', '/api/me', { bio: `Amiga da @${Ga.name} e do @UniRad`, trainings: '', experience: '' });
  const vJ = await Ze.pg.evaluate(() => 0); void vJ;
  await Ze.pg.goto(B + '/'); await sleep(3000);
  await btn(Ze.pg, 'view-user', { id: J.me.id }); await sleep(2200);
  const bm = await Ze.pg.evaluate(() => [...document.querySelectorAll('.ubio button.mention')].map((b) => b.dataset.id));
  check('bio: @Nome e @UniRad clicáveis', bm.includes(Ga.me.id) && bm.includes('unirad'), JSON.stringify(bm));
  await Ze.pg.locator('.ubio button.mention[data-id="unirad"]').click(); await sleep(2000);
  check('tocar no @UniRad da bio abre o perfil oficial', await Ze.pg.evaluate(() => !!document.querySelector('.ofcp')));
  await fecha(Ze.pg);
  } catch (e) { check('2) @menção clicável: parou com erro', false, String(e.message).split('\n')[0]); await fecha(J.pg).catch(() => {}); await fecha(Ze.pg).catch(() => {}); }

  /* ---------- 3) perfil oficial = perfil comum ---------- */
  try {
  await btn(J.pg, 'view-user', { id: 'unirad' }); await sleep(2500);
  const em = await J.pg.evaluate(() => { const a = document.querySelector('.ofcp .pig .avofc'), s = a && a.querySelector('svg'); if (!s) return null; const A = a.getBoundingClientRect(), S = s.getBoundingClientRect(), cs = getComputedStyle(a), bw = parseFloat(cs.borderLeftWidth) || 0; const iw = A.width - 2 * bw; return { ratio: S.width / iw, l: S.left - A.left - bw, r: A.right - bw - S.right, t: S.top - A.top - bw, b: A.bottom - bw - S.bottom, src: (document.querySelector('.ofcp [data-src]') || {}).dataset.src || '' }; });
  check('emblema ocupa 80% do círculo da foto', !!em && Math.abs(em.ratio - 0.8) < 0.03, JSON.stringify(em));
  check('emblema centralizado (mesma folga dos dois lados)', !!em && Math.abs(em.l - em.r) <= 1 && Math.abs(em.t - em.b) <= 1, JSON.stringify(em));
  check('foto ampliada usa o mesmo desenho (não o ícone quadrado do app)', !!em && em.src.startsWith('data:image/svg+xml') && !em.src.includes('icon-512'));
  const st = await J.pg.evaluate(() => [...document.querySelectorAll('.ofcp .ustats > *')].map((e) => e.tagName + ':' + (e.dataset.action || '')));
  check('posts, seguidores e seguindo são tocáveis', st.length === 3 && st.every((x) => x.startsWith('BUTTON:u-')), JSON.stringify(st));
  check('perfil oficial tem Compartilhar', await J.pg.evaluate(() => !!document.querySelector('.ofcp [data-action="share-profile"][data-id="unirad"]')));
  const y0 = await J.pg.evaluate(() => document.getElementById('upostsec').getBoundingClientRect().top);
  await J.pg.locator('.ofcp .ustats [data-action="u-posts"]').click(); await sleep(1200);
  const y1 = await J.pg.evaluate(() => document.getElementById('upostsec').getBoundingClientRect().top);
  check('"posts" rola até as publicações', y1 < y0 - 50 && y1 < 260, `${Math.round(y0)} → ${Math.round(y1)}`);
  await J.pg.locator('.ofcp .ustats [data-t="followers"]').click(); await sleep(1500);
  const fl = await J.pg.evaluate(() => ({ t: (document.querySelector('.sheet h3') || {}).textContent || '', rows: [...document.querySelectorAll('.ulist .ulrow')].map((r) => r.textContent) }));
  check('"seguidores" do UniRad abre a lista (e eu estou nela)', fl.t.startsWith('Seguidores') && fl.rows.some((x) => x.includes('Juliana Menção')), JSON.stringify(fl).slice(0, 200));
  await J.pg.evaluate(() => { const b = document.querySelector('[data-action="close-modal"]'); if (b) b.click(); }); await sleep(600);
  check('voltar da lista volta ao perfil oficial', await J.pg.evaluate(() => !!document.querySelector('.ofcp')));
  await J.pg.locator('.ofcp .ustats [data-t="following"]').click(); await sleep(1500);
  check('"seguindo" do UniRad abre a lista (vazia)', await J.pg.evaluate(() => ((document.querySelector('.sheet h3') || {}).textContent || '').startsWith('Seguindo') && document.querySelectorAll('.ulist .ulrow').length === 0));
  await fecha(J.pg);
  const sh = await api(J.pg, 'POST', `/api/chats/${ch.id}/messages`, { kind: 'profile', ref: 'unirad' });
  check('compartilhar o perfil oficial pela conversa', sh.s === 200 || sh.s === 201, JSON.stringify(sh).slice(0, 160));
  const co = (await api(Ga.pg, 'GET', `/api/chats/${ch.id}`)).d;
  const card = co && (co.messages || []).map((x) => x.card).find((x) => x && x.id === 'unirad');
  check('cartão do perfil oficial na conversa', !!card && card.official === true && card.name === 'UniRad', JSON.stringify(card));
  const pg2 = await J.pg.evaluate(async () => { const r = await fetch('/p/unirad'); return { s: r.status, t: (await r.text()).match(/<title>([^<]*)/)?.[1] }; });
  check('link /p/unirad abre a página do perfil oficial', pg2.s === 200 && /UniRad/.test(pg2.t || ''), JSON.stringify(pg2));
  } catch (e) { check('3) perfil oficial = perfil comum: parou com erro', false, String(e.message).split('\n')[0]); await fecha(J.pg).catch(() => {}); await fecha(Ze.pg).catch(() => {}); }

  /* ---------- 3) listas em perfis comuns ---------- */
  try {
  const zf = await api(J.pg, 'GET', `/api/users/${Ze.me.id}/followers`);
  check('perfil público: seguidores abre para quem não é o dono', zf.s === 200 && zf.d.people.some((x) => x.id === J.me.id), String(zf.s));
  check('lista não mostra quem eu bloqueei', zf.s === 200 && !zf.d.people.some((x) => x.id === Bk.me.id));
  const zfG = await api(Ga.pg, 'GET', `/api/users/${Ze.me.id}/followers`);
  check('...mas outra pessoa vê esse seguidor', zfG.s === 200 && zfG.d.people.some((x) => x.id === Bk.me.id));
  check('perfil privado: lista fechada para quem não segue', (await api(J.pg, 'GET', `/api/users/${Pv.me.id}/followers`)).s === 403);
  check('perfil privado: o dono vê a própria lista', (await api(Pv.pg, 'GET', `/api/users/${Pv.me.id}/following`)).s === 200);
  check('quem me bloqueou: lista não abre', (await api(J.pg, 'GET', `/api/users/${Bm.me.id}/followers`)).s === 404);
  await btn(J.pg, 'view-user', { id: Ze.me.id }); await sleep(2500);
  await J.pg.locator('.uhero .ustats [data-t="followers"]').click(); await sleep(1500);
  check('perfil comum: tocar em "seguidores" abre a lista', await J.pg.evaluate(() => document.querySelectorAll('.ulist .ulrow').length >= 1));
  await fecha(J.pg);
  } catch (e) { check('3) listas em perfis comuns: parou com erro', false, String(e.message).split('\n')[0]); await fecha(J.pg).catch(() => {}); await fecha(Ze.pg).catch(() => {}); }

  /* ---------- 4) links: título (ou endereço) no perfil ---------- */
  try {
  const linha = async (pg, id) => { await btn(pg, 'view-user', { id }); await sleep(2300); const r = await pg.evaluate(() => [...document.querySelectorAll('.uhero .plinks .plink')].map((b) => b.textContent)); return r; };
  await api(J.pg, 'PATCH', '/api/me', { links: [{ url: 'https://wa.me/5511999990000', title: 'WhatsApp' }, { url: 'https://www.unirad.app.br/sobre', title: '' }] });
  const lk = await linha(Ze.pg, J.me.id);
  check('com título: o perfil mostra o título do 1º link e "outros 1"', lk[0] === 'WhatsApp' && lk[1] === 'outros 1', JSON.stringify(lk));
  await Ze.pg.locator('.uhero .plinks [data-action="links-list"]').click(); await sleep(800);
  const ll = await Ze.pg.evaluate(() => [...document.querySelectorAll('.lkitem')].map((x) => x.querySelector('b').textContent + '|' + x.querySelector('small').textContent));
  check('"e outros 1" abre a lista com título e endereço (sem título: o endereço)', ll[0] === 'WhatsApp|wa.me/5511999990000' && ll[1] === 'unirad.app.br|unirad.app.br/sobre', JSON.stringify(ll));
  await fecha(Ze.pg);
  await linha(Ze.pg, J.me.id);
  await Ze.pg.locator('.uhero .plinks [data-action="open-link"]').click(); await sleep(800);
  check('tocar no link abre o aviso "Você vai sair do UniRad" com o site certo', await Ze.pg.evaluate(() => /sair do UniRad/i.test((document.querySelector('.sheet') || {}).textContent || '') && !!document.querySelector('a[data-action="link-opened"][href="https://wa.me/5511999990000"]')));
  await fecha(Ze.pg);
  await api(J.pg, 'PATCH', '/api/me', { links: [{ url: 'https://www.instagram.com/ju', title: '' }] });
  const l1 = await linha(Ze.pg, J.me.id);
  check('sem título: mostra o endereço (sem https:// e www.)', l1.length === 1 && l1[0] === 'instagram.com', JSON.stringify(l1));
  await fecha(Ze.pg);
  await api(J.pg, 'PATCH', '/api/me', { links: [{ url: 'https://instagram.com/ju', title: 'Insta' }] });
  const l2 = await linha(Ze.pg, J.me.id);
  check('só 1 link com título: só o título', l2.length === 1 && l2[0] === 'Insta', JSON.stringify(l2));
  await fecha(Ze.pg);
  /* conta oficial: mesma regra (o fundador edita; aqui no banco local de teste) */
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${Ga.me.id}'`);
  const sv = await api(Ga.pg, 'PUT', '/api/admin/ofc-perfil', { bio: 'Conta oficial do UniRad.', links: [{ url: 'https://wa.me/5511888880000', title: 'WhatsApp' }, { url: 'https://unirad.app.br', title: '' }] });
  sql(`UPDATE users SET is_admin = 0 WHERE id = '${Ga.me.id}'`);
  const lo = await linha(Ze.pg, 'unirad');
  check('perfil oficial: título do 1º link e "outros 1"', sv.s === 200 && lo[0] === 'WhatsApp' && lo[1] === 'outros 1', JSON.stringify({ s: sv.s, lo }));
  await fecha(Ze.pg);
  } catch (e) { check('4) links: parou com erro', false, String(e.message).split('\n')[0]); await fecha(J.pg).catch(() => {}); await fecha(Ze.pg).catch(() => {}); }

  /* ---------- tela pequena, tema escuro ---------- */
  try {
  const S = await conta('Sofia Telinha', devices['iPhone SE'], 'escuro');
  await api(S.pg, 'POST', `/api/users/${Ga.me.id}/follow`); await api(S.pg, 'POST', `/api/users/${Di.me.id}/follow`);
  await S.pg.goto(B + '/'); await sleep(3500);
  await btn(S.pg, 'new-post'); await sleep(1200);
  await S.pg.click('form[data-form=post] textarea[name=text]'); await S.pg.keyboard.type('@', { delay: 30 }); await sleep(1500);
  const sm = await S.pg.evaluate(() => { const l = document.getElementById('pmlist'); if (!l || l.hidden) return null; const r = l.getBoundingClientRect(), sub = document.querySelector('form[data-form=post] button[type=submit]').getBoundingClientRect(); return { bottom: r.bottom, sub: sub.top, ow: l.scrollWidth - l.clientWidth, vh: innerHeight }; });
  check('iPhone SE escuro: lista visível acima do botão Publicar e sem sobrar para o lado', !!sm && sm.bottom <= sm.sub + 1 && sm.ow <= 0, JSON.stringify(sm));
  } catch (e) { check('tela pequena, tema escuro: parou com erro', false, String(e.message).split('\n')[0]); await fecha(J.pg).catch(() => {}); await fecha(Ze.pg).catch(() => {}); }

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
