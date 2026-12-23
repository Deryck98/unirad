/* Reforço de segurança. Antes: falha; depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/seguranca-reforco.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();

(async () => {
  check('item 1', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 312);
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8')).packages || {};
  const ver = (k) => String((lock['node_modules/' + k] || {}).version || '0').split('.').map(Number);
  const ge = (a, b) => { for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== b[i]) return (a[i] || 0) > b[i]; } return true; };
  check('item 2', ge(ver('ws'), [8, 23, 0]) && ge(ver('wrangler'), [4, 177, 0]), `${ver('ws').join('.')} / ${ver('wrangler').join('.')}`);
  const st = async (u) => (await fetch(B + u)).status;
  check('item 3', (await st('/CLAUDE.md')) === 404 && (await st('/.gitignore')) === 404, `${await st('/CLAUDE.md')} ${await st('/.gitignore')}`);
  check('item 4', (await st('/app.js')) === 200 && (await st('/styles.css')) === 200);
  const o = await fetch(B + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'null' }, body: '{}' });
  check('item 5', o.status === 403, String(o.status));
  const o2 = await fetch(B + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://site-malicioso.example' }, body: '{}' });
  check('item 6', o2.status === 403, String(o2.status));

  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch();
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b, h });
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sg${Math.random().toString(36).slice(2, 9)}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const A = await conta('Perfil Privado Exemplo'), C = await conta('Visitante Exemplo Teste');

  const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
  check('item 7', (await api(C.pg, 'POST', '/api/push/subscribe', { endpoint: 'https://site-malicioso.example/coleta', keys })).s === 400);
  check('item 8', (await api(C.pg, 'POST', '/api/push/subscribe', { endpoint: 'https://fcm.googleapis.com:8443/fcm/send/x', keys })).s === 400);
  for (const ep of ['https://fcm.googleapis.com/fcm/send/abc123', 'https://updates.push.services.mozilla.com/wpush/v2/abc', 'https://wns2-par02p.notify.windows.com/w/?token=abc', 'https://web.push.apple.com/abc123']) {
    const r = await api(C.pg, 'POST', '/api/push/subscribe', { endpoint: ep, keys });
    check('item 9', r.s === 200, String(r.s));
  }
  try { sql(`DELETE FROM push_subs WHERE user_id = '${C.id}'`); } catch { /* ok */ }

  await api(A.pg, 'PATCH', '/api/me', { private: true });
  const s = (await api(A.pg, 'POST', '/api/stories', { text: 'Status do perfil privado', anon: false })).d;
  const sid = s && (s.id || (s.story && s.story.id));
  check('item 10', (await api(C.pg, 'POST', `/api/stories/${sid}/view`, {})).s === 404);
  check('item 11', (await api(C.pg, 'POST', `/api/stories/${sid}/zap`, {})).s === 404);
  const vis = JSON.parse(sql(`SELECT COUNT(*) AS n FROM story_views WHERE story_id = '${sid}' AND user_id = '${C.id}'`))[0].results[0].n;
  check('item 12', vis === 0, String(vis));
  const nz = JSON.parse(sql(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${A.id}' AND type = 'zapstory'`))[0].results[0].n;
  check('item 13', nz === 0, String(nz));
  await api(C.pg, 'POST', `/api/users/${A.id}/follow`, {});
  await api(A.pg, 'POST', `/api/follow-requests/${C.id}`, { action: 'approve' });
  check('item 14', (await api(C.pg, 'POST', `/api/stories/${sid}/view`, {})).s === 200);

  const agora = Date.now();
  sql(`INSERT INTO pw_log (k, t) VALUES ${Array.from({ length: 60 }, (_, i) => `('stc:${C.id}', ${agora - i * 1000})`).join(', ')}`);
  const cm = await api(C.pg, 'POST', `/api/stories/${sid}/comments`, { text: 'Comentário além do limite' });
  check('item 15', cm.s === 429, String(cm.s));
  sql(`DELETE FROM pw_log WHERE k = 'stc:${C.id}'`);
  const cm2 = await api(C.pg, 'POST', `/api/stories/${sid}/comments`, { text: 'Comentário normal' });
  check('item 16', cm2.s === 201 || cm2.s === 200, String(cm2.s));

  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  check('item 17', /a === 'open-link'\) \{ const u = String\(el\.dataset\.url \|\| ''\); if \(!\/\^https\?:/.test(app));
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
