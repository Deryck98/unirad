/* PR C: limpeza ao apagar. Roda igual antes e depois da correção (olha o banco LOCAL direto).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/limpeza.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
/* cadastro de teste: o CRTR é sorteado; se por acaso já existir no banco local (409), sorteia de novo. Qualquer outro erro para o teste com aviso claro. */
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || r.body || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
const n = (q) => sql(q)[0].n;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (name) => { const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const email = name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com'; const u = (await su(() => api(pg, 'POST', '/api/signup', { idade: true, name, email, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }))).d.user; return { pg, u, email }; };
  /* foto pedida ao servidor, sem usar o cache do navegador */
  const img = (pg, k) => pg.evaluate(async (k) => (await fetch('/api/img/' + k, { cache: 'no-store' })).status, k);
  const photo = (pg) => pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; c.getContext('2d').fillRect(0, 0, 300, 200); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg')); return (await (await fetch('/api/upload?w=300&h=200', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b })).json()).key; });
  const A = await mk('Ana Limpeza Teste'), Bi = await mk('Bia Limpeza Teste'), C = await mk('Caio Limpeza Teste'), D = await mk('Dani Limpeza Teste');

  console.log('--- post apagado');
  const txt = `texto que vai sumir #limpeza${String(stamp).slice(-4).replace(/\d/g, (d) => 'abcdefghij'[d])} @Bia Limpeza Teste`;
  const pid = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: txt, mentions: [Bi.u.id] })).d.id;
  const keep = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post que fica ${stamp}` })).d.id;
  await api(Bi.pg, 'POST', `/api/posts/${pid}/save`); await api(Bi.pg, 'POST', `/api/posts/${keep}/save`);
  await api(Bi.pg, 'POST', `/api/posts/${pid}/like`); await api(Bi.pg, 'POST', `/api/posts/${pid}/repost`);
  const acm = (await api(A.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'comentário da Ana', anon: false })).d.id;
  await api(Bi.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'comentário da Bia que some junto', anon: false });
  await api(Bi.pg, 'POST', `/api/comments/${acm}/like`);
  const sid = (await api(C.pg, 'POST', '/api/stories', { fromPost: pid, bg: 1 })).d.id;
  check('antes de apagar: tem salvos, hashtag, menção e avisos com trecho', n(`SELECT COUNT(*) AS n FROM saves WHERE post_id='${pid}'`) > 0 && n(`SELECT COUNT(*) AS n FROM post_tags WHERE post_id='${pid}'`) > 0 && n(`SELECT COUNT(*) AS n FROM post_mentions WHERE post_id='${pid}'`) > 0);
  const notifBefore = n(`SELECT COUNT(*) AS n FROM notifications WHERE ref='${pid}' OR ref='${acm}'`);
  await api(A.pg, 'DELETE', `/api/posts/${pid}`);
  check('salvos do post apagado somem', n(`SELECT COUNT(*) AS n FROM saves WHERE post_id='${pid}'`) === 0);
  check('hashtags do post apagado somem', n(`SELECT COUNT(*) AS n FROM post_tags WHERE post_id='${pid}'`) === 0);
  check('menções do post apagado somem', n(`SELECT COUNT(*) AS n FROM post_mentions WHERE post_id='${pid}'`) === 0);
  check('avisos de outras pessoas NÃO são apagados', n(`SELECT COUNT(*) AS n FROM notifications WHERE ref='${pid}' OR ref='${acm}'`) === notifBefore, `${notifBefore}`);
  check('mas perdem o trecho do texto apagado', n(`SELECT COUNT(*) AS n FROM notifications WHERE (ref='${pid}' OR ref='${acm}') AND snippet != ''`) === 0);
  check('status do Caio continua existindo, sem o texto do post', n(`SELECT COUNT(*) AS n FROM stories WHERE id='${sid}'`) === 1 && n(`SELECT COUNT(*) AS n FROM stories WHERE id='${sid}' AND text != ''`) === 0);
  check('o outro salvo da Bia continua (dado de outra pessoa intacto)', n(`SELECT COUNT(*) AS n FROM saves WHERE post_id='${keep}' AND user_id='${Bi.u.id}'`) === 1);
  const bn = await api(Bi.pg, 'GET', '/api/notifications');
  check('avisos da Bia na tela: sem o texto apagado', !JSON.stringify(bn.d).includes('texto que vai sumir') && !JSON.stringify(bn.d).includes('comentário da Ana'));

  console.log('--- resíduo antigo (simulado no banco local): a tela não mostra mais o texto');
  sql(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) VALUES ('${crypto.randomUUID()}', '${Bi.u.id}', 'like', NULL, NULL, '${crypto.randomUUID()}', 'texto velho de post apagado', 1, ${Date.now()}, 0)`);
  const oldSid = crypto.randomUUID();
  sql(`INSERT INTO stories (id, user_id, text, bg, image, anon, region, created_at, post_id) VALUES ('${oldSid}', '${C.u.id}', 'status velho com texto de post apagado', 1, NULL, 0, 1, ${Date.now()}, '${crypto.randomUUID()}')`);
  check('aviso antigo de post apagado aparece sem o trecho', !JSON.stringify((await api(Bi.pg, 'GET', '/api/notifications')).d).includes('texto velho'));
  check('status antigo de post apagado aparece sem o texto', !JSON.stringify((await api(A.pg, 'GET', '/api/stories')).d).includes('status velho com texto'));
  check('resíduo antigo NÃO foi alterado no banco (só escondido na tela)', n(`SELECT COUNT(*) AS n FROM stories WHERE id='${oldSid}' AND text != ''`) === 1);

  console.log('--- foto de mensagem apagada no chat');
  const cid = (await api(A.pg, 'POST', '/api/chats', { userId: Bi.u.id })).d.id;
  const k1 = await photo(A.pg), k2 = await photo(A.pg);
  const m1 = (await api(A.pg, 'POST', `/api/chats/${cid}/messages`, { image: k1 })).d.id;
  const m2 = (await api(A.pg, 'POST', `/api/chats/${cid}/messages`, { image: k2 })).d.id;
  await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post com a mesma foto ${stamp}`, image: k2 });
  check('antes: a Bia abre a foto da mensagem', (await img(Bi.pg, k1)) === 200);
  await api(A.pg, 'DELETE', `/api/chats/${cid}/messages/${m1}`); await api(A.pg, 'DELETE', `/api/chats/${cid}/messages/${m2}`);
  check('mensagem apagada: a foto sai do armazenamento', (await img(Bi.pg, k1)) === 404 && n(`SELECT COUNT(*) AS n FROM uploads WHERE key='${k1}'`) === 0);
  check('foto que também está num post NÃO é apagada', (await img(Bi.pg, k2)) === 200 && n(`SELECT COUNT(*) AS n FROM uploads WHERE key='${k2}'`) === 1);

  console.log('--- comunidade removida');
  const cm = await api(A.pg, 'POST', '/api/communities', { name: 'Grupo Limpa ' + String(stamp).slice(-5).replace(/\d/g, (d) => 'abcdefghij'[d]), description: 'teste', color: 1 });
  if (cm.s === 201) {
    await api(Bi.pg, 'POST', `/api/communities/${cm.d.id}/join`);
    const cp = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post da comunidade ${stamp}`, community: cm.d.id })).d.id;
    await api(Bi.pg, 'POST', `/api/posts/${cp}/like`); await api(Bi.pg, 'POST', `/api/posts/${cp}/save`);
    /* voto e compartilhamento: o app não permite em post de comunidade, então simulamos o resíduo direto no banco */
    sql(`INSERT INTO poll_votes (post_id, user_id, opt) VALUES ('${cp}', '${Bi.u.id}', 0)`); sql(`INSERT INTO reposts (post_id, user_id, created_at) VALUES ('${cp}', '${Bi.u.id}', ${Date.now()})`);
    await api(A.pg, 'DELETE', `/api/communities/${cm.d.id}`);
    check('comunidade removida: votos e compartilhamentos somem', n(`SELECT COUNT(*) AS n FROM poll_votes WHERE post_id='${cp}'`) === 0 && n(`SELECT COUNT(*) AS n FROM reposts WHERE post_id='${cp}'`) === 0);
    check('comunidade removida: raios e salvos somem', n(`SELECT COUNT(*) AS n FROM likes WHERE post_id='${cp}'`) === 0 && n(`SELECT COUNT(*) AS n FROM saves WHERE post_id='${cp}'`) === 0);
  } else check('criar comunidade para o teste', false, cm.s + ' ' + JSON.stringify(cm.d));

  console.log('--- conta apagada');
  const aPost = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `oi @Dani Limpeza Teste ${stamp}`, mentions: [D.u.id] })).d.id;
  await api(D.pg, 'POST', `/api/posts/${keep}/save`);
  const dc = (await api(D.pg, 'POST', '/api/chats', { userId: Bi.u.id })).d.id;
  const bm = (await api(Bi.pg, 'POST', `/api/chats/${dc}/messages`, { text: 'oi Dani' })).d.id;
  await api(D.pg, 'POST', `/api/chats/${dc}/messages/${bm}/react`, { emoji: '👍' });
  await api(D.pg, 'POST', '/api/feedback', { kind: 'sugestao', text: 'uma sugestão da Dani' });
  await api(D.pg, 'POST', '/api/password/request', { email: D.email });
  /* sem chave de e-mail no ambiente local o pedido não grava token: simulamos um no banco local */
  if (!n(`SELECT COUNT(*) AS n FROM pw_resets WHERE user_id='${D.u.id}'`)) sql(`INSERT INTO pw_resets (token_hash, user_id, created_at, expires_at) VALUES ('${crypto.randomUUID()}', '${D.u.id}', ${Date.now()}, ${Date.now() + 3600000})`);
  const did = D.u.id;
  const left = () => ({ saves: n(`SELECT COUNT(*) AS n FROM saves WHERE user_id='${did}'`), mencoes: n(`SELECT COUNT(*) AS n FROM post_mentions WHERE user_id='${did}'`), reacoes: n(`SELECT COUNT(*) AS n FROM msg_reactions WHERE user_id='${did}'`), senha: n(`SELECT COUNT(*) AS n FROM pw_resets WHERE user_id='${did}'`), feedback: n(`SELECT COUNT(*) AS n FROM feedback WHERE user_id='${did}'`) });
  console.log('    antes de apagar a conta:', JSON.stringify(left()));
  const del = await api(D.pg, 'DELETE', '/api/me', { password: 'senha12345' });
  const after = left();
  check('conta apagada', del.s === 200, del.s);
  check('salvos da conta apagada somem', after.saves === 0, after.saves);
  check('menções à conta apagada somem', after.mencoes === 0, after.mencoes);
  check('reações no chat somem', after.reacoes === 0, after.reacoes);
  check('pedidos de troca de senha somem', after.senha === 0, after.senha);
  check('feedback some', after.feedback === 0, after.feedback);
  check('o post da Ana que mencionava a Dani continua (dado de outra pessoa)', n(`SELECT COUNT(*) AS n FROM posts WHERE id='${aPost}'`) === 1);
  check('salvo da Bia no mesmo post continua', n(`SELECT COUNT(*) AS n FROM saves WHERE post_id='${keep}' AND user_id='${Bi.u.id}'`) === 1);
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
