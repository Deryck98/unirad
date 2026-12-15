/* Capturas REAIS das partes 1 e 2: botão "Atualizar" do Painel (Atualizando..., Atualizado com check, linha fixa
   "Atualizado às") e o Início com um post Aviso ao lado de um post Geral. iPhone 13 e tela de 360 px, claro e escuro.
   Contas INVENTADAS, só no banco LOCAL. Precisa do servidor local (npx wrangler dev --port 8787).
   Uso: node previas/botao-aviso-haha/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'bah-png'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
const TELAS = [['iphone13', { ...devices['iPhone 13'] }], ['360px', { ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 } }]];

(async () => {
  for (const q of ["UPDATE users SET suspended = 1 WHERE email LIKE '%@exemplo.com'", 'DELETE FROM pw_log', "UPDATE users SET is_admin = 0 WHERE email LIKE '%@exemplo.com'"]) { try { sql(q); } catch (e) { console.log('aviso:', String(e).slice(0, 120)); } }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `cp${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 9, password: 'senha12345', fill: 5000, anon: false });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null; if (!id) console.log('cadastro falhou', nome, r.s, JSON.stringify(r.d));
    return { c, pg, id };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Damasceno'), OUTRO = await conta('Otávio Brandão');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${EU.id}'`); sql(`UPDATE users SET verified = 1 WHERE id = '${OUTRO.id}'`);
  await api(EU.pg, 'POST', `/api/users/${OUTRO.id}/follow`); await api(OUTRO.pg, 'POST', `/api/users/${EU.id}/follow`);
  await api(OUTRO.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Alguém tem dica de curso de tomografia para começar no ano que vem?' });
  await api(OUTRO.pg, 'POST', '/api/posts', { cat: 'aviso', scope: 'regiao', anon: false, text: 'Atenção, turma: o setor de raio X vai ficar fechado amanhã de manhã para manutenção do aparelho. Os exames foram remarcados para a tarde.' });

  const fotos = [];
  const foto = async (pg, nome) => { const f = path.join(OUT, `${nome}.png`); await pg.screenshot({ path: f }); fotos.push(f); };
  for (const [tela, opt] of TELAS) for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...opt, reducedMotion: 'reduce' });
    await c.addCookies(await EU.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tela, tema, String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(2000);
    const suf = `${tela}-${tema}`;

    /* Início: Aviso (em cima, mais novo) e Geral logo abaixo */
    await pg.evaluate(() => { const a = document.querySelector('article.post .avbox'); if (a) a.closest('article.post').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
    await sleep(500); await foto(pg, `04-inicio-aviso-e-geral-${suf}`);

    /* Painel › Visão */
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
    await pg.click('main.prof [data-action="open-admin"]'); await pg.waitForSelector('#aonl', { timeout: 15000 }); await sleep(600);
    await pg.evaluate(() => { const s = [...document.querySelectorAll('#gsheet')].pop(); if (s) s.scrollTop = 0; });
    const btn = '#aonl [data-action="adm-onl"]';
    await pg.route("**/api/admin/online", async (r) => { await sleep(1500); await r.continue().catch(() => {}); });
    await pg.click(btn); await sleep(300);
    await foto(pg, `01-painel-atualizando-${suf}`);
    await sleep(1400); await pg.unroute("**/api/admin/online");
    await pg.waitForFunction(() => /Atualizado$/.test((document.querySelector('#aonl [data-action="adm-onl"]') || {}).textContent || ''), null, { timeout: 8000 });
    await sleep(250); await foto(pg, `02-painel-atualizado-check-${suf}`);
    await pg.waitForFunction(() => /^Atualizar$/.test((document.querySelector('#aonl [data-action="adm-onl"]') || {}).textContent || ''), null, { timeout: 8000 });
    await sleep(250); await foto(pg, `03-painel-linha-atualizado-as-${suf}`);
    await c.close();
  }
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length);
  sql(`UPDATE users SET is_admin = 0 WHERE id = '${EU.id}'`);
  await br.close();
})().catch((e) => { console.log('ERRO', String(e && e.stack || e).slice(0, 500)); process.exit(1); });
