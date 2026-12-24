/* Posts com imagem: a FOTO vem em cima e o TEXTO embaixo dela, como no Instagram (pedido de 08/12/2026).
   - No topo do post continuam: foto do autor, nome, selo, hora e a etiqueta (Novidade, Notícia...).
   - Vale para post comum, post oficial e post programado; no feed, no Perfil (Suas publicações), no post aberto a partir
     do perfil de outra conta e na página do post (/s/ID), tema claro e escuro.
   - Post sem imagem continua igual (só o texto). Curtir, comentar, salvar e o menu ⋮ não mudam.
   - Um espacinho de 6 px acima da foto (para não encostar no nome/etiqueta).
   Antes: falha (o texto vinha antes da foto). Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/imagem-antes-texto.cjs
   Com FOTOS=pasta, salva capturas de cada tela nessa pasta. */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FOTOS = process.env.FOTOS || '';
const dia = (d) => { const x = new Date(Date.now() + d * 864e5 - 3 * 36e5); return x.toISOString().slice(0, 10); };
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, tema) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); }, tema);
    const pg = await c.newPage(); pg.setDefaultTimeout(8000); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `ia${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const foto = (pg, w, h) => pg.evaluate(async ({ w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#2a6cf0'; x.fillRect(0, 0, w, h); const bl = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: bl }); return (await r.json()).key; }, { w, h });
  /* ordem dentro do cartão: cabeçalho → etiqueta → foto → texto → barra de ações */
  const ordem = (pg, sel) => pg.evaluate((sel) => {
    const a = document.querySelector(sel); if (!a) return { achou: false };
    const q = (s) => a.querySelector(s); const antes = (x, y) => !!(x && y && (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING));
    const w = q('.pwho'), chip = q('.chip'), im = q('.pimgwrap'), body = q('p.body'), act = q('.pacts, .actions, [data-action="like"]');
    const mt = im ? getComputedStyle(im).marginTop : '';
    return { achou: true, temFoto: !!im, temTexto: !!body, nomeAntesFoto: im ? antes(w, im) : null, chipAntesFoto: chip && im ? antes(chip, im) : null, fotoAntesTexto: antes(im, body), textoAntesAcoes: antes(body, act), visivel: im ? im.getBoundingClientRect().width > 0 : null, mt };
  }, sel);
  const shot = async (pg, sel, nome) => { if (!FOTOS) return; await pg.evaluate((s) => { const a = document.querySelector(s); if (a) { a.scrollIntoView({ block: 'start' }); window.scrollBy(0, -130); } }, sel); await sleep(700); await pg.screenshot({ path: path.join(FOTOS, nome + '.png') }); };
  const confere = (onde, o, chip = false) => {
    check(`${onde}: foto em cima, texto embaixo`, o.achou && o.temFoto && o.temTexto && o.fotoAntesTexto === true, JSON.stringify(o));
    check(`${onde}: nome${chip ? ' e etiqueta' : ''} no topo, acima da foto; ações depois do texto`, o.nomeAntesFoto === true && (chip ? o.chipAntesFoto === true : o.chipAntesFoto !== false) && o.textoAntesAcoes === true, JSON.stringify(o));
    check(`${onde}: espacinho de 6 px acima da foto`, o.mt === '6px', o.mt);
  };

  /* ---------- dados: post comum com foto, post sem foto, Novidade oficial com foto, post programado com foto ---------- */
  sql(`DELETE FROM config WHERE k LIKE 'agd:%'`);
  const A = await conta('Autora Foto', 'claro'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${A.me.id}'`);
  const k1 = await foto(A.pg, 1200, 1500), k2 = await foto(A.pg, 1600, 1000);
  const pTxt = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post sem imagem ${tag}: alguém sabe do curso de mamografia?` })).d.id;
  const pImg = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, image: k1, text: `Plantão de hoje ${tag} na tomografia.` })).d.id;
  const pOfc = (await api(A.pg, 'POST', '/api/posts', { cat: 'novidade', scope: 'brasil', anon: false, official: true, image: k2, text: `Novidade ${tag}: agora dá para mandar foto nas conversas.` })).d.id;
  /* post programado: pelo painel (Agenda) com modelo de imagem, depois "Publicar agora" */
  let pAgd = null;
  await A.pg.goto(B + '/'); await sleep(3500);
  await A.pg.evaluate(() => { const b = document.querySelector('[data-action="open-admin"]'); if (b) b.click(); }); await sleep(1500);
  const tab = A.pg.locator('[data-action="adm-tab"][data-v="agd"]');
  if (await tab.count()) {
    await tab.tap(); await sleep(1200);
    await A.pg.fill('#admcsv', ['data,horario,tipo,titulo,texto,opcoes,fonte', `${dia(5)},09:00,dica,Proteção|em 3 passos,Programado ${tag} com imagem,,Manual`].join('\n'));
    await A.pg.locator('[data-action="adm-agd-check"]').tap();
    await A.pg.waitForFunction(() => document.querySelectorAll('.agdprev img[src^="blob:"]').length >= 1, null, { timeout: 20000 }).catch(() => {});
    await A.pg.locator('[data-action="adm-agd-save"]').tap();
    await A.pg.waitForFunction(() => !document.querySelector('[data-action="adm-agd-save"]') && document.querySelectorAll('.agdit').length >= 1, null, { timeout: 30000 }).catch(() => {});
    const it = ((await api(A.pg, 'GET', '/api/admin/agenda')).d.itens || []).find((x) => (x.texto || '').includes(tag));
    if (it) { const r = await api(A.pg, 'POST', `/api/admin/agenda/${it.id}/publicar`); pAgd = (r.d && (r.d.postId || (r.d.item && r.d.item.postId))) || (((await api(A.pg, 'GET', '/api/admin/agenda')).d.itens || []).find((x) => x.id === it.id) || {}).postId || null; }
  }
  check('post programado com imagem publicado (para conferir)', !!pAgd, String(pAgd));
  sql(`UPDATE users SET is_admin = 0 WHERE id = '${A.me.id}'`); await A.c.close();
  const card = (root, id) => `${root} article.post[data-pid="${id}"]`;

  for (const tema of ['claro', 'escuro']) {
    const V = await conta(tema === 'claro' ? 'Leitora Clara' : 'Leitor Escuro', tema); const pg = V.pg;
    /* feed (Brasil todo) */
    await pg.goto(B + '/'); await sleep(3500);
    await pg.locator('[data-action="view"][data-v="brasil"]').first().tap(); await sleep(3000);
    confere(`feed ${tema}, post comum`, await ordem(pg, card('main.feed', pImg))); await shot(pg, card('main.feed', pImg), `${tema}-feed-comum`);
    confere(`feed ${tema}, Novidade oficial`, await ordem(pg, card('main.feed', pOfc)), true); await shot(pg, card('main.feed', pOfc), `${tema}-feed-oficial`);
    if (pAgd) { confere(`feed ${tema}, post programado`, await ordem(pg, card('main.feed', pAgd))); await shot(pg, card('main.feed', pAgd), `${tema}-feed-programado`); }
    const s = await ordem(pg, card('main.feed', pTxt));
    check(`feed ${tema}: post sem imagem continua só com o texto`, s.achou && !s.temFoto && s.temTexto && s.textoAntesAcoes === true, JSON.stringify(s)); await shot(pg, card('main.feed', pTxt), `${tema}-feed-sem-imagem`);
    /* "Perfil" (aba de baixo, à direita): "Suas publicações" usa o mesmo cartão do feed */
    const kv = await foto(pg, 1200, 1500);
    const pMeu = (await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, image: kv, text: `Meu post com foto ${tag} ${tema}.` })).d.id;
    const pMeuTxt = (await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Meu post sem foto ${tag} ${tema}.` })).d.id;
    await pg.evaluate(() => scrollTo(0, 0)); await pg.locator('[data-action="tab"][data-t="perfil"]').tap(); await sleep(3500);
    /* no celular o perfil é uma grade (perfil-grade): tocar na miniatura abre "Publicações" com o cartão do feed */
    await pg.locator(`.myposts .g3i[data-id="${pMeuTxt}"]`).tap(); await sleep(1800);
    const sm = '.g3posts article.post[data-pid="%"]';
    confere(`perfil ${tema} (Suas publicações), post com foto`, await ordem(pg, sm.replace('%', pMeu))); await shot(pg, sm.replace('%', pMeu), `${tema}-perfil-meu`);
    const sp = await ordem(pg, sm.replace('%', pMeuTxt));
    check(`perfil ${tema}: post sem imagem continua só com o texto`, sp.achou && !sp.temFoto && sp.temTexto, JSON.stringify(sp));
    /* perfil de outra pessoa / do UniRad: a lista é resumida (só texto); tocar abre a publicação, que tem a foto em cima */
    if (pAgd) {
      await pg.goBack(); await sleep(800);
      await pg.locator('[data-action="tab"][data-t="inicio"]').tap(); await sleep(1500);
      await pg.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = 'unirad'; document.body.appendChild(b); b.click(); b.remove(); }); await sleep(3500);
      const up = pg.locator(`#uposts .g3i[data-id="${pAgd}"]`);
      check(`perfil do UniRad ${tema}: o post programado aparece na lista`, (await up.count()) === 1);
      if (await up.count()) { await up.tap(); await sleep(3500); confere(`perfil do UniRad ${tema} → abrir post programado`, await ordem(pg, `.g3posts article.post[data-pid="${pAgd}"]`)); await shot(pg, `.g3posts article.post[data-pid="${pAgd}"]`, `${tema}-unirad-programado-aberto`); }
    }
    /* página do post /s/ID */
    for (const [nome, id, chip] of [['post comum', pImg, false], ['Novidade oficial', pOfc, true]]) {
      await pg.goto(`${B}/s/${id}`); await sleep(3500);
      confere(`página /s/ID ${tema}, ${nome}`, await ordem(pg, `.pvpost article.post[data-pid="${id}"]`), chip);
      if (nome === 'post comum') await shot(pg, `.pvpost article.post[data-pid="${id}"]`, `${tema}-pagina-post`);
    }
    await pg.goto(`${B}/s/${pTxt}`); await sleep(3500);
    const st = await ordem(pg, `.pvpost article.post[data-pid="${pTxt}"]`);
    check(`página /s/ID ${tema}: post sem imagem continua só com o texto`, st.achou && !st.temFoto && st.temTexto, JSON.stringify(st));
    await V.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
