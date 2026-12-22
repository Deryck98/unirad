/* Sugestões de colegas: a consulta nova (os "em comum" calculados UMA vez) tem que dar exatamente a mesma lista,
   na mesma ordem, que a consulta antiga (pedido de 12/12/2026, PR B da otimização do D1).
   Numa CÓPIA do banco local (o banco de testes não é alterado), com uma rede de seguidores parecida com a real
   (fundador seguido por muitos, quem segue 0, quem segue muitos, pedidos pendentes, perfis privados, bloqueios nos
   dois sentidos, suspensos, contas apagadas, empates de "visto por último"):
   1) a consulta nova existe no worker (SUGG_SQL) e não recalcula os "em comum" para cada usuário;
   2) para cada pessoa testada, as 40 linhas (id, nome, "em comum", nome do primeiro em comum, ordem) são iguais;
   3) o texto final mostrado ("Seguido por ...", "Da sua região" etc.) é igual;
   4) continua igual depois dos índices do PR A;
   5) no servidor local, /api/suggestions devolve o mesmo que a consulta antiga.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/sugestoes-iguais.cjs */
const { DatabaseSync } = require('node:sqlite');
const { chromium, devices } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const B = 'http://127.0.0.1:8787';

/* consulta antiga, copiada da main (12/12/2026) */
const OLD_SQL = `SELECT u.id, u.name, u.role, u.region, u.avatar, u.verified, u.workplace, u.is_private,
      (SELECT COUNT(*) FROM follows a WHERE a.follower_id = ?1 AND a.status = 'ok' AND EXISTS (SELECT 1 FROM follows b WHERE b.follower_id = a.followee_id AND b.followee_id = u.id AND b.status = 'ok')) AS mut,
      (SELECT x.name FROM follows a JOIN users x ON x.id = a.followee_id WHERE a.follower_id = ?1 AND a.status = 'ok' AND EXISTS (SELECT 1 FROM follows b WHERE b.follower_id = a.followee_id AND b.followee_id = u.id AND b.status = 'ok') LIMIT 1) AS mutname
    FROM users u
    WHERE u.suspended = 0 AND u.id != ?1 AND u.is_admin = 0
      AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ?1 AND f.followee_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ?1 AND k.blocked_id = u.id) OR (k.blocker_id = u.id AND k.blocked_id = ?1))
    ORDER BY (CASE WHEN u.region = ?2 THEN 3 ELSE 0 END) + (CASE WHEN u.role = ?3 THEN 1 ELSE 0 END)
      + (CASE WHEN ?4 != '' AND lower(trim(u.workplace)) = ?4 THEN 3 ELSE 0 END) + 2 * MIN(mut, 5) DESC, u.last_seen DESC
    LIMIT 40`;
/* o mesmo tratamento que o worker faz depois da consulta (texto do "porquê" e no máximo 10) */
const finish = (rows, user, wp) => {
  const out = [];
  for (const u of rows) {
    const same = wp && String(u.workplace || '').trim().toLowerCase() === wp;
    const sameReg = u.region === user.region, sameRole = u.role === user.role;
    let why = '';
    if (same) why = 'Trabalha no mesmo local';
    else if (u.mut > 0) why = u.is_private || !u.mutname ? `Seguido por ${u.mut} ${u.mut === 1 ? 'pessoa' : 'pessoas'} que você segue` : `Seguido por ${u.mutname.split(' ')[0]}${u.mut > 1 ? ` e mais ${u.mut - 1}` : ''}`;
    else if (sameReg) why = sameRole ? 'Da sua região, mesmo cargo' : 'Da sua região';
    else if (sameRole) why = 'Mesmo cargo';
    if (!why) continue;
    out.push({ id: u.id, name: u.name, role: u.role, region: u.region, avatar: u.avatar || '', verified: !!u.verified, why });
    if (out.length >= 10) break;
  }
  return out;
};

