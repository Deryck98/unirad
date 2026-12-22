/* PR D: limites contra abuso, link de senha de administrador e cadastro que não revela contas.
   Roda igual antes e depois da correção. Como rodar: npx wrangler dev --port 8787 e depois: node testes/limites.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
/* cadastro de teste: o CRTR é sorteado; se por acaso já existir no banco local (409), sorteia de novo. */
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const t0 = performance.now(); const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d, ms: performance.now() - t0 }; }, { m, u, b });
  const body = (name, extra = {}) => ({ idade: true, name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra });
  const mk = async (name) => { const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const u = (await su(() => api(pg, 'POST', '/api/signup', body(name)))).d.user; return { pg, u, c }; };
  const photo = (pg) => pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(0, 0, 60, 40); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg')); const r = await fetch('/api/upload?w=60&h=40', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return { s: r.status, key: (await r.json().catch(() => ({}))).key }; });
  const fill = (k, n) => { const now = Date.now(); for (let i = 0; i < n; i += 100) sql(`INSERT INTO pw_log (k, t) VALUES ${Array.from({ length: Math.min(100, n - i) }, (_, j) => `('${k}', ${now - 1000 - i - j})`).join(',')}`); };

  console.log('--- 5) limite de fotos conta envios (apagar não devolve)');
  const A = await mk('Ana Limite Teste'), Bo = await mk('Bruno Limite Teste'), Ad = await mk('Fundadora Limite Teste'), Ad2 = await mk('Outra Fundadora Teste');
  const keys = []; for (let i = 0; i < 30; i++) keys.push(await photo(A.pg));
  check('30 fotos no dia: todas aceitas', keys.every((k) => k.s === 201), keys.filter((k) => k.s !== 201).length + ' recusadas');
  const pid = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post com foto ${stamp}`, image: keys[0].key })).d.id;
  await api(A.pg, 'DELETE', `/api/posts/${pid}`);
  const p31 = await photo(A.pg);
  check('apagou uma foto: a 31ª do dia continua recusada', p31.s === 429, p31.s);

  console.log('--- 5) limites próprios de raio, voto, salvar e seguir (histórico simulado no banco local)');
  const qp = (await api(Bo.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post do Bruno ${stamp}` })).d.id;
  const qpoll = (await api(Bo.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', anon: false, text: `enquete do Bruno ${stamp}`, poll: ['A', 'B'] })).d.id;
  const C = await mk('Carla Limite Teste');
  let r = await api(C.pg, 'POST', `/api/posts/${qp}/like`); check('uso normal: raio funciona', r.s === 200, r.s);
  r = await api(C.pg, 'POST', `/api/posts/${qpoll}/vote`, { opt: 0 }); check('uso normal: voto funciona', r.s === 200, r.s);
  r = await api(C.pg, 'POST', `/api/posts/${qp}/save`); check('uso normal: salvar funciona', r.s === 200, r.s);
  r = await api(C.pg, 'POST', `/api/users/${Bo.u.id}/follow`); check('uso normal: seguir funciona', r.s === 200, r.s);
  const cid = C.u.id;
  fill(`lk:${cid}`, 300); r = await api(C.pg, 'POST', `/api/posts/${qp}/like`); check('raio: depois de 300 na última hora, espera', r.s === 429, `${r.s} ${(r.d && r.d.error) || ''}`);
  fill(`vt:${cid}`, 60); r = await api(C.pg, 'POST', `/api/posts/${qpoll}/vote`, { opt: 1 }); check('voto: depois de 60 na última hora, espera', r.s === 429, `${r.s} ${(r.d && r.d.error) || ''}`);
  fill(`sv:${cid}`, 100); r = await api(C.pg, 'POST', `/api/posts/${qp}/save`); check('salvar: depois de 100 na última hora, espera', r.s === 429, `${r.s} ${(r.d && r.d.error) || ''}`);
  fill(`fw:${cid}`, 100); r = await api(C.pg, 'POST', `/api/users/${Bo.u.id}/follow`); check('seguir: depois de 100 na última hora, espera', r.s === 429, `${r.s} ${(r.d && r.d.error) || ''}`);
  const D = await mk('Davi Limite Teste'); fill(`fwd:${D.u.id}`, 400); r = await api(D.pg, 'POST', `/api/users/${Bo.u.id}/follow`); check('seguir: depois de 400 no dia, só amanhã', r.s === 429, `${r.s} ${(r.d && r.d.error) || ''}`);
  r = await api(D.pg, 'POST', `/api/posts/${qp}/like`); check('limite de uma ação não trava as outras', r.s === 200, r.s);

  console.log('--- 6) link de troca de senha não pode ser gerado para outro administrador');
  sql(`UPDATE users SET is_admin = 1 WHERE id IN ('${Ad.u.id}', '${Ad2.u.id}')`);
  r = await api(Ad.pg, 'POST', `/api/admin/users/${Ad2.u.id}/reset-link`, {}); check('para outro administrador: recusado', r.s === 403 && !(r.d && r.d.link), r.s);
  r = await api(Ad.pg, 'POST', `/api/admin/users/${Ad.u.id}/reset-link`, {}); check('para si mesmo: recusado (usa "Esqueci minha senha")', r.s === 403, r.s);
  r = await api(Ad.pg, 'POST', `/api/admin/users/${Bo.u.id}/reset-link`, {}); check('para uma pessoa comum: continua funcionando', r.s === 200 && /\?reset=/.test(r.d.link), r.s);
  sql(`UPDATE users SET is_admin = 0 WHERE id IN ('${Ad.u.id}', '${Ad2.u.id}')`);

  console.log('--- 8) cadastro não revela se o e-mail ou o CRTR existe');
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  const X = await br.newContext(); const xp = await X.newPage(); await xp.goto(B + '/api/health');
  const bc = sql(`SELECT crtr FROM users WHERE id = '${Bo.u.id}'`)[0].crtr;
  const dEmail = await api(xp, 'POST', '/api/signup', body('Xis Tentativa Teste', { email: Bo.u.email || ('brunolimiteteste' + stamp + '@ex.com') }));
  const dCrtr = await api(xp, 'POST', '/api/signup', body('Xis Tentativa Teste', { email: `outro${stamp}@ex.com`, crtr: bc }));
  check('e-mail repetido: não diz que o e-mail existe', dEmail.s === 409 && !/e-mail já|Esse e-mail/i.test(dEmail.d.error), dEmail.d && dEmail.d.error);
  check('CRTR repetido: não diz que o CRTR existe', dCrtr.s === 409 && !/CRTR já/i.test(dCrtr.d.error), dCrtr.d && dCrtr.d.error);
  check('as duas respostas são idênticas (não dá para saber qual dado existe)', dEmail.d.error === dCrtr.d.error);
  check('a mensagem ainda orienta quem errou (Entrar / Esqueci minha senha)', /Entrar/.test(dEmail.d.error) && /Esqueci minha senha/.test(dEmail.d.error));
  /* tempo: uma medida só às vezes cai num pico do computador e o teste falhava sem motivo.
     Mede 5 vezes cada um (alternando) e compara as medianas. O limite de cadastros é zerado antes de cada par,
     e no fim volta ao mesmo número de tentativas de antes, para o passo seguinte (429) continuar igual. */
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const tNew = [], tDup = [];
  for (let i = 0; i < 5; i++) {
    sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
    tNew.push((await api(xp, 'POST', '/api/signup', body('Ze Novo Teste', { email: `zenovo${i}x${stamp}@ex.com` }))).ms);
    tDup.push((await api(xp, 'POST', '/api/signup', body('Xis Tentativa Teste', { email: `outro2${i}x${stamp}@ex.com`, crtr: bc }))).ms);
  }
  check('tempo de resposta parecido com cadastro novo (não denuncia pela demora)', med(tDup) > med(tNew) * 0.5, `repetido ${med(tDup).toFixed(0)} ms, novo ${med(tNew).toFixed(0)} ms (medianas de 5)`);
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  for (let i = 0; i < 4; i++) await api(xp, 'POST', '/api/signup', body('Xis Tentativa Teste', { email: `prep${i}x${stamp}@ex.com`, crtr: bc }));
  let last; for (let i = 0; i < 5; i++) last = await api(xp, 'POST', '/api/signup', body('Xis Tentativa Teste', { email: `tent${i}${stamp}@ex.com`, crtr: bc }));
  check('muitas tentativas com dados repetidos: fica mais lento (espera)', last.s === 429, last.s);
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
