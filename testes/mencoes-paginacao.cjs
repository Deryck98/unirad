/* Revisão etapa 2, PRs 6 e 7.
   6) Editar um post atualiza as menções: quem foi marcado na edição recebe o aviso (uma vez só), quem saiu do texto perde o link.
      Avisos respeitam bloqueio, privacidade (só avisa quem consegue abrir o post) e anonimato (post anônimo não mostra quem escreveu).
   7) Posts criados no mesmo milissegundo, bem na virada de página, não pulam nem repetem na rolagem do feed (celular, iPhone SE).
   Roda igual antes e depois da correção (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/mencoes-paginacao.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString())[0].results;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  const tag = 'A' + String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let nUser = 0;
  const mk = async (name, opts = {}) => {
    const c = await br.newContext(opts); const pg = await c.newPage();
    await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
    await pg.goto(B + '/api/health'); nUser++;
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name, email: `mp${nUser}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return { pg, u: r.d.user, name };
      if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d)}`);
    }
    throw new Error('CRTR repetido 5 vezes');
  };
  const A = await mk(`Autor ${tag}`), M1 = await mk(`Marina ${tag}`), M2 = await mk(`Nilton ${tag}`), M3 = await mk(`Olga ${tag}`), M4 = await mk(`Paulo ${tag}`);
  const Bk = await mk(`Bento ${tag}`), Pv = await mk(`Priscila ${tag}`), Fo = await mk(`Fabio ${tag}`), Xx = await mk(`Xavier ${tag}`);
  const G1 = await mk(`Gemea ${tag}`), G2 = await mk(`Gemea ${tag}`);
  const mentionsOf = async (pid) => { const r = await api(A.pg, 'GET', `/api/posts?one=${pid}`); const p = (r.d.posts || [])[0]; return (p && p.mentions || []).map((x) => x.id); };
  const notifs = async (U, pid) => ((await api(U.pg, 'GET', '/api/notifications')).d.items || []).filter((n) => n.type === 'mention' && n.ref === pid);
  const edit = (U, pid, text) => api(U.pg, 'PATCH', `/api/posts/${pid}`, { text });

  console.log('\n— 6) menções ao editar —');
  const pid = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Plantão hoje @${M1.name} ${stamp}`, mentions: [{ id: M1.u.id }] })).d.id;
  check('criação: Marina marcada e avisada', (await mentionsOf(pid)).includes(M1.u.id) && (await notifs(M1, pid)).length === 1);
  await edit(A, pid, `Plantão hoje @${M1.name} e @${M2.name} ${stamp}`);
  check('edição marca Nilton: Nilton recebe o aviso', (await notifs(M2, pid)).length === 1, (await notifs(M2, pid)).length);
  check('edição marca Nilton: o link do Nilton aparece no post', (await mentionsOf(pid)).includes(M2.u.id));
  check('Marina (já marcada) não recebe aviso repetido', (await notifs(M1, pid)).length === 1, (await notifs(M1, pid)).length);
  await edit(A, pid, `Plantão hoje com @${M2.name} ${stamp}`);
  const m3 = await mentionsOf(pid);
  check('edição tira Marina: o link dela deixa de existir', !m3.includes(M1.u.id), JSON.stringify(m3));
  check('Nilton continua marcado', m3.includes(M2.u.id));
  await edit(A, pid, `Plantão hoje com @${M2.name} e @${M1.name} ${stamp}`);
  check('Marina marcada de novo: volta o link, sem segundo aviso', (await mentionsOf(pid)).includes(M1.u.id) && (await notifs(M1, pid)).length === 1, (await notifs(M1, pid)).length);
  check('Nilton não recebe aviso repetido em edições seguidas', (await notifs(M2, pid)).length === 1, (await notifs(M2, pid)).length);
  /* bloqueio: Bento bloqueia o Autor */
  const ch = await api(Bk.pg, 'POST', '/api/chats', { userId: A.u.id }); await api(Bk.pg, 'POST', `/api/chats/${ch.d.id}/block`);
  await edit(A, pid, `Plantão hoje com @${M2.name}, @${M1.name} e @${Bk.name} ${stamp}`);
  check('bloqueio: Bento não é marcado nem avisado', !(await mentionsOf(pid)).includes(Bk.u.id) && (await notifs(Bk, pid)).length === 0);
  /* nomes iguais: ninguém é marcado por engano */
  await edit(A, pid, `Plantão hoje com @${M2.name}, @${M1.name} e @${G1.name} ${stamp}`);
  const mg = await mentionsOf(pid);
  check('nome repetido por duas pessoas: nenhuma das duas é marcada por engano', !mg.includes(G1.u.id) && !mg.includes(G2.u.id) && (await notifs(G1, pid)).length === 0 && (await notifs(G2, pid)).length === 0);

  /* anonimato */
  const pa = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Pergunta anônima ${stamp}`, mentions: [] })).d.id;
  await edit(A, pa, `Pergunta anônima para @${M3.name} ${stamp}`);
  const na = await notifs(M3, pa);
  check('post anônimo editado: Olga é avisada', na.length === 1, na.length);
  check('post anônimo: o aviso não mostra quem escreveu', na.length === 1 && !na[0].actorId && !na[0].actorName && !na[0].actorAvatar, JSON.stringify(na[0] && { id: na[0].actorId, n: na[0].actorName }));
  /* comentário COM nome dentro do post anônimo: o aviso continua mostrando quem comentou */
  await api(M3.pg, 'POST', `/api/posts/${pa}/comments`, { text: 'Estou acompanhando.', anon: false });
  await api(M1.pg, 'POST', `/api/posts/${pa}/comments`, { text: `Concordo com @${M3.name}`, anon: false });
  const nc = (await notifs(M3, pa)).filter((n) => n.actorId === M1.u.id);
  check('comentário com nome num post anônimo: o aviso mostra quem comentou (Marina)', nc.length === 1 && nc[0].actorName === M1.name, JSON.stringify((await notifs(M3, pa)).map((n) => n.actorName)));
  const pa2 = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Outra anônima @${M4.name} ${stamp}`, mentions: [{ id: M4.u.id }] })).d.id;
  const na2 = await notifs(M4, pa2);
  check('post anônimo criado já marcando: o aviso também não mostra quem escreveu', na2.length === 1 && !na2[0].actorId && !na2[0].actorName, JSON.stringify(na2[0] && { id: na2[0].actorId, n: na2[0].actorName }));

  /* privacidade: Priscila tem perfil privado; Fabio segue, Xavier não */
  await api(Fo.pg, 'POST', `/api/users/${Pv.u.id}/follow`);
  await api(Pv.pg, 'PATCH', '/api/me', { private: true });
  const pp = (await api(Pv.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Só para quem me segue ${stamp}` })).d.id;
  await edit(Pv, pp, `Só para quem me segue: @${Fo.name} e @${Xx.name} ${stamp}`);
  check('perfil privado: quem segue (Fabio) é avisado', (await notifs(Fo, pp)).length === 1);
  check('perfil privado: quem não segue (Xavier) não é avisado de um post que não consegue abrir', (await notifs(Xx, pp)).length === 0);

  console.log('\n— 7) mesmo milissegundo na virada de página —');
  const W = await mk(`Wagner ${tag}`, { ...devices['iPhone SE'], serviceWorkers: 'block' });
  const T = Date.now() - 4000, N = 45;
  const pre = String(stamp).slice(-8);
  const vals = Array.from({ length: N }, (_, i) => `('${pre}-${String(i).padStart(4, '0')}-0000-0000-000000000000', '${W.u.id}', 'geral', 'brasil', 1, 0, '${W.name}', 'mesmo milissegundo ${i} ${stamp}', ${T})`);
  sql(`INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, created_at) VALUES ${vals.join(',')}`);
  /* pelo servidor, do jeito que o app pede as páginas */
  const seen = []; let before = null, guard = 0, total = 0;
  for (;;) {
    const r = await api(W.pg, 'GET', `/api/posts?author=${W.u.id}${before ? '&before=' + encodeURIComponent(before) : ''}`);
    const ps = r.d.posts || []; total += ps.length; seen.push(...ps.map((p) => p.id));
    if (!r.d.more || !ps.length || ++guard > 10) break;
    const l = ps[ps.length - 1]; before = l.ck ? `${l.t}~${l.ck}` : String(l.t);
  }
  check(`servidor: as ${N} publicações do mesmo milissegundo chegam todas`, new Set(seen).size === N, `${new Set(seen).size} de ${N}`);
  check('servidor: nenhuma repetida', total === new Set(seen).size, `${total - new Set(seen).size} repetidas`);
  /* no app, rolando o feed Brasil até passar por todas */
  const pg = W.pg; await pg.goto(B + '/'); await pg.waitForSelector('nav.nav'); await sleep(1200);
  for (let i = 0; i < 3; i++) { const b = await pg.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await sleep(300); }
  await pg.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  await pg.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"]'); if (b) b.click(); }); await sleep(1200);
  const mineIds = () => pg.$$eval('main.feed article.post', (a, pre) => a.map((x) => x.dataset.pid).filter((id) => id && id.startsWith(pre + '-')), pre);
  let ui = [];
  for (let i = 0; i < 40; i++) {
    ui = await mineIds(); if (new Set(ui).size >= N) break;
    if (!(await pg.$('#feedmore'))) break;
    await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(700);
  }
  ui = await mineIds();
  check(`app (rolagem do feed): as ${N} aparecem`, new Set(ui).size === N, `${new Set(ui).size} de ${N}`);
  check('app: nenhuma aparece duas vezes', ui.length === new Set(ui).size, `${ui.length - new Set(ui).size} repetidas`);
  sql(`DELETE FROM posts WHERE user_id = '${W.u.id}'`);

  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
