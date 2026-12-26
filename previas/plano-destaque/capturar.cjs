/* Capturas da prévia do Plano Destaque. Só no servidor e no banco LOCAIS; o app não muda (o protótipo entra só no navegador do teste).
   Uso: servidor local ligado com as migrações locais; node previas/plano-destaque/capturar.cjs */
const { chromium, devices } = require('playwright'); const { execSync } = require('child_process'); const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', AQUI = __dirname, ROOT = path.join(AQUI, '../..'), DIA = 86400000, st = Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: { 'content-type': 'application/json' }, body: b && JSON.stringify(b) }); return { s: r.status, d: await r.json().catch(() => null) }; }, { m, u, b });
const troca = (s, de, para) => { const n = s.split(de).length - 1; if (n !== 1) throw new Error(`trecho achado ${n} vezes: ${de.slice(0, 50)}`); return s.replace(de, () => para); };
(async () => {
  let js = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const i = js.indexOf('  const dest = v.destaque ? `<div class="cudest on">'), f = js.indexOf('  const item = (c) => `<div class="cumeu">', i); if (i < 0 || f < 0) throw new Error('cartão não achado');
  js = js.slice(0, i) + '  const dest = dbCartao(M, v);\n' + js.slice(f);
  js = troca(js, "  if (a === 'cu-pdest') {", "  if (a === 'cu-db-abre' || a === 'cu-db-pede') return dbAcao(a, el);\n  if (a === 'cu-pdest') {");
  js = troca(js, "'cu-pdest', 'cu-editar'", "'cu-pdest', 'cu-db-abre', 'cu-db-pede', 'cu-editar'");
  js = troca(js, 'async function cursoAcao2(a, el) {', fs.readFileSync(path.join(AQUI, 'prototipo.js'), 'utf8') + 'async function cursoAcao2(a, el) {');
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8') + fs.readFileSync(path.join(AQUI, 'prototipo.css'), 'utf8');
  sql(`DELETE FROM pw_log; INSERT INTO config (k, v) VALUES ('cursos:destaque_preco', '2990') ON CONFLICT (k) DO UPDATE SET v = excluded.v`);
  const br = await chromium.launch(), P = {}; let q = [];
  for (const [k, nome, ate] of [['novo', 'Pessoa Exemplo', null], ['ativo', 'Pessoa Exemplo', st + 22 * DIA], ['vencido', 'Pessoa Exemplo', st - 3 * DIA]]) {
    const c = await br.newContext({ serviceWorkers: 'block' }), pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `pd${k}${st}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 15, password: 'senha12345', consent: true, fill: 5000, anon: false });
    const id = (await api(pg, 'GET', '/api/me')).d.user.id; if (r.s !== 201) throw new Error('cadastro ' + r.s);
    const cu = await api(pg, 'POST', '/api/cursos', { titulo: 'Curso de exemplo', descricao: 'Aulas gravadas, só para a prévia.', modalidade: 'online', preco: '100', link: 'https://cursos.exemplo.com/a' }); if (cu.s !== 201) throw new Error('curso ' + cu.s);
    q.push(`UPDATE cursos SET estado = 'aprovado', cliques = 37 WHERE id = '${cu.d.id}'`); if (ate) q.push(`INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${id}', ${ate}, 1)`);
    P[k] = await c.cookies(); await c.close();
  }
  sql(q.join('; '));
  const faz = async (W, tema, quem, depois) => {
    const H = W === 390 ? 844 : 780, c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    await c.addCookies(P[quem === 'plus' ? 'vencido' : quem]); let modo = 'ok', solta;
    await c.addInitScript((t) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_relatou: '1', unirad_ofc_sg: '1' })) localStorage.setItem(k, v); }, tema);
    if (depois) { await c.route('**/app.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: js })); await c.route('**/styles.css*', (r) => r.fulfill({ contentType: 'text/css', body: css })); }
    await c.route('**/api/feedback', async (r) => { if (modo === 'erro') return r.abort(); if (modo === 'espera') await new Promise((x) => { solta = x; }); return r.fulfill({ status: 201, json: { ok: true } }); });
    if (quem === 'plus') await c.route('**/api/cursos/meus', async (r) => { const x = await r.fetch(), j = await x.json(); await r.fulfill({ response: x, json: { ...j, plus: true } }); }); /* faz de conta que tem o selo Plus */
    c.setDefaultTimeout(12000); const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO', W, tema, quem, String(e)));
    await pg.goto(B + '/'); await pg.waitForSelector('.pill[data-c="cursos"]', { timeout: 20000 }); await pg.waitForSelector('.splash', { state: 'detached' }); await sleep(1200);
    const toca = async (s) => { await pg.locator(s).first().scrollIntoViewIfNeeded(); await pg.locator(s).first().tap(); };
    const foto = async (n) => { if (await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('.sheet')].some((e) => e.scrollWidth > e.clientWidth))) console.log('SOBRA PARA O LADO', n, W, tema); await pg.screenshot({ path: path.join(AQUI, `${n}-${W}-${tema}.png`) }); };
    const rola = (fim) => pg.evaluate((fim) => { const s = document.getElementById('gsheet'); s.scrollTop = fim ? s.scrollHeight : 0; }, fim);
    await toca('.pill[data-c="cursos"]'); await pg.waitForSelector('[data-action="cu-meus"]'); await sleep(700); await toca('[data-action="cu-meus"]'); await pg.waitForSelector('.cumeu'); await sleep(900);
    if (!depois) {
      await foto({ novo: 'antes-1-sem-pedir', ativo: 'antes-3-ativo', vencido: 'antes-4-vencido' }[quem]);
      if (quem === 'novo') { await toca('[data-action="cu-pdest"]'); await pg.waitForSelector('.cupdok'); await sleep(4500); await foto('antes-2-pedido-enviado'); }
    } else if (quem !== 'novo') {
      const n = { ativo: 'depois-5-ativo', vencido: 'depois-6-vencido', plus: 'depois-7-com-selo-plus' }[quem]; await foto(n + '-cartao'); await toca('[data-action="cu-db-abre"]'); await pg.waitForSelector('.dbex'); await sleep(900); await rola(1); await sleep(300); await foto(n + '-janela');
    } else {
      await foto('depois-1-cartao'); await toca('[data-action="cu-db-abre"]'); await pg.waitForSelector('.dbex'); await sleep(900); await foto('depois-2-janela-topo'); await rola(1); await sleep(300); await foto('depois-2-janela-fim');
      const b = '[data-action="cu-db-pede"]'; modo = 'erro'; await pg.locator(b).tap(); await pg.waitForSelector(b + '.berr'); await rola(1); await sleep(300); await foto('depois-3-botao-erro');
      modo = 'espera'; await sleep(3200); await pg.locator(b).tap(); await sleep(500); await rola(1); await foto('depois-3-botao-enviando'); solta(); await pg.waitForSelector('#gsheet .btn.big:disabled:not([data-action])'); await sleep(500); await rola(1); await foto('depois-4-pedido-enviado-janela');
      await pg.goBack(); await pg.waitForSelector('.cumeu'); await sleep(900); await foto('depois-4-pedido-enviado-cartao');
    }
    await c.close();
  };
  const SO = process.argv[2]; const fila = []; for (const W of [390, 360]) for (const t of ['claro', 'escuro']) for (const k of ['novo', 'ativo', 'vencido', 'plus']) for (const d of [false, true]) if (!d && k === 'plus') continue; else if (!SO || (SO === 'depois' && d) || SO === [W, t, k, d ? 'depois' : 'antes'].join('-')) fila.push([W, t, k, d]);
  await Promise.all([0, 1, 2, 3].map(async () => { let x; while ((x = fila.shift())) await faz(...x).catch((e) => console.log('FALHOU', x.join(' '), e.message.slice(0, 300))); }));
  await br.close(); console.log('fim', fs.readdirSync(AQUI).filter((x) => x.endsWith('.png')).length, 'capturas');
})();
