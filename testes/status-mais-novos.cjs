/* Status: com mais de 200 status nas últimas 24 h, os mais novos (inclusive de quem eu sigo) não podem sumir.
   Privacidade e bloqueio continuam valendo. Roda igual antes e depois da correção (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/status-mais-novos.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  /* nomes não aceitam números: um sobrenome de letras único por rodada */
  const tag = 'A' + String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (first, region = 1, opts = {}) => {
    const c = await br.newContext(opts); const pg = await c.newPage(); const name = `${first} ${tag}`;
    await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
    await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name, email: first.toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return { pg, u: r.d.user, name };
      if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d)}`);
    }
    throw new Error('CRTR repetido 5 vezes');
  };
  const V = await mk('Vera', 1, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const Sp = await mk('Silas'), F = await mk('Fabio', 2), R = await mk('Rita'), P = await mk('Pietra'), K = await mk('Kleber');
  await api(P.pg, 'PATCH', '/api/me', { private: true });
  await api(V.pg, 'POST', `/api/users/${F.u.id}/follow`);
  const cid = (await api(V.pg, 'POST', '/api/chats', { userId: K.u.id })).d.id; await api(V.pg, 'POST', `/api/chats/${cid}/block`);

  /* 210 status antigos (de 2 a 20 h atrás) de alguém da mesma região: mais de 200 nas últimas 24 h */
  const t0 = Date.now() - 20 * 3600000;
  sql(`INSERT INTO stories (id, user_id, text, bg, image, anon, region, created_at) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 210)
       SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4000-8000-' || printf('%012d', i), '${Sp.u.id}', 'status antigo ' || i || ' ${stamp}', 1, NULL, 0, 1, ${t0} + i * 300000 FROM n`);
  /* status novos de agora */
  const st = async (x, text, anon = false) => (await api(x.pg, 'POST', '/api/stories', { text: `${text} ${stamp}`, bg: 2, anon })).s;
  check('status novos criados', [await st(F, 'status do Fabio que eu sigo'), await st(R, 'status novo da Rita da região'), await st(V, 'meu status'), await st(P, 'status da Pietra privada'), await st(K, 'status do Kleber bloqueado'), await st(R, 'status anônimo da região', true)].every((s) => s === 201));

  const r = await api(V.pg, 'GET', '/api/stories');
  const groups = (r.d && r.d.groups) || [];
  const all = JSON.stringify(r.d || {});
  const total = groups.reduce((a, g) => a + g.stories.length, 0) + ((r.d && r.d.mine && r.d.mine.stories.length) || 0);
  console.log('--- 1) os mais novos aparecem, mesmo com mais de 200 status');
  check('aparece o status de quem eu sigo (outra região)', all.includes('status do Fabio que eu sigo ' + stamp));
  check('aparece o status novo de alguém da minha região', all.includes('status novo da Rita da região ' + stamp));
  check('aparece o status anônimo novo da região', groups.some((g) => g.anon && JSON.stringify(g).includes('status anônimo da região ' + stamp)));
  check('aparece o meu status', r.d && r.d.mine && JSON.stringify(r.d.mine).includes('meu status ' + stamp));
  check('dos antigos, ficam os mais novos (o 210º aparece)', all.includes(`status antigo 210 ${stamp}`));
  check('no máximo 200 status de uma vez', total <= 200, total);
  console.log('--- 2) privacidade e bloqueio continuam');
  check('status de perfil privado que eu não sigo: não aparece', !all.includes('status da Pietra privada ' + stamp));
  check('status de quem eu bloqueei: não aparece', !all.includes('status do Kleber bloqueado ' + stamp));
  const rk = await api(K.pg, 'GET', '/api/stories');
  check('quem foi bloqueado também não vê o meu', !JSON.stringify(rk.d || {}).includes('meu status ' + stamp));
  const ga = groups.find((g) => g.anon);
  check('status anônimo não mostra quem é', ga && !JSON.stringify(ga).includes(R.u.id) && !JSON.stringify(ga).includes('Rita'));
  check('cada pessoa num grupo, em ordem de hora (do mais antigo ao mais novo)', groups.every((g) => g.stories.every((x, i) => !i || g.stories[i - 1].t <= x.t)));

  console.log('--- 3) no celular: o anel do Fabio aparece na barra');
  await V.pg.goto(B + '/'); await V.pg.waitForSelector('nav.nav');
  await V.pg.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  const ring = await V.pg.waitForSelector(`[data-action="st-open"][aria-label="Status de ${F.name}"]`, { timeout: 10000 }).catch(() => null);
  check('anel do Fabio (que eu sigo) na barra de status', !!ring);
  if (ring) { await ring.click(); await V.pg.waitForSelector('.overlay.stv', { timeout: 8000 }).catch(() => {}); await V.pg.waitForTimeout(400); }
  check('ao abrir, mostra o status do Fabio', ring && (await V.pg.$eval('.stv', (e) => e.textContent).catch(() => '')).includes('status do Fabio que eu sigo ' + stamp));

  /* limpa os status antigos desta rodada (só no banco local) para não atrapalhar outros testes */
  sql(`DELETE FROM stories WHERE user_id = '${Sp.u.id}'`);
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
