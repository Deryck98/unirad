/* Post com várias fotos (carrossel). Limite em limites.js (FOTOS_MAX = 5). Coluna nova posts.fotos (migração 0064).
   - Servidor: grava a capa em image e as outras em fotos, na ordem; recusa mais de 5, foto repetida, foto de outra
     pessoa e fotos sem capa; devolve fotos no Início, nos salvos e (como contagem) no cartão do chat; agendado leva
     as fotos; apagar o post ou cancelar o agendado apaga TODAS as fotos (nada fica no registro de fotos).
   - Celular: escolher várias de uma vez, miniaturas com Capa/X/+, limite de 5, arrastar muda a ordem; no Início
     contador "1/3" e bolinhas, só baixa a foto da tela e a vizinha, altura limitada para contador e bolinhas caberem;
     tocar: igual à foto única de hoje; ícone de várias fotos na grade do perfil, nos salvos e no chat; post de uma foto igual.
   Antes: falha (o servidor ignora as fotos extras). Depois: passa.
   Precisa do wrangler dev em :8787 e da migração 0064 no banco local. Uso: node testes/post-varias-fotos.cjs */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const sharp = require(path.join(__dirname, '..', 'node_modules', 'sharp'));
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + String(i).slice(0, 300) : '')); };
const sqlj = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--command', q], { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TAM = [[1080, 1350], [1080, 1080], [1350, 1080], [1080, 1350], [1080, 1080], [1080, 1080]];
const CORES = ['#2f6fed', '#0f9d8a', '#e07a5f', '#6d5bd0', '#264653', '#8a5a44'];

