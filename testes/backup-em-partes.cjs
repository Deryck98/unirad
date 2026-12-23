/* Backup do banco EM PARTES: lê cada tabela aos poucos (sem pular linhas e sem ler de novo) e envia o arquivo ao R2 em
   pedaços (envio em partes), sem montar tudo na memória. O arquivo final é o mesmo JSON de antes (restaura igual).
   1) Com um banco simulado grande (sem servidor): várias partes, cada parte (menos a última) do tamanho mínimo,
      o maior pedaço na memória nunca passa muito de uma parte, o JSON junta certinho, e cada linha é lida uma vez só.
   2) No servidor local (wrangler dev em :8787): "Fazer backup agora" do Painel funciona e o arquivo salvo no R2 local abre.
   Antes: falha. Depois: passa.  Uso: node testes/backup-em-partes.cjs */
const { execSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;

/* banco simulado: 3 tabelas, uma grande; conta quantas linhas foram lidas */
function bancoFalso() {
  const T = {
    posts: Array.from({ length: 12000 }, (_, i) => ({ id: 'p' + i, text: 'Texto de teste número ' + i + ' com acentuação ção ã é', n: i })),
    users: Array.from({ length: 900 }, (_, i) => ({ id: 'u' + i, name: 'Pessoa Inventada ' + i })),
    sessions: [{ token_hash: 'segredo' }],
    config: [{ k: 'x', v: '1' }]
  };
  const st = { lidas: 0, gravou: null };
  const DB = {
    prepare(q) {
      let args = [];
      const run = async () => {
        if (/sqlite_master/.test(q)) return { results: Object.keys(T).sort().map((name) => ({ name })) };
        if (/LIMIT 0/.test(q)) return { results: [] };
        const m = /FROM "(\w+)"(?: WHERE rowid > \?)? ORDER BY rowid LIMIT (\d+)/.exec(q);
        if (m) {
          const rows = T[m[1]], de = args.length ? args[0] + 1 : 0, lote = rows.slice(de, de + Number(m[2]));
          st.lidas += lote.length;
          return { results: lote.map((r, k) => ({ __rid: de + k, ...r })) };
        }
        if (/INSERT INTO config/.test(q)) { st.gravou = args[0]; return { results: [] }; }
        throw new Error('consulta não esperada: ' + q);
      };
      const o = { bind: (...a) => { args = a; return o; }, all: run, first: async () => (await run()).results[0] || null, run };
      return o;
    }
  };
  return { DB, T, st };
}
function r2Falso() {
  const st = { partes: [], maiorParte: 0, final: null, abortou: false };
  return {
    st,
    PHOTOS: {
      async createMultipartUpload() {
        return {
          async uploadPart(n, bytes) { st.partes.push(bytes.length); st.maiorParte = Math.max(st.maiorParte, bytes.length); st[n] = Buffer.from(bytes); return { partNumber: n, etag: 'e' + n }; },
          async complete(parts) { st.final = Buffer.concat(parts.map((p) => st[p.partNumber])).toString('utf8'); },
          async abort() { st.abortou = true; }
        };
      },
      async list() { return { objects: [] }; },
      async delete() {}
    }
  };
}

(async () => {
  let mod = null;
  try { mod = await import(path.join(ROOT, 'worker/backup.js')); } catch (e) { check('módulo do backup em partes existe', false, String(e.message).slice(0, 120)); }
  if (mod) {
    const { DB, T, st } = bancoFalso(), R = r2Falso();
    const PARTE = 64 * 1024;
    const r = await mod.runBackup({ DB, PHOTOS: R.PHOTOS }, { parte: PARTE, pagina: 1000, hoje: new Date('2026-12-23T05:00:00Z') });
    check('o arquivo foi enviado em várias partes', R.st.partes.length >= 5, JSON.stringify(R.st.partes.length));
    check('cada parte (menos a última) tem exatamente o mesmo tamanho (regra do R2)', R.st.partes.slice(0, -1).every((n) => n === PARTE) && R.st.partes[R.st.partes.length - 1] <= PARTE, JSON.stringify(R.st.partes));
    check('a memória usada fica perto de uma parte (nunca o banco inteiro)', R.st.maiorParte <= PARTE && R.st.maiorParte < Buffer.byteLength(R.st.final) / 3, `${R.st.maiorParte} de ${Buffer.byteLength(R.st.final)}`);
    let j = null; try { j = JSON.parse(R.st.final); } catch (e) { check('o JSON final abre', false, String(e).slice(0, 100)); }
    check('o JSON final é o mesmo formato de antes (app, created, tables)', j && j.app === 'unirad' && j.created === '2026-12-23T05:00:00.000Z' && j.tables && Array.isArray(j.tables.posts));
    check('todas as linhas estão lá, sem repetir e sem a coluna interna', j && j.tables.posts.length === 12000 && j.tables.users.length === 900 && j.tables.posts[11999].id === 'p11999' && !('__rid' in j.tables.posts[0]) && j.tables.posts[5].text === T.posts[5].text);
    check('sessões (senhas de entrada) continuam fora do backup', j && !('sessions' in j.tables));
    check('cada linha foi lida uma vez só (sem "pular" linhas já lidas)', st.lidas === 12000 + 900 + 1, String(st.lidas));
    check('registra tamanho, partes e linhas', r.size === Buffer.byteLength(R.st.final) && r.partes === R.st.partes.length && r.linhas === 12901 && JSON.parse(st.gravou).partes === r.partes, JSON.stringify(r));
    /* falha no meio: cancela o envio, não deixa arquivo pela metade */
    const R2 = r2Falso(), b2 = bancoFalso();
    const orig = b2.DB.prepare; b2.DB.prepare = (q) => (/FROM "users"/.test(q) && !/LIMIT 0/.test(q) ? { bind() { return this; }, all: async () => { throw new Error('queda'); } } : orig(q));
    let caiu = false; try { await mod.runBackup({ DB: b2.DB, PHOTOS: R2.PHOTOS }, { parte: PARTE }); } catch { caiu = true; }
    check('se der erro no meio, o envio é cancelado (sem arquivo pela metade)', caiu && R2.st.abortou && R2.st.final === null);
  }

  /* servidor local: "Fazer backup agora" */
  const { chromium } = require('playwright');
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health');
  const api = (mt, u, b) => pg.evaluate(async ({ mt, u, b }) => { const r = await fetch(u, { method: mt, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { mt, u, b });
  const s = await api('POST', '/api/signup', { idade: true, name: 'Fundador Exemplo Backup', email: `bk${Date.now()}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${s.d.user.id}'`);
  const bk = await api('POST', '/api/admin/backup');
  check('Painel: "Fazer backup agora" funciona', bk.s === 200 && bk.d.last && bk.d.last.size > 1000 && bk.d.last.partes >= 1, JSON.stringify(bk).slice(0, 200));
  const g = await api('GET', '/api/admin/backup');
  check('Painel mostra o último backup', g.s === 200 && g.d.last && g.d.last.size === bk.d.last.size && g.d.count >= 1);
  const dia = new Date().toISOString().slice(0, 10), arq = path.join(os.tmpdir(), `bk-teste-${Date.now()}.json`);
  try {
    execSync(`npx wrangler r2 object get unirad-fotos/backups/${dia}.json --local --file ${arq}`, { cwd: ROOT, stdio: 'pipe' });
    const j = JSON.parse(fs.readFileSync(arq, 'utf8'));
    check('o arquivo salvo no R2 abre e tem as tabelas', j.app === 'unirad' && Array.isArray(j.tables.users) && j.tables.users.some((u) => u.id === s.d.user.id) && !('sessions' in j.tables));
  } catch (e) { check('o arquivo salvo no R2 abre e tem as tabelas', false, String(e.message).slice(0, 160)); }
  try { fs.unlinkSync(arq); } catch { /* ok */ }
  await br.close();
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
