/* Pendências do bloqueio: botão Bloquear no perfil, listas sem bloqueados e "Suspender autor" com conta apagada. Roda igual antes e depois.
   Como rodar: npx wrangler dev --port 8787 --test-scheduled (em outro terminal) e depois: node testes/bloqueio-listas.cjs (B=http://127.0.0.1:8788 para outra porta) */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const B = process.env.B || "http://127.0.0.1:8787";
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
/* cadastro de teste: o CRTR é sorteado; se por acaso já existir no banco local (409), sorteia de novo. Qualquer outro erro para o teste com aviso claro. */
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || r.body || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
const n = (q) => sql(q)[0].n;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (name) => { const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const u = (await su(() => api(pg, 'POST', '/api/signup', { idade: true, name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }))).d.user; return { pg, u }; };
  const has = (r, s) => JSON.stringify((r && r.d) || {}).includes(s);
  const ref = (r) => r.s === 403 || r.s === 404;
  const V = await mk('Vera Lista Teste'), X = await mk('Xavier Lista Teste'), W = await mk('Wagner Lista Teste');
  const Adm = await mk('Fundadora Lista Teste'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${Adm.u.id}'`);

  console.log('--- 1) botão Bloquear no perfil');
  await api(V.pg, 'POST', `/api/users/${X.u.id}/follow`); await api(X.pg, 'POST', `/api/users/${V.u.id}/follow`);
  const cm = await api(V.pg, 'POST', '/api/communities', { name: 'Grupo Lista ' + String(stamp).slice(-5).replace(/\d/g, (d) => 'abcdefghij'[d]), description: 'teste', color: 1 });
  await api(X.pg, 'POST', `/api/communities/${cm.d.id}/join`); await api(W.pg, 'POST', `/api/communities/${cm.d.id}/join`);
  const mb0 = await api(V.pg, 'GET', `/api/communities/${cm.d.id}/members`);
  check('(preparo) antes do bloqueio o Xavier aparece nos membros', has(mb0, X.u.id), mb0.s);
  const bk = await api(V.pg, 'POST', `/api/users/${X.u.id}/block`);
  check('bloquear pelo perfil funciona', bk.s === 200 && n(`SELECT COUNT(*) AS n FROM blocks WHERE blocker_id='${V.u.id}' AND blocked_id='${X.u.id}'`) === 1, bk.s);
  let vf = await api(V.pg, 'GET', '/api/follow-requests');
  check('bloquear pelo perfil desfaz o seguir nos dois sentidos', n(`SELECT COUNT(*) AS n FROM follows WHERE (follower_id='${V.u.id}' AND followee_id='${X.u.id}') OR (follower_id='${X.u.id}' AND followee_id='${V.u.id}')`) === 0 && !has(vf, X.u.id));
  const vx = await api(V.pg, 'GET', '/api/users/' + X.u.id), xv = await api(X.pg, 'GET', '/api/users/' + V.u.id);
  check('quem bloqueou abre o perfil só com nome e o aviso, para desbloquear', vx.s === 200 && vx.d.user.blockedByMe === true && vx.d.user.posts === 0 && !vx.d.user.bio, vx.s);
  check('quem foi bloqueado continua sem achar o perfil', ref(xv), xv.s);
  const bl = await api(V.pg, 'GET', '/api/blocks');
  check('Ajustes › Pessoas bloqueadas lista quem eu bloqueei, com nome', bl.s === 200 && (bl.d.people || []).some((x) => x.id === X.u.id && x.name === 'Xavier Lista Teste'), bl.s);
  const xbl = await api(X.pg, 'GET', '/api/blocks');
  check('quem foi bloqueado não vê quem o bloqueou nessa lista', xbl.s === 200 && !has(xbl, V.u.id), xbl.s);
  /* na tela: Ajustes › Pessoas bloqueadas tem a pessoa e o botão Desbloquear */
  await V.pg.goto(B + '/'); await V.pg.waitForSelector('nav.nav', { timeout: 15000 }).catch(() => {}); await V.pg.waitForTimeout(1200);
  const tela = await V.pg.evaluate(async () => { const tb = document.querySelector('nav [data-t="perfil"]'); if (tb) { tb.click(); await new Promise((r) => setTimeout(r, 1500)); } const b = document.querySelector('[data-action="open-blocked"]'); if (!b) return 'sem item'; b.click(); for (let i = 0; i < 30; i++) { await new Promise((r) => setTimeout(r, 200)); const t = document.querySelector('.sheet'); if (t && t.querySelector('[data-action="blk-unblock"]')) return t.innerText; } return 'sem botão'; });
  check('na tela de Ajustes aparece "Pessoas bloqueadas" com nome e botão Desbloquear', tela.includes('Xavier Lista Teste') && tela.includes('Desbloquear'), tela.slice(0, 40));
  check('não dá para bloquear a si mesmo', (await api(V.pg, 'POST', `/api/users/${V.u.id}/block`)).s === 400);

  console.log('--- 2) listas de pessoas');
  /* garante o bloqueio também pelo chat (já existe na main), para esta parte medir só as listas */
  await api(V.pg, 'POST', '/api/chats', { userId: X.u.id }).then((r) => api(V.pg, 'POST', `/api/chats/${r.d.id}/block`));
  vf = await api(V.pg, 'GET', '/api/follow-requests');
  const mb = await api(V.pg, 'GET', `/api/communities/${cm.d.id}/members`);
  check('membros da comunidade: bloqueado não aparece', mb.s === 200 && !has(mb, X.u.id) && has(mb, W.u.id), mb.s);
  check('seguidores e seguindo sem o bloqueado', !has({ d: vf.d.followers }, X.u.id) && !has({ d: vf.d.following }, X.u.id));
  check('busca de pessoas sem o bloqueado', !has(await api(V.pg, 'GET', '/api/search?q=Xavier%20Lista&type=pessoas'), X.u.id) && !has(await api(X.pg, 'GET', '/api/search?q=Vera%20Lista&type=pessoas'), V.u.id));
  check('lista "pessoas" sem o bloqueado', !has(await api(V.pg, 'GET', '/api/people'), X.u.id));
  const wp = (await api(W.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post do Wagner ${stamp}` })).d.id;
  await api(X.pg, 'POST', `/api/posts/${wp}/comments`, { text: `comentário do Xavier ${stamp}`, anon: false });
  await api(X.pg, 'POST', `/api/posts/${wp}/like`, {});
  const wv = await api(V.pg, 'GET', `/api/posts?one=${wp}`);
  check('comentários sem o bloqueado', !has(wv, 'comentário do Xavier'));
  check('curtidas: só o número, sem nomes de quem curtiu', !has(wv, X.u.id) && !has(wv, 'Xavier Lista'));
  const un = await api(V.pg, 'DELETE', `/api/users/${X.u.id}/block`);
  if (un.s !== 200) sql(`DELETE FROM blocks WHERE blocker_id='${V.u.id}' AND blocked_id='${X.u.id}'`);
  check('desbloquear pelo perfil funciona', un.s === 200 && n(`SELECT COUNT(*) AS n FROM blocks WHERE blocker_id='${V.u.id}' AND blocked_id='${X.u.id}'`) === 0, un.s);
  check('depois de desbloquear ele volta à lista de membros', has(await api(V.pg, 'GET', `/api/communities/${cm.d.id}/members`), X.u.id));

  console.log('--- 3) "Suspender autor" com a conta denunciada já apagada');
  const Bo = await mk('Bruno Apaga Teste');
  const cid = (await api(Bo.pg, 'POST', '/api/chats', { userId: W.u.id })).d.id;
  const mid = (await api(Bo.pg, 'POST', `/api/chats/${cid}/messages`, { text: `ofensa apagada ${stamp}` })).d.id;
  await api(W.pg, 'POST', `/api/chats/${cid}/messages/${mid}/report`, { reason: 'Ofensa ou assédio' });
  await api(Bo.pg, 'DELETE', '/api/me', { password: 'senha12345' });
  const rid = (sql(`SELECT id FROM msg_reports WHERE message_id='${mid}'`)[0] || {}).id;
  const it = ((await api(Adm.pg, 'GET', '/api/admin/msg-reports')).d.items || []).find((x) => x.id === rid);
  check('painel avisa que a conta já foi apagada', !!it && it.gone === true && it.reported === 'Conta removida');
  const sp = await api(Adm.pg, 'POST', `/api/admin/msg-reports/${rid}/suspend`);
  check('"Suspender autor" não dá erro', sp.s === 200, `${sp.s} ${JSON.stringify(sp.d)}`);
  check('a denúncia sai da fila (não fica presa)', n(`SELECT COUNT(*) AS n FROM msg_reports WHERE id='${rid}' AND handled=1`) === 1);
  sql(`DELETE FROM msg_reports WHERE id = '${rid}'`); sql(`UPDATE users SET is_admin = 0 WHERE id = '${Adm.u.id}'`);
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
