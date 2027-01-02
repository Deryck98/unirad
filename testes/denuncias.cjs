/* PR das denúncias. Roda igual antes e depois da correção (olha o banco LOCAL direto).
   Como rodar: npx wrangler dev --port 8787 --test-scheduled (em outro terminal) e depois: node testes/denuncias.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787', DAY = 864e5;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
/* cadastro de teste: o CRTR é sorteado; se por acaso já existir no banco local (409), sorteia de novo. Qualquer outro erro para o teste com aviso claro. */
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || r.body || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
const n = (q) => sql(q)[0].n;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (name) => { const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const u = (await su(() => api(pg, 'POST', '/api/signup', { idade: true, name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }))).d.user; return { pg, u }; };
  const Adm = await mk('Fundadora Denuncia Teste'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${Adm.u.id}'`);
  const pend = async () => JSON.stringify((await api(Adm.pg, 'GET', '/api/admin/msg-reports')).d || {});
  const A = await mk('Ana Denuncia Teste'), Bo = await mk('Bruno Denunciado Teste'), C = await mk('Clara Denuncia Teste'), D = await mk('Davi Perfil Teste'), E = await mk('Edu Autor Teste');

  console.log('--- 1) denúncia de chat: a conta denunciada é apagada → a denúncia fica');
  const cid = (await api(Bo.pg, 'POST', '/api/chats', { userId: A.u.id })).d.id;
  const mid = (await api(Bo.pg, 'POST', `/api/chats/${cid}/messages`, { text: `ofensa no chat ${stamp}` })).d.id;
  await api(A.pg, 'POST', `/api/chats/${cid}/messages/${mid}/report`, { reason: 'Ofensa ou assédio' });
  await api(Bo.pg, 'DELETE', '/api/me', { password: 'senha12345' });
  check('denúncia continua guardada', n(`SELECT COUNT(*) AS n FROM msg_reports WHERE message_id='${mid}'`) === 1);
  check('administrador ainda vê o texto denunciado', (await pend()).includes(`ofensa no chat ${stamp}`));

  console.log('--- 1) denúncia de perfil: quem denunciou apaga a conta → fica, sem o nome');
  await api(C.pg, 'POST', `/api/users/${D.u.id}/report`, { reason: 'Perfil falso' });
  await api(C.pg, 'DELETE', '/api/me', { password: 'senha12345' });
  check('denúncia de perfil continua guardada', n(`SELECT COUNT(*) AS n FROM msg_reports WHERE message_id='perfil:${D.u.id}'`) === 1);
  check('sem o vínculo com quem denunciou', n(`SELECT COUNT(*) AS n FROM msg_reports WHERE reporter_id='${C.u.id}'`) === 0);
  const pj = await pend();
  check('no painel aparece "Conta removida" no lugar do nome', pj.includes('Davi Perfil Teste') && !pj.includes('Clara Denuncia Teste'));

  console.log('--- 2) post e comentário denunciados e apagados → texto vai para o painel');
  const pAnon = (await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `post anônimo denunciado ${stamp}` })).d.id;
  await api(A.pg, 'POST', `/api/posts/${pAnon}/report`); await api(D.pg, 'POST', `/api/posts/${pAnon}/report`);
  await api(E.pg, 'DELETE', `/api/posts/${pAnon}`);
  const snapA = sql(`SELECT text_snapshot AS t, handled FROM msg_reports WHERE message_id='post:${pAnon}'`)[0];
  check('post apagado pelo autor: texto guardado no painel', !!snapA && snapA.t.includes(`post anônimo denunciado ${stamp}`) && snapA.handled === 0);
  check('post anônimo: o painel não mostra nem guarda quem escreveu', !!snapA && snapA.t.includes('Autor: Autor oculto (anônimo)') && !snapA.t.includes('Edu Autor Teste') && snapA.t.includes('2 denúncias'));
  check('aparece na lista de pendentes do administrador', (await pend()).includes(`post anônimo denunciado ${stamp}`));
  const pW = (await api(D.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post com comentário ruim ${stamp}` })).d.id;
  const cBad = (await api(E.pg, 'POST', `/api/posts/${pW}/comments`, { text: `comentário denunciado ${stamp}`, anon: false })).d.id;
  await api(A.pg, 'POST', `/api/comments/${cBad}/report`);
  await api(E.pg, 'DELETE', `/api/comments/${cBad}`);
  const snapC = sql(`SELECT text_snapshot AS t FROM msg_reports WHERE message_id='comentario:${cBad}'`)[0];
  check('comentário apagado pelo autor: texto guardado, com o post onde estava', !!snapC && snapC.t.includes(`comentário denunciado ${stamp}`) && snapC.t.includes('post com comentário ruim'));
  check('sem denúncia "solta" de comentário que não existe mais', n(`SELECT COUNT(*) AS n FROM comment_reports WHERE comment_id='${cBad}'`) === 0);
  const pNo = (await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post sem denúncia ${stamp}` })).d.id;
  await api(E.pg, 'DELETE', `/api/posts/${pNo}`);
  check('post sem denúncia apagado: nada vai para o painel', n(`SELECT COUNT(*) AS n FROM msg_reports WHERE message_id='post:${pNo}'`) === 0);
  /* conta apagada com post denunciado */
  const pAcc = (await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post de conta que vai sumir ${stamp}` })).d.id;
  await api(A.pg, 'POST', `/api/posts/${pAcc}/report`);
  /* removido pelo administrador: guardado como já resolvido */
  const pMod = (await api(D.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post removido pela moderação ${stamp}` })).d.id;
  await api(A.pg, 'POST', `/api/posts/${pMod}/report`);
  const rm = await api(Adm.pg, 'POST', `/api/admin/posts/${pMod}/delete`, {});
  check('removido pelo administrador: guardado como resolvido (não volta para a fila)', rm.s === 200 && n(`SELECT COUNT(*) AS n FROM msg_reports WHERE message_id='post:${pMod}' AND handled=1`) === 1, rm.s);
  await api(E.pg, 'DELETE', '/api/me', { password: 'senha12345' });
  check('conta apagada: post denunciado dela fica no painel', n(`SELECT COUNT(*) AS n FROM msg_reports WHERE message_id='post:${pAcc}'`) === 1);

  console.log('--- 3) denúncias somem sozinhas depois de 180 dias');
  const old1 = crypto.randomUUID(), old2 = crypto.randomUUID(), fresh = crypto.randomUUID();
  sql(`INSERT INTO msg_reports (id, message_id, conv_id, reporter_id, reported_id, text_snapshot, created_at, handled) VALUES ('${old1}', 'teste:${old1}', '', 'x', 'y', 'antiga resolvida', ${Date.now() - 181 * DAY}, 1), ('${old2}', 'teste:${old2}', '', 'x', 'y', 'antiga pendente', ${Date.now() - 200 * DAY}, 0), ('${fresh}', 'teste:${fresh}', '', 'x', 'y', 'recente', ${Date.now() - 179 * DAY}, 1)`);
  await fetch(B + '/__scheduled?cron=0+7+*+*+*').catch(() => {}); await new Promise((r) => setTimeout(r, 4000));
  check('rotina diária apaga as de mais de 180 dias', n(`SELECT COUNT(*) AS n FROM msg_reports WHERE id IN ('${old1}', '${old2}')`) === 0);
  check('e mantém as mais novas', n(`SELECT COUNT(*) AS n FROM msg_reports WHERE id = '${fresh}'`) === 1);
  sql(`DELETE FROM msg_reports WHERE id = '${fresh}'`); sql(`UPDATE users SET is_admin = 0 WHERE id = '${Adm.u.id}'`);
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
