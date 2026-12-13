// Roteiro: ofc
// O que testa: Posts oficiais (UniRad): não contam em /api/me nem selos e não geram avisos ao fundador. Usa o banco LOCAL para marcar admin.
// Como rodar (na pasta do repositório, com o banco local já migrado):
//   1) npx wrangler d1 migrations apply unirad-db --local
//   2) npx wrangler dev --port 8787 --ip 127.0.0.1 --test-scheduled   (deixe rodando)
//   3) noutro terminal: node testes/roteiros/ofc.cjs
// Resultado na última linha: "N OK, M falhas". Só usa o servidor e o banco LOCAIS, nunca a produção.
// Capturas de tela vão para a pasta temporária do sistema (unirad-roteiros/capturas).
const { chromium } = require('playwright');
const { RAIZ, CAPTURAS, fotos } = require('./_comum.cjs');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787'; let ok = 0, fail = 0;
const check = (n, cond, info = '') => { if (cond) ok++; else fail++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + n + (info ? '  — ' + info : '')); };
(async () => {
  const br = await chromium.launch();
  const mk = async () => { const c = await br.newContext(); const p = await c.newPage(); await p.goto(B + '/api/health'); return p; };
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const stamp = Date.now();
  const signup = async (pg, name) => (await api(pg, 'POST', '/api/signup', { name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 2, password: 'senha12345', fill: 4000, anon: false }));
  const F = await mk(), Bp = await mk(), C = await mk(), X = await mk();
  const fn = 'Fundador Teste Silva', bn = 'Beatriz Souza Lima', cn = 'Carlos Pereira Dias';
  const idF = (await signup(F, fn)).d.user.id, idB = (await signup(Bp, bn)).d.user.id, idC = (await signup(C, cn)).d.user.id;
  // deixa só o fundador de teste como admin no banco LOCAL
  execSync(`npx wrangler d1 execute unirad-db --local --command "UPDATE users SET is_admin = 0; UPDATE users SET is_admin = 1 WHERE id = '${idF}'"`, { cwd: RAIZ, stdio: 'ignore' });
  // upload de foto para o post oficial
  const key = await F.evaluate(async () => { const c = document.createElement('canvas'); c.width = 60; c.height = 60; const b = await new Promise((r) => c.toBlob(r, 'image/png')); return (await (await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/png' }, body: b })).json()).key; });
  const off = await api(F, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', official: true, anon: false, image: key, text: `Notícia oficial de teste @${bn}`, mentions: [idB] });
  const idO = off.d && (off.d.id || (off.d.post && off.d.post.id));
  check('post oficial criado', off.s === 201 || off.s === 200, JSON.stringify(off.d).slice(0, 80));
  // 3) só posts oficiais: sem selo de publicação
  let me = (await api(F, 'GET', '/api/me')).d.user;
  check('2) /api/me: posts oficiais não contam', me.posts === 0, 'posts=' + me.posts);
  check('3) selos: sem "Primeira publicação" só com post oficial', !me.badges.some((b) => b.id === 'primeiro'));
  const pers = await api(F, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post pessoal do fundador' }); const idP = pers.d.id || (pers.d.post && pers.d.post.id);
  const nF0 = (await api(F, 'GET', '/api/notifications?count=1')).d.unread;
  // curtidas, comentário, compartilhar no oficial
  await api(Bp, 'POST', `/api/posts/${idO}/like`, { reaction: 'raio' }); await api(C, 'POST', `/api/posts/${idO}/like`, { reaction: 'raio' });
  await api(Bp, 'POST', `/api/posts/${idO}/comments`, { text: `Ótimo! @${fn}`, anon: false });
  await api(C, 'POST', `/api/posts/${idO}/repost`);
  const nF1 = (await api(F, 'GET', '/api/notifications?count=1')).d.unread;
  check('4) curtir/comentar/compartilhar post oficial não avisa o fundador', nF1 === nF0, `${nF0} → ${nF1}`);
  check('6) "@nome do fundador" em comentário do oficial não gera menção', nF1 === nF0);
  // no pessoal, avisa
  await api(Bp, 'POST', `/api/posts/${idP}/like`, { reaction: 'raio' });
  const nF2 = (await api(F, 'GET', '/api/notifications?count=1')).d.unread;
  check('4b) curtida em post PESSOAL continua avisando', nF2 === nF1 + 1, `${nF1} → ${nF2}`);
  me = (await api(F, 'GET', '/api/me')).d.user;
  check('2b) /api/me: 1 post e 1 raio (só o pessoal)', me.posts === 1 && me.bolts === 1, `posts=${me.posts} raios=${me.bolts}`);
  const pub = (await api(C, 'GET', `/api/users/${idF}`)).d.user;
  check('2c) perfil público: 1 post (selos sem contar oficiais)', pub.posts === 1 && !pub.badges.some((b) => b.id === 'dez' || b.id === 'raios'), `posts=${pub.posts}`);
  // 1) lista do perfil
  const lst = (await api(C, 'GET', `/api/posts?author=${idF}`)).d.posts.map((p) => p.id);
  check('1) perfil do fundador não lista o post oficial', !lst.includes(idO) && lst.includes(idP), JSON.stringify(lst.length));
  const lstMe = (await api(F, 'GET', `/api/posts?author=${idF}`)).d.posts.map((p) => p.id);
  check('1b) nem no "meu perfil" do próprio fundador', !lstMe.includes(idO));
  // 5) menção feita pelo oficial
  const nb = (await api(Bp, 'GET', '/api/notifications')).d; const items = nb.items || nb.notifications || [];
  const men = items.find((x) => x.type === 'mention');
  check('5) menção pelo post oficial chega sem autor pessoal', men && !men.actorId && !(men.actor && men.actor.id) && !String(JSON.stringify(men)).includes(idF), men ? JSON.stringify(men).slice(0, 140) : 'sem aviso de menção');
  // 7) seguindo
  await api(Bp, 'POST', `/api/users/${idF}/follow`);
  const seg = (await api(Bp, 'GET', '/api/posts?scope=seguindo')).d.posts.map((p) => p.id);
  const bra = (await api(Bp, 'GET', '/api/posts?scope=brasil')).d.posts.map((p) => p.id);
  check('7) "Seguindo" não mostra o oficial; "Brasil todo" mostra', !seg.includes(idO) && seg.includes(idP) && bra.includes(idO), `seguindo=${seg.length}`);
  // 8) fundador privado: oficial continua visível para quem não segue
  await api(F, 'PATCH', '/api/me', { private: true });
  const braC = (await api(X, 'GET', '/api/posts?scope=brasil')).s === 401 ? null : null;
  await signup(X, 'Xavier Nunes Rocha');
  const braX = (await api(X, 'GET', '/api/posts?scope=brasil')).d.posts.map((p) => p.id);
  check('8) fundador privado: oficial aparece no feed de quem não o segue', braX.includes(idO));
  const rpX = await api(X, 'POST', `/api/posts/${idO}/repost`);
  check('8f) fundador privado: compartilhar o oficial funciona', rpX.s === 200, `${rpX.s} ${rpX.d && rpX.d.error}`);
  const vw = await api(X, 'GET', `/api/posts?one=${idO}`);
  check('8b) abrir o post oficial (link/aviso) funciona', vw.s === 200 && vw.d.posts[0].author === 'UniRad', `${vw.s} autor=${vw.d && vw.d.posts && vw.d.posts[0] && vw.d.posts[0].author}`);
  const sr = await api(X, 'GET', '/api/search?q=' + encodeURIComponent('Notícia oficial de teste') + '&type=posts');
  check('8c) busca encontra o oficial', sr.s === 200 && JSON.stringify(sr.d).includes(idO), String(sr.s));
  const sv = await api(X, 'POST', `/api/posts/${idO}/save`); const svl = await api(X, 'GET', '/api/saved');
  check('8d) salvos mostram o oficial', JSON.stringify(svl.d).includes(idO), String(svl.s));
  const st = await api(X, 'POST', '/api/stories', { fromPost: idO, bg: 1, anon: false });
  check('8e) levar o oficial para o status funciona', st.s === 200 || st.s === 201, `${st.s} ${JSON.stringify(st.d).slice(0, 80)}`);
  // 9) card no chat mostra UniRad (pessoa X envia para B; X precisa poder conversar com B)
  const conv = await api(Bp, 'POST', '/api/chats', { userId: idC });
  let card = null;
  if (conv.d && conv.d.id) { await api(Bp, 'POST', `/api/chats/${conv.d.id}/messages`, { kind: 'post', ref: idO }); const o = await api(C, 'GET', `/api/chats/${conv.d.id}`); const m = o.d.messages.find((x) => x.post); card = m && m.post; }
  check('9) post oficial enviado no chat mostra "UniRad" (fundador privado)', card && card.author === 'UniRad' && !card.gone, JSON.stringify(card || conv.d).slice(0, 100));
  await api(F, 'PATCH', '/api/me', { private: false });
  // 10) fixar
  const pin = await api(F, 'POST', `/api/posts/${idO}/pin`);
  check('10) não dá para fixar post oficial no perfil', pin.s === 400, `${pin.s} ${pin.d && pin.d.error}`);
  const pinP = await api(F, 'POST', `/api/posts/${idP}/pin`);
  check('10b) post pessoal continua fixável', pinP.s === 200);
  // painel
  const ct = await api(F, 'GET', '/api/admin/content'); const o = (ct.d.official || []).find((x) => x.id === idO);
  check('painel: lista "Publicações do UniRad" com números', o && o.likes === 2 && o.comments === 1 && o.reposts === 2, JSON.stringify(o));
  // 12) nomes reservados
  const r1 = await signup(await mk(), 'UniRad'); const r2 = await signup(await mk(), 'Equipe  Unirad');
  const r3 = await api(Bp, 'PATCH', '/api/me', { name: 'Uni Rad' }); const r4 = await api(Bp, 'PATCH', '/api/me', { name: 'unirad' });
  check('12) cadastro com "UniRad" e "Equipe  Unirad" bloqueado', r1.s === 400 && r2.s === 400, `${r1.s} ${r1.d.error} | ${r2.s}`);
  check('12b) renomear perfil para "unirad" bloqueado', r4.s === 400, `${r4.s} ${r4.d && r4.d.error} (Uni Rad: ${r3.s})`);
  await api(Bp, 'PATCH', '/api/me', { name: bn });
  // 11) apagar conta
  const d1 = await api(F, 'DELETE', '/api/me', { password: 'senha12345' });
  check('11) único admin com posts oficiais não pode apagar a conta', d1.s === 409, `${d1.s} ${d1.d && d1.d.error}`);
  execSync(`npx wrangler d1 execute unirad-db --local --command "UPDATE users SET is_admin = 1 WHERE id = '${idB}'"`, { cwd: RAIZ, stdio: 'ignore' });
  const d2 = await api(F, 'DELETE', '/api/me', { password: 'senha12345' });
  const after = await api(X, 'GET', `/api/posts?one=${idO}`);
  const img = await X.evaluate(async (k) => (await fetch('/api/img/' + k)).status, key);
  const ct2 = await api(Bp, 'GET', '/api/admin/content'); const o2 = (ct2.d.official || []).find((x) => x.id === idO);
  check('11b) com outro admin: conta apagada, oficial continua com foto, curtidas e comentários', d2.s === 200 && after.s === 200 && img === 200 && o2 && o2.likes >= 1 && o2.comments === 1, `apagar=${d2.s} post=${after.s} foto=${img} ${JSON.stringify(o2)}`);
  const persGone = await api(X, 'GET', `/api/posts?one=${idP}`);
  check('11c) post pessoal do fundador foi apagado com a conta', persGone.s === 404);
  console.log(`\n${ok} OK, ${fail} falha(s)`);
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
