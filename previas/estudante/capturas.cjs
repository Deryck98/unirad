const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787', ROOT = '/home/user/unirad', OUT = ROOT + '/previas/estudante/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
(async () => {
  const br = await chromium.launch(); const st = Date.now(); let k = 0; const errs = [];
  const conta = async (body) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { email: `p${k++}x${st}@ex.com`, password: 'senha12345', consent: true, fill: 5000, anon: false, region: 19, ...body });
    if (r.s !== 201) throw new Error(JSON.stringify(r));
    return { c, pg, me: r.d.user, st: await c.storageState() };
  };
  const F = await conta({ name: 'Deryck Fundador', crtr: String(10000 + (st % 80000)) + 'T', role: 'Técnico em Radiologia' });
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.me.id}'`);
  const T = await conta({ name: 'Rosana Batista', crtr: String(10001 + (st % 80000)) + 'N', role: 'Tecnólogo em Radiologia' });
  sql(`UPDATE users SET verified = 1 WHERE id = '${T.me.id}'`);
  const E = await conta({ kind: 'estudante', name: 'Lucas Ferreira', course: 'Técnico em Radiologia', school: 'Escola Técnica de Manaus', card: '2025RX0412' });
  sql("UPDATE users SET suspended = 1 WHERE role = 'Estudante de Radiologia' AND created_at < " + st); sql("UPDATE users SET suspended = 1 WHERE is_admin = 0 AND verified = 1 AND created_at < " + st);
  const E2 = await conta({ kind: 'estudante', name: 'Bianca Souza', course: 'Tecnólogo em Radiologia', school: 'Faculdade Norte de Saúde', card: '88124' , email: `bianca${st}@aluno.fns.edu.br` });
  const E3 = await conta({ kind: 'estudante', name: 'Marcos Lima', course: 'Técnico em Radiologia', school: 'Curso Livre Online', card: '2025RX0412' });
  // bloqueios do estudante (servidor)
  const tests = [
    ['atraso', await api(E.pg, 'POST', '/api/delays', { hospital: 'Hospital X', days: 10 })],
    ['vaga', await api(E.pg, 'POST', '/api/posts', { cat: 'vagas', scope: 'regiao', anon: false, text: 'Vaga teste' })],
    ['cobrança', await api(E.pg, 'POST', '/api/demands', { body: 'crtr', text: 'Cobrança de teste com texto' })],
    ['conselho', await api(E.pg, 'PUT', '/api/councils/conter/rate', { topic: 'x', v: 1 })],
    ['selo azul', await api(F.pg, 'POST', `/api/admin/users/${E.me.id}/verify`, { on: true })],
  ];
  for (const [n, r] of tests) console.log('bloqueio', n, r.s, r.d && r.d.error);
  const pt = (await api(T.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Plantão de 12x36 com escala cheia de novo. Alguém mais na mesma situação aqui em Manaus?' })).d;
  const pe = (await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Começo o estágio em tomografia semana que vem. Alguma dica? 🙏' })).d;
  console.log('posts', !!pt.id, !!pe.id);
  sql(`UPDATE posts SET created_at = created_at - 600000 WHERE id = '${pt.id}'`);
  const prep = (t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); localStorage.setItem('unirad-onb', '1'); };
  const abre = async (state, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', ...(state ? { storageState: state } : {}) });
    await c.addInitScript(prep, tema); const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1200);
    return { c, pg };
  };
  const snap = async (pg, nome, tema, full) => { await sleep(500); await pg.screenshot({ path: `${OUT}${nome}-${tema}.png`, fullPage: !!full }); };
  for (const [tema, tn] of [['claro', 'claro'], ['escuro', 'escuro']]) {
    // 1 e 2: cadastro
    let X = await abre(null, tema);
    await X.pg.click('[data-action="go-signup"]'); await sleep(400);
    await X.pg.fill('input[name=name]', 'Lucas Ferreira'); await X.pg.fill('input[name=email]', 'lucas@email.com');
    await X.pg.fill('input[name=password]', 'senha12345'); await X.pg.fill('input[name=password2]', 'senha12345');
    await sleep(2600); await X.pg.click('form[data-form=signup1] button[type=submit]'); await sleep(600);
    await snap(X.pg, '1-cadastro-tenho-crtr', tn);
    await X.pg.click('[data-action="su-kind"][data-v="est"]'); await sleep(300);
    await X.pg.selectOption('select[name=course]', 'Técnico em Radiologia'); await X.pg.fill('input[name=school]', 'Escola Técnica de Manaus'); await X.pg.fill('input[name=card]', '2025RX0412');
    await X.pg.fill('#regionSearch', '19'); await X.pg.dispatchEvent('#regionSearch', 'input'); await sleep(200); await X.pg.click('.reg[data-id="19"]'); await sleep(300);
    await snap(X.pg, '2-cadastro-sou-estudante', tn, true);
    await X.c.close();
    // 3: feed visto pelo técnico
    X = await abre(T.st, tema); await X.pg.evaluate(() => { const a = document.querySelector('article.post, .post'); if (a) window.scrollTo(0, a.getBoundingClientRect().top + window.scrollY - 70); }); await snap(X.pg, '3-feed-selos', tn); 
    // 4: perfil do estudante
    await X.pg.locator('.pwho [data-action="view-user"]', { hasText: 'Lucas Ferreira' }).first().click(); await sleep(1500);
    await snap(X.pg, '4-perfil-estudante', tn); await X.c.close();
    // 5: mural visto pelo estudante
    X = await abre(E.st, tema);
    await X.pg.locator('[data-action="tab"][data-t="atrasos"]').first().click({ timeout: 3000 }).catch(() => {});
    await sleep(800); const h = await X.pg.$('text=Mural de atrasos'); if (h) await h.scrollIntoViewIfNeeded(); await X.pg.evaluate(() => window.scrollBy(0, 120)); await snap(X.pg, '5-mural-estudante', tn); await X.c.close();
    // 6 e 7: painel
    X = await abre(F.st, tema);
    await X.pg.click('[data-action="open-admin"]:visible'); await sleep(1500);
    await snap(X.pg, '6-painel-visao', tn);
    await X.pg.click('[data-action="adm-tab"][data-v="usr"]'); await sleep(800);
    await X.pg.click('[data-action="adm-f"][data-v="est"]'); await sleep(1000);
    await X.pg.locator('[data-action="adm-sel"]').nth(0).click(); await sleep(800);
    await snap(X.pg, '7-painel-estudantes', tn); await X.pg.locator('[data-action="adm-review"]').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await snap(X.pg, '8-painel-botoes', tn); await X.c.close();
  }
  console.log('erros JS', errs);
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
