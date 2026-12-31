/* Seu 2026 no UniRad (pedido de 21/12/2026, ideia 1 das prévias).
   1) /api/retro: números da própria pessoa em 2026 (raios recebidos e dados, posts, seguidores novos, comentários,
      conquistas), calculados na hora. Atividade anônima NUNCA entra. Só dados da própria pessoa.
   2) Raios dados usam o índice idx_likes_user (não lê a tabela de raios inteira).
   3) Início: convite entre as publicações, só para quem teve atividade; quem não teve não vê.
      O resultado fica guardado no aparelho 1 dia (abrir de novo não lê o banco outra vez).
   4) "Ver" abre o cartão 9:16 com "Publicar como status" e "Compartilhar"; fecha deslizando para baixo e com o voltar.
   5) "Publicar como status": editor de status com a MESMA foto do cartão e sem a opção de anônimo; publica com nome.
   6) Fechar o convite: não volta (nem depois de abrir o app de novo).
   Telas em 390 e 360 px, claro e escuro, com toque simulado. Contas e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/seu-2026.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'seu-2026'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const REG = 2 + (stamp % 20);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `s26${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const pid = (r) => r.d && (r.d.id || (r.d.post && r.d.post.id));
  const A = await conta('Celeste Moringa'), Bb = await conta('Bento Graviola'), C = await conta('Nadir Jambo');
  /* atividade inventada: A com nome e anônima */
  const a1 = pid(await api(A.pg, 'POST', '/api/posts', { text: 'Plantão tranquilo hoje, equipe afinada.', cat: 'geral', scope: 'regiao', anon: false }));
  const a2 = pid(await api(A.pg, 'POST', '/api/posts', { text: 'Dica: confiram o avental antes de cada exame.', cat: 'geral', scope: 'regiao', anon: false }));
  const a3 = pid(await api(A.pg, 'POST', '/api/posts', { text: 'Desabafo anônimo sobre a escala.', cat: 'geral', scope: 'regiao', anon: true }));
  const b1 = pid(await api(Bb.pg, 'POST', '/api/posts', { text: 'Alguém indica curso de tomografia?', cat: 'geral', scope: 'regiao', anon: false }));
  const b2 = pid(await api(Bb.pg, 'POST', '/api/posts', { text: 'Pergunta anônima sobre insalubridade.', cat: 'geral', scope: 'regiao', anon: true }));
  for (const p of [a1, a2, a3]) await api(Bb.pg, 'POST', `/api/posts/${p}/like`);
  for (const p of [b1, b2]) await api(A.pg, 'POST', `/api/posts/${p}/like`);
  await api(A.pg, 'POST', `/api/posts/${b1}/comments`, { text: 'Tem um ótimo, te mando no privado.', anon: false });
  await api(A.pg, 'POST', `/api/posts/${b1}/comments`, { text: 'Comentário anônimo.', anon: true });
  await api(Bb.pg, 'POST', `/api/users/${A.me.id}/follow`);

  const ra = await api(A.pg, 'GET', '/api/retro'), rc = await api(C.pg, 'GET', '/api/retro');
  const d = ra.d || {};
  check('/api/retro responde', ra.s === 200, String(ra.s));
  check('posts: só os 2 com nome (o anônimo não entra)', d.posts === 2, String(d.posts));
  check('raios recebidos: só nos posts com nome (2, o do anônimo não entra)', d.raiosRecebidos === 2, String(d.raiosRecebidos));
  check('raios dados: 2', d.raiosDados === 2, String(d.raiosDados));
  check('seguidores novos: 1', d.seguidores === 1, String(d.seguidores));
  check('comentários: só o com nome (1)', d.comentarios === 1, String(d.comentarios));
  check('conquistas: pelo menos 1 (primeira publicação)', d.conquistas >= 1, String(d.conquistas));
  check('teve atividade: ativo', d.ativo === true);
  check('só dados da própria pessoa (nome dela, nenhum id de outra pessoa)', d.nome === 'Celeste Moringa' && !JSON.stringify(d).includes(Bb.me.id) && !JSON.stringify(d).includes('Bento'), JSON.stringify(d));
  check('quem não teve atividade: ativo = falso e tudo zero', rc.d && rc.d.ativo === false && !rc.d.posts && !rc.d.raiosDados, JSON.stringify(rc.d));
  const plano = sql(`EXPLAIN QUERY PLAN SELECT COUNT(*) AS n FROM likes l JOIN posts p ON p.id = l.post_id WHERE l.user_id = 'x' AND l.reaction = 'raio' AND p.user_id != 'x' AND p.created_at >= 1 AND p.created_at < 2`);
  check('raios dados usam o índice idx_likes_user', /USING INDEX idx_likes_user/.test(plano));

  let pubOk = false;
  for (const [W, H] of [[390, 844], [360, 780]]) for (const tema of ['claro', 'escuro']) {
    const t = `${W} ${tema}`;
    const tela = async (X) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } });
      await c.addCookies(await X.c.cookies());
      await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_mconv_x', String(Date.now())); } catch {} }, tema);
      const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
      const reqs = []; pg.on('request', (r) => { if (r.url().includes('/api/retro')) reqs.push(r.url()); });
      const cdp = await c.newCDPSession(pg);
      const tap = async (sel) => { const e = await pg.$(sel); if (!e) throw new Error('não achei ' + sel); await e.evaluate((x) => { const r = x.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 70) x.scrollIntoView({ block: 'center' }); }); await sleep(250); const b = await e.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(500); };
      const arrasta = async (de, para) => { const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 })) }); await tq('touchStart', [de]); for (let i = 1; i <= 12; i++) { await tq('touchMove', [[de[0], de[1] + (para[1] - de[1]) * i / 12]]); await sleep(16); } await tq('touchEnd', []); await sleep(600); };
      const abre = async () => { await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main.feed'), null, { timeout: 20000 }); await sleep(1200); };
      return { c, pg, err, reqs, tap, arrasta, abre };
    };
    /* quem não teve atividade: sem convite */
    { const V = await tela(C); await V.abre(); await sleep(800); check(`${t}: sem atividade em 2026: sem convite`, !(await V.pg.$('.retroinv'))); await V.c.close(); }
    const V = await tela(A); await V.abre();
    await V.pg.waitForSelector('.retroinv', { timeout: 6000 }).catch(() => {});
    const inv = await V.pg.evaluate(() => { const r = document.querySelector('.retroinv'); if (!r) return null; const p1 = document.querySelector('main.feed article.post'); const W = document.documentElement.clientWidth, b = r.getBoundingClientRect(); return { tx: r.textContent.replace(/\s+/g, ' ').trim(), depoisAtalhos: !!(p1 && (p1.compareDocumentPosition(r) & 4)), cabe: b.left >= 0 && b.right <= W + 0.5 && r.scrollWidth <= r.clientWidth + 1, ver: !!r.querySelector('[data-action="retro-open"]'), x: !!r.querySelector('[data-action="retro-x"][aria-label]') }; });
    check(`${t}: convite "Seu 2026 no UniRad" entre as publicações`, !!inv && /Seu 2026 no UniRad/.test(inv.tx) && inv.depoisAtalhos && inv.ver && inv.x, JSON.stringify(inv));
    check(`${t}: convite cabe na largura`, !!inv && inv.cabe);
    if (CAP && W === 390) { fs.mkdirSync(DIR, { recursive: true }); await V.pg.evaluate(() => { const r = document.querySelector('.retroinv'); if (r) window.scrollTo(0, Math.max(0, r.getBoundingClientRect().top + scrollY - 260)); }); await sleep(300); await V.pg.screenshot({ path: path.join(DIR, `depois-convite-${W}-${tema}.png`) }); }
    /* guardado 1 dia: abrir o app de novo não lê o banco */
    const antes = V.reqs.length; await V.abre(); await V.pg.waitForSelector('.retroinv', { timeout: 4000 }).catch(() => {});
    check(`${t}: guardado no aparelho: abrir de novo não pede os números outra vez`, V.reqs.length === antes && antes <= 1 && !!(await V.pg.$('.retroinv')), `${antes} → ${V.reqs.length}`);
    /* Ver: cartão 9:16 */
    await V.tap('.retroinv [data-action="retro-open"]');
    await V.pg.waitForSelector('#gsheet img.retroimg', { timeout: 8000 }).catch(() => {});
    const cart = await V.pg.evaluate(() => { const s = document.getElementById('gsheet'); if (!s) return null; const im = s.querySelector('img.retroimg'); return { tit: (s.querySelector('h3') || {}).textContent, alt: im ? im.alt : '', r: im ? im.naturalWidth / im.naturalHeight : 0, pub: !!s.querySelector('[data-action="so-status"]'), sh: !!s.querySelector('[data-action="retro-share"]'), grab: !!s.querySelector('.grab'), tx: s.textContent }; });
    check(`${t}: "Ver" abre o cartão 9:16 com os números`, !!cart && cart.tit === 'Seu 2026 no UniRad' && Math.abs(cart.r - 9 / 16) < 0.01 && /2 raios recebidos/.test(cart.alt) && /1 comentários/.test(cart.alt), JSON.stringify(cart && { t: cart.tit, r: cart.r, alt: cart.alt }));
    check(`${t}: botões "Publicar como status" e "Compartilhar"`, !!cart && cart.pub && cart.sh && /Publicar como status/.test(cart.tx) && /Compartilhar/.test(cart.tx));
    check(`${t}: "Nada anônimo" escrito no cartão`, !!cart && /Nada anônimo/.test(cart.tx));
    if (CAP && W === 390) { await sleep(300); await V.pg.screenshot({ path: path.join(DIR, `depois-cartao-${W}-${tema}.png`) }); }
    /* fechar: voltar (um passo) e deslizar para baixo */
    await V.pg.goBack(); await sleep(700);
    check(`${t}: botão voltar fecha o cartão e fica no Início`, !(await V.pg.$('#gsheet')) && !!(await V.pg.$('main.feed .retroinv')));
    await V.tap('.retroinv [data-action="retro-open"]'); await V.pg.waitForSelector('#grab', { timeout: 6000 }).catch(() => {});
    const g = await V.pg.$eval('#grab', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }).catch(() => null);
    if (g) await V.arrasta(g, [g[0], g[1] + 420]);
    check(`${t}: deslizar para baixo fecha o cartão`, !(await V.pg.$('#gsheet')));
    /* publicar como status: só uma vez (390 claro) */
    if (!pubOk) {
      pubOk = true;
      await V.tap('.retroinv [data-action="retro-open"]'); await V.pg.waitForSelector('[data-action="so-status"]', { timeout: 8000 }).catch(() => {});
      await V.tap('[data-action="so-status"]'); await V.pg.waitForSelector('[data-action="stedit-send"]', { timeout: 10000 }).catch(() => {});
      const ed = await V.pg.evaluate(() => ({ img: [...document.querySelectorAll("img")].some((i) => /\/api\/img\/.+_1080x1920/.test(i.src)), anon: !!document.querySelector('[data-action="stedit-anon"]'), send: !!document.querySelector('[data-action="stedit-send"]') }));
      check('Publicar como status: abre o editor de status com a foto do cartão e SEM a opção anônimo', ed.send && ed.img && !ed.anon, JSON.stringify(ed));
      if (ed.send) { await V.tap('[data-action="stedit-send"]'); await sleep(2500); }
      const st = sql(`SELECT anon AS n, image FROM stories WHERE user_id = '${A.me.id}' ORDER BY created_at DESC LIMIT 1`);
      check('status publicado com nome (não anônimo) e com a imagem', /"n": 0/.test(st) && /"image": "[^"]+"/.test(st), st.replace(/\s+/g, ' ').slice(0, 200));
      await V.abre(); await V.pg.waitForSelector('.retroinv', { timeout: 4000 }).catch(() => {});
    }
    /* fechar o convite: não volta */
    if (W === 360 && tema === 'escuro') {
      await V.tap('.retroinv [data-action="retro-x"]'); await sleep(400);
      const some = !(await V.pg.$('.retroinv')); await V.abre(); await sleep(800);
      check(`${t}: fechar o convite: some e não volta ao abrir de novo`, some && !(await V.pg.$('.retroinv')));
    }
    check(`${t}: sem erros na página`, V.err.length === 0, V.err.join(' | '));
    await V.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
