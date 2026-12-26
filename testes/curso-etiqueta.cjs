/* Curso com Destaque aberto mostra "Patrocinado", nunca o código "${PAT}" (dez/2026).
   Confere também a vitrine, Meus cursos, a janela do plano, o Painel de cursos e o status patrocinado: nenhum "${" na tela.
   No código antigo falha; no novo passa. Só nomes inventados e foto desenhada.
   Uso: node testes/curso-etiqueta.cjs (servidor local, migrações no banco local; CAPTURA=pasta salva o curso aberto) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '', st = Date.now();
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 300) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
(async () => {
  const br = await chromium.launch(); let k = 0; if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const conta = async (nome) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `et${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; }
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]); return { id: u.id, ck, r: c.request };
  };
  sql('DELETE FROM pw_log');
  const F = await conta('Fundador Teste'), V = await conta('Vendedor Teste'), C = await conta('Colega Teste'), slug = `et-${st}`;
  sql(`UPDATE users SET is_admin = 0; UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'; INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${V.id}', ${st + 20 * 86400000}, 1); INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, cidade, estado, created_at, updated_at) VALUES ('${crypto.randomUUID()}', '${slug}', '${V.id}', 'Curso de exemplo', 'Aulas curtas, só para o teste.', 'online', 9700, 'https://exemplo.com.br/turma', NULL, 'aprovado', ${st}, ${st})`);
  const pg0 = await (await br.newContext()).newPage(); await pg0.setContent('<canvas id=c width=720 height=1280></canvas>');
  const img = Buffer.from((await pg0.evaluate(() => { const c = document.getElementById('c'), x = c.getContext('2d'); x.fillStyle = '#1d4e89'; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#7fb2e5'; x.beginPath(); x.arc(360, 520, 180, 0, 7); x.fill(); return c.toDataURL('image/jpeg', 0.85).split(',')[1]; })), 'base64');
  const key = (await (await V.r.post(B + '/api/upload', { data: img, headers: { 'content-type': 'image/jpeg' } })).json()).key;
  const sr = await V.r.post(B + '/api/stories', { data: { image: key, bg: 0, venda: { t: 'Saiba mais', d: 'link', u: 'https://exemplo.com.br/turma', onde: 'br' } } }); check('status com botão publicado', sr.ok(), await sr.text());
  const abre = async (q, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies([q.ck]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_relatou: '1', unirad_ofc_sg: '1' })) localStorage.setItem(a, v); }, tema);
    const p = await c.newPage(); await p.goto(B + '/'); await p.waitForSelector('.pill[data-c="cursos"]'); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(900); return p;
  };
  const cru = (p) => p.evaluate(() => { const t = document.body.innerHTML, i = t.indexOf('${'); return i < 0 ? '' : t.slice(Math.max(0, i - 40), i + 40); });
  await Promise.all([[390, 844, 'claro'], [390, 844, 'escuro'], [360, 780, 'claro'], [360, 780, 'escuro']].map(async ([W, H, tema]) => {
    const n = `${W} ${tema}: `, limpo = async (p, o) => { const x = await cru(p); check(n + o + ' sem "${" na tela', !x, x); };
    try {
      let p = await abre(C, W, H, tema);
      await p.tap('.pill[data-c="cursos"]'); await p.waitForSelector(`.cucard.dest[data-s="${slug}"]`); check(n + 'vitrine: "Patrocinado"', (await p.textContent(`.cucard[data-s="${slug}"] .cutag`)) === 'Patrocinado'); await limpo(p, 'vitrine');
      await p.tap(`.cucard[data-s="${slug}"]`); await p.waitForSelector('.cudet .cutag'); await sleep(600); const t = await p.textContent('.cudet .cutag');
      if (CAP) await p.screenshot({ path: path.join(CAP, `8-curso-aberto-${W}-${tema}.png`) });
      check(n + 'curso aberto: a etiqueta é "Patrocinado"', t === 'Patrocinado', t); await limpo(p, 'curso aberto'); await p.context().close();
      p = await abre(C, W, H, tema); await p.locator('.svgr .stav').first().tap(); await p.waitForSelector('#stv .svpat'); check(n + 'status patrocinado: "Patrocinado"', (await p.textContent('#stv .svpat')) === 'Patrocinado'); await limpo(p, 'status patrocinado'); await p.context().close();
      p = await abre(V, W, H, tema); await p.tap('.pill[data-c="cursos"]'); await p.tap('[data-action="cu-meus"]'); await p.waitForSelector('.cumeu'); await limpo(p, 'Meus cursos'); await p.tap('.cudest [data-action="cu-dest"]'); await p.waitForSelector('.dbex'); await limpo(p, 'janela do plano'); await p.context().close();
      p = await abre(F, W, H, tema); await p.tap('nav [data-action="tab"][data-t="perfil"]'); await p.tap('main.prof [data-action="open-admin"]'); await p.tap('[data-action="adm-tab"][data-v="cur"]'); await p.waitForSelector('[data-action="adm-cu-dest"]'); await limpo(p, 'Painel de cursos'); await p.context().close();
    } catch (e) { check(n + 'roteiro completo', false, String(e)); }
  }));
  await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})();
