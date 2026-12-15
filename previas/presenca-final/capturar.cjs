/* Capturas REAIS da "Presença online" (Fase 2, já construída): iPhone 13 simulado, claro e escuro.
   Cria contas INVENTADAS no banco LOCAL (nunca no de produção). Precisa do servidor local
   (npx wrangler dev --port 8787) e do banco local com as migrações aplicadas (inclusive a 0041).
   Nada é desenhado por cima: é o app como ficou.
   Uso: node previas/presenca-final/capturar.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'presenca-final-png'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results;
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
const MIN = 60000, H = 60 * MIN;

(async () => {
  /* tira do caminho as contas de rodadas e testes anteriores (só no banco local) */
  for (const q of ["UPDATE users SET suspended = 1 WHERE email LIKE '%@exemplo.com'", 'DELETE FROM pw_log', 'UPDATE users SET is_admin = 0', 'DELETE FROM gostos', 'DELETE FROM gostos_sugestoes']) { try { sql(q); } catch (e) { console.log('aviso:', String(e).slice(0, 120)); } }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome, region = 7) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `pf${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false });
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
  const FALAS = ['Bom dia! Você vai no plantão de sábado?', 'Obrigada pela dica do dosímetro.', 'Consegue trocar a escala comigo?', 'Chegou o resultado da prova?', 'Até amanhã!'];
  let chat0 = null;
  for (const [i, x] of V.entries()) {
    await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`);
    const ch = await api(x.pg, 'POST', '/api/chats', { userId: EU.id });
    const cid = ch.d && (ch.d.id || (ch.d.chat && ch.d.chat.id)); if (!cid) { console.log('conversa falhou', x.nome, ch.s, JSON.stringify(ch.d)); continue; }
    if (!i) chat0 = cid;
    await api(x.pg, 'POST', `/api/chats/${cid}/messages`, { text: FALAS[i] }); await sleep(300);
    await api(EU.pg, 'GET', `/api/chats/${cid}`); if (i % 2 === 0) await api(EU.pg, 'POST', `/api/chats/${cid}/messages`, { text: 'Combinado!' }); await sleep(300);
  }
  /* post anônimo (Patrícia publica como anônima) e um com nome logo depois */
  await api(V[3].pg, 'POST', '/api/posts', { cat: 'duvida', scope: 'regiao', anon: true, text: 'Alguém sabe se o curso de tomografia do sábado ainda tem vaga?' });
  await sleep(500);
  await api(V[1].pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Plantão tranquilo hoje. Bom descanso a todos!' });
  /* uma conta antiga, com a chave desligada, que ainda não viu o convite */
  const CONV = await conta('Lívia Andrade');
  sql(`UPDATE users SET show_presence = 0, presenca_perguntada = 0, verified = 1 WHERE id = '${CONV.id}'`);
  /* horário de uso de cada um (só no banco local) */
  const now = Date.now();
  for (const x of [...V, ...C]) sql(`UPDATE users SET last_seen = ${x.t === null ? now - 3 * 24 * H : now - x.t} WHERE id = '${x.id}'`);
  console.log('esperando o servidor reconhecer o fundador (1 minuto)…'); await sleep(62000);

  const fotos = [];
  for (const tema of ['claro', 'escuro']) {
    const ctx = async (quem) => { const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies(await quem.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema); const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tema, String(e))); return { c, pg }; };
    const { c, pg } = await ctx(EU);
    const shot = async (nome) => { const f = path.join(OUT, `${nome}-${tema}.png`); await sleep(700); await pg.screenshot({ path: f }); fotos.push(f); };
    const abrir = async () => { await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500); };
    const volta = async () => { await pg.goBack(); await sleep(900); };
    for (const x of [...V, ...C]) sql(`UPDATE users SET last_seen = ${x.t === null ? Date.now() - 3 * 24 * H : Date.now() - x.t} WHERE id = '${x.id}'`);

    await abrir();
    /* 1) lista de conversas e topo da conversa */
    await pg.click('.top [data-action="open-inbox"]'); await pg.waitForSelector('.chrow', { timeout: 15000 }); await sleep(1500);
    await shot('01-conversas');
    await pg.click(`.chrow[data-id="${chat0}"] .chtx`); await pg.waitForSelector('.chat .chwho', { timeout: 10000 }); await sleep(1200);
    await shot('02-conversa-topo'); await volta(); await volta();
    /* 2) perfil de outra pessoa: online e "ativo há" */
    const perfil = async (x) => { await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }, x.id); await pg.waitForSelector('#gsheet .uhero', { timeout: 10000 }); await sleep(1500); };
    await perfil(V[0]); await shot('03-perfil-online'); await volta();
    await perfil(V[1]); await shot('04-perfil-ativo-ha'); await volta();
    /* 3) busca */
    await pg.click('.top [data-action="open-search"]'); await pg.waitForSelector('#srq'); await pg.fill('#srq', 'Vasconcelos'); await pg.waitForSelector('.srp[data-action="view-user"]', { timeout: 10000 }); await sleep(2000);
    await shot('05-busca'); await volta();
    /* 4) seguidores e seguindo */
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
    await pg.click('main.prof [data-action="open-followers"]'); await pg.waitForSelector('.frow', { timeout: 10000 }); await sleep(2000);
    await shot('06-seguidores'); await volta();
    /* 5) Configurações com o texto novo da chave */
    await pg.evaluate(() => { const l = [...document.querySelectorAll('label.lrow')].find((e) => /Mostrar quando estou online/.test(e.textContent)); if (l) window.scrollTo(0, l.getBoundingClientRect().top + window.scrollY - 200); });
    await shot('07-configuracoes-chave');
    /* 6) Painel do fundador › Visão */
    await pg.click('main.prof [data-action="open-admin"]'); await pg.waitForSelector('#aonl', { timeout: 15000 }); await sleep(1200);
    await pg.evaluate(() => { const s = [...document.querySelectorAll('#gsheet')].pop(); if (s) s.scrollTop = 0; }); await shot('08-painel-visao');
    await volta();
    /* 7) Início: post anônimo ("há menos de 1 h") */
    await abrir();
    await pg.evaluate(() => { const a = [...document.querySelectorAll('main.feed article.post')].find((x) => /curso de tomografia do sábado/.test(x.textContent)); if (a) window.scrollTo(0, a.getBoundingClientRect().top + window.scrollY - 140); });
    await shot('09-post-anonimo');
    /* 8) Início: cartão Pessoas em comum */
    await pg.waitForSelector('.gppl', { timeout: 15000 }).catch(() => {});
    await pg.evaluate(() => { const s = document.querySelector('.gppl'); if (s) window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 240); }); await sleep(1800);
    await shot('10-pessoas-em-comum');
    await c.close();
    /* 9) convite (uma vez só): conta antiga com a chave desligada */
    sql(`UPDATE users SET presenca_perguntada = 0 WHERE id = '${CONV.id}'`);
    const v = await ctx(CONV);
    await v.pg.goto(B + '/'); await v.pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 });
    await v.pg.waitForSelector('[data-action="pres-conv-on"]', { timeout: 15000 }); await sleep(900);
    const f = path.join(OUT, `11-convite-${tema}.png`); await v.pg.screenshot({ path: f }); fotos.push(f);
    await v.c.close();
  }
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length);
  await br.close();
})();
