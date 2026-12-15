/* Capturas REAIS da Fase 2 (app construído): iPhone 13 simulado, claro e escuro. Só para as prévias.
   Cria contas INVENTADAS no banco LOCAL (nunca no de produção). Precisa do servidor local (npx wrangler dev --port 8787)
   e da migração 0040 aplicada no banco local. Uso: node previas/hobbies-e-gostos/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'gostos-png'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });

(async () => {
  /* banco LOCAL: começa limpo para as sugestões e o fundador serem só desta rodada */
  for (const q of ['DELETE FROM pw_log', 'UPDATE users SET is_admin = 0', 'DELETE FROM gostos', 'DELETE FROM gostos_sugestoes']) { try { sql(q); } catch {} }
  const br = await chromium.launch(); const stamp = Date.now(); const ctxs = []; let k = 0;
  const conta = async (nome, role = 'Técnico em Radiologia', region = 7) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `hg${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + (role.startsWith('Tecnólogo') ? 'N' : 'T'), role, region, password: 'senha12345', fill: 5000, anon: false });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null; if (!id) console.log('cadastro falhou', nome, r.s, JSON.stringify(r.d));
    ctxs.push(c); return { c, pg, id, nome };
  };
  const gostos = (X, itens, o = {}) => api(X.pg, 'PUT', '/api/gostos', { itens, mostrar: o.mostrar !== false, sugerir: true });
  /* todos inventados */
  const EU = await conta('Lívia Montenegro');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${EU.id}'`);
  await api(EU.pg, 'PATCH', '/api/me', { name: 'Lívia Montenegro', bio: 'Técnica em radiologia há 6 anos 🩻 Plantão de tomografia e muito café.' });
  await gostos(EU, ['futebol', 'guitarra', 'academia', 'rock', 'sertanejo', 'suspense', 'comedia']);
  const CAIO = await conta('Caio Brandão', 'Tecnólogo em Radiologia');
  sql(`UPDATE users SET verified = 1 WHERE id = '${CAIO.id}'`);
  await api(CAIO.pg, 'PATCH', '/api/me', {
    name: 'Caio Brandão',
    bio: 'Tecnólogo em radiologia, apaixonado por ressonância e por ensinar quem está começando.\nNas folgas: guitarra, pescaria e trilha de bike.\nSempre aberto para trocar ideia sobre protocolos, radioproteção e carreira.',
    trainings: 'Ressonância magnética\nTomografia computadorizada\nRadioproteção',
    experience: 'Plantão noturno em tomografia (4 anos)\nRaio X de urgência (2 anos)'
  });
  await gostos(CAIO, ['guitarra', 'pesca', 'bike', 'rock', 'forro', 'suspense', 'anime', 'documentario']);
  await api(CAIO.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Alguém mais faz plantão de ressonância à noite? Bora trocar dicas de protocolo.' });
  const PESSOAS = [['Bianca Rezende', ['futebol', 'sertanejo', 'leitura']], ['Helena Prado', ['academia', 'comedia', 'pagode']], ['Murilo Castro', ['futebol', 'rock'], 3], ['Diego Farias', ['games', 'funk']]];
  const OUTROS = [];
  for (const [n, it, reg] of PESSOAS) { const x = await conta(n, 'Técnico em Radiologia', reg || 7); OUTROS.push(x); await gostos(x, it); }
  for (const n of ['Paula Teixeira', 'Rafael Quintana', 'Sofia Andrade', 'Tiago Monteiro', 'Vanessa Lobo', 'Wesley Barros', 'Yara Nogueira']) { const x = await conta(n); OUTROS.push(x); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  for (const x of OUTROS.slice(0, 4)) await api(x.pg, 'POST', `/api/users/${EU.id}/follow`);
  sql(`UPDATE users SET verified = 1 WHERE id IN (${OUTROS.map((x) => `'${x.id}'`).join(',')})`);
  await api(OUTROS[0].pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Bom dia, colegas! Plantão tranquilo hoje por aqui. Como está aí na região de vocês?' });
  await api(OUTROS[1].pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Dica rápida: confiram sempre o dosímetro antes de começar o plantão.' });
  const NOVA = await conta('Renata Sales'); /* sem gostos e sem posts: convites */
  sql(`UPDATE users SET verified = 1 WHERE id = '${NOVA.id}'`);
  console.log('esperando o servidor reconhecer o fundador (1 minuto)…'); await sleep(62000);

  const fotos = [];
  for (const tema of ['claro', 'escuro']) {
    const ctx = async (X) => { const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies(await X.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema); const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tema, String(e))); return { c, pg }; };
    let { c, pg } = await ctx(EU);
    const shot = async (nome) => { const f = path.join(OUT, `${nome}-${tema}.png`); await sleep(600); await pg.screenshot({ path: f }); fotos.push(f); };
    const abrir = async () => { await pg.goto(B + '/'); await pg.waitForSelector('main.feed article.post', { timeout: 15000 }); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200); };
    const aba = async (t) => { await pg.click(`[data-action="tab"][data-t="${t}"]`); await sleep(1300); };
    const volta = async () => { await pg.goBack(); await sleep(700); };
    const rolaFolha = (y) => pg.evaluate((y) => { const s = [...document.querySelectorAll('#gsheet')].pop(); s.scrollTop = y; }, y);
    const rolaPag = (y) => pg.evaluate((y) => window.scrollTo(0, y), y);
    const verCaio = async () => { if (!(await pg.$(`main.feed [data-action="view-user"][data-id="${CAIO.id}"]`))) await aba('inicio'); await pg.waitForSelector(`main.feed [data-action="view-user"][data-id="${CAIO.id}"]`, { timeout: 10000 }); await pg.evaluate((id) => { const b = document.querySelector(`main.feed article.post [data-action="view-user"][data-id="${id}"]`); b.scrollIntoView(); b.click(); window.scrollTo(0, 0); }, CAIO.id); await pg.waitForSelector('#gsheet .uhero', { timeout: 10000 }); await sleep(1200); };

    await abrir();
    await pg.waitForSelector('.gppl', { timeout: 10000 });
    await pg.evaluate(() => { const s = document.querySelector('.gppl'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 240); }); await shot('12-inicio-pessoas-em-comum');
    await rolaPag(0);
    await aba('perfil'); await rolaPag(0); await shot('01-meu-perfil');
    await rolaPag(360); await shot('02-meu-perfil-rolado');
    await pg.click('main.prof .gselo'); await sleep(800); await shot('16-selo-verde-detalhes'); await volta();
    await rolaPag(0); await pg.click('main.prof .gbub:last-child'); await sleep(800); await shot('05b-meus-hobbies'); await volta();
    await pg.click('[data-action="edit-profile"]'); await pg.waitForSelector('form[data-form=profile]'); await sleep(700);
    await pg.evaluate(() => { const r = document.querySelector('form[data-form=profile] [data-action="gostos-edit"]'); const s = document.querySelector('#gsheet'); s.scrollTop = r.offsetTop - 260; }); await shot('09-editar-perfil-linha-hobbies');
    await pg.click('form[data-form=profile] [data-action="gostos-edit"]'); await sleep(900); await rolaFolha(0); await shot('10-editar-hobbies-e-gostos');
    await rolaFolha(620); await shot('11-editar-hobbies-e-gostos-meio');
    await rolaFolha(9000); await shot('11b-editar-hobbies-e-gostos-chaves');
    await volta(); await volta();
    await verCaio(); await shot('03-perfil-outra-pessoa');
    await rolaFolha(360); await shot('04-perfil-outra-pessoa-rolado');
    await rolaFolha(0); await pg.click('#gsheet .bmore'); await sleep(600); await shot('17-bio-ver-mais-aberta');
    await pg.click('#gsheet .gbub:last-child'); await sleep(800); await shot('05-folha-mais-hobbies'); await volta();
    for (const [t, n] of [['cap', '06-atalho-capacitacoes'], ['exp', '07-atalho-experiencias'], ['conq', '08-atalho-conquistas']]) { await pg.click(`#gsheet .gatl button[data-t="${t}"]`); await sleep(800); await shot(n); await volta(); }
    await volta();
    /* "Mostrar meus hobbies no perfil" desligado: quem vê só enxerga o que tem em comum */
    await gostos(CAIO, ['guitarra', 'pesca', 'bike', 'rock', 'forro', 'suspense', 'anime', 'documentario'], { mostrar: false });
    await verCaio(); await shot('15-perfil-outra-pessoa-hobbies-escondidos'); await volta();
    await gostos(CAIO, ['guitarra', 'pesca', 'bike', 'rock', 'forro', 'suspense', 'anime', 'documentario']);
    await c.close();
    /* convites: quem ainda não escolheu gostos e não publicou */
    ({ c, pg } = await ctx(NOVA));
    await abrir(); await pg.waitForSelector('.ginv', { timeout: 10000 });
    await pg.evaluate(() => { const s = document.querySelector('.ginv'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 300); }); await shot('13-inicio-convite-sem-gostos');
    await aba('perfil'); await rolaPag(0); await shot('14-meu-perfil-convites');
    await rolaPag(330); await shot('14b-meu-perfil-convite-publicar');
    await c.close();
  }
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length);
  for (const c of ctxs) await c.close();
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
