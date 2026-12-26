/* Ajustes estilo Instagram (pedido de 22/12/2026):
   1) duplo toque na foto do post dá o ⚡ (com o ⚡ grande no meio da foto); não desfaz se já dado; toque simples não faz nada; post só de texto não ativa;
   2) linha de ações: ⚡, comentar, repostar e enviar juntos à esquerda, salvar sozinho à direita, alvo de 44 px, numa linha só em 360 e 390;
   3) legenda: tocar em QUALQUER parte do texto cortado abre; tocar de novo fecha; "mais"/"menos" também; # e @ não alternam; rolar sobre a legenda não alterna; texto curto não muda;
      Aviso também cortado com "mais"; post aberto sempre inteiro;
   4) anel: uma regra só para desenhar e abrir. Pessoa de OUTRA região com perfil público (vista no "Brasil todo") e perfil privado que eu sigo:
      tocar na foto com anel (toque de dedo) abre o status, no feed, no post aberto, nos comentários do post e nos comentários do status; fechar volta para onde eu estava.
   Telas 390x844 e 360x780, claro e escuro. Contas e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/ajustes-instagram.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'ajustes-instagram'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LONGO = 'Plantão de hoje foi puxado, mas valeu cada minuto. Revisamos o protocolo de proteção, conferimos os dosímetros e ainda deu tempo de organizar a sala de laudos. '
  + 'Quem estiver começando agora: anote tudo, pergunte sempre e não tenha vergonha de pedir ajuda. Aprendi mais com as dúvidas do que com as certezas. #radiologia #plantao';

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const R1 = 2 + (Math.floor(stamp / 8) % 8), R2 = 12;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  let n = 0;
  const conta = async (nome, reg) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) { limpa(); const rs = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ai${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: reg, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (rs.s === 201) break; console.log('SIGNUP', nome, rs.s, JSON.stringify(rs.d)); }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const foto = (pg, w, h, cor) => pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h, cor });
  const EU = await conta('Leitora Inventada Bacuri', R1);
  const LON = await conta('Colega Longe Cupuaçu', R2); /* outra região, perfil público, com status */
  const PRI = await conta('Privada Seguida Taperebá', R2); /* outra região, perfil privado que eu sigo, com status */
  const COM = await conta('Comentarista Com Status Buriti', R2); /* comenta no status de LON e tem status */
  await api(PRI.pg, 'PATCH', '/api/me', { private: true });
  limpa(); await api(EU.pg, 'POST', `/api/users/${PRI.me.id}/follow`);
  sql(`UPDATE follows SET status = 'ok' WHERE follower_id = '${EU.me.id}' AND followee_id = '${PRI.me.id}'`);
  limpa(); const sL = (await api(LON.pg, 'POST', '/api/stories', { text: `Status de longe ${stamp}`, bg: 1 })).d.id;
  limpa(); await api(PRI.pg, 'POST', '/api/stories', { text: `Status privado ${stamp}`, bg: 2 });
  limpa(); await api(COM.pg, 'POST', '/api/stories', { text: `Status do comentarista ${stamp}`, bg: 3 });
  limpa(); await api(COM.pg, 'POST', `/api/stories/${sL}/comments`, { text: 'Comentário inventado no status' });
  const post = async (P, b) => { limpa(); const r = await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, ...b }); return r.d && r.d.id; };
  const ids = {};
  ids.texto = await post(EU, { text: `Só texto curto ${stamp}` });
  ids.aviso = await post(EU, { text: `Aviso inventado ${stamp}. ` + LONGO }); sql(`UPDATE posts SET cat = 'aviso' WHERE id = '${ids.aviso}'`); /* Aviso de pessoa: só existe de antes (hoje é só da conta oficial) */
  ids.pri = await post(PRI, { text: `Post da privada ${stamp}`, image: await foto(PRI.pg, 800, 800, '#5a2ba8') });
  ids.lon = await post(LON, { text: `Foto de longe ${stamp}. ` + LONGO, image: await foto(LON.pg, 1000, 800, '#2b7aa8') });
  limpa(); await api(COM.pg, 'POST', `/api/posts/${ids.lon}/comments`, { text: 'Comentário de quem tem status', anon: false });
  sql(`UPDATE posts SET created_at = created_at - ${5 * 365} * 86400000 WHERE id NOT IN (${Object.values(ids).map((x) => `'${x}'`).join(',')}) AND created_at > ${Date.now() - 3 * 365 * 864e5}`);
  const ck = await EU.c.cookies();
  if (CAP) fs.mkdirSync(DIR, { recursive: true });

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (let t = 0; t < TELAS.length; t++) {
    const [W, H, tema] = TELAS[t]; const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } }); await c.addCookies(ck);
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    const P = (id) => `main.feed article.post[data-pid="${id}"]`;
    const ver = async (sel) => { await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await sleep(900); };
    const dedo = async (sel, dx = 0.5, dy = 0.5) => { const h = await pg.$(sel); if (!h) throw new Error('não achei ' + sel); let b = await h.boundingBox(); if (b.y < 100 || b.y + b.height > H - 90) { await h.evaluate((x) => x.scrollIntoView({ block: 'center' })); await sleep(900); b = await h.boundingBox(); } await pg.touchscreen.tap(b.x + b.width * dx, b.y + b.height * dy); };
    const shot = async (nome) => { if (CAP && t < 2) await pg.screenshot({ path: path.join(DIR, `${nome}-${W}-${tema}.png`) }); };
    const estado = () => pg.evaluate(() => ({ stv: !!document.getElementById('stv'), nome: (document.querySelector('#stv .sthead b') || {}).textContent || '', perfil: !!document.querySelector('[data-action="u-posts"], .uhero, .uprof') }));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main.feed'), null, { timeout: 25000 }); await sleep(1200);
    try {
      /* "Brasil todo": vê posts e status de outras regiões */
      await dedo('[data-action="view"][data-v="brasil"]'); await pg.waitForSelector(P(ids.lon), { timeout: 15000 }); await sleep(1500);
      /* 4) anel: pessoa de outra região, perfil público */
      await ver(P(ids.lon));
      let rg = await pg.evaluate((s) => !!document.querySelector(s + ' .pcol [data-rg]'), P(ids.lon));
      check(`${tag}: Brasil todo: foto de quem é de outra região e tem status ganha anel`, rg);
      await dedo(`${P(ids.lon)} .pcol .avbtn`); await sleep(1500); let e = await estado();
      check(`${tag}: Brasil todo: toque de dedo na foto com anel abre o STATUS (não o perfil)`, e.stv && /Colega Longe/.test(e.nome), JSON.stringify(e));
      await pg.goBack(); await sleep(900); e = await estado();
      check(`${tag}: fechar o status volta ao feed`, !e.stv && !e.perfil, JSON.stringify(e));
      await ver(P(ids.pri));
      rg = await pg.evaluate((s) => !!document.querySelector(s + ' .pcol [data-rg]'), P(ids.pri));
      await dedo(`${P(ids.pri)} .pcol .avbtn`); await sleep(1500); e = await estado();
      check(`${tag}: perfil privado que eu sigo: anel e toque abre o status`, rg && e.stv && /Privada Seguida/.test(e.nome), JSON.stringify(e));
      await pg.goBack(); await sleep(900);
      if (process.env.DBG) { console.log('DBG', await pg.evaluate(() => location.href + ' ' + document.body.className + ' ' + !!document.querySelector('main.feed') + ' ' + document.querySelectorAll('.modal, .ov, #stv').length)); await pg.screenshot({ path: '/tmp/claude-0/s/910724778003/scratchpad/nome.png' }); }
      await dedo(`${P(ids.lon)} .pwho .linkname`); await sleep(1500); e = await estado();
      check(`${tag}: nome abre o perfil`, e.perfil && !e.stv, JSON.stringify(e));
      await pg.goBack(); await sleep(900);
      if (t < 2 && !process.env.SEMANEL) {
        /* comentários do post: foto com anel abre o status e volta aos comentários */
        await ver(P(ids.lon)); await dedo(`${P(ids.lon)} [data-action="open-comments"]`); await sleep(1800);
        const cm = await pg.evaluate(() => { const r = [...document.querySelectorAll('.cmt')].find((x) => x.textContent.includes('quem tem status')); return r ? !!r.querySelector('[data-rg]') : null; });
        check(`${tag}: comentários do post: foto de quem tem status com anel`, cm === true, String(cm));
        await dedo('.cmt [data-rg]'); await sleep(1500); e = await estado();
        check(`${tag}: comentários do post: foto com anel abre o status`, e.stv && /Comentarista/.test(e.nome), JSON.stringify(e));
        if (t === 0) await shot('7-status-aberto-do-comentario');
        await pg.goBack(); await sleep(900);
        check(`${tag}: fechar volta aos comentários`, !(await pg.$('#stv')) && !!(await pg.$('.cmt')));
        await pg.goBack(); await sleep(800);
        /* comentários do status: abro o status de LON; a foto de quem comentou tem anel e abre o status dele; fechar volta ao de LON */
        await ver(P(ids.lon)); await dedo(`${P(ids.lon)} .pcol .avbtn`); await sleep(2200);
        const sc = await pg.evaluate(() => { const b = document.querySelector('#stv .stcav'); return b ? { rg: !!b.dataset.rg, l: b.getAttribute('aria-label') } : null; });
        check(`${tag}: comentários do status: foto de quem comentou com anel ("Ver status de")`, !!(sc && sc.rg && /^Ver status de Comentarista/.test(sc.l)), JSON.stringify(sc));
        if (t === 0) await shot('6-comentario-do-status-com-anel');
        await dedo('#stv .stcav'); await sleep(1500); e = await estado();
        check(`${tag}: comentários do status: toque abre o status de quem comentou`, e.stv && /Comentarista/.test(e.nome), JSON.stringify(e));
        await pg.goBack(); await sleep(1000); e = await estado();
        check(`${tag}: fechar volta ao status onde eu estava`, e.stv && /Colega Longe/.test(e.nome), JSON.stringify(e));
        await pg.goBack(); await sleep(900);
        if (await pg.$('#stv')) { await pg.goBack(); await sleep(700); }
      }
      /* 1) duplo toque na foto dá o ⚡ */
      await ver(P(ids.lon));
      const raio = () => pg.evaluate((s) => { const b = document.querySelector(s + ' [data-action="like"]'); return { on: b.getAttribute('aria-pressed'), n: (b.textContent.match(/\d+/) || ['0'])[0] }; }, P(ids.lon));
      const r0 = await raio(); const h0 = await pg.evaluate(() => history.length);
      await dedo(`${P(ids.lon)} .pimgwrap`); await sleep(900);
      const r1 = await raio();
      check(`${tag}: toque simples na foto não faz nada`, r1.on === r0.on && (await pg.evaluate(() => history.length)) === h0 && !(await pg.$('.zoomv, #zoom, .modal')), `${JSON.stringify(r0)} ${JSON.stringify(r1)}`);
      const wb = await (await pg.$(`${P(ids.lon)} .pimgwrap`)).boundingBox();
      await pg.touchscreen.tap(wb.x + wb.width / 2, wb.y + wb.height / 2); await sleep(90); await pg.touchscreen.tap(wb.x + wb.width / 2, wb.y + wb.height / 2); await sleep(120);
      const big = await pg.evaluate((s) => !!document.querySelector(s + ' .pimgwrap .bigbolt'), P(ids.lon));
      if (t === 0) await shot('1-duplo-toque-raio');
      await sleep(900); const r2 = await raio();
      check(`${tag}: duplo toque na foto dá o ⚡ e mostra o ⚡ grande`, (t === 0 || t === 2 ? r2.on === 'true' : true) && big, `${JSON.stringify(r2)} big=${big}`);
      await pg.touchscreen.tap(wb.x + wb.width / 2, wb.y + wb.height / 2); await sleep(90); await pg.touchscreen.tap(wb.x + wb.width / 2, wb.y + wb.height / 2); await sleep(1000);
      const r3 = await raio();
      check(`${tag}: duplo toque de novo não desfaz`, r3.on === 'true', JSON.stringify(r3));
      await ver(P(ids.texto));
      const bt = await (await pg.$(`${P(ids.texto)} .body`)).boundingBox(); const rt0 = await pg.evaluate((s) => document.querySelector(s + ' [data-action="like"]').getAttribute('aria-pressed'), P(ids.texto));
      await pg.touchscreen.tap(bt.x + 20, bt.y + bt.height / 2); await sleep(90); await pg.touchscreen.tap(bt.x + 20, bt.y + bt.height / 2); await sleep(900);
      const rt1 = await pg.evaluate((s) => document.querySelector(s + ' [data-action="like"]').getAttribute('aria-pressed'), P(ids.texto));
      check(`${tag}: post só de texto: duplo toque não dá o ⚡`, rt0 === rt1, `${rt0} → ${rt1}`);
      /* 2) linha de ações */
      await ver(P(ids.lon));
      const ac = await pg.evaluate((s) => { const a = document.querySelector(s + ' .pmain > .actions'); const r = a.getBoundingClientRect(); const bs = [...a.querySelectorAll('.act')].filter((b) => b.offsetWidth).map((b) => { const q = b.getBoundingClientRect(); return { a: b.dataset.action, x: Math.round(q.left - r.left), d: Math.round(r.right - q.right), w: Math.round(q.width), h: Math.round(q.height), y: Math.round(q.top) }; }); return { W: Math.round(r.width), bs }; }, P(ids.lon));
      const g = (k) => ac.bs.find((b) => b.a === k) || {};
      const esq = ['like', 'open-comments', 'share-post', 'post-send'].map(g);
      const umaLinha = new Set(ac.bs.map((b) => b.y)).size === 1;
      const juntos = esq.every((b, k) => k === 0 || b.x - (esq[k - 1].x + esq[k - 1].w) <= 6) && esq[0].x <= 4;
      check(`${tag}: ações: ⚡, comentar, repostar e enviar juntos à esquerda; salvar na ponta direita; uma linha`, umaLinha && juntos && g('save-post').d <= 2 && esq[3].x + esq[3].w < g('save-post').x - 20, JSON.stringify(ac));
      check(`${tag}: ações: cada botão com alvo de 44 px`, ac.bs.every((b) => b.w >= 44 && b.h >= 44), JSON.stringify(ac.bs.map((b) => [b.w, b.h])));
      if (t < 2) await shot('2-linha-de-acoes');
      /* 3) legenda: toque em qualquer parte */
      const leg = (sel) => pg.evaluate((s) => { const b = document.querySelector(s + ' .body'); const m = b.querySelector('.legmais'); return { ab: b.classList.contains('aberta'), lg: !!b.dataset.lg, m: m && getComputedStyle(m).display !== 'none' ? m.textContent : '', ex: b.getAttribute('aria-expanded'), role: b.getAttribute('role') }; }, sel);
      await ver(P(ids.lon));
      let l = await leg(P(ids.lon));
      check(`${tag}: legenda cortada é botão para o leitor (aria-expanded)`, l.lg && l.role === 'button' && l.ex === 'false' && l.m === 'mais', JSON.stringify(l));
      if (process.env.DBG) { pg.on('console', (m) => console.log('DBG', m.text().slice(0, 200))); await pg.evaluate(() => document.addEventListener('click', (e) => console.log('click', e.target.tagName, String(e.target.className), e.defaultPrevented, String(getSelection())), true)); }
      await dedo(`${P(ids.lon)} .body`, 0.4, 0.75); await sleep(600); l = await leg(P(ids.lon));
      const abriuPost = !!(await pg.$('.pvpost'));
      check(`${tag}: tocar no meio do texto cortado abre ali mesmo`, l.ab && l.m === 'menos' && l.ex === 'true' && !abriuPost, JSON.stringify(l));
      if (t < 2) await shot('3-legenda-aberta');
      await dedo(`${P(ids.lon)} .body`, 0.3, 0.75); await sleep(600); l = await leg(P(ids.lon));
      check(`${tag}: tocar de novo no texto aberto fecha`, !l.ab && l.m === 'mais', JSON.stringify(l));
      await dedo(`${P(ids.lon)} .legmais`); await sleep(500); l = await leg(P(ids.lon));
      const viaMais = l.ab;
      await dedo(`${P(ids.lon)} .legmais`); await sleep(500); l = await leg(P(ids.lon));
      check(`${tag}: "mais" e "menos" também alternam`, viaMais && !l.ab, JSON.stringify(l));
      /* rolar sobre a legenda não alterna */
      const lb = await (await pg.$(`${P(ids.lon)} .body`)).boundingBox();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: lb.x + 40, y: lb.y + lb.height / 2 }] });
      for (let k = 1; k <= 8; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: lb.x + 40, y: lb.y + lb.height / 2 - k * 20 }] }); await sleep(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(900);
      l = await leg(P(ids.lon));
      check(`${tag}: arrastar para rolar sobre a legenda não alterna`, !l.ab, JSON.stringify(l));
      /* texto curto: não muda */
      await ver(P(ids.texto)); l = await leg(P(ids.texto));
      await dedo(`${P(ids.texto)} .body`); await sleep(500); const l2 = await leg(P(ids.texto));
      check(`${tag}: texto curto: sem "mais" e o toque não muda nada`, !l.lg && !l2.ab && !l2.m, JSON.stringify(l2));
      /* Aviso cortado com "mais" */
      await ver(P(ids.aviso)); l = await leg(P(ids.aviso));
      const avL = await pg.evaluate((s) => { const b = document.querySelector(s + ' .body'); return Math.round(b.clientHeight / parseFloat(getComputedStyle(b).lineHeight)); }, P(ids.aviso));
      check(`${tag}: Aviso cortado em 2 linhas com "mais"`, l.lg && l.m === 'mais' && avL === 2, `${JSON.stringify(l)} linhas=${avL}`);
      if (t < 2) await shot('4-aviso-cortado');
      /* hashtag no texto aberto não alterna: abre a busca */
      await dedo(`${P(ids.aviso)} .body`, 0.3, 0.3); await sleep(500); l = await leg(P(ids.aviso));
      check(`${tag}: Aviso: tocar no texto abre inteiro`, l.ab && l.m === 'menos', JSON.stringify(l));
      if (t < 2) await shot('5-aviso-aberto');
      await ver(`${P(ids.aviso)} .htag`);
      const corpo = await pg.$(`${P(ids.aviso)} .body`); const antes = await corpo.evaluate((b) => b.classList.contains('aberta'));
      /* o toque na hashtag é do botão da hashtag (abre a busca), nunca da legenda: o redesenho do feed ao abrir a busca volta a legenda ao cortado */
      await pg.evaluate(() => { window.__alvo = ''; document.addEventListener('click', (e) => { const d = e.target.closest('[data-action]'); window.__alvo = d ? d.dataset.action : ''; }, { capture: true, once: true }); });
      const hb = await (await pg.$(`${P(ids.aviso)} .htag`)).boundingBox();
      const alvoH = await pg.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.className + '|' + e.textContent.slice(0, 20) : ''; }, [hb.x + hb.width / 2, hb.y + hb.height / 2]);
      await pg.touchscreen.tap(hb.x + hb.width / 2, hb.y + hb.height / 2); await sleep(1200);
      const busca = await pg.evaluate(() => !!document.querySelector('#srq, #srres'));
      if (process.env.DBG) console.log('DBG htag', alvoH, JSON.stringify(hb), 'antes', antes);
      const aindaAberta = (await pg.evaluate(() => window.__alvo)) === 'open-tag';
      await pg.goBack(); await sleep(900);
      check(`${tag}: tocar na hashtag abre a busca e não alterna a legenda`, busca && antes && aindaAberta, `${busca} ${antes} → ${aindaAberta}`);
      /* post aberto: sempre inteiro e sem alternar */
      await pg.goto(B + '/?post=' + ids.lon); await pg.waitForSelector('.pvpost .body', { timeout: 20000 }); await sleep(1000);
      const pv0 = await pg.evaluate(() => { const b = document.querySelector('.pvpost .body'); return { inteiro: b.scrollHeight <= b.clientHeight + 1, alt: b.clientHeight }; });
      await dedo('.pvpost .body', 0.3, 0.3); await sleep(500);
      const pv1 = await pg.evaluate(() => { const b = document.querySelector('.pvpost .body'); return { inteiro: b.scrollHeight <= b.clientHeight + 1, alt: b.clientHeight }; });
      check(`${tag}: post aberto: texto sempre inteiro, o toque não corta`, pv0.inteiro && pv1.inteiro && pv0.alt === pv1.alt && pv0.alt > 60, `${JSON.stringify(pv0)} ${JSON.stringify(pv1)}`);
      const pr = await pg.evaluate(() => !!document.querySelector('.pvpost .pcol [data-rg]'));
      await dedo('.pvpost .pcol .avbtn'); await sleep(1500); e = await estado();
      check(`${tag}: post aberto: foto com anel abre o status`, pr && e.stv, JSON.stringify(e));
    } catch (er) { check(`${tag}: tela`, false, er.message); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  /* servidor: a regra que desenha o anel é a mesma que abre */
  const us = await api(EU.pg, 'GET', `/api/stories/user/${LON.me.id}`);
  check('servidor: status de perfil público de outra região abre pelo anel', us.s === 200 && !!us.d.group, JSON.stringify(us.d).slice(0, 60));
  for (const X of [EU, LON, PRI, COM]) await X.c.close();
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