(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  const m = src.match(/const SUGG_SQL = `([\s\S]*?)`;/);
  check('a consulta nova (SUGG_SQL) existe no worker', !!m);
  check('/api/suggestions usa a consulta nova', /prepare\(SUGG_SQL\)\.bind\(user\.id, user\.region, user\.role, wp\)/.test(src));
  /* o selo verde é uma coluna a mais, que não muda a lista; aqui ela sai para comparar com a consulta antiga */
  const NEW_SQL = m ? m[1].replace(/, \$\{VERDE\('u'\)\} AS verde/g, '') : OLD_SQL;

  /* cópia do banco local + rede de seguidores de teste */
  const dir = path.join(ROOT, '.wrangler', 'state', 'v3', 'd1', 'miniflare-D1DatabaseObject');
  const file = fs.readdirSync(dir).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite');
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'unirad-sug-')), 'db.sqlite');
  fs.copyFileSync(path.join(dir, file), tmp);
  const db = new DatabaseSync(tmp);
  let seed = 20261212; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(rnd() * 16)]).join('');
  const uid = () => `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`;
  const ROLES = ['Técnico em Radiologia', 'Tecnólogo em Radiologia'];
  const WPS = ['Hospital Alfa', ' hospital alfa ', 'Clínica Beta', null, ''];
  const N = 600, ids = [];
  const insU = db.prepare("INSERT INTO users (id, name, email, crtr, role, region, pass_hash, pass_salt, created_at, is_private, is_admin, suspended, last_seen, workplace, verified, avatar) VALUES (?, ?, ?, ?, ?, ?, 'x', 'x', ?, ?, ?, ?, ?, ?, ?, ?)");
  const insF = db.prepare('INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES (?, ?, 1, ?)');
  const insB = db.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, 1)');
  db.exec('BEGIN');
  for (let i = 0; i < N; i++) {
    const id = uid(); ids.push(id);
    insU.run(id, `${pick(['Ana', 'Bruno', 'Carla', 'Davi', 'Eva'])} Teste${i}`, `sug${i}x${seed}@ex.com`, 'S' + i + 'x' + hex(4), pick(ROLES), 1 + Math.floor(rnd() * 4), i,
      rnd() < 0.2 ? 1 : 0, i < 2 ? 1 : 0, rnd() < 0.03 ? 1 : 0, rnd() < 0.4 ? 0 : 1000 + Math.floor(rnd() * 50), pick(WPS), rnd() < 0.3 ? 1 : 0, rnd() < 0.5 ? 'a.jpg' : null);
  }
  const founder = ids[0], heavy = ids[5], zero = ids[6], priv = ids[7], blk = ids[8];
  db.prepare('UPDATE users SET is_private = 1 WHERE id = ?').run(priv);
  const ghosts = [uid(), uid(), uid()]; /* contas apagadas que ainda aparecem em follows */
  for (let i = 1; i < N; i++) {
    if (i === 6) continue; /* "zero" não segue ninguém */
    insF.run(ids[i], founder, 'ok'); /* todo mundo segue o fundador */
    const k = i === 5 ? 150 : rnd() < 0.1 ? 0 : 1 + Math.floor(rnd() * 10);
    for (let j = 0; j < k; j++) insF.run(ids[i], pick(ids), rnd() < 0.05 ? 'pending' : 'ok');
  }
  for (let j = 0; j < 300; j++) insF.run(founder, pick(ids), 'ok');
  for (const g of ghosts) { insF.run(heavy, g, 'ok'); insF.run(blk, g, 'ok'); for (let j = 0; j < 20; j++) insF.run(g, pick(ids), 'ok'); }
  for (let j = 0; j < 30; j++) insB.run(pick(ids), pick(ids));
  insB.run(blk, ids[20]); insB.run(ids[21], blk); insB.run(heavy, ids[22]); insB.run(ids[23], heavy); insB.run(founder, ids[24]); insB.run(ids[25], founder);
  db.exec('COMMIT');

  const realIds = db.prepare('SELECT id FROM users WHERE id NOT IN (' + ids.map(() => '?').join(',') + ') ORDER BY rowid LIMIT 60').all(...ids).map((r) => r.id);
  const quem = [['fundador (segue 300, seguido por todos)', founder], ['quem segue muitas pessoas (150)', heavy], ['quem segue 0 pessoas', zero],
    ['perfil privado', priv], ['bloqueou e foi bloqueado', blk], ...Array.from({ length: 120 }, (_, i) => ['teste ' + (i + 30), ids[30 + i * 4]]), ...realIds.map((id, i) => ['conta do banco local ' + i, id])];
  const get = db.prepare('SELECT id, region, role, workplace FROM users WHERE id = ?');
  const compara = (rotulo) => {
    const oldQ = db.prepare(OLD_SQL), newQ = db.prepare(NEW_SQL);
    let difRows = 0, difOut = 0, comMut = 0, comNome = 0, vazias = 0; const exemplos = [];
    for (const [nome, id] of quem) {
      const u = get.get(id); const wp = String(u.workplace || '').trim().toLowerCase();
      const a = oldQ.all(id, u.region, u.role, wp).map((r) => ({ ...r })), b = newQ.all(id, u.region, u.role, wp).map((r) => ({ ...r }));
      if (JSON.stringify(a) !== JSON.stringify(b)) { difRows++; if (exemplos.length < 3) exemplos.push(nome); }
      if (JSON.stringify(finish(a, u, wp)) !== JSON.stringify(finish(b, u, wp))) difOut++;
      if (a.some((r) => r.mut > 0)) comMut++; if (a.some((r) => r.mutname)) comNome++; if (!a.length) vazias++;
    }
    check(`${rotulo}: as 40 linhas são iguais (ordem, "em comum" e nome) para as ${quem.length} pessoas`, difRows === 0, difRows ? `${difRows} diferentes, ex.: ${exemplos.join('; ')}` : '');
    check(`${rotulo}: o texto mostrado no app é igual para todos`, difOut === 0, difOut ? difOut + ' diferentes' : '');
    check(`${rotulo}: o teste cobre "em comum" de verdade`, comMut > 50 && comNome > 50, `${comMut} com em comum, ${comNome} com nome`);
    for (const [nome, id] of quem.slice(0, 5)) {
      const u = get.get(id); const wp = String(u.workplace || '').trim().toLowerCase();
      const a = oldQ.all(id, u.region, u.role, wp), b = newQ.all(id, u.region, u.role, wp);
      check(`${rotulo}: ${nome}: mesma lista`, JSON.stringify(a) === JSON.stringify(b), `${a.length} linhas, ${a.filter((r) => r.mut > 0).length} com em comum`);
    }
  };
  /* regras: o bloqueio (nos dois sentidos), quem eu já sigo e a equipe nunca aparecem */
  {
    const u = get.get(blk); const rows = db.prepare(NEW_SQL).all(blk, u.region, u.role, '');
    const all = db.prepare(NEW_SQL.replace('LIMIT 40', 'LIMIT 100000')).all(blk, u.region, u.role, '').map((r) => r.id);
    check('bloqueio nos dois sentidos continua valendo', !all.includes(ids[20]) && !all.includes(ids[21]) && rows.length > 0);
    const segue = db.prepare('SELECT followee_id FROM follows WHERE follower_id = ?').all(heavy).map((r) => r.followee_id);
    const h = get.get(heavy); const allH = db.prepare(NEW_SQL.replace('LIMIT 40', 'LIMIT 100000')).all(heavy, h.region, h.role, '').map((r) => r.id);
    check('quem eu já sigo (ou pedi para seguir) não aparece', segue.length > 100 && !allH.some((x) => segue.includes(x)));
    check('a equipe (admin) e contas suspensas não aparecem', !allH.includes(founder) && !allH.includes(ids[1]) && allH.every((x) => db.prepare('SELECT suspended FROM users WHERE id = ?').get(x).suspended === 0));
  }
  compara('sem os índices novos');
  const plan = (sql) => db.prepare('EXPLAIN QUERY PLAN ' + sql).all('x', 1, 'r', '').map((r) => r.detail);
  const pOld = plan(OLD_SQL), pNew = plan(NEW_SQL);
  const porUsuario = (p) => p.filter((d) => /SEARCH a USING/.test(d)).length;
  check('a consulta antiga recalculava os "em comum" por usuário (3 subconsultas)', porUsuario(pOld) === 3, porUsuario(pOld) + 'x');
  check('a consulta nova calcula os "em comum" uma vez só', porUsuario(pNew) === 1, pNew.filter((d) => /SEARCH a |SCAN a/.test(d)).join(' | '));
  for (const s of ['CREATE INDEX IF NOT EXISTS idx_notif_unread ON notifications (user_id, read)', 'CREATE INDEX IF NOT EXISTS idx_posts_user ON posts (user_id, created_at)', 'CREATE INDEX IF NOT EXISTS idx_pw_log_t ON pw_log (t)',
    'CREATE INDEX IF NOT EXISTS idx_users_admin ON users (is_admin)', 'CREATE INDEX IF NOT EXISTS idx_comments_user ON comments (user_id, created_at)', 'CREATE INDEX IF NOT EXISTS idx_notif_ref ON notifications (ref)']) db.exec(s);
  compara('com os índices do PR A');
  db.close(); fs.rmSync(path.dirname(tmp), { recursive: true, force: true });

  if (process.env.SO_BANCO) { console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0); }
  /* ponta a ponta: o que o servidor responde = consulta antiga + mesmo tratamento */
  const br = await chromium.launch();
  try {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const api = (mm, u, b) => pg.evaluate(async ({ mm, u, b }) => { const r = await fetch(u, { method: mm, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { mm, u, b });
    try { execSync('npx wrangler d1 execute unirad-db --local --command "DELETE FROM pw_log"', { cwd: ROOT, stdio: 'pipe' }); } catch {}
    const st = Date.now();
    const su = await api('POST', '/api/signup', { idade: true, name: 'Sugestao Teste', email: `sg${st}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
    const me = (await api('GET', '/api/me')).d.user;
    const sg = await api('GET', '/api/suggestions');
    const lit = (v) => typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
    const q = OLD_SQL.replace(/\?1/g, lit(me.id)).replace(/\?2/g, lit(me.region)).replace(/\?3/g, lit(me.role)).replace(/\?4/g, lit('')).replace(/\s+/g, ' ');
    const rows = JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe', maxBuffer: 1e8 }).toString())[0].results;
    const esperado = finish(rows, me, '');
    check('servidor: /api/suggestions responde', su.s === 201 && sg.s === 200 && Array.isArray(sg.d.people), `${su.s}/${sg.s}`);
    check('servidor: a lista é igual à da consulta antiga', JSON.stringify(sg.d.people) === JSON.stringify(esperado), `${sg.d.people.length} pessoas`);
  } catch (e) { check('servidor local respondeu', false, String(e.message).slice(0, 150)); }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
