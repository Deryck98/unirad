/* Capturas REAIS dos exemplos novos: "Nome do local" (Avaliar) e "Escola ou faculdade" (cadastro de estudante).
   iPhone 13 simulado, claro e escuro. Conta INVENTADA no banco LOCAL. Precisa do servidor local (npx wrangler dev --port 8787).
   Uso: node previas/exemplos-local-escola/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787';
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'exemplos2-png'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
/* toca num botão do próprio app pelo nome da ação (o app escuta os toques na página inteira) */
const acao = (pg, a, extra = {}) => pg.evaluate(({ a, extra }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, extra); b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }, { a, extra });
(async () => {
  const br = await chromium.launch();
  const c0 = await br.newContext({ serviceWorkers: 'block' }); const p0 = await c0.newPage(); await p0.goto(B + '/api/health');
  const r = await api(p0, 'POST', '/api/signup', { name: 'Otávio Rangel', email: `ex2${Date.now()}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
  if (r.s !== 201) { console.log('cadastro falhou', r.s, JSON.stringify(r.d)); process.exit(1); }
  for (const tema of ['claro', 'escuro']) {
    const novo = async (cookies) => { const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' }); if (cookies) await c.addCookies(cookies); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema); const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tema, String(e))); await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200); return { c, pg }; };
    /* 1) Avaliar: escolher o local */
    let { c, pg } = await novo(await c0.cookies());
    await acao(pg, 'pick-place'); await pg.waitForSelector('#pickName'); await sleep(700);
    await pg.screenshot({ path: path.join(OUT, `01-avaliar-nome-do-local-${tema}.png`) }); await c.close();
    /* 2) Cadastro de estudante (sem conta) */
    ({ c, pg } = await novo(null));
    await pg.click('[data-action="go-signup"]'); await pg.waitForSelector('form[data-form=signup1]'); await sleep(500);
    await pg.fill('form[data-form=signup1] [name=name]', 'Otávio Rangel'); await pg.fill('form[data-form=signup1] [name=email]', `ex3${Date.now()}@exemplo.com`);
    await pg.fill('form[data-form=signup1] [name=password]', 'senha12345'); await pg.fill('form[data-form=signup1] [name=password2]', 'senha12345');
    await pg.evaluate(() => { for (const i of document.querySelectorAll('form[data-form=signup1] input[type=checkbox]')) if (!i.checked) i.click(); });
    await pg.click('form[data-form=signup1] button[type=submit]'); await sleep(1200);
    await pg.click('[data-action="su-kind"][data-v="est"]'); await pg.waitForSelector('[name="school"]'); await sleep(600);
    await pg.evaluate(() => { const s = document.querySelector('[name="school"]'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 360); });
    await sleep(500); await pg.screenshot({ path: path.join(OUT, `02-cadastro-estudante-escola-${tema}.png`) }); await c.close();
  }
  await br.close(); console.log('capturas em', OUT);
})();
