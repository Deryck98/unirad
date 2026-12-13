/* Índices para ler menos linhas no banco (pedido de 12/12/2026, PR A da otimização do D1).
   Confere, numa CÓPIA do banco local (o banco de testes não é alterado):
   1) a migration 0035 só tem "CREATE INDEX IF NOT EXISTS" (nenhum ALTER, DELETE, DROP, UPDATE, INSERT);
   2) aplicar a migration não muda nenhum dado: mesma quantidade de linhas em todas as tabelas, e as mesmas linhas;
   3) cada consulta que lia a tabela inteira (SCAN) passa a usar o índice novo (SEARCH ... USING INDEX);
   4) as consultas do feed, dos avisos e do perfil continuam com o mesmo caminho de antes (sem piorar);
   5) rodar a migration de novo não faz nada (IF NOT EXISTS).
   Antes (main): falha. Depois (branch): passa.
   Como rodar: node testes/indices-leitura.cjs (não precisa do servidor) */
const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'unirad-idx-'));
fs.cpSync(path.join(ROOT, '.wrangler', 'state'), TMP, { recursive: true });
const run = (args) => execSync(`npx wrangler d1 ${args} --local --persist-to "${TMP}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const q = (sql) => JSON.parse(run(`execute unirad-db --json --command "${sql.replace(/"/g, '\\"')}"`))[0].results;
const plan = (sql) => q('EXPLAIN QUERY PLAN ' + sql).map((r) => r.detail).join(' | ');
const U = 'x';
const NOTIF_OK = `(n.actor_id IS NULL OR n.type IN ('like','clike','repost','zapstory') OR NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = '${U}' AND k.blocked_id = n.actor_id) OR (k.blocker_id = n.actor_id AND k.blocked_id = '${U}')))`;
/* consultas que leem a tabela inteira hoje (texto igual ao do worker), e o índice que devem usar */
const ALVO = [
  ['contador de avisos não lidos (a cada 30 s)', `SELECT COUNT(*) AS n FROM notifications n WHERE n.user_id = '${U}' AND n.read = 0 AND ${NOTIF_OK}`, 'idx_notif_unread'],
  ['/api/me: quantos posts a pessoa tem', `SELECT COUNT(*) AS n FROM posts WHERE user_id = '${U}' AND official = 0`, 'idx_posts_user'],
  ['/api/me: raios recebidos', `SELECT COUNT(*) AS n FROM likes l JOIN posts p ON p.id = l.post_id WHERE p.user_id = '${U}' AND p.official = 0`, 'idx_posts_user'],
  ['limite de postar (20 por dia)', `SELECT COUNT(*) AS n FROM posts WHERE user_id = '${U}' AND created_at > 0`, 'idx_posts_user'],
  ['limite de comentar', `SELECT COUNT(*) AS n FROM comments WHERE user_id = '${U}' AND created_at > 0`, 'idx_comments_user'],
  ['limpeza do registro de tentativas de senha', 'DELETE FROM pw_log WHERE t < 0', 'idx_pw_log_t'],
  ['rotina de 10 min (posts programados): conta UniRad', 'SELECT id, region FROM users WHERE is_admin = 1 AND suspended = 0 ORDER BY created_at ASC LIMIT 1', 'idx_users_admin'],
  ['aviso de cadastro novo para a equipe', 'SELECT id FROM users WHERE is_admin = 1 AND suspended = 0', 'idx_users_admin'],
  ['post oficial já avisado?', "SELECT 1 AS x FROM notifications WHERE type IN ('official', 'novidade') AND ref = 'p' LIMIT 1", 'idx_notif_ref']
];
/* consultas que já eram boas: o caminho tem que continuar o mesmo */
const IGUAIS = [
  ['lista de avisos (40 mais novos)', `SELECT n.id FROM notifications n LEFT JOIN users u ON u.id = n.actor_id WHERE n.user_id = '${U}' AND ${NOTIF_OK} ORDER BY n.created_at DESC LIMIT 40`],
  ['feed Brasil', "SELECT p.id FROM posts p WHERE p.community_id IS NULL AND p.scope = 'brasil' ORDER BY p.created_at DESC LIMIT 21"],
  ['feed da região', "SELECT p.id FROM posts p WHERE p.community_id IS NULL AND (p.scope = 'brasil' OR p.region = 1) ORDER BY p.created_at DESC LIMIT 21"],
  ['comentários de um post', "SELECT c.id FROM comments c WHERE c.post_id = 'p' ORDER BY c.created_at"],
  ['login (tentativas por e-mail)', "SELECT COUNT(*) AS n FROM pw_log WHERE k = 'lfe:a' AND t > 0"]
];
try {
  const migs = fs.readdirSync(path.join(ROOT, 'migrations')).filter((f) => f.startsWith('0035_'));
  check('existe a migration 0035 de índices', migs.length === 1, migs.join(', '));
  const txt = migs.length ? fs.readFileSync(path.join(ROOT, 'migrations', migs[0]), 'utf8') : '';
  const stm = txt.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').split(';').map((s) => s.trim()).filter(Boolean);
  check('a migration tem só os 6 índices pedidos', stm.length === 6, stm.length + ' comandos');
  check('todos os comandos são CREATE INDEX IF NOT EXISTS', stm.length > 0 && stm.every((s) => /^CREATE INDEX IF NOT EXISTS \w+ ON \w+ \([\w, ]+\)$/i.test(s)), stm.filter((s) => !/^CREATE INDEX IF NOT EXISTS/i.test(s)).join(' / '));
  check('nenhum ALTER, DROP, DELETE, UPDATE ou INSERT', !/\b(ALTER|DROP|DELETE|UPDATE|INSERT|REPLACE)\b/i.test(txt.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')));
  const pedidos = ['notifications (user_id, read)', 'posts (user_id, created_at)', 'pw_log (t)', 'users (is_admin)', 'comments (user_id, created_at)', 'notifications (ref)'];
  for (const p of pedidos) check('índice ' + p, stm.some((s) => s.replace(/\s+/g, ' ').includes('ON ' + p)));

  const tabelas = q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'd1_migrations' ORDER BY name").map((r) => r.name);
  const retrato = () => Object.fromEntries(tabelas.map((t) => { const r = q(`SELECT COUNT(*) AS n, TOTAL(rowid) AS s FROM "${t}"`)[0]; return [t, r.n + '/' + r.s]; }));
  /* aplica as migrations que faltam na cópia, mas mede o "antes" da 0035 separadamente */
  const outras = run('migrations list unirad-db');
  if (/0034_/.test(outras) && migs.length) { /* garante a 0034 antes, para o antes/depois ser só da 0035 */
    const tmpMig = fs.mkdtempSync(path.join(os.tmpdir(), 'unirad-mig-'));
    fs.writeFileSync(path.join(tmpMig, 'a.sql'), fs.readFileSync(path.join(ROOT, 'migrations', '0034_perfil_links.sql')));
    try { run(`execute unirad-db --file "${path.join(tmpMig, 'a.sql')}"`); } catch { /* já tinha a coluna */ }
  }
  /* se o banco local de testes já recebeu a 0035, a CÓPIA volta ao estado da produção de hoje (sem os 6 índices) */
  for (const i of ['idx_notif_unread', 'idx_posts_user', 'idx_pw_log_t', 'idx_users_admin', 'idx_comments_user', 'idx_notif_ref']) run(`execute unirad-db --command "DROP INDEX IF EXISTS ${i}"`);
  const antesPlan =Object.fromEntries([...ALVO, ...IGUAIS].map(([n, s]) => [n, plan(s)]));
  const antes = retrato();
  if (migs.length) run(`execute unirad-db --file "${path.join(ROOT, 'migrations', migs[0])}"`);
  const depois = retrato();
  const dif = tabelas.filter((t) => antes[t] !== depois[t]);
  check(`nenhum dado mudou nas ${tabelas.length} tabelas (linhas e ids iguais)`, tabelas.length > 30 && dif.length === 0, dif.join(', '));
  for (const [n, s, idx] of ALVO) {
    const p = plan(s);
    check(`${n}: antes não usava ${idx}`, /SCAN|idx_notif_user/.test(antesPlan[n]) && !antesPlan[n].includes(idx), antesPlan[n].slice(0, 90));
    check(`${n}: agora usa ${idx}`, p.includes('USING INDEX ' + idx) || p.includes('USING COVERING INDEX ' + idx), p.slice(0, 110));
  }
  for (const [n, s] of IGUAIS) check(`${n}: caminho igual ao de antes`, plan(s) === antesPlan[n], plan(s).slice(0, 110));
  let again = true; try { run(`execute unirad-db --file "${path.join(ROOT, 'migrations', migs[0] || 'x')}"`); } catch { again = false; }
  check('rodar a migration de novo não dá erro nem muda nada', again && JSON.stringify(retrato()) === JSON.stringify(depois));
} catch (e) { check('rodou sem erro', false, String(e.message).slice(0, 200)); }
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${ok} OK, ${fail} falha(s)`);
process.exit(fail ? 1 : 0);
