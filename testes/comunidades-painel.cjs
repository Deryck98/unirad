/* Etapa 4: banir e promover em comunidade, painel com paginação, contadores do perfil sem posts de comunidade,
   "ver mais" na agenda e nas comunidades, e o "Vou" com limite e bloqueio.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/comunidades-painel.cjs
   (usa o banco local: cria comunidades, eventos e cadastros de teste) */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const B = process.env.B || 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--command', q], { stdio: 'pipe' });
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const tag = String(stamp).slice(-6).replace(/\d/g, (d) => 'abcdefghij'[d]);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (name) => { const c = await br.newContext({ viewport: { width: 390, height: 844 } }); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const mail = name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com'; const u = (await su(() => api(pg, 'POST', '/api/signup', { idade: true, name, email: mail, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 2, password: 'senha12345', consent: true, fill: 5000, anon: false }))).d.user; return { pg, u, mail }; };
  const Ad = await mk(`Adriana Comu ${tag}`), Me = await mk(`Marcos Comu ${tag}`), Ou = await mk(`Otavio Comu ${tag}`);

  /* 1) banir e promover */
  const cm = await api(Ad.pg, 'POST', '/api/communities', { name: `Plantão ${tag}`, description: 'teste', color: 1 });
  const cid = cm.d.id;
  await api(Me.pg, 'POST', `/api/communities/${cid}/join`); await api(Ou.pg, 'POST', `/api/communities/${cid}/join`);
  await api(Me.pg, 'POST', '/api/posts', { cat: 'geral', text: 'post na comunidade ' + tag, community: cid, anon: false });
  const ban = await api(Ad.pg, 'POST', `/api/communities/${cid}/members/${Me.u.id}/ban`);
  check('admin bane um membro', ban.s === 200, ban.s);
  const back = await api(Me.pg, 'POST', `/api/communities/${cid}/join`);
  check('banido não volta tocando em Entrar', back.s === 403, `${back.s} ${back.d && back.d.error}`);
  const info = await api(Me.pg, 'GET', `/api/communities/${cid}`);
  check('banido vê a comunidade como de fora (com aviso)', info.d.community.role === null && info.d.community.banned === true, JSON.stringify(info.d.community).slice(0, 90));
  const feed = await api(Me.pg, 'GET', `/api/posts?community=${cid}`);
  check('banido não lê os posts da comunidade', feed.s === 403, feed.s);
  const pub = await api(Me.pg, 'POST', '/api/posts', { cat: 'geral', text: 'tentando publicar banido ' + tag, community: cid });
  check('banido não publica na comunidade', pub.s === 403, pub.s);
  const lv = await api(Me.pg, 'POST', `/api/communities/${cid}/leave`);
  const back2 = await api(Me.pg, 'POST', `/api/communities/${cid}/join`);
  check('"Sair" não apaga o banimento', back2.s === 403, `${lv.s} ${back2.s}`);
  const ci = await api(Ad.pg, 'GET', `/api/communities/${cid}`);
  check('banido não conta como membro', ci.d.community.members === 2, ci.d.community.members);
  const lst = await api(Me.pg, 'GET', `/api/communities?q=${encodeURIComponent('Plantão ' + tag)}`);
  check('na lista do banido, a comunidade não aparece em "Minhas"', !lst.d.mine.some((c) => c.id === cid) && lst.d.others.some((c) => c.id === cid));
  const mem = await api(Ad.pg, 'GET', `/api/communities/${cid}/members`);
  check('admin vê o banido na lista (para desbanir)', mem.d.members.some((x) => x.id === Me.u.id && x.role === 'banned'));
  const nb = await api(Ou.pg, 'POST', `/api/communities/${cid}/members/${Ad.u.id}/ban`);
  check('membro comum não consegue banir', nb.s === 403, nb.s);
  const un = await api(Ad.pg, 'DELETE', `/api/communities/${cid}/members/${Me.u.id}/ban`);
  const back3 = await api(Me.pg, 'POST', `/api/communities/${cid}/join`);
  check('desbanido pode entrar de novo', un.s === 200 && back3.s === 200, `${un.s} ${back3.s}`);
  const solo = await api(Ad.pg, 'POST', `/api/communities/${cid}/leave`);
  check('único admin ainda não pode sair', solo.s === 400, solo.s);
  const pr = await api(Ad.pg, 'POST', `/api/communities/${cid}/members/${Ou.u.id}/admin`);
  const ou = await api(Ou.pg, 'GET', `/api/communities/${cid}`);
  check('admin promove outro membro a administrador', pr.s === 200 && ou.d.community.role === 'admin', `${pr.s} ${ou.d.community.role}`);
  const nb2 = await api(Ad.pg, 'POST', `/api/communities/${cid}/members/${Ou.u.id}/ban`);
  check('não dá para banir um administrador', nb2.s === 400, nb2.s);
  const lv2 = await api(Ad.pg, 'POST', `/api/communities/${cid}/leave`);
  check('com outro admin, a fundadora consegue sair', lv2.s === 200, lv2.s);

  /* 2) contadores do perfil = lista do perfil (sem posts de comunidade) */
  const pn = await api(Me.pg, 'POST', '/api/posts', { cat: 'geral', text: 'post normal do Marcos ' + tag, anon: false });
  const pc = await api(Me.pg, 'POST', '/api/posts', { cat: 'geral', text: 'outro post na comunidade ' + tag, community: cid, anon: false });
  check('posts de teste criados (1 normal, 1 na comunidade)', pn.s === 201 && pc.s === 201, `${pn.s} ${pc.s} ${JSON.stringify(pn.d).slice(0, 80)}`);
  const prof = await api(Ou.pg, 'GET', `/api/users/${Me.u.id}`);
  const list = await api(Ou.pg, 'GET', `/api/posts?author=${Me.u.id}`);
  check('contador de posts do perfil bate com a lista', prof.d.user.posts === list.d.posts.length, `contador ${prof.d.user.posts}, lista ${list.d.posts.length}`);

  /* 3) agenda com "ver mais" (65 eventos na região 2) e comunidades com "ver mais" */
  const d = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  const vals = []; for (let i = 0; i < 65; i++) vals.push(`('${(stamp % 0xffffffff).toString(16).padStart(8, '0')}-0000-4000-8000-${String(i).padStart(12, '0')}', '${Ou.u.id}', 'Curso ${tag} ${String(i).padStart(2, '0')}', 'Curso', '${d}', '${String(8 + (i % 10)).padStart(2, '0')}:00', 'Lugar', '', 'regiao', 2, ${stamp})`);
  sql(`INSERT INTO events (id, user_id, title, kind, date, time, place, description, scope, region, created_at) VALUES ${vals.join(',')}`);
  let evs = [], more = true, skip = 0, pages = 0;
  while (more && pages < 10) { const r = await api(Ad.pg, 'GET', `/api/events?scope=regiao${skip ? '&skip=' + skip : ''}`); if (r.s !== 200) break; evs = evs.concat(r.d.events); more = !!r.d.more; skip = evs.length; pages++; if (r.d.more === undefined) break; }
  const mine = evs.filter((e) => e.title.startsWith(`Curso ${tag}`));
  check('agenda: "ver mais" traz todos os 65 eventos, sem repetir', mine.length === 65 && new Set(evs.map((e) => e.id)).size === evs.length, `${mine.length} de 65 em ${pages} página(s)`);
  const cvals = []; for (let i = 0; i < 65; i++) { const id = `${(stamp % 0xffffffff).toString(16).padStart(8, '0')}-1111-4000-8000-${String(i).padStart(12, '0')}`; cvals.push(`('${id}', 'Grupo ${tag} ${String(i).padStart(2, '0')}', 'grupo ${tag} ${String(i).padStart(2, '0')}', '', 0, '${Ou.u.id}', ${stamp})`); }
  sql(`INSERT INTO communities (id, name, name_key, description, color, owner_id, created_at) VALUES ${cvals.join(',')}`);
  let cs = [], cmore = true, cskip = 0, cp = 0;
  while (cmore && cp < 10) { const r = await api(Ad.pg, 'GET', `/api/communities?q=${encodeURIComponent('Grupo ' + tag)}${cskip ? '&skip=' + cskip : ''}`); cs = cs.concat(r.d.others); cmore = !!r.d.more; cskip = cs.length; cp++; if (r.d.more === undefined) break; }
  check('comunidades: "ver mais" traz todas as 65, sem repetir', cs.length === 65 && new Set(cs.map((c) => c.id)).size === 65, `${cs.length} de 65 em ${cp} página(s)`);

  /* 4) "Vou": bloqueio e limite */
  const ev = mine[0];
  const cOu = (await api(Ou.pg, 'POST', '/api/chats', { userId: Me.u.id })).d.id;
  await api(Ou.pg, 'POST', `/api/chats/${cOu}/block`);
  const gb = await api(Me.pg, 'POST', `/api/events/${ev.id}/going`);
  check('"Vou" em evento de quem bloqueou não passa', gb.s === 404, gb.s);
  let last = 0; for (let i = 0; i < 62; i++) { last = (await api(Ad.pg, 'POST', `/api/events/${ev.id}/going`)).s; if (last !== 200) break; }
  check('"Vou" marcado e desmarcado sem parar para no limite', last === 429, last);

  /* 5) painel: 50 por página com "ver mais" e total */
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${Ad.u.id}'`);
  const p1 = await api(Ad.pg, 'GET', '/api/admin/users?f=all&q=');
  let all = p1.d.users || [], pm = p1.d.more, k = 0;
  while (pm && k < 200) { const l = all[all.length - 1]; const r = await api(Ad.pg, 'GET', `/api/admin/users?f=all&q=&before=${encodeURIComponent(l.t + '~' + l.id)}`); all = all.concat(r.d.users); pm = r.d.more; k++; }
  check('painel: mostra o total de cadastros', typeof p1.d.total === 'number' && p1.d.total > 50, p1.d.total);
  check('painel: "ver mais" chega a todos, sem repetir', all.length === p1.d.total && new Set(all.map((u) => u.id)).size === all.length, `${all.length} de ${p1.d.total}`);
  sql(`UPDATE users SET is_admin = 0 WHERE id = '${Ad.u.id}'`);
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
