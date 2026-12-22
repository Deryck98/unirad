/* Etapa 3 (3.6): status vencidos são apagados pela rotina noturna do servidor (todos, não só 30),
   e abrir a barra de status não espera a limpeza. Status vencido nunca aparece.
   Como rodar: npx wrangler dev --port 8787 --test-scheduled (em outro terminal) e depois: node testes/status-limpeza.cjs */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const B = process.env.B || 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { stdio: 'pipe' }).toString();
const count = (where) => JSON.parse(sql(`SELECT COUNT(*) AS n FROM stories WHERE ${where}`))[0].results[0].n;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const t0 = performance.now(); const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d, ms: performance.now() - t0 }; }, { m, u, b });
  const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health');
  let u; for (let i = 0; i < 5; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: 'Sara Status Teste', email: 'sara' + stamp + i + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) { u = r.d.user; break; } }
  /* 80 status vencidos (25 h atrás) e 1 no ar */
  const hx = (stamp % 0xffffffff).toString(16).padStart(8, '0'), old = stamp - 25 * 3600e3, vals = [];
  for (let i = 0; i < 80; i++) vals.push(`('${hx}-3333-4000-8000-${String(i).padStart(12, '0')}', '${u.id}', 'vencido ${i}', 0, NULL, 0, ${old - i})`);
  sql(`INSERT INTO stories (id, user_id, text, bg, image, anon, created_at) VALUES ${vals.join(',')}`);
  const fresh = await api(pg, 'POST', '/api/stories', { text: 'status no ar', bg: 0 });
  const mine = `id LIKE '${hx}-3333-%'`;
  const l = await api(pg, 'GET', '/api/stories');
  const txt = JSON.stringify(l.d);
  check('barra de status mostra o status no ar', fresh.s === 201 && txt.includes('status no ar'), fresh.s);
  check('status vencido nunca aparece', !txt.includes('vencido '));
  /* rotina noturna (07:00 UTC) */
  const r = await pg.goto(B + '/__scheduled?cron=0+7+*+*+*');
  await pg.waitForTimeout(4000);
  const left = count(mine);
  check('rotina noturna apaga todos os vencidos (80, não só 30)', left === 0, `sobraram ${left} de 80 (rotina: ${r && r.status()})`);
  check('rotina noturna não apaga o status no ar', count(`id = '${fresh.d && fresh.d.id}'`) === 1);
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
