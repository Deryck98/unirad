/* Capturas da PRÉVIA "Hobbies e gostos" (Fase 1). Só para a prévia: não testa nem muda o app.
   Cria contas INVENTADAS no banco LOCAL (nunca no de produção), abre o app de verdade no iPhone 13 simulado,
   tira o "antes" e, com previas/gostos/prototipo.js injetado, o "depois". Claro e escuro.
   Precisa do servidor local: npx wrangler dev --port 8787. Uso: node previas/gostos/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'gostos-png'); fs.mkdirSync(OUT, { recursive: true });
const PROTO = fs.readFileSync(path.join(__dirname, 'prototipo.js'), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });

(async () => {
  try { sql('DELETE FROM pw_log'); } catch {}
  /* banco LOCAL: tira o administrador das contas de rodadas anteriores, para a conta nova ser o fundador */
  try { sql('UPDATE users SET is_admin = 0'); } catch {}
  const br = await chromium.launch(); const stamp = Date.now();
  const ctxs = [];
  let k = 0;
  const conta = async (nome, role = 'Técnico em Radiologia', region = 7) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `gs${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + (role.startsWith('Tecnólogo') ? 'N' : 'T'), role, region, password: 'senha12345', fill: 5000, anon: false });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null; if (!id) console.log('cadastro falhou', nome, r.s, JSON.stringify(r.d));
    ctxs.push(c); return { c, pg, id, nome };
  };
  /* todos inventados */
  const EU = await conta('Lívia Montenegro');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${EU.id}'`);
  await api(EU.pg, 'PATCH', '/api/me', { name: 'Lívia Montenegro', bio: 'Técnica em radiologia há 6 anos 🩻 Plantão de tomografia e muito café.' });
  const CAIO = await conta('Caio Brandão', 'Tecnólogo em Radiologia');
  sql(`UPDATE users SET verified = 1 WHERE id = '${CAIO.id}'`);
  await api(CAIO.pg, 'PATCH', '/api/me', {
    name: 'Caio Brandão',
    bio: 'Tecnólogo em radiologia, apaixonado por ressonância e por ensinar quem está começando.\nNas folgas: guitarra, pescaria e trilha de bike.\nSempre aberto para trocar ideia sobre protocolos, radioproteção e carreira.',
    trainings: 'Ressonância magnética\nTomografia computadorizada\nRadioproteção',
    experience: 'Plantão noturno em tomografia (4 anos)\nRaio X de urgência (2 anos)'
  });
  await api(CAIO.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Alguém mais faz plantão de ressonância à noite? Bora trocar dicas de protocolo.' });
  const NOMES = ['Bianca Rezende', 'Diego Farias', 'Helena Prado', 'Murilo Castro', 'Paula Teixeira', 'Rafael Quintana', 'Sofia Andrade', 'Tiago Monteiro', 'Vanessa Lobo', 'Wesley Barros', 'Yara Nogueira'];
  const OUTROS = [];
  for (const n of NOMES) { const x = await conta(n); OUTROS.push(x); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  sql(`UPDATE users SET verified = 1 WHERE id IN (${OUTROS.map((x) => `'${x.id}'`).join(',')})`);
  await api(OUTROS[0].pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Bom dia, colegas! Plantão tranquilo hoje por aqui. Como está aí na região de vocês?' });
  await api(OUTROS[2].pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Dica rápida: confiram sempre o dosímetro antes de começar o plantão.' });

  /* dados da prévia (gostos inventados) */
  const MEUS = { hobby: ['futebol', 'guitarra', 'academia'], musica: ['rock', 'sertanejo'], tela: ['suspense', 'comedia'] };
  const DELE = { hobby: ['guitarra', 'pesca', 'bike'], musica: ['rock', 'forro'], tela: ['suspense', 'anime', 'documentario'] };
  const COMUM = ['guitarra', 'rock', 'suspense'];
  const SEM = { hobby: [], musica: [], tela: [] };
  const PESSOAS = [
    { nome: 'Bianca Rezende', papel: 'Técnica em Radiologia', motivo: 'Futebol • Sertanejo • Mesma região', icone: 'futebol' },
    { nome: 'Caio Brandão', papel: 'Tecnólogo em Radiologia', motivo: 'Guitarra • Rock • Suspense', icone: 'guitarra', verde: true },
    { nome: 'Helena Prado', papel: 'Técnica em Radiologia', motivo: 'Academia • Comédia • Mesma região', icone: 'academia' },
    { nome: 'Murilo Castro', papel: 'Técnico em Radiologia', motivo: 'Futebol • Rock', icone: 'futebol' }
  ];

  /* o servidor guarda por 1 minuto quem é o fundador: espera para o selo "Fundador UniRad" aparecer */
  await sleep(62000);
  const fotos = [];
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' });
    await c.addCookies((await EU.c.cookies()).map((x) => ({ ...x })));
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema);
    const pg = await c.newPage();
    const erros = []; pg.on('pageerror', (e) => erros.push(String(e)));
    const shot = async (nome) => { const f = path.join(OUT, `${nome}-${tema}.png`); await sleep(500); await pg.screenshot({ path: f }); fotos.push(f); };
    const abrir = async () => { await pg.goto(B + '/'); await pg.waitForSelector('main.feed article.post', { timeout: 15000 }); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(800); };
    const inj = async () => { if (!(await pg.evaluate(() => !!window.PG))) await pg.evaluate(PROTO); };
    const aba = async (t) => { await pg.click(`[data-action="tab"][data-t="${t}"]`); await sleep(1200); };
    const verCaio = async () => { if (!(await pg.$(`main.feed [data-action="view-user"][data-id="${CAIO.id}"]`))) await aba('inicio'); await pg.waitForSelector(`main.feed [data-action="view-user"][data-id="${CAIO.id}"]`, { timeout: 10000 }); await pg.evaluate((id) => { const b = document.querySelector(`main.feed [data-action="view-user"][data-id="${id}"]`); b.scrollIntoView(); b.click(); window.scrollTo(0, 0); }, CAIO.id); await pg.waitForSelector('#gsheet .uhero', { timeout: 10000 }); await sleep(1200); };
    const rolaFolha = (y) => pg.evaluate((y) => { const s = document.querySelector('#gsheet2') || document.querySelector('#gsheet'); s.scrollTop = y; }, y);
    const rolaPag = (y) => pg.evaluate((y) => window.scrollTo(0, y), y);

    /* ===== ANTES (app como está hoje) ===== */
    await abrir(); await shot('12-inicio-antes');
    await aba('perfil'); await shot('01-meu-perfil-antes');
    await rolaPag(330); await shot('02-meu-perfil-rolado-antes');
    await rolaPag(0); await verCaio(); await shot('03-perfil-outra-pessoa-antes');
    await rolaFolha(330); await shot('04-perfil-outra-pessoa-rolado-antes');

    /* ===== DEPOIS (prévia) ===== */
    await abrir(); await inj(); await pg.evaluate((p) => PG.cartaoInicio(p), PESSOAS); await rolaPag(0);
    await pg.evaluate(() => { const s = document.querySelector('.gppl'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 160); }); await shot('12-inicio-pessoas-em-comum-depois');
    await abrir(); await inj(); await pg.evaluate(() => PG.conviteInicio());
    await pg.evaluate(() => { const s = document.querySelector('.gconv'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 220); }); await shot('13-inicio-convite-sem-gostos');

    await aba('perfil'); await inj();
    await pg.evaluate((d) => PG.meuPerfil(d), { gostos: MEUS, cont: { cap: 0, exp: 0, conq: 1 }, semPosts: true }); await rolaPag(0);
    await shot('01-meu-perfil-depois');
    await rolaPag(330); await shot('02-meu-perfil-rolado-depois');
    await aba('inicio'); await aba('perfil'); await inj();
    await pg.evaluate((d) => PG.meuPerfil(d), { gostos: SEM, cont: { cap: 0, exp: 0, conq: 1 }, semPosts: true }); await rolaPag(0);
    await shot('14-meu-perfil-convite-sem-gostos');

    await rolaPag(0); await verCaio(); await inj();
    await pg.evaluate((d) => PG.perfilOutro(d), { gostos: DELE, comum: COMUM, mostrar: true, cont: { cap: 3, exp: 2, conq: 1 } });
    await shot('03-perfil-outra-pessoa-depois');
    await rolaFolha(330); await shot('04-perfil-outra-pessoa-rolado-depois');
    await pg.evaluate((a) => PG.folhaGostos('Caio', a.g, a.e), { g: DELE, e: COMUM }); await shot('05-folha-mais-hobbies');
    const DC = { cap: ['Ressonância magnética', 'Tomografia computadorizada', 'Radioproteção'], exp: ['Plantão noturno em tomografia (4 anos)', 'Raio X de urgência (2 anos)'], conq: [['Primeira publicação', 'Começou a participar']] };
    await pg.evaluate((d) => PG.folhaAtalho('cap', 'Caio', d), DC); await shot('06-atalho-capacitacoes');
    await pg.evaluate((d) => PG.folhaAtalho('exp', 'Caio', d), DC); await shot('07-atalho-experiencias');
    await pg.evaluate((d) => PG.folhaAtalho('conq', 'Caio', { ...d, conq: [['Primeira publicação', 'Começou a participar'], ['10 seguidores', 'Colegas acompanham você']] }), DC); await shot('08-atalho-conquistas');
    /* "Mostrar meus hobbies no perfil" desligado: quem vê só enxerga o que tem em comum */
    await pg.evaluate(() => document.querySelectorAll('.gov').forEach((x) => x.remove()));
    await verCaio();
    await pg.evaluate((d) => PG.perfilOutro(d), { gostos: { hobby: ['guitarra'], musica: ['rock'], tela: ['suspense'] }, comum: COMUM, mostrar: true, cont: { cap: 3, exp: 2, conq: 1 } });
    await shot('15-perfil-outra-pessoa-hobbies-escondidos');

    /* Editar perfil */
    await abrir(); await aba('perfil'); await pg.click('[data-action="edit-profile"]'); await pg.waitForSelector('form[data-form=profile]'); await sleep(600); await inj();
    await pg.evaluate(() => PG.linhaEditar('3 hobbies · 2 músicas · 2 séries e filmes'));
    await rolaFolha(260); await shot('09-editar-perfil-linha-hobbies');
    await pg.evaluate((s) => PG.editarGostos(s, [true, true]), [...MEUS.hobby, ...MEUS.musica, ...MEUS.tela]); await rolaFolha(0); await shot('10-editar-hobbies-e-gostos');
    await rolaFolha(560); await shot('11-editar-hobbies-e-gostos-meio');
    await rolaFolha(5000); await shot('11b-editar-hobbies-e-gostos-chaves');

    if (erros.length) console.log('ERROS DE JS', tema, erros);
    await c.close();
  }
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length);
  for (const c of ctxs) await c.close();
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
