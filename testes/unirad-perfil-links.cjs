/* Perfil da conta oficial UniRad com pílulas de links:
   - no modo "Atuando como UniRad", "Editar perfil" abre o perfil da conta oficial (nunca o pessoal), venha de onde vier;
   - o servidor recusa mudar foto, nome, bio ou links do perfil pessoal enquanto o modo está ligado;
   - a conta oficial tem o nível completo: até 3 pílulas (Instagram, YouTube e site), sem a etiqueta "Apoiador UniRad";
   - quem vê o perfil da UniRad vê as pílulas no mesmo lugar (abaixo da bio, antes dos botões);
   - links pessoais e da UniRad não se misturam.
   Antes: falha; depois: passa. Sem migração (o perfil oficial fica na tabela config, como já era).
   Precisa do wrangler dev em :8787. Uso: node testes/unirad-perfil-links.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  check('sw.js v310 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 310);
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  check('link do Facebook vira pílula com o logo do Facebook', /h === 'facebook\.com'/.test(appJs) && /\n  fb: '<svg/.test(appJs));
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b, h });
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `upl${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const F = await conta('Fundador Perfil Teste'), L = await conta('Leitora Perfil Teste');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const O = { 'x-atuar': 'unirad' };
  const links = [{ url: 'https://instagram.com/unirad.exemplo', title: '' }, { url: 'https://youtube.com/@uniradexemplo', title: 'UniRad' }, { url: 'https://uniradexemplo.com.br', title: 'Site' }];
  const sv = await api(F.pg, 'PUT', '/api/admin/ofc-perfil', { bio: 'Conta oficial de teste.', links }, O);
  check('perfil oficial salvo com 3 links', sv.s === 200 && sv.d.links.length === 3, sv.s);
  const pes = await api(F.pg, 'PATCH', '/api/me', { links: [{ url: 'https://instagram.com/pessoal.exemplo', title: '' }] }, O);
  check('no modo UniRad, o perfil pessoal não muda (servidor recusa)', pes.s === 400, pes.s);
  check('links pessoais continuam vazios (nada misturou)', !rows(`SELECT links FROM users WHERE id = '${F.id}'`)[0].links);
  const cfg = await api(F.pg, 'PATCH', '/api/me', { presencaVista: true }, O);
  check('ajustes que não são do perfil continuam funcionando no modo', cfg.s === 200, cfg.s);

  /* tela: leitora abre o perfil da UniRad */
  const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await c.addCookies(await L.c.cookies());
  await c.addInitScript(() => { try { localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-install-x', '1'); } catch { /* ok */ } });
  const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 25000 }); await sleep(1200);
  const act = async (a, ex = {}) => { await pg.evaluate(({ a, ex }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, ex); b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }, { a, ex }); await sleep(1500); };
  await act('view-user', { id: 'unirad' });
  const v = await pg.evaluate(() => { const h = document.querySelector('.uhero.ofcp'); if (!h) return null; const w = h.querySelector('.pbwrap'), bio = h.querySelector('.ubio'), row = h.querySelector('.prow'); return { n: h.querySelectorAll('.pbanner').length, apoio: !!h.querySelector('.papoio'), simples: !!h.querySelector('.plink'), ordem: !!(w && bio && row && (bio.compareDocumentPosition(w) & 4) && (w.compareDocumentPosition(row) & 4)), y: !!(w && row && w.getBoundingClientRect().bottom <= row.getBoundingClientRect().top + 1) }; });
  check('quem vê: 3 pílulas no perfil da UniRad, sem link simples', v && v.n === 3 && !v.simples, JSON.stringify(v));
  check('sem a etiqueta "Apoiador UniRad" na conta oficial', v && !v.apoio);
  check('pílulas abaixo da bio e antes dos botões', v && v.ordem && v.y);
  check('sem erros de JavaScript', !errs.length, errs.join(' | '));
  await c.close();

  /* tela: fundador no modo UniRad toca em "Editar perfil" vindo das Configurações (o mesmo botão do perfil pessoal) */
  const c2 = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await c2.addCookies(await F.c.cookies());
  await c2.addInitScript(() => { try { sessionStorage.setItem('unirad-atuar', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-install-x', '1'); } catch { /* ok */ } });
  const p2 = await c2.newPage(); await p2.goto(B + '/'); await p2.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 25000 }); await sleep(1500);
  await p2.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'edit-profile'; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }); await sleep(1500);
  const t = await p2.evaluate(() => ({ titulo: (document.querySelector('.sheet h2, .sheet h3, [role=dialog] h2') || {}).textContent || '', ofc: !!document.querySelector('form[data-form="ofcp"]'), pessoal: !!document.querySelector('form[data-form="profile"], form[data-form="editprofile"]') }));
  check('no modo UniRad, "Editar perfil" abre o perfil da conta oficial', t.ofc && !t.pessoal, JSON.stringify(t));
  await c2.close(); await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
