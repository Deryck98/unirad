/* Capturas REAIS: aviso de versão nova, "UniRad atualizado", versão em Configurações, "Atualizado às" no Painel
   e comentário de 600 caracteres com "ver mais" e o contador no limite. iPhone 13 simulado, claro e escuro.
   Contas INVENTADAS, só no banco LOCAL. Precisa do servidor local (npx wrangler dev --port 8787).
   O sw.js é trocado por um instante (versão de mentira, para aparecer a faixa) e volta ao original no fim.
   Uso: node previas/atualizacao/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'atualizacao-png'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results;
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
const SWF = path.join(ROOT, 'sw.js'), SW0 = fs.readFileSync(SWF, 'utf8');
const restaura = () => { try { if (fs.readFileSync(SWF, 'utf8') !== SW0) fs.writeFileSync(SWF, SW0); } catch { /* ok */ } };
process.on('exit', restaura);
const LONGO = ('Plantão de hoje: aparelho de raio X voltou a funcionar depois da manutenção e a fila andou. Lembrem de conferir o dosímetro e de registrar cada exame no sistema. ').repeat(5).slice(0, 599) + '.';

(async () => {
  for (const q of ["UPDATE users SET suspended = 1 WHERE email LIKE '%@exemplo.com'", 'DELETE FROM pw_log', 'UPDATE users SET is_admin = 0']) { try { sql(q); } catch (e) { console.log('aviso:', String(e).slice(0, 120)); } }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `ac${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null; if (!id) console.log('cadastro falhou', nome, r.s, JSON.stringify(r.d));
    return { c, pg, id };
  };
  /* todos inventados */
  const EU = await conta('Marta Figueiredo'), OUTRA = await conta('Juliana Vasconcelos'), MAIS = await conta('Rafael Vasconcelos');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${EU.id}'`);
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${OUTRA.id}','${MAIS.id}')`);
  for (const x of [OUTRA, MAIS]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  const po = await api(EU.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Como foi o plantão de vocês hoje?' });
  const pid = po.d.id;
  await api(MAIS.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'Tranquilo por aqui. Bom descanso!', anon: false });
  const longo = await api(OUTRA.pg, 'POST', `/api/posts/${pid}/comments`, { text: LONGO, anon: false });
  await api(MAIS.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'Concordo, o dosímetro sempre em dia.', anon: false });
  console.log('esperando o servidor reconhecer o fundador (1 minuto)…'); await sleep(62000);
  const swv = (SW0.match(/unirad-v(\d+)/) || [])[1];

  const fotos = [];
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    await c.addCookies(await EU.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tema, String(e)));
    const shot = async (nome) => { const f = path.join(OUT, `${nome}-${tema}.png`); await sleep(500); await pg.screenshot({ path: f }); fotos.push(f); };
    const abre = async () => { await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500); };
    await abre();
    await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});

    /* 1) comentário de 600 com "ver mais" e o contador no limite */
    await pg.$eval(`article.post[data-pid="${pid}"] [data-action="open-comments"]`, (e) => e.click());
    await pg.waitForSelector('#csheet .cmt', { timeout: 10000 }); await sleep(900);
    await pg.fill('#cin', LONGO); await pg.evaluate(() => document.getElementById('cin').blur()); await sleep(300);
    await shot('01-comentario-ver-mais-contador');
    await pg.click(`#csheet .cmt[data-cid="${longo.d.id}"] .cmais`); await sleep(300);
    await shot('02-comentario-aberto');
    await pg.fill('#cin', ''); await pg.goBack(); await sleep(800);

    /* 2) Configurações: versão e "Procurar atualização" */
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
    await pg.waitForFunction(() => /Versão \d+/.test((document.getElementById('vernum') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(300);
    await shot('03-configuracoes-versao');
    await pg.click('[data-action="ver-procura"]');
    await pg.waitForFunction(() => /Você já está/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
    await shot('04-procurar-ja-mais-recente');

    /* 3) faixa "Nova versão do UniRad pronta" */
    fs.writeFileSync(SWF, SW0.replace(/unirad-v\d+/, `unirad-v${Number(swv) + 1}`)); await sleep(1200);
    await pg.click('[data-action="ver-procura"]');
    await pg.waitForFunction(() => { const b = document.getElementById('verbar'); return b && !b.hidden; }, null, { timeout: 20000 });
    await pg.click('.nav [data-action="tab"][data-t="inicio"]'); await sleep(1200);
    await shot('05-faixa-versao-nova');
    /* 4) "UniRad atualizado" */
    await pg.click('#verbar [data-action="ver-atualizar"]');
    await pg.waitForFunction(() => !document.querySelector('.splash') && /UniRad atualizado/.test((document.getElementById('toast') || {}).textContent || '') && document.getElementById('toast').classList.contains('show'), null, { timeout: 20000 });
    await sleep(450); await pg.screenshot({ path: path.join(OUT, `06-unirad-atualizado-${tema}.png`) }); fotos.push(path.join(OUT, `06-unirad-atualizado-${tema}.png`));
    restaura(); /* a versão de mentira some; a próxima abertura volta ao sw.js original */
    await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => {}); });
    await sleep(2500);
    await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); if (r && r.waiting) r.waiting.postMessage({ tipo: 'pular' }); });
    await sleep(1500);

    /* 5) Painel › Visão: "Atualizado às" depois de tocar em Atualizar */
    await abre();
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
    await pg.click('main.prof [data-action="open-admin"]'); await pg.waitForSelector('#aonl', { timeout: 15000 }); await sleep(600);
    await pg.evaluate(() => { const s = [...document.querySelectorAll('#gsheet')].pop(); if (s) s.scrollTop = 0; });
    /* segura a resposta um instante, para a foto pegar o carregando */
    await pg.route('**/api/admin/online', async (r) => { await sleep(1500); await r.continue(); });
    await pg.click('#aonl [data-action="adm-onl"]'); await sleep(300);
    await pg.screenshot({ path: path.join(OUT, `07-painel-atualizando-${tema}.png`) }); fotos.push(path.join(OUT, `07-painel-atualizando-${tema}.png`));
    await pg.unroute('**/api/admin/online');
    await pg.waitForFunction(() => { const b = document.querySelector('#aonl [data-action="adm-onl"]'); return b && !b.disabled; }, null, { timeout: 8000 });
    await shot('08-painel-atualizado-as');
    await c.close();
  }
  restaura();
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length);
  sql(`UPDATE users SET is_admin = 0 WHERE id = '${EU.id}'`);
  await br.close();
})().catch((e) => { restaura(); console.log('ERRO', String(e && e.stack || e).slice(0, 500)); process.exit(1); });
