/* Revisão etapa 2, PR 9: falhas raras dos testes.
   O teste "limites" conferia que um cadastro com CRTR repetido não responde muito mais rápido que um cadastro novo
   (senão a demora denunciaria que o CRTR existe). Ele usava uma medida só de cada lado: um pico do computador
   bastava para dar falha sem haver problema. Agora usa a mediana de 5 medidas.
   Este script repete a medição várias vezes com o computador ocupado e compara as duas regras com os mesmos números:
   antes (uma medida): pode falhar sem motivo; depois (mediana de 5): não falha.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/estabilidade-tempo.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const TRIES = Number(process.env.RODADAS) || 12, BUSY = Number(process.env.CARGA) || 6;
  const pg = await (await br.newContext()).newPage(); await pg.goto(B + '/api/health');
  const api = (b) => pg.evaluate(async (b) => { const t0 = performance.now(); const r = await fetch('/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, idade: true, ...b }) }); await r.text(); return { s: r.status, ms: performance.now() - t0 }; }, b);
  const body = (name, email, crtr) => ({ name, email, crtr: crtr || String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  const ex = await api(body('Dono Crtr Teste', `dono${stamp}@ex.com`)); if (ex.s !== 201) throw new Error('cadastro base ' + ex.s);
  const bc = sql(`SELECT crtr FROM users WHERE email = 'dono${stamp}@ex.com'`)[0].crtr;
  /* computador ocupado: várias abas fazendo conta pesada o tempo todo (como um celular ou CI lento) */
  /* CARGA=n abre n abas ocupadas (padrão 6); RODADAS=n muda o número de rodadas (padrão 12) */
  for (let i = 0; i < BUSY; i++) {
    const busy = await (await br.newContext()).newPage(); await busy.goto(B + '/api/health');
    busy.evaluate(() => { const end = Date.now() + 900000; (function spin() { const t = Date.now() + 40; while (Date.now() < t) Math.sqrt(Math.random()); if (Date.now() < end) setTimeout(spin, Math.random() * 30); })(); }).catch(() => {});
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  let oldFail = 0, newFail = 0, n = 0;
  for (let k = 0; k < TRIES; k++) {
    const tNew = [], tDup = [];
    for (let i = 0; i < 5; i++) {
      sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
      tNew.push((await api(body('Ze Novo Teste', `zn${k}x${i}x${stamp}@ex.com`))).ms);
      tDup.push((await api(body('Xis Tentativa Teste', `xt${k}x${i}x${stamp}@ex.com`, bc))).ms);
    }
    /* regra antiga: cada par sozinho; regra nova: medianas dos 5 pares */
    for (let i = 0; i < tNew.length; i++) { n++; if (!(tDup[i] > tNew[i] * 0.5)) oldFail++; }
    if (!(med(tDup) > med(tNew) * 0.5)) newFail++;
    console.log(`  rodada ${k + 1}: novo ${tNew.map((x) => x.toFixed(0)).join('/')} ms · repetido ${tDup.map((x) => x.toFixed(0)).join('/')} ms`);
  }
  console.log(`\n  regra antiga (uma medida): ${oldFail} falha(s) sem motivo em ${n} medições`);
  console.log(`  regra nova (mediana de 5): ${newFail} falha(s) em ${TRIES} rodadas`);
  check('regra nova não falha sem motivo com o computador ocupado', newFail === 0, `${newFail} de ${TRIES}`);
  check('o teste "limites" usa a regra nova (mediana de 5)', /med\(tDup\) > med\(tNew\) \* 0\.5/.test(require('fs').readFileSync(__dirname + '/limites.cjs', 'utf8')));
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
