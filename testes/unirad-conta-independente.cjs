/* Conta UniRad independente: no modo "Atuando como UniRad", votar em enquete, salvar, compartilhar no feed,
   seguir, denunciar, reagir e votar no status e compartilhar um post no status ficam na conta oficial ('unirad'),
   nunca na conta pessoal do fundador, e o "já fiz" que volta no feed é o da UniRad.
   Antes: falha (tudo caía na conta pessoal ou era recusado); depois: passa. Sem migração.
   Precisa do wrangler dev em :8787. Uso: node testes/unirad-conta-independente.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b, h });
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `uc${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const F = await conta('Fundador Teste'), A = await conta('Autora Teste');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`); sql(`UPDATE users SET verified = 1 WHERE id = '${A.id}'`);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const O = { 'x-atuar': 'unirad' };
  const po = await api(A.pg, 'POST', '/api/posts', { cat: 'enquete', poll: ['Sim', 'Não'], text: `Enquete da autora ${tag}`, anon: false, scope: 'regiao' });
  const pid = po.d && (po.d.id || (po.d.post && po.d.post.id));
  check('post da autora criado', !!pid, po.s);

  await api(F.pg, 'POST', `/api/posts/${pid}/vote`, { opt: 0 }, O);
  await api(F.pg, 'POST', `/api/posts/${pid}/save`, null, O);
  const rp = await api(F.pg, 'POST', `/api/posts/${pid}/repost`, null, O);
  await api(F.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'raio' }, O);
  const fl = await api(F.pg, 'POST', `/api/users/${A.id}/follow`, null, O);
  const quem = (t, col = 'user_id', w = 'post_id') => rows(`SELECT ${col} AS u FROM ${t} WHERE ${w} = '${t === 'follows' ? A.id : pid}'`).map((r) => r.u);
  check('enquete: voto é da UniRad', quem('poll_votes').join() === 'unirad', quem('poll_votes').join());
  check('salvar: fica nos salvos da UniRad', quem('saves').join() === 'unirad', quem('saves').join());
  check('compartilhar no feed: aceito e feito pela UniRad', rp.s === 200 && quem('reposts').join() === 'unirad', rp.s + ' ' + quem('reposts').join());
  check('curtir: raio da UniRad', quem('likes').join() === 'unirad');
  check('seguir: quem segue é a UniRad', fl.s === 200 && quem('follows', 'follower_id', 'followee_id').join() === 'unirad', fl.s + ' ' + quem('follows', 'follower_id', 'followee_id').join());

  const um = async (h) => { const r = await api(F.pg, 'GET', `/api/posts?one=${pid}`, null, h); return ((r.d && r.d.posts) || []).find((p) => p.id === pid) || {}; };
  const comoU = await um(O), pessoal = await um({});
  check('feed no modo UniRad: aparece como já votado, salvo, compartilhado e curtido', (comoU.poll || {}).voted === 0 && comoU.saved && comoU.reposted && comoU.liked, JSON.stringify({ v: (comoU.poll || {}).voted, s: comoU.saved, r: comoU.reposted, l: comoU.liked }));
  check('feed na conta pessoal: nada disso vazou', (pessoal.poll || {}).voted == null && !pessoal.saved && !pessoal.reposted && !pessoal.liked, JSON.stringify({ v: (pessoal.poll || {}).voted, s: pessoal.saved, r: pessoal.reposted, l: pessoal.liked }));
  const sv = await api(F.pg, 'GET', '/api/saved', null, {});
  check('lista de salvos pessoal continua vazia', sv.s === 200 && !sv.d.posts.some((p) => p.id === pid));

  const rep = await api(F.pg, 'POST', `/api/posts/${pid}/report`, null, O);
  check('denunciar: registrado pela UniRad', rep.s === 200 && quem('reports').join() === 'unirad', quem('reports').join());

  const st = await api(A.pg, 'POST', '/api/stories', { text: `Status da autora ${tag}`, bg: 1 });
  const sid = st.d && st.d.id;
  await api(F.pg, 'POST', `/api/stories/${sid}/view`, null, O);
  const z = await api(F.pg, 'POST', `/api/stories/${sid}/zap`, null, O);
  const zv = rows(`SELECT user_id AS u, zap FROM story_views WHERE story_id = '${sid}'`);
  check('reagir no status: aceito e é da UniRad', z.s === 200 && zv.length === 1 && zv[0].u === 'unirad' && zv[0].zap > 0, z.s + ' ' + JSON.stringify(zv));

  const sh = await api(F.pg, 'POST', '/api/stories', { fromPost: pid, bg: 0, anon: true, caption: '' }, O);
  const dono = sh.d && sh.d.id ? rows(`SELECT user_id AS u, anon FROM stories WHERE id = '${sh.d.id}'`)[0] : null;
  check('compartilhar post no status: sai no status da UniRad, nunca anônimo', sh.s === 201 && dono && dono.u === 'unirad' && dono.anon === 0, sh.s + ' ' + JSON.stringify(dono) + ' ' + (sh.d && sh.d.error));
  check('nada ficou na conta pessoal do fundador', rows(`SELECT (SELECT COUNT(*) FROM poll_votes WHERE user_id = '${F.id}') + (SELECT COUNT(*) FROM saves WHERE user_id = '${F.id}') + (SELECT COUNT(*) FROM reposts WHERE user_id = '${F.id}') + (SELECT COUNT(*) FROM follows WHERE follower_id = '${F.id}' AND followee_id = '${A.id}') + (SELECT COUNT(*) FROM story_views WHERE user_id = '${F.id}') + (SELECT COUNT(*) FROM stories WHERE user_id = '${F.id}') AS n`)[0].n === 0);
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
