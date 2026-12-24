/* Igual ao Instagram (pedido de 22/12/2026), só celular (até 1023 px):
   1) FOTO DO POST de borda a borda: largura da mídia = largura da tela; altura entre 4:5 e 1,91:1 (mais alta que 4:5 é cortada no centro
      até 4:5; mais larga que 1,91:1 também); sem fundo desfocado nem barras. No post aberto a foto aparece inteira, também na largura toda.
   2) FOTO "CARREGANDO" PARA SEMPRE (bug do #167): a foto nunca fica escondida esperando evento; o cinza com brilho fica só atrás dela.
      Cenários: primeira carga, recarregar (cache), rede lenta, rolar rápido e voltar, redesenho da tela (tocar no ⚡ = a causa real),
      perfil, comentários, service worker novo ativo e depois de atualizar de uma versão antiga, e falha de rede (ícone discreto, nunca cinza infinito).
   3) PERFIL como no Instagram: sem capa; foto grande à esquerda e os três números à direita na mesma linha; nome com selo, função e região;
      botões numa linha (44 px); abas com ícone; aba Fotos em grade de 3 colunas de borda a borda (3:4); números abreviados ("12,3 mil").
      Variações: meu perfil, público, privado que não sigo e que sigo, oficial, estudante, azul, verde, sem foto, sem bio, bio longa,
      nome longo (corta com "…" e o selo fica inteiro), sem nenhum post e com muitos posts. Anônimo continua sem perfil.
   Telas 390x844 e 360x780, claro e escuro. Contas, textos e fotos inventados (desenhadas no teste).
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/igual-instagram.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'igual-instagram'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BIO = 'Técnica inventada de tomografia há oito anos, plantão noturno e muito café. Gosto de ensinar quem está começando, revisar protocolo de proteção e organizar a sala de laudos. Nas folgas, trilha e violão.';
const IMG = /\/api\/img\//;

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const R = 2 + (Math.floor(stamp / 8) % 8);
  const suf = 'I' + [...(stamp % 456976).toString(26).padStart(4, '0')].map((ch) => String.fromCharCode(97 + parseInt(ch, 26))).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  let n = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) { limpa(); const rs = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ig${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: R, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (rs.s === 200 || rs.s === 201) break; await sleep(400); }
    return { c, pg, nome, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const foto = (pg, w, h, cor) => pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, cor); g.addColorStop(1, '#f5b301'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(w * 0.35, h * 0.4, Math.min(w, h) / 5, 0, 7); x.fill(); x.fillStyle = '#0b1f3a'; x.fillRect(0, 0, w, 6); x.fillRect(0, h - 6, w, 6); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h, cor });
  const EU = await conta(`Leitora Feed ${suf}`);
  const AZ = await conta(`Azul Inventada Com Nome Muito Comprido Pitombeira ${suf}`);
  const VD = await conta(`Verde Sem Posts ${suf}`);
  const ES = await conta(`Estudante Sem Foto ${suf}`);
  const PN = await conta(`Privada Nao Sigo ${suf}`);
  const PS = await conta(`Privada Que Sigo ${suf}`);
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${AZ.me.id}', '${VD.me.id}', '${EU.me.id}')`);
  sql(`UPDATE users SET cortesia = 2 WHERE id = '${VD.me.id}'`);
  sql(`UPDATE users SET role = 'Estudante de Radiologia' WHERE id = '${ES.me.id}'`);
  for (const [P, cor] of [[AZ, '#3a6ea5'], [VD, '#3aa56e'], [PN, '#a53a6e'], [PS, '#6e3aa5'], [EU, '#a5843a']]) { limpa(); const k = await foto(P.pg, 400, 400, cor); await api(P.pg, 'PATCH', '/api/me', { avatar: k }); }
  limpa(); await api(AZ.pg, 'PATCH', '/api/me', { bio: BIO });
  limpa(); await api(EU.pg, 'PATCH', '/api/me', { bio: BIO });
  for (const P of [PN, PS]) { limpa(); await api(P.pg, 'PATCH', '/api/me', { private: true, bio: 'Perfil privado inventado.' }); }
  limpa(); await api(EU.pg, 'POST', `/api/users/${PS.me.id}/follow`);
  sql(`UPDATE follows SET status = 'ok' WHERE follower_id = '${EU.me.id}' AND followee_id = '${PS.me.id}'`);
  limpa(); await api(EU.pg, 'POST', `/api/users/${AZ.me.id}/follow`);
  /* AZ com muitos seguidores (números abreviados) */
  sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 12345) SELECT 'seg-${suf}-' || x, '${AZ.me.id}', 0, 'ok' FROM c`);
  const post = async (P, b) => { limpa(); const r = await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, ...b }); return r.d && r.d.id; };
  const ids = {}, keys = {};
  const RAZ = { r45: [800, 1000], r11: [900, 900], r169: [1600, 900], r916: [900, 1600], rlarga: [1800, 500] };
  ids.anon = await post(AZ, { text: `Post anônimo ${suf}`, anon: true });
  for (const [k, [w, h]] of Object.entries(RAZ)) { keys[k] = await foto(AZ.pg, w, h, '#2b5a8a'); ids[k] = await post(AZ, { text: `Foto ${k} ${suf}. Texto embaixo da foto para medir.`, image: keys[k] }); }
  ids.texto = await post(AZ, { text: `Post só de texto ${suf}, com altura natural.` });
  sql(`UPDATE posts SET created_at = created_at - ${5 * 365} * 86400000 WHERE id NOT IN (${Object.values(ids).map((x) => `'${x}'`).join(',')}) AND created_at > ${Date.now() - 3 * 365 * 864e5}`);
  const ck = await EU.c.cookies();
  if (CAP) fs.mkdirSync(DIR, { recursive: true });

  /* fotos presas: carregadas (complete) e ainda invisíveis ou cobertas por cima */
  const presas = (pg, raiz = 'body') => pg.evaluate((raiz) => [...document.querySelectorAll(`${raiz} img`)].filter((im) => im.getClientRects().length && im.getBoundingClientRect().width > 4 && im.complete && im.naturalWidth > 0).map((im) => {
    let op = 1; for (let e = im; e && e !== document.body; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    const w = im.parentElement, af = getComputedStyle(w, '::after'), cobre = w.matches('.pimgwrap, .pgi') && af.content !== 'none' && af.position === 'absolute' && !af.backgroundImage.includes('svg') && parseFloat(af.width) >= w.getBoundingClientRect().width - 2;
    return { c: (im.className && im.className.baseVal !== undefined ? im.className.baseVal : im.className) || im.tagName, op: Math.round(op * 100) / 100, vis: getComputedStyle(im).visibility, cobre };
  }).filter((x) => x.op < 0.99 || x.vis !== 'visible' || x.cobre), raiz);
  /* fundo do contêiner parou de brilhar (nada infinito) */
  const brilhando = (pg) => pg.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.target && (a.effect.target.matches('.pimgwrap, .pgi, img.avatar, .stbar img')) && a.effect.getTiming().iterations === Infinity).length);

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (const [W, H, tema] of TELAS) {
    const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(ck);
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const shot = async (nome) => { if (CAP && W === 390) await pg.screenshot({ path: path.join(DIR, `${nome}-${tema}.png`) }); };
    const inicio = async () => { await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main.feed article.post'), null, { timeout: 25000 }); await sleep(900); };
    const toqueEl = async (el) => { await el.scrollIntoViewIfNeeded(); await sleep(200); const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(1100); };
    const toque = async (sel) => toqueEl(await pg.locator(sel).locator('visible=true').first().elementHandle({ timeout: 8000 }));
    const botao = async (attrs) => { await pg.evaluate((a) => { document.getElementById('abreP')?.remove(); const b = document.createElement('button'); Object.assign(b.dataset, a); b.id = 'abreP'; b.style.cssText = 'position:fixed;left:0;top:300px;width:60px;height:60px;z-index:99999;opacity:0'; document.body.appendChild(b); }, attrs); await toque('#abreP'); };
    const abrePerfil = async (id) => { await botao({ action: 'view-user', id }); await pg.waitForFunction(() => document.querySelector('#gsheet .uhero'), null, { timeout: 10000 }); await sleep(1500); };
    const P = (k) => `main.feed article.post[data-pid="${ids[k]}"]`;
    try {
      /* ===== 1) FOTO DE BORDA A BORDA ===== */
      await inicio();
      for (const [k, [w, h]] of Object.entries(RAZ)) {
        await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), P(k)); await sleep(700);
        const m = await pg.evaluate((s) => { const w = document.querySelector(s + ' .pimgwrap'), im = w.querySelector('img'), r = w.getBoundingClientRect(), ri = im.getBoundingClientRect(), bf = getComputedStyle(w, '::before'); return { l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), iw: Math.round(ri.width), ih: Math.round(ri.height), fit: getComputedStyle(im).objectFit, desfoque: bf.content !== 'none' && bf.content !== '' }; }, P(k));
        const esp = Math.round(W / Math.min(1.91, Math.max(0.8, w / h)));
        check(`${tag}: feed ${k}: largura = tela, sem faixa nem fundo desfocado`, m.l === 0 && m.w === W && m.iw === W && !m.desfoque, JSON.stringify(m));
        check(`${tag}: feed ${k}: altura entre 4:5 e 1,91:1, foto cobrindo o quadro (cortada no centro se passar)`, Math.abs(m.h - esp) <= 2 && Math.abs(m.ih - m.h) <= 1 && m.fit === 'cover', JSON.stringify({ ...m, esp }));
        if (k === 'r45') await shot('1-feed-foto-4x5');
        if (k === 'r916') await shot('2-feed-foto-9x16-cortada');
      }
      const tx = await pg.evaluate((s) => { const a = document.querySelector(s); return a && !a.querySelector('.pimgwrap') && a.getBoundingClientRect().height < 400; }, P('texto'));
      check(`${tag}: post só de texto continua com altura natural`, tx);
      /* post aberto: 9:16 inteira, de borda a borda */
      await botao({ action: 'st-post', id: ids.r916 }); await pg.waitForFunction(() => document.querySelector('.pvpost .pimgwrap img'), null, { timeout: 10000 }); await sleep(1200);
      const pa = await pg.evaluate(() => { const w = document.querySelector('.pvpost .pimgwrap'), im = w.querySelector('img'), r = w.getBoundingClientRect(); return { l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), ih: Math.round(im.getBoundingClientRect().height) }; });
      check(`${tag}: post aberto: foto 9:16 inteira, sem cortar, na largura toda`, pa.l === 0 && pa.w === W && Math.abs(pa.h - Math.round(W * 16 / 9)) <= 2, JSON.stringify(pa));
      await shot('3-post-aberto-inteiro');

      /* ===== 2) NUNCA CINZA DEPOIS DE CARREGAR ===== */
      /* (b) primeira carga e (e) o redesenho da tela: tocar no ⚡ do post redesenha a tela e não pode esconder a foto já carregada */
      await inicio(); await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), P('r45')); await sleep(1500);
      check(`${tag}: primeira carga: nenhuma foto presa`, !(await presas(pg)).length, JSON.stringify(await presas(pg)));
      await toque(`${P('r45')} .actions [data-action="like"]`); await sleep(800);
      await toque(`${P('r45')} .actions [data-action="like"]`); await sleep(800);
      const rd = await presas(pg);
      check(`${tag}: redesenho (tocar no ⚡ duas vezes): a foto continua aparecendo`, !rd.length, JSON.stringify(rd));
      /* (a) recarregar (fotos em cache) */
      await inicio(); await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), P('r11')); await sleep(1200);
      check(`${tag}: recarregar (cache): nenhuma foto presa`, !(await presas(pg)).length, JSON.stringify(await presas(pg)));
      /* (d) rolar rápido até o fim e voltar */
      for (let i = 0; i < 12; i++) { await pg.mouse.wheel(0, 900); await sleep(60); }
      for (let i = 0; i < 12; i++) { await pg.mouse.wheel(0, -900); await sleep(60); }
      await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), P('r169')); await sleep(1500);
      check(`${tag}: rolar rápido e voltar: nenhuma foto presa`, !(await presas(pg)).length, JSON.stringify(await presas(pg)));
      /* (c) rede lenta: enquanto carrega, a foto não fica escondida (aparece assim que chega); o cinza fica só atrás */
      let solta; const trava = new Promise((r) => { solta = r; });
      await pg.route(IMG, async (rt) => { await trava; await rt.continue(); });
      await inicio(); await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), P('r45')); await sleep(600);
      const lento = await pg.evaluate((s) => { const w = document.querySelector(s + ' .pimgwrap'), im = w.querySelector('img'); const af = getComputedStyle(w, '::after'); return { op: +getComputedStyle(im).opacity, carregou: im.complete && im.naturalWidth > 0, fundo: getComputedStyle(w).backgroundImage !== 'none', cobre: af.content !== 'none' && af.position === 'absolute' }; }, P('r45'));
      await shot('4-foto-carregando');
      check(`${tag}: rede lenta: a foto não é escondida e o brilho fica só no fundo`, !lento.carregou && lento.op === 1 && lento.fundo && !lento.cobre, JSON.stringify(lento));
      solta(); await sleep(1500); await pg.unroute(IMG);
      check(`${tag}: rede lenta: depois que a foto chega, nada preso`, !(await presas(pg)).length, JSON.stringify(await presas(pg)));
      await sleep(2500);
      check(`${tag}: nenhum brilho infinito (para sozinho)`, (await brilhando(pg)) === 0);
      await shot('5-foto-carregada');
      /* (g) falha de rede de uma foto: ícone discreto, nunca cinza infinito */
      const kf = encodeURIComponent(keys.r11).replace(/%2F/g, '/'); await pg.route(IMG, (rt) => (decodeURIComponent(rt.request().url()).includes(keys.r11) || rt.request().url().includes(kf) ? rt.abort() : rt.continue()));
      await inicio(); await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), P('r11')); await sleep(4000);
      const fl = await pg.evaluate((s) => { const w = document.querySelector(s + ' .pimgwrap'), im = w.querySelector('img'), af = getComputedStyle(w, '::after'); return { falhou: im.hasAttribute('data-rtfail'), icone: af.content !== 'none' && af.backgroundImage.includes('svg'), anim: w.getAnimations().filter((a) => a.playState === 'running').length }; }, P('r11'));
      check(`${tag}: falha de rede: ícone de foto quebrada discreto, sem brilho infinito`, fl.falhou && fl.icone && fl.anim === 0, JSON.stringify(fl));
      /* o redesenho não apaga a marca de falha */
      await toque(`${P('r11')} .actions [data-action="like"]`); await sleep(800);
      check(`${tag}: falha de rede: o redesenho mantém o ícone`, await pg.evaluate((s) => document.querySelector(s + ' .pimgwrap img').hasAttribute('data-rtfail'), P('r11')));
      await toque(`${P('r11')} .actions [data-action="like"]`); await sleep(500);
      await pg.unroute(IMG);
      /* (e) comentários e perfil */
      await inicio(); await toque(`${P('r45')} .actions [data-action="open-comments"]`); await sleep(1500);
      check(`${tag}: comentários: nenhuma foto presa`, !(await presas(pg)).length, JSON.stringify(await presas(pg)));

      /* ===== 3) PERFIL ===== */
      const mede = (raiz) => pg.evaluate((raiz) => {
        const R = document.querySelector(raiz); if (!R) return null; const r = (e) => e && e.getBoundingClientRect();
        const cap = [...R.querySelectorAll('.pcover')].filter((e) => e.getClientRects().length && r(e).height > 0);
        const av = R.querySelector('.pig > .pav, .pig > .avwrap, .pig > .avatar, .pig > button, .pig > span');
        const st = [...R.querySelectorAll('.pig .ustats > *, .pig .pstats > *')];
        const bt = [...R.querySelectorAll('.prow .btn')].filter((b) => b.getClientRects().length);
        const nm = R.querySelector('.uname, .pname'), sel = nm && nm.querySelector('.vchk, .ochk, .schk'), nt = nm && (nm.querySelector('.nst') || nm);
        const fora = [...R.querySelectorAll('*')].filter((e) => { const q = e.getBoundingClientRect(); return e.getClientRects().length && q.width > 0 && (q.right > innerWidth + 1 || q.left < -1) && !e.closest('.gbubs, .gchips, .gatl') && getComputedStyle(e).position !== 'fixed'; }).map((e) => String((e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className) || e.tagName)).slice(0, 3);
        return { capa: cap.length, avEsq: !!av && st.length === 3 && r(av).right <= Math.min(...st.map((e) => r(e).left)) + 1, linha: st.length === 3 && Math.max(...st.map((e) => r(e).top)) - Math.min(...st.map((e) => r(e).top)) < 3 && !!av && Math.abs((r(st[0]).top + r(st[0]).bottom) / 2 - (r(av).top + r(av).bottom) / 2) < 30,
          rot: st.map((e) => (e.querySelector('span') || {}).textContent), num: st.map((e) => (e.querySelector('b') || {}).textContent),
          nome: nm ? nm.textContent.trim().slice(0, 30) : '', selo: sel ? (sel.classList.contains('vchk') ? 'azul' : sel.classList.contains('ochk') ? 'verde' : 'amarelo') : 'nenhum', seloInteiro: !sel || (r(sel).right <= innerWidth && r(sel).width >= 10), corta: !!nt && nt.scrollWidth > nt.clientWidth + 1 ? getComputedStyle(nt).textOverflow : 'cabe',
          bs: bt.map((b) => ({ t: b.textContent.trim().slice(0, 22), h: Math.round(r(b).height), w: Math.round(r(b).width), top: Math.round(r(b).top), bg: getComputedStyle(b).backgroundColor })), fora };
      }, raiz);
      const abas = (raiz) => pg.evaluate((raiz) => [...document.querySelectorAll(`${raiz} .segtabs.ptabs button`)].map((b) => ({ on: b.classList.contains('on'), svg: !!b.querySelector('svg'), txt: b.innerText.trim(), bb: getComputedStyle(b).borderBottomColor === 'rgba(0, 0, 0, 0)' ? 0 : parseFloat(getComputedStyle(b).borderBottomWidth) })), raiz);
      const confere = async (raiz, nome, sel, extra = {}) => {
        const m = await mede(raiz);
        check(`${tag}: ${nome}: sem capa; foto à esquerda e os três números à direita na mesma linha`, !!m && !m.capa && m.avEsq && m.linha, JSON.stringify(m && { capa: m.capa, avEsq: m.avEsq, linha: m.linha }));
        check(`${tag}: ${nome}: rótulos publicações / seguidores / seguindo`, !!m && /^publicaç(ão|ões)$/.test(m.rot[0]) && /^seguidor(es)?$/.test(m.rot[1]) && m.rot[2] === 'seguindo', JSON.stringify(m && m.rot));
        check(`${tag}: ${nome}: nome com o selo certo e inteiro`, !!m && m.selo === sel && m.seloInteiro && m.corta !== 'clip', JSON.stringify(m && [m.nome, m.selo, m.seloInteiro, m.corta]));
        check(`${tag}: ${nome}: botões numa linha, 44 px`, !!m && m.bs.length > 0 && m.bs.every((b) => b.h === 44 && b.top === m.bs[0].top), JSON.stringify(m && m.bs));
        check(`${tag}: ${nome}: nada saindo da tela`, !!m && !m.fora.length, JSON.stringify(m && m.fora));
        if (extra.abas !== false) { const t = await abas(extra.abasRaiz || '#gsheet'); check(`${tag}: ${nome}: abas com ícone, a ativa com traço embaixo`, t.length === (nome === 'meu perfil' ? 2 : 1) /* grade única: a aba Fotos juntou-se à grade (perfil-grade) */ && t.every((b) => b.svg && !b.txt) && t.some((b) => b.on && b.bb >= 2) && t.every((b) => b.on || b.bb < 2), JSON.stringify(t)); }
        return m;
      };
      const grade = async (raiz, act, nome) => {
        const g = await pg.evaluate((raiz) => { const gr = document.querySelector(`${raiz} .g3`); if (gr) { const it = [...gr.querySelectorAll('.g3i')], r = gr.getBoundingClientRect(), a = it[0].getBoundingClientRect(), b = it[1] && it[1].getBoundingClientRect(); return { n: it.length, cols: new Set(it.slice(0, 6).map((x) => Math.round(x.getBoundingClientRect().left))).size, l: Math.round(r.left), w: Math.round(r.width), gap: b ? Math.round(b.left - a.right) : 0, prop: +(a.height / a.width).toFixed(2), acao: it[0].dataset.action }; } return null; }, raiz);
        check(`${tag}: ${nome}: grade de 3 colunas de borda a borda, 4:5, espaço de 2 px; tocar abre o post`, !!g && g.cols === 3 && g.l === 0 && g.w === W && g.gap >= 1 && g.gap <= 2 && Math.abs(g.prop - 1.25) < 0.03 && g.acao === 'g3-abre', JSON.stringify(g));
        return g;
      };
      const gradeVelha = async (raiz) => {
        const g = await pg.evaluate((raiz) => { const gr = document.querySelector(`${raiz} .pgrid`); if (!gr) return null; const it = [...gr.querySelectorAll('.pgi')], r = gr.getBoundingClientRect(), a = it[0].getBoundingClientRect(), b = it[1] && it[1].getBoundingClientRect(); return { n: it.length, cols: getComputedStyle(gr).gridTemplateColumns.split(' ').length, l: Math.round(r.left), w: Math.round(r.width), gap: b ? Math.round(b.left - a.right) : -1, prop: Math.round((a.height / a.width) * 100) / 100, acao: it[0].dataset.action }; }, raiz);
        check(`${tag}: ${nome}: Fotos em grade de 3 colunas de borda a borda, 3:4, espaço de 1 a 2 px; tocar abre o post`, !!g && g.cols === 3 && g.l === 0 && g.w === W && g.gap >= 1 && g.gap <= 2 && Math.abs(g.prop - 1.33) < 0.03 && g.acao === 'st-post', JSON.stringify(g));
        return g;
      };
      /* outra pessoa pública: azul, nome longo, bio longa, muitos posts, que eu sigo (Seguindo cinza) */
      await inicio(); await abrePerfil(AZ.me.id);
      let m = await confere('#gsheet', 'perfil azul com nome longo e muitos posts', 'azul');
      check(`${tag}: números grandes abreviados (12,3 mil)`, !!m && m.num[1] === '12,3 mil', JSON.stringify(m && m.num));
      const sg = m && m.bs.find((b) => /^Seguindo/.test(b.t)), ms = m && m.bs.find((b) => /Mensagem/.test(b.t)), sh = m && m.bs[m.bs.length - 1];
      check(`${tag}: perfil que sigo: "Seguindo" e "Mensagem" cinza; compartilhar estreito`, !!sg && !!ms && sg.bg === ms.bg && sh.w <= 48 && sh.w < ms.w, JSON.stringify(m && m.bs));
      check(`${tag}: perfil de outra pessoa: publicações com os cartões do feed`, await pg.evaluate(() => document.querySelectorAll('#gsheet #uposts .g3 .g3i').length >= 5));
      check(`${tag}: perfil de outra pessoa: nenhuma foto presa`, !(await presas(pg, '#gsheet')).length, JSON.stringify(await presas(pg, '#gsheet')));
      await pg.evaluate(() => document.querySelector('#gsheet').scrollTo(0, 0)); await sleep(300); await shot('7-perfil-de-outra-pessoa');
      await grade('#gsheet', 'utab', 'perfil azul'); await shot('12-grade-de-fotos');
      /* verde, sem nenhum post, sem bio (Seguir amarelo preenchido) */
      await inicio(); await abrePerfil(VD.me.id); m = await confere('#gsheet', 'perfil verde sem posts e sem bio', 'verde');
      const sf = m && m.bs.find((b) => /^Seguir$/.test(b.t)), ms2 = m && m.bs.find((b) => /Mensagem/.test(b.t));
      check(`${tag}: perfil que não sigo: "Seguir" amarelo preenchido, "Mensagem" cinza`, !!sf && !!ms2 && sf.bg !== ms2.bg && /rgb\(245, 179, 1\)/.test(sf.bg), JSON.stringify(m && m.bs));
      /* estudante sem foto e sem bio */
      await inicio(); await abrePerfil(ES.me.id); m = await confere('#gsheet', 'estudante sem foto e sem bio', 'amarelo');
      check(`${tag}: estudante sem foto: bolinha com as iniciais`, await pg.evaluate(() => !!document.querySelector('#gsheet .pig .avatar.ini'))); await shot('10-perfil-estudante');
      /* privado que não sigo */
      await inicio(); await abrePerfil(PN.me.id);
      const lk = await pg.evaluate(() => { const b = [...document.querySelectorAll('#gsheet .prow .btn')]; return { lock: !!document.querySelector('#gsheet .ulock'), pedir: b.some((x) => /Pedir para seguir|Pedido enviado/.test(x.textContent)), msg: b.some((x) => /Mensagem/.test(x.textContent)), h: b.map((x) => Math.round(x.getBoundingClientRect().height)), nome: !!(document.querySelector('#gsheet .uname') || {}).textContent }; });
      check(`${tag}: privado que não sigo: aviso de privado, "Pedir para seguir" e "Mensagem", 44 px`, lk.lock && lk.pedir && lk.msg && lk.h.every((h) => h === 44) && lk.nome, JSON.stringify(lk)); await shot('8-perfil-privado');
      /* privado que sigo */
      await inicio(); await abrePerfil(PS.me.id); await confere('#gsheet', 'privado que sigo', 'nenhum');
      check(`${tag}: privado que sigo: publicações visíveis`, await pg.evaluate(() => !document.querySelector('#gsheet .ulock') && !!document.querySelector('#gsheet #uposts')));
      /* oficial */
      await inicio(); await abrePerfil('unirad'); await confere('#gsheet', 'conta oficial UniRad', 'verde');
      check(`${tag}: oficial: "Fale com o UniRad" continua`, await pg.evaluate(() => !!document.querySelector('#gsheet [data-action="open-fb"]'))); await shot('9-perfil-oficial');
      /* meu perfil (aba Perfil) */
      await inicio(); await toque('nav.nav [data-t="perfil"]'); await sleep(1200); await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      m = await confere('main.prof .phero', 'meu perfil', 'azul', { abasRaiz: 'main.prof' });
      check(`${tag}: meu perfil: "Editar perfil" e "Compartilhar perfil"`, !!m && m.bs.length >= 2 && /^Editar perfil$/.test(m.bs[0].t) && /^Compartilhar perfil$/.test(m.bs[1].t), JSON.stringify(m && m.bs));
      const at = await pg.evaluate(() => { const a = document.querySelector('main.prof .gatl'), p = document.querySelector('main.prof .phero .prow'); return !!a && !!p && a.getBoundingClientRect().top > p.getBoundingClientRect().bottom - 1 && a.querySelectorAll('button').length === 3; });
      check(`${tag}: meu perfil: atalhos Capacitações/Experiências/Conquistas logo abaixo dos botões`, at);
      check(`${tag}: meu perfil: nenhuma foto presa`, !(await presas(pg, 'main.prof')).length, JSON.stringify(await presas(pg, 'main.prof')));
      await shot('6-perfil-meu');
      /* anônimo: o post não leva a perfil nenhum */
      await inicio();
      const an = await pg.evaluate(({ id, uid }) => { const a = document.querySelector(`main.feed article.post[data-pid="${id}"]`); return a ? { link: !!a.querySelector('[data-action="view-user"]'), id: a.innerHTML.includes(uid) } : null; }, { id: ids.anon, uid: AZ.me.id });
      check(`${tag}: anônimo: nada leva ao perfil nem mostra quem é`, !!an && !an.link && !an.id, JSON.stringify(an));
    } catch (e) { check(`${tag}: tela`, false, e.message.split('\n')[0]); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
    if (process.env.UMA) break;
  }
  /* (f) service worker novo ativo, e depois de atualizar de uma versão antiga (sw.js antigo servido primeiro) */
  {
    const velho = (() => { try { return execSync('git show 448f961:sw.js', { cwd: ROOT }).toString(); } catch { return null; } })();
    const c = await br.newContext({ ...devices['iPhone 13'] }); await c.addCookies(ck);
    await c.addInitScript(() => { try { localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); } catch {} });
    const pg = await c.newPage();
    if (velho) await pg.route(/\/sw\.js$/, (rt) => rt.fulfill({ status: 200, contentType: 'application/javascript', body: velho }));
    const vai = async () => { await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main.feed article.post'), null, { timeout: 25000 }); await sleep(1500); };
    await vai(); await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
    await vai(); await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), `main.feed article.post[data-pid="${ids.r45}"]`); await sleep(1500);
    check('service worker antigo ativo (fotos vindas do cache): nenhuma foto presa', !(await presas(pg)).length, JSON.stringify(await presas(pg)));
    await pg.unroute(/\/sw\.js$/);
    await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); }); await sleep(4000);
    await vai(); await vai(); await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), `main.feed article.post[data-pid="${ids.r916}"]`); await sleep(1500);
    const v = await pg.evaluate(async () => { const ks = await caches.keys(); return ks.join(','); });
    check('depois de atualizar para o service worker novo: nenhuma foto presa', !(await presas(pg)).length, JSON.stringify([await presas(pg), v]));
    await toque2(pg, `main.feed article.post[data-pid="${ids.r916}"] .actions [data-action="like"]`);
    check('service worker novo + redesenho: nenhuma foto presa', !(await presas(pg)).length, JSON.stringify(await presas(pg)));
    await c.close();
  }
  sql(`DELETE FROM follows WHERE follower_id LIKE 'seg-${suf}-%'`); /* tira os seguidores de mentira do banco local */
  for (const Pp of [EU, AZ, VD, ES, PN, PS]) await Pp.c.close();
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
async function toque2(pg, sel) { const el = await pg.locator(sel).first().elementHandle({ timeout: 8000 }); await el.scrollIntoViewIfNeeded(); await sleep(200); const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(1200); }
