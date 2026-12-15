/* Capturas REAIS da prévia "Presença online" (Fase 1): iPhone 13 simulado, claro e escuro, estilos A e B.
   Cria contas INVENTADAS no banco LOCAL (nunca no de produção). Precisa do servidor local
   (npx wrangler dev --port 8787) e do banco local com as migrações aplicadas.
   As telas são as do app de verdade; previas/presenca/prototipo.js desenha só o que ainda não existe
   (bolinha na busca, seguidores e Pessoas em comum, texto novo da chave e os 3 números do Painel).
   Uso: node previas/presenca/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'presenca-png'); fs.mkdirSync(OUT, { recursive: true });
const PROTO = fs.readFileSync(path.join(__dirname, 'prototipo.js'), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results;
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
const MIN = 60000, H = 60 * MIN;

(async () => {
  for (const q of ["UPDATE users SET suspended = 1 WHERE email LIKE 'pr%x%@exemplo.com'", 'DELETE FROM pw_log', 'UPDATE users SET is_admin = 0', 'DELETE FROM gostos', 'DELETE FROM gostos_sugestoes', 'UPDATE users SET show_presence = 0']) { try { sql(q); } catch {} }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome, region = 7) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `pr${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null; if (!id) console.log('cadastro falhou', nome, r.s, JSON.stringify(r.d));
    return { c, pg, id, nome };
  };
  /* todos inventados */
  const EU = await conta('Marta Figueiredo');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${EU.id}'`);
  /* [nome, há quanto tempo usou o app] — null = mais de 24 h (não mostra nada) */
  const LISTA = [['Rafael Vasconcelos', 1 * MIN], ['Juliana Vasconcelos', 12 * MIN], ['Diego Vasconcelos', 2 * H + 10 * MIN], ['Patrícia Vasconcelos', 3 * MIN], ['Bruno Vasconcelos', null]];
  const CARTAO = [['Camila Torres', 2 * MIN, ['futebol', 'rock', 'suspense']], ['Otávio Mendes', 27 * MIN, ['futebol', 'sertanejo']], ['Sílvia Rocha', 5 * H + 5 * MIN, ['rock', 'comedia']]];
  const V = [];
  for (const [n, t] of LISTA) { const x = await conta(n); x.t = t; V.push(x); }
  const C = [];
  for (const [n, t, g] of CARTAO) { const x = await conta(n); x.t = t; C.push(x); await api(x.pg, 'PUT', '/api/gostos', { itens: g, mostrar: true, sugerir: true }); }
  await api(EU.pg, 'PUT', '/api/gostos', { itens: ['futebol', 'rock', 'sertanejo', 'suspense', 'comedia'], mostrar: true, sugerir: true });
  sql(`UPDATE users SET verified = 1 WHERE id IN (${[...V, ...C].map((x) => `'${x.id}'`).join(',')})`);
  /* eu sigo os 5; eles me seguem; conversa com cada um */
  const FALAS = ['Bom dia! Você vai no plantão de sábado?', 'Obrigada pela dica do dosímetro.', 'Consegue trocar a escala comigo?', 'Chegou o resultado da prova?', 'Até amanhã!'];
  for (const [i, x] of V.entries()) {
    await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`);
    const ch = await api(x.pg, 'POST', '/api/chats', { userId: EU.id });
    const cid = ch.d && (ch.d.id || (ch.d.chat && ch.d.chat.id)); if (!cid) { console.log('conversa falhou', x.nome, ch.s, JSON.stringify(ch.d)); continue; }
    await api(x.pg, 'POST', `/api/chats/${cid}/messages`, { text: FALAS[i] }); await sleep(300);
    await api(EU.pg, 'GET', `/api/chats/${cid}`); if (i % 2 === 0) await api(EU.pg, 'POST', `/api/chats/${cid}/messages`, { text: 'Combinado!' }); await sleep(300);
  }
  /* presença: todos ligaram a chave; horário de uso de cada um (só no banco local) */
  const now = Date.now();
  sql(`UPDATE users SET show_presence = 1 WHERE id IN (${[EU, ...V, ...C].map((x) => `'${x.id}'`).join(',')})`);
  for (const x of [...V, ...C]) sql(`UPDATE users SET last_seen = ${x.t === null ? now - 3 * 24 * H : now - x.t} WHERE id = '${x.id}'`);
  const est = (t) => (t === null || t >= 24 * H ? null : t < 5 * MIN ? { on: true } : t < H ? { min: Math.floor(t / MIN / 5) * 5 } : { h: Math.floor(t / H) });
  const MAPA = Object.fromEntries([...V, ...C].map((x) => [x.id, est(x.t)]).filter(([, p]) => p));
  console.log('esperando o servidor reconhecer o fundador (1 minuto)…'); await sleep(62000);

  /* os 3 números do Painel, contados no banco local com a consulta proposta (dia de Manaus = UTC−4) */
  const agora = Date.now(), MANAUS = 4 * H, meiaNoite = Math.floor((agora - MANAUS) / (24 * H)) * 24 * H + MANAUS;
  const [P] = sql(`SELECT COALESCE(SUM(last_seen > ${agora - 5 * MIN}),0) AS online, COALESCE(SUM(last_seen >= ${meiaNoite}),0) AS hoje, COUNT(*) AS h24 FROM users WHERE suspended = 0 AND last_seen > ${agora - 24 * H}`);

  const fotos = [];
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' });
    await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tema, String(e)));
    const estilo = async (e) => { await pg.evaluate(({ e, m, p }) => { window.PRES_ESTILO = e; window.PRES_MAPA = m; window.PRES_PAINEL = p; }, { e, m: MAPA, p: P }); if (!(await pg.evaluate(() => !!window.PV))) await pg.evaluate(PROTO); await pg.evaluate(() => window.PV.pinta()); await sleep(400); };
    const shot = async (nome) => { const f = path.join(OUT, `${nome}-${tema}.png`); await sleep(600); await pg.screenshot({ path: f }); fotos.push(f); };
    const abrir = async () => { await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500); };
    const volta = async () => { await pg.goBack(); await sleep(800); };
    const ab = async (nome, prep) => { for (const e of ['A', 'B']) { await estilo(e); if (prep) await prep(); await shot(`${nome}-${e}`); } };

    await abrir();
    /* 1) lista de conversas (já mostra presença no app de hoje) */
    await pg.click('.top [data-action="open-inbox"]'); await pg.waitForSelector('.chrow', { timeout: 15000 }); await sleep(1500);
    await ab('01-conversas'); await volta();
    /* 2) perfil de outra pessoa: online e "ativo há" */
    await abrir(); await estilo('A');
    const perfil = async (x) => { await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }, x.id); await pg.waitForSelector('#gsheet .uhero', { timeout: 10000 }); await sleep(1500); };
    await perfil(V[0]); await ab('02-perfil-online'); await volta();
    await perfil(V[1]); await ab('03-perfil-ativo-ha'); await volta();
    /* 3) busca */
    await pg.click('.top [data-action="open-search"]'); await pg.waitForSelector('#srq'); await pg.fill('#srq', 'Vasconcelos'); await pg.waitForSelector('.srp[data-action="view-user"]', { timeout: 10000 }); await sleep(1500);
    await ab('04-busca'); await volta();
    /* 4) seguidores e seguindo */
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
    await pg.click('main.prof [data-action="open-followers"]'); await pg.waitForSelector('.frow', { timeout: 10000 }); await sleep(1200);
    await ab('05-seguidores'); await volta();
    /* 5) Configurações com a chave */
    await pg.evaluate(() => { const h = [...document.querySelectorAll('main.prof h4.usec')].find((e) => /Configurações/.test(e.textContent)); if (h) window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 90); });
    await estilo('A'); await shot('06-configuracoes-chave');
    /* 6) Painel do fundador › Visão */
    await pg.click('main.prof [data-action="open-admin"]'); await pg.waitForSelector('.agrid', { timeout: 15000 }); await sleep(1200);
    await estilo('A'); await pg.evaluate(() => { const s = [...document.querySelectorAll('#gsheet')].pop(); if (s) s.scrollTop = 0; }); await shot('07-painel-visao');
    await volta();
    /* 7) Início: cartão Pessoas em comum */
    await abrir(); await pg.waitForSelector('.gppl', { timeout: 15000 });
    await pg.evaluate(() => { const s = document.querySelector('.gppl'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 240); });
    await ab('08-pessoas-em-comum');
    await c.close();
  }
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length, '· painel:', JSON.stringify(P));
  await br.close();
})();
