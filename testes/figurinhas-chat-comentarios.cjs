/* Figurinhas no chat e nos comentários (diversão B1) + adesivos do status (B2: Lembrar, Termômetro, Por mensagem).
   - 6 grátis para todos; as outras 14 da radiologia pedem o Básico; as 10 extras, o Plus. Conferido no servidor.
   - chat: figurinha grande, sem balão; "enviou uma figurinha" na lista de conversas e no sino.
   - comentário: figurinha no lugar do texto; anônimo continua anônimo; não dá para editar para figurinha.
   Antes: falha (não existe). Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/figurinhas-chat-comentarios.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome, mobile) => {
    const c = await br.newContext({ serviceWorkers: 'block', ...(mobile ? devices['iPhone 13'] : {}) }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `fg${Math.random().toString(36).slice(2, 9)}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const L = await conta('Livre Exemplo Teste', true), BA = await conta('Basico Exemplo Teste'), P = await conta('Plus Exemplo Teste'), R = await conta('Recebe Exemplo Teste');
  /* desde os pedidos de mensagem, quem não se segue manda só um pedido de texto: aqui as contas se seguem (conversa normal) */
  { const ids = [L.id, BA.id, P.id, R.id], v = []; for (const x of ids) for (const y of ids) if (x !== y) v.push(`('${x}','${y}',${Date.now()},'ok')`); sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ${v.join(',')}`); }
  const fut = Date.now() + 30 * 86400000;
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${BA.id}', '${P.id}')`);
  sql(`UPDATE users SET selo_plano = 'basico', selo_ate = ${fut} WHERE id = '${BA.id}'`);
  sql(`UPDATE users SET selo_plano = 'plus', selo_ate = ${fut} WHERE id = '${P.id}'`);

  /* ---------- chat ---------- */
  const conv = async (X) => (await api(X.pg, 'POST', '/api/chats', { userId: R.id })).d.id;
  const cL = await conv(L), cB = await conv(BA), cP = await conv(P);
  const fig = (X, c, ref, text) => api(X.pg, 'POST', `/api/chats/${c}/messages`, { kind: 'fig', ref, ...(text ? { text } : {}) });
  check('grátis: qualquer pessoa manda "Café e contraste" no chat', (await fig(L, cL, 'cafe')).s === 201);
  check('grátis: as 5 do status também', (await fig(L, cL, 'plantao')).s === 201);
  check('sem plano: figurinha do Básico é recusada no servidor (403)', (await fig(L, cL, 'piso')).s === 403);
  check('sem plano: figurinha do Plus é recusada (403)', (await fig(L, cL, 'chassi')).s === 403);
  check('figurinha que não existe é recusada (400)', (await fig(L, cL, 'naoexiste')).s === 400);
  check('figurinha vai sozinha (com texto junto é recusada)', (await fig(L, cL, 'cafe', 'oi')).s === 400);
  check('Básico: manda as 14 da radiologia', (await fig(BA, cB, 'piso')).s === 201);
  check('Básico: as do Plus continuam fechadas', (await fig(BA, cB, 'chassi')).s === 403);
  check('Plus: manda as extras do Plus', (await fig(P, cP, 'chassi')).s === 201);
  const msgs = (await api(R.pg, 'GET', `/api/chats/${cL}`)).d;
  const mm = (msgs.messages || []).filter((x) => x.fig);
  check('quem recebe vê a figurinha (fig = chave), sem texto', mm.length === 2 && mm.every((x) => !x.text) && mm.some((x) => x.fig === 'cafe'), JSON.stringify(mm.map((x) => x.fig)));
  const lst = (await api(R.pg, 'GET', '/api/chats')).d.chats.find((x) => x.id === cL);
  check('lista de conversas: a última é figurinha (fig: true)', lst && lst.last && lst.last.fig === true, JSON.stringify(lst && lst.last));
  const nf = rows(`SELECT type, snippet FROM notifications WHERE user_id = '${R.id}' AND type = 'dmfig'`);
  check('sino: "enviou uma figurinha" (aviso dmfig, um por conversa sem leitura)', nf.length === 3 && nf.some((x) => x.snippet === 'cafe'), JSON.stringify(nf));

  /* ---------- comentários ---------- */
  const po = await api(R.pg, 'POST', '/api/posts', { text: 'Post para testar figurinhas nos comentários', cat: 'geral', anon: false });
  const pid = po.d && (po.d.id || (po.d.post && po.d.post.id));
  const cm = (X, text, anon) => api(X.pg, 'POST', `/api/posts/${pid}/comments`, { text, anon: !!anon });
  check('comentário com figurinha grátis (com nome)', (await cm(L, '[fig:cafe]', false)).s === 201);
  check('comentário com figurinha do Básico, sem plano: 403', (await cm(L, '[fig:piso]', false)).s === 403);
  const an = await cm(L, '[fig:raiox]', true);
  check('comentário anônimo com figurinha', an.s === 201);
  check('Básico comenta com figurinha do Básico', (await cm(BA, '[fig:piso]', false)).s === 201);
  const nc = rows(`SELECT snippet FROM notifications WHERE user_id = '${R.id}' AND type = 'comment'`);
  check('aviso do comentário diz "Figurinha: …" (sem o código)', nc.some((x) => /^Figurinha: /.test(x.snippet)), JSON.stringify(nc));
  const feed = (await api(P.pg, 'GET', `/api/posts?one=${pid}`)).d || {};
  const cs = ((feed.posts || [])[0] || {}).comments || [];
  if (!cs.length) console.log('resposta do post:', JSON.stringify(feed).slice(0, 300));
  const anC = cs.find((x) => x.text === '[fig:raiox]');
  check('anônimo continua anônimo (sem id nem nome)', anC && !anC.authorId && /anônimo/i.test(anC.author), JSON.stringify(anC && { a: anC.author, id: anC.authorId }));
  const ed = await api(L.pg, 'PATCH', `/api/comments/${an.d.id}`, { text: 'virou texto' });
  check('comentário com figurinha não vira texto (editar recusado)', ed.s === 400, String(ed.s));
  const tx = await cm(L, 'comentário normal', false);
  const ed2 = await api(L.pg, 'PATCH', `/api/comments/${tx.d.id}`, { text: '[fig:piso]' });
  check('texto não vira figurinha paga editando', ed2.s === 400, String(ed2.s));

  /* ---------- tela (iPhone 13) ---------- */
  const pg = L.pg;
  await pg.goto(B + '/?go=chat:' + cL); await pg.waitForSelector('#chin', { timeout: 20000 });
  check('chat: botão de figurinha no campo', await pg.locator('[data-action="chat-fig"]').count() === 1);
  await pg.click('[data-action="chat-fig"]'); await pg.waitForSelector('.figtray');
  const nTray = await pg.locator('.figtray [data-action="fig-pick"]:not([data-k^="an"]):not([data-k^="bi"]):not([data-k^="pl"]:not([data-k="plantao"]))').count(), nLock = await pg.locator('.figtray .sxradb.lock').count();
  check('bandeja: 30 figurinhas (fora as da temporada, as 4 do Plantão e as 6 do Bingo), 24 com cadeado para quem não tem plano', nTray === 30 && nLock === 24, `${nTray} / ${nLock}`);
  check('bandeja: texto para leitor de tela em cada figurinha', await pg.evaluate(() => [...document.querySelectorAll('.figtray [data-action="fig-pick"]')].every((b) => (b.getAttribute('aria-label') || '').length > 2)));
  const antes = await pg.locator('.bfig').count();
  await pg.click('.figtray [data-k="cafe"]');
  await pg.waitForFunction((n) => document.querySelectorAll('.bfig').length > n, antes, { timeout: 8000 }).catch(() => {});
  const bf = await pg.evaluate(() => { const b = [...document.querySelectorAll('.bfig.me')].pop(); return b ? { lab: b.getAttribute('aria-label'), bub: !!b.closest('.bub'), img: !!b.querySelector('img[src*="/fig/rad/cafe.svg"]') } : null; });
  check('chat: figurinha grande, sem balão, com texto alternativo', bf && bf.img && !bf.bub && /Figurinha: Café e contraste/.test(bf.lab), JSON.stringify(bf));
  check('bandeja fecha depois de escolher', await pg.locator('.figtray').count() === 0);
  await pg.click('[data-action="chat-fig"]'); await pg.waitForSelector('.figtray');
  await pg.click('.figtray [data-k="piso"]');
  await pg.waitForTimeout(800);
  check('cadeado: tocar abre a tela do plano', /Plano Básico/.test(await pg.evaluate(() => document.body.innerText)));
  const sm = await pg.evaluate(() => (document.querySelector('.chrow') ? 1 : 0));
  void sm;

  /* comentários na tela */
  await pg.goto(B + '/?go=post:' + pid); await pg.waitForTimeout(2500);
  const temCmt = await pg.locator('.ctext.cfig img').count();
  check('comentário com figurinha aparece como imagem (com texto alternativo)', temCmt >= 2 && await pg.evaluate(() => [...document.querySelectorAll('.ctext.cfig img')].every((i) => /^Figurinha: /.test(i.alt))), String(temCmt));
  check('comentário: botão de figurinha no campo', await pg.locator('[data-action="cmt-fig"]').count() >= 1);

  /* ---------- B2 (status) ---------- */
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  check('contagem: botão "Lembrar" (não "Pedir aviso")', /' Lembrar'/.test(app) && !/Pedir aviso/.test(app));
  check('deslizante: atalho "Termômetro do plantão" no editor', /data-action="sx-sld-termo">🌡️ Termômetro do plantão/.test(app) && /a === 'sx-sld-termo'/.test(app));
  check('caixinha: botão "Por mensagem" ao lado de Responder', /data-action="st-ask-msg"[^>]*>Por mensagem/.test(app) && /a === 'st-ask-msg'/.test(app));

  await br.close();
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
