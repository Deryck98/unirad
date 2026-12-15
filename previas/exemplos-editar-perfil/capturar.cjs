/* Capturas REAIS do Editar perfil com os exemplos novos (texto cinza dentro dos campos): iPhone 13 simulado, claro e escuro.
   Cria uma conta INVENTADA no banco LOCAL. Precisa do servidor local (npx wrangler dev --port 8787).
   Para o exemplo aparecer, a captura apaga o que está escrito nos campos "Nome que aparece no app" e "Onde trabalha"
   (só na tela, sem salvar). Uso: node previas/exemplos-editar-perfil/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787';
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'exemplos-png'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
(async () => {
  const br = await chromium.launch();
  const c0 = await br.newContext({ serviceWorkers: 'block' }); const p0 = await c0.newPage(); await p0.goto(B + '/api/health');
  const r = await api(p0, 'POST', '/api/signup', { name: 'Marina Coutinho', email: `ex${Date.now()}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
  if (r.s !== 201) { console.log('cadastro falhou', r.s, JSON.stringify(r.d)); process.exit(1); }
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies(await c0.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tema, String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await pg.click('[data-action="tab"][data-t="perfil"]'); await sleep(1300);
    await pg.click('[data-action="edit-profile"]'); await pg.waitForSelector('form[data-form=profile]'); await sleep(700);
    await pg.evaluate(() => { for (const n of ['dname', 'workplace']) { const i = document.querySelector(`form[data-form=profile] [name="${n}"]`); if (i) i.value = ''; } const w = document.querySelector('form[data-form=profile] [name="dname"]'); const s = [...document.querySelectorAll('#gsheet')].pop(); if (w && s) s.scrollTop = w.closest('label,.field,div').offsetTop - 120; });
    await sleep(600); await pg.screenshot({ path: path.join(OUT, `01-editar-perfil-exemplos-${tema}.png`) });
    await pg.evaluate(() => { const w = document.querySelector('form[data-form=profile] [name="workplace"]'); const s = [...document.querySelectorAll('#gsheet')].pop(); s.scrollTop = 0; const top = w.getBoundingClientRect().top - s.getBoundingClientRect().top; s.scrollTop = top - 260; });
    await sleep(600); await pg.screenshot({ path: path.join(OUT, `02-editar-perfil-onde-trabalha-${tema}.png`) });
    await c.close();
  }
  await br.close(); console.log('capturas em', OUT);
})();
