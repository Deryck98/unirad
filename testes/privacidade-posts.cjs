/* PR A: privacidade de posts. Roda igual antes e depois da correção. */
/* Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/privacidade-posts.cjs */
const { chromium } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
/* cadastro de teste: o CRTR é sorteado; se por acaso já existir no banco local (409), sorteia de novo. Qualquer outro erro para o teste com aviso claro. */
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || r.body || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (name) => { const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const u = (await su(() => api(pg, 'POST', '/api/signup', { idade: true, name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }))).d.user; return { pg, u }; };
  /* todas as páginas do feed (para não depender do tamanho do banco local) */
  const feedIds = async (pg, q) => { const ids = []; let before = 0; for (let i = 0; i < 40; i++) { const r = await api(pg, 'GET', `/api/posts?${q}${before ? '&before=' + before : ''}`); if (r.s !== 200) return { err: r.s, ids }; for (const p of r.d.posts) ids.push(p.id); if (!r.d.more || !r.d.posts.length) break; const last = r.d.posts[r.d.posts.length - 1]; before = last.t; } return { ids }; };
  const P = await mk('Paula Privada Teste'), V = await mk('Vitor Visitante Teste'), F = await mk('Fabia Seguidora Teste'), Q = await mk('Quezia Publica Teste');
  await api(P.pg, 'PATCH', '/api/me', { private: true });
  await api(F.pg, 'POST', `/api/users/${P.u.id}/follow`); await api(P.pg, 'POST', `/api/follow-requests/${F.u.id}`, { action: 'approve' });
  await api(F.pg, 'POST', `/api/users/${Q.u.id}/follow`);
  const pid = (await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `segredo privado ${stamp}` })).d.id;
  const pidR = (await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `segredo regional ${stamp}` })).d.id;
  const poll = (await api(P.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', anon: false, text: `enquete privada ${stamp}`, poll: ['A', 'B'] })).d.id;
  const qid = (await api(Q.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post público ${stamp}` })).d.id;
  const pcm = (await api(P.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'comentário da autora', anon: false })).d.id;
  await api(Q.pg, 'POST', `/api/posts/${qid}/repost`).catch(() => {});
  await api(V.pg, 'POST', `/api/posts/${qid}/like`);

  console.log('--- 1) feeds: quem NÃO segue o perfil privado');
  const vb = await feedIds(V.pg, 'scope=brasil'), vr = await feedIds(V.pg, 'scope=1');
  check('feed Brasil não mostra post de perfil privado', !vb.ids.includes(pid) && !vb.ids.includes(poll));
  check('feed Região não mostra post de perfil privado', !vr.ids.includes(pid) && !vr.ids.includes(pidR));
  check('post público continua no feed Brasil e Região', vb.ids.includes(qid) && vr.ids.includes(qid));

  console.log('--- 1) o que já funcionava continua igual');
  const fb = await feedIds(F.pg, 'scope=brasil'), fr = await feedIds(F.pg, 'scope=1'), fs = await feedIds(F.pg, 'scope=seguindo');
  check('quem SEGUE vê os posts do perfil privado no Brasil e na Região', fb.ids.includes(pid) && fb.ids.includes(poll) && fr.ids.includes(pidR));
  check('feed "Seguindo" de quem segue: privado + público, sem mudança', fs.ids.includes(pid) && fs.ids.includes(pidR) && fs.ids.includes(poll) && fs.ids.includes(qid));
  const pb = await feedIds(P.pg, 'scope=brasil');
  check('a própria autora vê os posts dela no feed', pb.ids.includes(pid) && pb.ids.includes(poll));
  check('perfil da autora: seguidora vê, visitante não', (await feedIds(F.pg, 'author=' + P.u.id)).ids.includes(pid) && !(await feedIds(V.pg, 'author=' + P.u.id)).ids.includes(pid));

  console.log('--- 3) interagir com post que não pode ver (deve ser recusado)');
  const ref = (r) => r.s === 403 || r.s === 404;
  let r;
  r = await api(V.pg, 'POST', `/api/posts/${pid}/like`); check('raio recusado', ref(r), r.s);
  r = await api(V.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'oi intruso', anon: false }); check('comentário recusado', ref(r), r.s);
  r = await api(V.pg, 'POST', `/api/posts/${poll}/vote`, { opt: 0 }); check('voto recusado', ref(r), r.s);
  r = await api(V.pg, 'POST', `/api/posts/${pid}/save`); check('salvar recusado', ref(r), r.s);
  r = await api(V.pg, 'POST', `/api/posts/${pid}/report`); check('denúncia recusada', ref(r), r.s);
  r = await api(V.pg, 'POST', `/api/comments/${pcm}/like`); check('raio em comentário recusado', ref(r), r.s);
  r = await api(V.pg, 'POST', `/api/comments/${pcm}/report`); check('denúncia de comentário recusada', ref(r), r.s);
  const cdet = await api(P.pg, 'GET', `/api/posts?one=${pid}`);
  check('nada do intruso ficou gravado', cdet.s === 200 && !JSON.stringify(cdet.d).includes('oi intruso'), cdet.s);
  /* comunidade */
  const cm = await api(P.pg, 'POST', '/api/communities', { name: 'Grupo Teste ' + String(stamp).slice(-5).replace(/\d/g, (d) => 'abcdefghij'[d]), description: 'teste', color: 1 });
  if (cm.s === 201) {
    await api(P.pg, 'PATCH', '/api/me', { private: false });
    const cp = (await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post da comunidade ${stamp}`, community: cm.d.id })).d.id;
    r = await api(V.pg, 'POST', `/api/posts/${cp}/like`); check('não membro: raio em post de comunidade recusado', ref(r), r.s);
    r = await api(V.pg, 'POST', `/api/posts/${cp}/comments`, { text: 'fora', anon: false }); check('não membro: comentário em post de comunidade recusado', ref(r), r.s);
    await api(P.pg, 'PATCH', '/api/me', { private: true });
  } else console.log('(comunidade não criada: ' + cm.s + ' ' + JSON.stringify(cm.d) + ')');

  console.log('--- 3) o que já funcionava continua igual');
  r = await api(F.pg, 'POST', `/api/posts/${pid}/like`); check('seguidora dá raio no post privado', r.s === 200, r.s);
  r = await api(F.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'oi amiga', anon: false }); check('seguidora comenta', r.s === 201, r.s);
  r = await api(F.pg, 'POST', `/api/posts/${poll}/vote`, { opt: 1 }); check('seguidora vota', r.s === 200, r.s);
  r = await api(F.pg, 'POST', `/api/posts/${pid}/save`); check('seguidora salva', r.s === 200 && r.d.saved === true, r.s);
  r = await api(F.pg, 'POST', `/api/comments/${pcm}/like`); check('seguidora dá raio no comentário', r.s === 200, r.s);
  r = await api(V.pg, 'POST', `/api/posts/${qid}/comments`, { text: 'comentário público', anon: false }); check('qualquer um comenta em post público', r.s === 201, r.s);
  r = await api(V.pg, 'POST', `/api/posts/${qid}/like`); check('qualquer um tira o raio de post público', r.s === 200, r.s);
  /* deixou de seguir: ainda consegue DESFAZER o que fez */
  await api(F.pg, 'POST', `/api/users/${P.u.id}/follow`);
  const still = await api(F.pg, 'GET', '/api/posts?scope=seguindo');
  check('deixou de seguir: posts somem do "Seguindo"', !JSON.stringify(still.d).includes(pid));
  r = await api(F.pg, 'POST', `/api/posts/${pid}/like`); check('deixou de seguir: ainda tira o próprio raio', r.s === 200, r.s);
  r = await api(F.pg, 'POST', `/api/posts/${poll}/vote`, { opt: 1 }); check('deixou de seguir: ainda desfaz o próprio voto', r.s === 200, r.s);
  r = await api(F.pg, 'POST', `/api/posts/${pid}/save`); check('deixou de seguir: ainda tira dos salvos', r.s === 200 && r.d.saved === false, r.s);
  r = await api(F.pg, 'POST', `/api/comments/${pcm}/like`); check('deixou de seguir: ainda tira o raio do comentário', r.s === 200, r.s);
  r = await api(F.pg, 'POST', `/api/posts/${pid}/like`); check('deixou de seguir: dar raio de novo é recusado', ref(r), r.s);
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