(async () => {
  /* fotos desenhadas (só cor e um número) */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-')), fotos = [];
  for (let i = 0; i < 6; i++) { const [w, h] = TAM[i]; const f = path.join(dir, `f${i + 1}.jpg`); await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${CORES[i]}"/><text x="80" y="${h - 80}" font-family="sans-serif" font-size="300" fill="#fff">${i + 1}</text></svg>`)).jpeg({ quality: 80 }).toFile(f); fotos.push(f); }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const api = (pg, m, u, b, ct) => pg.evaluate(async ({ m, u, b, ct }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': ct || 'application/json' } : {}, body: b ? (ct ? new Uint8Array(b) : JSON.stringify(b)) : undefined }); let d = null; try { d = await r.json(); } catch { /* ok */ } return { s: r.status, d }; }, { m, u, b, ct });
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `pvf${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou ' + JSON.stringify(r).slice(0, 200));
    sql(`UPDATE users SET verified = 1 WHERE id = '${r.d.user.id}'`);
    return { c, pg, id: r.d.user.id };
  };
  const A = await conta('Conta Exemplo Fotos'), V = await conta('Conta Exemplo Leitora');
  sql(`UPDATE users SET selo_plano = 'basico', selo_ate = ${stamp + 20 * 86400000} WHERE id = '${A.id}'`); /* agendar é do plano */
  const sobe = async (P, i) => { const [w, h] = TAM[i]; const r = await api(P.pg, 'POST', `/api/upload?w=${w}&h=${h}`, [...fs.readFileSync(fotos[i])], 'image/jpeg'); return r.d && r.d.key; };
  const ks = []; for (let i = 0; i < 6; i++) ks.push(await sobe(A, i));
  const alheia = await sobe(V, 0);
  const post = (P, b) => api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post de exemplo com fotos ' + Math.random(), ...b });
  const uploadsDe = (keys) => sqlj(`SELECT COUNT(*) AS n FROM uploads WHERE key IN (${keys.map((x) => `'${x}'`).join(',')})`)[0].n;

  /* ===== servidor ===== */
  const p3 = await post(A, { image: ks[0], fotos: [ks[1], ks[2]] });
  check('post com 3 fotos é aceito', p3.s === 201, JSON.stringify(p3));
  const P3 = p3.d && p3.d.id;
  const row = P3 ? sqlj(`SELECT image, fotos FROM posts WHERE id = '${P3}'`)[0] : {};
  check('capa em image e as outras em fotos, na ordem', row.image === ks[0] && row.fotos === JSON.stringify([ks[1], ks[2]]), JSON.stringify(row));
  const um = await api(V.pg, 'GET', `/api/posts?one=${P3}`);
  const po = um.d && um.d.posts && um.d.posts[0];
  check('o Início devolve as fotos extras junto do post (sem consulta a mais)', po && po.image === ks[0] && JSON.stringify(po.fotos) === JSON.stringify([ks[1], ks[2]]), JSON.stringify(po && { image: po.image, fotos: po.fotos }));
  const p6 = await post(A, { image: ks[0], fotos: ks.slice(1, 6) });
  check('6 fotos: recusado ("Até 5 fotos")', p6.s === 400 && /Até 5 fotos/.test((p6.d || {}).error || ''), JSON.stringify(p6));
  const p5 = await post(A, { image: ks[1], fotos: [ks[2], ks[3], ks[4], ks[5]] });
  check('5 fotos: aceito', p5.s === 201, JSON.stringify(p5));
  const pRep = await post(A, { image: ks[0], fotos: [ks[1], ks[1]] });
  check('foto repetida: recusado', pRep.s === 400, JSON.stringify(pRep));
  const pAl = await post(A, { image: ks[0], fotos: [alheia] });
  check('foto de outra pessoa: recusado', pAl.s === 400, JSON.stringify(pAl));
  const pSem = await post(A, { fotos: [ks[1]] });
  check('fotos sem capa: recusado', pSem.s === 400, JSON.stringify(pSem));
  const p1 = await post(A, { image: ks[3] });
  const um1 = await api(V.pg, 'GET', `/api/posts?one=${p1.d.id}`);
  check('post de uma foto: igual a hoje (sem fotos extras)', um1.d.posts[0].image === ks[3] && !('fotos' in um1.d.posts[0]), JSON.stringify(um1.d.posts[0]).slice(0, 120));
  check('post antigo de uma foto: coluna fotos vazia', sqlj(`SELECT fotos FROM posts WHERE id = '${p1.d.id}'`)[0].fotos === null);
  await api(V.pg, 'POST', `/api/posts/${P3}/save`);
  const sv = await api(V.pg, 'GET', '/api/saved');
  const svp = ((sv.d && sv.d.posts) || []).find((x) => x.id === P3);
  check('salvos devolvem as fotos extras', svp && svp.fotos && svp.fotos.length === 2, JSON.stringify(sv).slice(0, 160));
  await api(V.pg, 'POST', `/api/users/${A.id}/follow`); await api(A.pg, 'POST', `/api/users/${V.id}/follow`);
  const cv = await api(A.pg, 'POST', '/api/chats', { userId: V.id }); await api(A.pg, 'POST', `/api/chats/${cv.d.id}/messages`, { kind: 'post', ref: P3 });
  const ms = await api(V.pg, 'GET', `/api/chats/${cv.d.id}?peek=1`);
  const mp = ((ms.d && ms.d.messages) || []).map((m) => m.post).find(Boolean);
  check('cartão do chat sabe quantas fotos extras (para o "+2")', mp && mp.nfotos === 2, String(JSON.stringify(mp)).slice(0, 160));
  /* agendado */
  const a1 = await sobe(A, 4), a2 = await sobe(A, 5);
  const ag = await api(A.pg, 'POST', '/api/agendados', { cat: 'geral', scope: 'brasil', anon: false, text: 'Agendado de exemplo com fotos', image: a1, fotos: [a2], quando: Date.now() + 3600e3 });
  check('agendado com várias fotos é aceito', ag.s === 201, JSON.stringify(ag));
  const al = await api(A.pg, 'GET', '/api/agendados');
  const ai = ((al.d && al.d.itens) || []).find((x) => x.id === (ag.d || {}).id);
  check('agendado guarda as fotos extras', ai && ai.fotos && ai.fotos[0] === a2, JSON.stringify(ai));
  await api(A.pg, 'DELETE', `/api/agendados/${(ag.d || {}).id}`);
  check('cancelar o agendado apaga todas as fotos dele', uploadsDe([a1, a2]) === 0, uploadsDe([a1, a2]));
  /* apagar */
  const d1 = await sobe(A, 0), d2 = await sobe(A, 1), d3 = await sobe(A, 2);
  const pd = await post(A, { image: d1, fotos: [d2, d3] });
  check('antes de apagar: as 3 fotos estão registradas', uploadsDe([d1, d2, d3]) === 3);
  const del = await api(A.pg, 'DELETE', `/api/posts/${pd.d.id}`);
  check('apagar o post apaga TODAS as fotos (nenhuma órfã)', del.s === 200 && uploadsDe([d1, d2, d3]) === 0, JSON.stringify(del) + ' restam ' + uploadsDe([d1, d2, d3]));
  const img2 = await api(V.pg, 'GET', `/api/img/${encodeURIComponent(d2)}`);
  check('a foto extra apagada não abre mais', img2.s === 404, img2.s);

  /* ===== celular ===== */
  const tela = async (P, vp, tema = 'claro') => {
    const dev = vp ? { ...devices['iPhone 13'], viewport: vp, screen: vp } : devices['iPhone 13'];
    const cx = await br.newContext({ ...dev, serviceWorkers: 'block' }); await cx.addCookies(await P.c.cookies());
    await cx.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); } catch { /* ok */ } }, tema);
    const pg = await cx.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(String(e)));
    const imgs = []; pg.on('request', (r) => { if (/\/api\/img\//.test(r.url())) imgs.push(decodeURIComponent(r.url())); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1500);
    return { cx, pg, erros, imgs };
  };
  /* compositor */
  let t = await tela(A);
  await t.pg.click('[data-action="new-post"]'); await sleep(900);
  check('galeria permite escolher várias de uma vez', await t.pg.evaluate(() => document.getElementById('photoIn').multiple));
  await t.pg.setInputFiles('#photoIn', fotos.slice(0, 3)); await sleep(1600);
  const c3 = await t.pg.evaluate(() => ({ n: document.querySelectorAll('#fotoStrip .fth').length, capa: !!document.querySelector('#fotoStrip .fth:first-child .fcapa'), x: document.querySelectorAll('#fotoStrip .fx').length, mais: !!document.querySelector('#fotoStrip .fmais'), btn: document.getElementById('photoBtn').hidden, info: document.querySelector('.fsinfo').innerText }));
  check('3 escolhidas: miniaturas com "Capa" na 1ª, X em cada uma e "+"', c3.n === 3 && c3.capa && c3.x === 3 && c3.mais && c3.btn && /3 de 5/.test(c3.info), JSON.stringify(c3));
  const ordem = () => t.pg.evaluate(() => [...document.querySelectorAll('#fotoStrip .fth img')].map((i) => i.src));
  const capaNa1 = () => t.pg.evaluate(() => { const c = [...document.querySelectorAll('#fotoStrip .fth')].map((x) => !!x.querySelector('.fcapa')); return c[0] && c.filter(Boolean).length === 1; });
  /* toque de verdade (eventos de toque do aparelho, como no Android e no iPhone), não mouse */
  const cdp = await t.cx.newCDPSession(t.pg);
  const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }] });
  const rolagem = () => t.pg.evaluate(() => [...document.querySelectorAll('.sheet, .sheet *')].reduce((m, x) => m + x.scrollTop, 0) + scrollY);
  const o1 = await ordem();
  let th = await t.pg.$$('#fotoStrip .fth'); let a = await th[0].boundingBox(), b = await th[2].boundingBox();
  const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, sy = await rolagem();
  await toque('touchStart', x0, y0); await sleep(450);
  let meio = null;
  for (let k2 = 1; k2 <= 10; k2++) { await toque('touchMove', x0 + (b.x - a.x) * k2 / 10, y0 + 2); await sleep(35); if (k2 === 6) meio = await t.pg.evaluate(() => ({ drag: !!document.querySelector('.fth.drag'), outras: [...document.querySelectorAll('.fth:not(.drag)')].map((o) => o.style.transform) })); }
  const sy2 = await rolagem();
  await toque('touchEnd', 0, 0); await sleep(500);
  const o2 = await ordem();
  check('toque: segurar ~0,3 s "levanta" a miniatura e as outras abrem espaço', meio && meio.drag && meio.outras.some((x) => /translateX\(-/.test(x)), JSON.stringify(meio));
  check('toque: arrastar com o dedo muda a ordem (a 1ª vai para o 3º lugar)', o2[2] === o1[0] && o2[0] === o1[1], JSON.stringify([o1.map((x) => x.slice(-6)), o2.map((x) => x.slice(-6))]));
  check('toque: arrastar não rolou a tela', sy2 === sy, `${sy} -> ${sy2}`);
  check('"Capa" sempre na 1ª da fila depois de arrastar', await capaNa1());
  check('arrastar não deixa miniatura selecionada por engano', await t.pg.evaluate(() => !document.querySelector('.fth.sel')));
  /* toque rápido e mover (sem segurar) não arrasta: deixa a fileira rolar */
  await toque('touchStart', x0, y0); await toque('touchMove', x0 + 40, y0); await toque('touchEnd', 0, 0); await sleep(300);
  check('toque rápido e mover: não arrasta', JSON.stringify(await ordem()) === JSON.stringify(o2));
  /* setinhas: tocar numa miniatura mostra ◀ ▶ */
  th = await t.pg.$$('#fotoStrip .fth'); a = await th[1].boundingBox();
  await t.pg.touchscreen.tap(a.x + 20, a.y + a.height - 14); await sleep(300);
  const st = await t.pg.evaluate(() => { const s2 = document.querySelector('.fth.sel'); return s2 ? { i: s2.dataset.i, b: [...s2.querySelectorAll('.fmv button')].map((x) => x.textContent + (x.disabled ? '-off' : '')) } : null; });
  check('tocar numa miniatura mostra ◀ ▶', st && st.i === '1' && st.b.join() === '◀,▶', JSON.stringify(st));
  const o3 = await ordem();
  await t.pg.click('.fth.sel .fmv button[data-d="-1"]'); await sleep(300);
  const o4 = await ordem();
  check('◀ move uma casa para a esquerda (vira a capa)', o4[0] === o3[1] && o4[1] === o3[0] && (await capaNa1()), JSON.stringify([o3.map((x) => x.slice(-6)), o4.map((x) => x.slice(-6))]));
  check('na 1ª casa, ◀ fica apagado', await t.pg.evaluate(() => { const b2 = document.querySelector('.fth.sel .fmv button[data-d="-1"]'); return !!b2 && b2.disabled; }));
  await t.pg.click('.fth.sel .fmv button[data-d="1"]'); await sleep(300);
  check('▶ devolve para a direita', JSON.stringify(await ordem()) === JSON.stringify(o3));
  check('miniatura mostra a foto inteira (sem corte)', await t.pg.evaluate(() => getComputedStyle(document.querySelector('#fotoStrip .fth img')).objectFit === 'contain'));
  await t.pg.click('#fotoStrip .fth:nth-child(2) .fx'); await sleep(300);
  check('X tira a foto', await t.pg.evaluate(() => document.querySelectorAll('#fotoStrip .fth').length === 2));
  await t.pg.setInputFiles('#photoIn', fotos.slice(0, 5)); await sleep(2200);
  const c5 = await t.pg.evaluate(() => ({ n: document.querySelectorAll('#fotoStrip .fth').length, mais: !!document.querySelector('#fotoStrip .fmais'), info: document.querySelector('.fsinfo').innerText }));
  check('limite: no máximo 5, o "+" some e aparece o aviso', c5.n === 5 && !c5.mais && /Limite de 5 fotos/.test(c5.info), JSON.stringify(c5));
  await t.pg.click('#fotoStrip .fth:nth-child(5) .fx'); await t.pg.click('#fotoStrip .fth:nth-child(4) .fx'); await sleep(300);
  await t.pg.fill('form[data-form="post"] textarea', 'Publicado pelo app com três fotos de exemplo');
  /* rede lenta: dá para ver "Enviando foto 2 de 3" e "Publicando…"; a 1ª tentativa cai (sem internet) */
  let falha = true, nPost = 0;
  await t.pg.route('**/api/upload**', async (r) => { await sleep(700); return r.continue(); });
  await t.pg.route('**/api/posts', async (r) => { if (r.request().method() !== 'POST') return r.continue(); nPost++; await sleep(900); if (falha) return r.abort('internetdisconnected'); return r.continue(); });
  const fases = [];
  const olha = setInterval(async () => { try { const tx = await t.pg.evaluate(() => { const b2 = document.getElementById('postGo'); return b2 ? `${b2.disabled ? '[off]' : ''}${b2.innerText.trim()}${b2.querySelector('.bspin') ? '[gira]' : ''}` : ''; }); if (tx && fases[fases.length - 1] !== tx) fases.push(tx); } catch { /* ok */ } }, 100);
  await t.pg.evaluate(() => { const b2 = document.getElementById('postGo'); b2.click(); b2.click(); }); /* toque duplo */
  await sleep(5200);
  check('ao tocar: botão desligado, "Publicando…" com o círculo girando', fases.some((x) => x === '[off]Publicando…[gira]'), JSON.stringify(fases));
  check('com várias fotos: mostra "Enviando foto 2 de 3"', fases.some((x) => /Enviando foto 2 de 3/.test(x)), JSON.stringify(fases));
  const er = await t.pg.evaluate(() => ({ msg: (document.getElementById('pubErr') || {}).innerText || '', vis: (() => { const x = document.getElementById('pubErr'), r = x && x.getBoundingClientRect(); return !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; })(), bt: document.getElementById('postGo').innerText.trim(), off: document.getElementById('postGo').disabled, txt: document.querySelector('form[data-form="post"] textarea').value, n: document.querySelectorAll('#fotoStrip .fth').length, aberto: !!document.querySelector('form[data-form="post"]') }));
  check('falhou (sem internet): diz o que houve e oferece "Tentar de novo"', /Não publicou/.test(er.msg) && /internet/i.test(er.msg) && er.bt === 'Tentar de novo' && !er.off, JSON.stringify(er));
  check('falhou: o aviso aparece na tela, acima do botão (não fica escondido)', er.vis, JSON.stringify(er));
  check('falhou: o texto e as 3 fotos continuam lá', er.aberto && /três fotos/.test(er.txt) && er.n === 3, JSON.stringify(er));
  check('toque duplo: só um envio', nPost === 1, nPost);
  falha = false;
  await t.pg.click('#postGo'); await sleep(4000);
  clearInterval(olha);
  const ok2 = await t.pg.evaluate(() => ({ aberto: !!document.querySelector('form[data-form="post"]'), toast: [...document.querySelectorAll('.toast, [role=status]')].map((x) => x.innerText).join('|') }));
  check('tentar de novo: publica, fecha a janela e avisa "Publicado!"', !ok2.aberto && /Publicado!/.test(ok2.toast), JSON.stringify(ok2));
  const novo = sqlj(`SELECT id, image, fotos FROM posts WHERE user_id = '${A.id}' AND text LIKE 'Publicado pelo app%'`);
  check('publicou uma vez só, com a capa e as 2 extras', novo.length === 1 && novo[0].image && JSON.parse(novo[0].fotos || '[]').length === 2, JSON.stringify(novo));
  const topo = await t.pg.evaluate((id) => { const a2 = document.querySelector('main article.post'); return a2 ? a2.dataset.pid === id : null; }, novo[0] && novo[0].id);
  check('o post novo aparece no topo do Início', topo === true, topo);
  await t.pg.unroute('**/api/upload**'); await t.pg.unroute('**/api/posts');
  check('compositor sem erro de JS', t.erros.length === 0, t.erros.join(' | '));
  await t.cx.close();

  /* Início */
  for (const [nome, vp] of [['390', null], ['360', { width: 360, height: 780 }]]) {
    t = await tela(V, vp);
    await t.pg.waitForSelector(`article[data-pid="${P3}"] .pctrack`, { timeout: 15000 }).catch(() => {});
    await t.pg.evaluate((id) => { document.querySelector('main').style.paddingBottom = '900px'; const w = document.querySelector(`article[data-pid="${id}"] .pcar`); if (w) window.scrollTo(0, w.getBoundingClientRect().top + scrollY - 112); }, P3); await sleep(900);
    const f = await t.pg.evaluate((id) => {
      const ar = document.querySelector(`article[data-pid="${id}"]`); if (!ar) return null;
      const w = ar.querySelector('.pcar'), dots = ar.querySelector('.pdots'), cnt = ar.querySelector('.pcnt'), nav = document.querySelector('nav.nav').getBoundingClientRect();
      const tabs = [...document.querySelectorAll('header, .feedtabs, .ftabs, [role=tablist]')].filter((x) => getComputedStyle(x).position === 'sticky' || getComputedStyle(x).position === 'fixed').reduce((m, x) => Math.max(m, x.getBoundingClientRect().bottom), 0);
      return { cnt: cnt && cnt.innerText, dots: dots && dots.children.length, on: dots && [...dots.children].findIndex((d) => d.classList.contains('on')), src: [...w.querySelectorAll('.pcs img')].map((i) => !!i.getAttribute('src')), altura: w.getBoundingClientRect().height, dotsBottom: dots.getBoundingClientRect().bottom, navTop: nav.top, innerH: innerHeight, livre: nav.top - tabs };
    }, P3);
    check(`${nome}: contador "1/3" e 3 bolinhas, a 1ª marcada`, f && f.cnt === '1/3' && f.dots === 3 && f.on === 0, JSON.stringify(f));
    check(`${nome}: só a 1ª foto baixou (as outras esperam)`, f && f.src[0] && !f.src[1] && !f.src[2], JSON.stringify(f && f.src));
    const inteira = await t.pg.evaluate((id) => { const w = document.querySelector(`article[data-pid="${id}"] .pcar`); const im = w.querySelector('.pcs img'); return { fit: getComputedStyle(im).objectFit, fundo: getComputedStyle(w).backgroundColor }; }, P3);
    check(`${nome}: cada foto aparece inteira (sem corte), com fundo neutro nas sobras`, inteira.fit === 'contain' && inteira.fundo !== 'rgba(0, 0, 0, 0)', JSON.stringify(inteira));
    check(`${nome}: foto + bolinhas cabem entre as abas e a barra de baixo`, f && f.altura + 24 <= f.livre, JSON.stringify(f));
    await t.pg.evaluate((id) => { const tr = document.querySelector(`article[data-pid="${id}"] .pctrack`); tr.scrollTo({ left: tr.clientWidth, behavior: 'instant' }); }, P3); await sleep(900);
    const g = await t.pg.evaluate((id) => { const ar = document.querySelector(`article[data-pid="${id}"]`); return { cnt: ar.querySelector('.pcnt').innerText, on: [...ar.querySelector('.pdots').children].findIndex((d) => d.classList.contains('on')), src: [...ar.querySelectorAll('.pcs img')].map((i) => !!i.getAttribute('src')) }; }, P3);
    check(`${nome}: passando para a 2ª: "2/3", 2ª bolinha, e a 3ª começa a baixar`, g.cnt === '2/3' && g.on === 1 && g.src[1] && g.src[2], JSON.stringify(g));
    if (nome === '390') {
      const um1c = await t.pg.evaluate((id) => { const ar = document.querySelector(`article[data-pid="${id}"]`); return ar ? { car: !!ar.querySelector('.pcar'), wrap: !!ar.querySelector('.pimgwrap') } : null; }, p1.d.id);
      check('post de uma foto: sem carrossel, como hoje', um1c && !um1c.car && um1c.wrap, JSON.stringify(um1c));
      /* igual à foto única de hoje: no Início, um toque não abre nada e dois toques dão o ⚡ */
      await t.pg.evaluate((id) => document.querySelectorAll(`article[data-pid="${id}"] .pcs`)[1].click(), P3); await sleep(700);
      check('Início: um toque na foto não abre nada (igual à foto única)', await t.pg.evaluate(() => !document.querySelector('.overlay.zoom')));
      await t.pg.evaluate((id) => { const b = document.querySelectorAll(`article[data-pid="${id}"] .pcs`)[1]; b.click(); setTimeout(() => b.click(), 80); }, P3); await sleep(1500);
      const lk = await api(V.pg, 'GET', `/api/posts?one=${P3}`);
      check('Início: dois toques dão o ⚡ (igual à foto única)', lk.d.posts[0].liked === true, JSON.stringify({ liked: lk.d.posts[0].liked }));
    }
    check(`${nome}: sem erro de JS`, t.erros.length === 0, t.erros.join(' | '));
    await t.cx.close();
  }
  /* grade do perfil, salvos, chat */
  t = await tela(A, null, 'escuro');
  await t.pg.evaluate(() => document.querySelector('nav.nav [data-t="perfil"]').click()); await sleep(1500);
  /* no celular a grade já vem selecionada e junta tudo (perfil-grade): o ícone de várias fotos é o .g3m */
  const gr = await t.pg.evaluate(() => [...document.querySelectorAll('main.prof .g3 .g3i')].map((x) => !!x.querySelector('.g3m')));
  check('grade do perfil: ícone de várias fotos só nos posts com várias', gr.filter(Boolean).length === 3 && gr.some((x) => !x), JSON.stringify(gr));
  await t.cx.close();
  t = await tela(V);
  await t.pg.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'open-saved'; document.body.appendChild(b); b.click(); b.remove(); }); await sleep(1600);
  check('salvos: miniatura com o ícone de várias fotos', await t.pg.evaluate(() => !!document.querySelector('.sheet .svth img') && !!document.querySelector('.sheet .svth .pmulti')));
  await t.pg.goBack(); await sleep(500);
  await t.pg.evaluate(() => [...document.querySelectorAll('[data-action=open-inbox]')].find((x) => x.offsetParent).click()); await sleep(1500);
  await t.pg.click('[data-action="chat-open"]'); await sleep(2000);
  const ch = await t.pg.evaluate(() => { const m = document.querySelector('[data-action="chat-post"] .pmulti'); return m ? m.innerText.trim() : ''; });
  check('chat: cartão mostra o ícone e "+2"', ch === '+2', ch);
  await t.pg.click('[data-action="chat-post"]'); await sleep(2500);
  check('publicação aberta: mesmo carrossel, com "1/3"', await t.pg.evaluate(() => { const c = document.querySelector('.pvpost .pcnt'); return !!c && c.innerText === '1/3'; }));
  check('publicação aberta: foto inteira (sem corte)', await t.pg.evaluate(() => getComputedStyle(document.querySelector('.pvpost .pcs img')).objectFit === 'contain'));
  check('publicação aberta: contador e bolinhas visíveis na tela', await t.pg.evaluate(() => { const c = document.querySelector('.pvpost .pcnt').getBoundingClientRect(), d = document.querySelector('.pvpost .pdots').getBoundingClientRect(); return c.top >= 0 && d.bottom <= innerHeight; }));
  await t.pg.evaluate(() => document.querySelector('.pvpost .pcs').click()); await sleep(900);
  check('publicação aberta: tocar na foto amplia', await t.pg.evaluate(() => !!document.querySelector('.overlay.zoom')));
  await t.pg.goBack(); await sleep(700);
  check('voltar fecha só a foto ampliada (a publicação continua aberta)', await t.pg.evaluate(() => !document.querySelector('.overlay.zoom') && !!document.querySelector('.pvpost')));
  check('telas sem erro de JS', t.erros.length === 0, t.erros.join(' | '));
  await t.cx.close();

  console.log(`\n${ok} OK, ${fail} FALHA`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
