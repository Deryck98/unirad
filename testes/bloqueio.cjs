/* PR B: bloqueio. Roda igual antes e depois da correção.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/bloqueio.cjs */
const { chromium } = require('playwright');
const B = process.env.B || 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
/* cadastro de teste: o CRTR é sorteado; se por acaso já existir no banco local (409), sorteia de novo. Qualquer outro erro para o teste com aviso claro. */
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || r.body || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (name) => { const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const u = (await su(() => api(pg, 'POST', '/api/signup', { idade: true, name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }))).d.user; return { pg, u }; };
  const feedIds = async (pg, q) => { const ids = []; let before = 0; for (let i = 0; i < 40; i++) { const r = await api(pg, 'GET', `/api/posts?${q}${before ? '&before=' + before : ''}`); if (r.s !== 200) return ids; for (const p of r.d.posts) ids.push(p.id); if (!r.d.more || !r.d.posts.length) break; before = r.d.posts[r.d.posts.length - 1].t; } return ids; };
  const has = (r, s) => JSON.stringify((r && r.d) || {}).includes(s);
  const ref = (r) => r.s === 403 || r.s === 404;
  const V = await mk('Vera Bloqueia Teste'), X = await mk('Xavier Bloqueado Teste'), W = await mk('Wagner Terceiro Teste'), Pv = await mk('Priscila Privada Teste');
  /* antes do bloqueio: V e X se seguem; X pediu para seguir V2 (privada) */
  await api(V.pg, 'POST', `/api/users/${X.u.id}/follow`); await api(X.pg, 'POST', `/api/users/${V.u.id}/follow`);
  await api(Pv.pg, 'PATCH', '/api/me', { private: true }); await api(X.pg, 'POST', `/api/users/${Pv.u.id}/follow`);
  const vPost = (await api(V.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post da Vera ${stamp}` })).d.id;
  const vPoll = (await api(V.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', anon: false, text: `enquete da Vera ${stamp}`, poll: ['A', 'B'] })).d.id;
  const xPost = (await api(X.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post do Xavier ${stamp}` })).d.id;
  const xAnon = (await api(X.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `anônimo do Xavier ${stamp}` })).d.id;
  const wPost = (await api(W.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post do Wagner ${stamp}` })).d.id;
  await api(X.pg, 'POST', `/api/posts/${wPost}/comments`, { text: `comentário do Xavier ${stamp}`, anon: false });
  await api(V.pg, 'POST', `/api/posts/${wPost}/comments`, { text: `comentário da Vera ${stamp}`, anon: false });
  await api(X.pg, 'POST', '/api/stories', { text: `status do Xavier ${stamp}`, bg: 1 });
  const vNotifBefore = await api(V.pg, 'GET', '/api/notifications');
  /* V bloqueia X pelo chat (único lugar com o botão hoje) */
  const cid = (await api(V.pg, 'POST', '/api/chats', { userId: X.u.id })).d.id;
  await api(V.pg, 'POST', `/api/chats/${cid}/block`);
  await api(Pv.pg, 'POST', '/api/chats', { userId: X.u.id }).then((r) => api(Pv.pg, 'POST', `/api/chats/${r.d.id}/block`));

  console.log('--- 2) bloquear desfaz o seguir nos dois sentidos');
  const vf = await api(V.pg, 'GET', '/api/follow-requests'), xf = await api(X.pg, 'GET', '/api/follow-requests');
  check('Vera não segue mais o Xavier e ele não segue mais ela', !has({ d: vf.d.following }, X.u.id) && !has({ d: vf.d.followers }, X.u.id) && !has({ d: xf.d.following }, V.u.id) && !has({ d: xf.d.followers }, V.u.id));
  check('pedido pendente do Xavier para a Priscila (privada) some', !has(await api(Pv.pg, 'GET', '/api/follow-requests'), X.u.id));
  const xpr = await api(V.pg, 'GET', '/api/users/' + X.u.id);
  console.log('--- 1) não se veem: feed');
  const vb = await feedIds(V.pg, 'scope=brasil'), xb = await feedIds(X.pg, 'scope=brasil'), vs = await feedIds(V.pg, 'scope=seguindo');
  check('feed da Vera sem posts do Xavier', !vb.includes(xPost) && !vs.includes(xPost));
  check('feed do Xavier sem posts da Vera', !xb.includes(vPost) && !xb.includes(vPoll));
  check('post anônimo do Xavier continua no feed (esconder revelaria o autor)', vb.includes(xAnon));
  check('abrir post do outro pelo link: indisponível', ref(await api(V.pg, 'GET', '/api/posts?one=' + xPost)) && ref(await api(X.pg, 'GET', '/api/posts?one=' + vPost)) && ref(await api(X.pg, 'GET', `/api/posts/${vPost}/view`)));
  console.log('--- 1) busca e perfil');
  check('busca de pessoas: um não acha o outro', !has(await api(V.pg, 'GET', '/api/search?q=Xavier%20Bloqueado&type=pessoas'), X.u.id) && !has(await api(X.pg, 'GET', '/api/search?q=Vera%20Bloqueia&type=pessoas'), V.u.id));
  check('busca de posts: um não acha o post do outro', !has(await api(V.pg, 'GET', '/api/search?q=' + encodeURIComponent('post do Xavier ' + stamp)), xPost) && !has(await api(X.pg, 'GET', '/api/search?q=' + encodeURIComponent('post da Vera ' + stamp)), vPost));
  /* quem bloqueou vê só nome e o botão Desbloquear (sem bio nem posts); quem foi bloqueado não acha o perfil */
  check('perfil: um não abre o do outro', (ref(xpr) || (xpr.s === 200 && xpr.d.user.blockedByMe && !xpr.d.user.bio && !xpr.d.user.posts)) && ref(await api(X.pg, 'GET', '/api/users/' + V.u.id)), `${xpr.s}`);
  check('lista de posts do perfil vem vazia', !(await feedIds(V.pg, 'author=' + X.u.id)).includes(xPost) && !(await feedIds(X.pg, 'author=' + V.u.id)).includes(vPost));
  console.log('--- 1) comentários, menções, status, avisos');
  const wv = await api(V.pg, 'GET', `/api/posts?one=${wPost}`), wx = await api(X.pg, 'GET', `/api/posts?one=${wPost}`);
  check('Vera não vê o comentário do Xavier no post de outra pessoa', !has(wv, 'comentário do Xavier') && has(wv, 'comentário da Vera'));
  check('Xavier não vê o comentário da Vera', !has(wx, 'comentário da Vera') && has(wx, 'comentário do Xavier'));
  const wf = await api(V.pg, 'GET', '/api/posts?one=' + wPost);
  check('nem na prévia de comentários do feed', !has(wf, 'comentário do Xavier'));
  await api(X.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `oi @Vera Bloqueia Teste ${stamp}`, mentions: [V.u.id] });
  const vn = await api(V.pg, 'GET', '/api/notifications');
  check('menção do Xavier não chega para a Vera', !vn.d.items.some((n) => n.type === 'mention'));
  check('avisos antigos do Xavier (ex.: "começou a seguir") somem da lista da Vera', vNotifBefore.d.items.some((n) => n.actorId === X.u.id) && !vn.d.items.some((n) => n.actorId === X.u.id));
  check('contador de avisos não conta os escondidos', vn.d.unread === vn.d.items.filter((n) => !n.read).length, `${vn.d.unread}`);
  check('status do Xavier não aparece para a Vera', !has(await api(V.pg, 'GET', '/api/stories'), 'status do Xavier ' + stamp));
  console.log('--- 1) seguir e curtir');
  let r;
  r = await api(X.pg, 'POST', `/api/users/${V.u.id}/follow`); check('Xavier não consegue seguir a Vera', ref(r), r.s);
  r = await api(V.pg, 'POST', `/api/users/${X.u.id}/follow`); check('Vera também não segue o Xavier enquanto bloqueado', ref(r), r.s);
  r = await api(X.pg, 'POST', `/api/posts/${vPost}/like`); check('Xavier não dá raio no post da Vera', ref(r), r.s);
  r = await api(X.pg, 'POST', `/api/posts/${vPost}/comments`, { text: 'oi', anon: true }); check('Xavier não comenta (nem anônimo) no post da Vera', ref(r), r.s);
  r = await api(X.pg, 'POST', `/api/posts/${vPoll}/vote`, { opt: 0 }); check('Xavier não vota na enquete da Vera', ref(r), r.s);
  r = await api(X.pg, 'POST', `/api/posts/${vPost}/repost`); check('Xavier não compartilha o post da Vera', ref(r), r.s);
  r = await api(V.pg, 'POST', `/api/posts/${xPost}/like`); check('Vera não dá raio no post do Xavier', ref(r), r.s);
  r = await api(W.pg, 'GET', `/api/posts?one=${wPost}`);
  check('terceiro (Wagner) continua vendo os dois comentários', has(r, 'comentário do Xavier') && has(r, 'comentário da Vera'));
  const wb = await feedIds(W.pg, 'scope=brasil');
  check('terceiro continua vendo os posts dos dois', wb.includes(xPost) && wb.includes(vPost));

  console.log('--- 3) desbloquear');
  await api(V.pg, 'DELETE', `/api/chats/${cid}/block`);
  const vf2 = await api(V.pg, 'GET', '/api/follow-requests');
  check('desbloquear NÃO refaz o seguir (nenhum dos dois volta a seguir)', !has({ d: vf2.d.following }, X.u.id) && !has({ d: vf2.d.followers }, X.u.id));
  check('desbloqueado: posts e perfil voltam a aparecer', (await feedIds(V.pg, 'scope=brasil')).includes(xPost) && (await api(V.pg, 'GET', '/api/users/' + X.u.id)).s === 200);
  r = await api(X.pg, 'POST', `/api/users/${V.u.id}/follow`); check('desbloqueado: dá para seguir de novo (manualmente)', r.s === 200, r.s);
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
