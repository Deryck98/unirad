/* Selos e perfis falsos.
   - Ninguém se dá selo sozinho: nem no cadastro, nem editando o perfil, nem chamando a API do painel, nem publicando como "UniRad".
   - Nomes que imitam a conta oficial (UniRad, Uni Rad, Oficial, Suporte, Admin, letras parecidas) são recusados no cadastro e na troca de nome.
   - Quem já tinha um nome assim antes da regra continua conseguindo salvar o perfil (sem trocar o nome).
   Antes: falha (nomes passam); depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/selos-nomes.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: path.join(__dirname, '..'), stdio: 'pipe' });
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const signup = (pg, name, extra = {}) => api(pg, 'POST', '/api/signup', { idade: true, name, email: `sl${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra });
  const novo = async () => { const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health'); return { c, pg }; };
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };

  /* 1. cadastro com nomes que imitam a conta oficial */
  const falsos = ['UniRad Oficial', 'Uni Rad', 'U.N.I.R.A.D Brasil', 'Equipe Uni-Rad', 'Unіrad Brasil' /* i cirílico */, 'Unlrad Brasil', 'Suporte Técnico', 'Maria Suporte', 'Admin Silva', 'Administrador Geral', 'Perfil Oficial', 'Official Team', 'Joao Ofícial'];
  for (const nm of falsos) {
    limpa(); const { c, pg } = await novo();
    const r = await signup(pg, nm);
    check(`cadastro com o nome "${nm}" é recusado`, r.s === 400 && /conta oficial/i.test((r.d && r.d.error) || ''), `${r.s} ${(r.d && r.d.error) || ''}`);
    await c.close();
  }
  limpa();
  const { c, pg } = await novo();
  const okSign = await signup(pg, `Carla Mendes Rocha`, { verified: true, is_admin: 1, admin: true });
  check('nome comum continua sendo aceito no cadastro', okSign.s === 201, String(okSign.s));
  let me = (await api(pg, 'GET', '/api/me')).d.user;
  check('cadastro pedindo selo/administrador não ganha nada', me && !me.verified && !me.admin, JSON.stringify({ v: me && me.verified, a: me && me.admin }));

  /* 2. troca de nome no perfil */
  for (const nm of ['UniRad', 'Uni Rad Oficial', 'Suporte UniRad', 'Admin', 'Oficial']) {
    const r = await api(pg, 'PATCH', '/api/me', { name: nm });
    check(`trocar o nome para "${nm}" é recusado`, r.s === 400, `${r.s} ${(r.d && r.d.error) || ''}`);
  }
  const r2 = await api(pg, 'PATCH', '/api/me', { name: 'Carla Rocha', bio: 'Técnica em radiologia' });
  check('trocar para um nome comum continua funcionando', r2.s === 200, String(r2.s));

  /* 3. editar o perfil pedindo selo */
  await api(pg, 'PATCH', '/api/me', { verified: true, is_admin: 1, admin: true, official: true });
  me = (await api(pg, 'GET', '/api/me')).d.user;
  check('editar o perfil pedindo selo/administrador não muda nada', !me.verified && !me.admin, JSON.stringify({ v: me.verified, a: me.admin }));

  /* 4. chamar direto a API do painel ou publicar como UniRad */
  const rv = await api(pg, 'POST', `/api/admin/users/${me.id}/verify`, { on: true });
  check('pedir o selo azul direto na API do painel é recusado', rv.s === 403, String(rv.s));
  const ro = await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: 'Comunicado oficial falso' });
  check('publicar como "UniRad" (selo verde) é recusado', ro.s === 403, String(ro.s));
  me = (await api(pg, 'GET', '/api/me')).d.user;
  check('depois de tudo, a conta continua sem selo', !me.verified && !me.admin);

  /* 5. quem já tinha um nome assim antes da regra continua salvando o perfil */
  sql(`UPDATE users SET name = 'Carla Suporte' WHERE id = '${me.id}'`);
  const r5 = await api(pg, 'PATCH', '/api/me', { name: 'Carla Suporte', bio: 'Bio nova', trainings: '', experience: '', workplace: '', cover: 0 });
  check('conta antiga com nome parecido continua salvando o perfil sem trocar o nome', r5.s === 200, `${r5.s} ${(r5.d && r5.d.error) || ''}`);
  await c.close(); await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
