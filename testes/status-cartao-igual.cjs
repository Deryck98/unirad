/* Post compartilhado no status: o cartão que se vê ao assistir é IGUAL ao que a pessoa montou no editor.
   O caminho é o da pessoa: abre o post, Compartilhar, "Compartilhar no meu status", toca no cartão (cabeçalho e legenda
   aparecem), arrasta, publica e abre o status. O cartão do editor e o do visualizador são comparados: mesmo conteúdo, mesmas
   cores e letras, mesma posição e mesmo tamanho (na proporção da tela).
   Casos: autor com foto, UniRad (atuando como UniRad), profissional anônimo e estudante anônimo; 360 e 390; claro e escuro;
   sem tocar no cartão (só a foto com o @autor); status antigo, sem os dados do cartão; aberto pelo chat; gestos.
   Antes (main): falha. Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/status-cartao-igual.cjs
   Com CAP=pasta, guarda as capturas do editor e do visualizador lado a lado. */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
const CAP = process.env.CAP || '', SUF = process.env.SUF || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe' }).toString();
const tag = [...Array(5)].map(() => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
const LEG = 'Dica de posicionamento: confira a centralização, o tamanho do campo e a identificação do lado antes de disparar. Vale para todo exame do plantão.';

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch();
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b, h });
  const O = { 'x-atuar': 'unirad' };
  const ctx = async (larg, tema, atuar, estado) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: larg, height: larg === 360 ? 640 : 844 }, serviceWorkers: 'block', colorScheme: tema === 'escuro' ? 'dark' : 'light', ...(estado ? { storageState: estado } : {}) });
    await c.addInitScript(({ t, a }) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); if (a) sessionStorage.setItem('unirad-atuar', '1'); } catch { /* ok */ } }, { t: tema, a: atuar });
    const pg = await c.newPage(); pg.erros = []; pg.on('pageerror', (e) => pg.erros.push(e.message)); await pg.goto(B + '/api/health'); return { c, pg };
  };
  const conta = async (nome, role = 'Técnico em Radiologia') => {
    const x = await ctx(390, 'claro'); const email = `ci${Math.random().toString(36).slice(2, 10)}@exemplo.com`;
    const est = role !== 'Técnico em Radiologia';
    const r = await api(x.pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (r.s !== 201) throw new Error('cadastro ' + r.s + JSON.stringify(r.d));
    const id = r.d.user.id;
    return { ...x, id, est, estado: await x.c.storageState() };
  };
  const foto = (pg, w, h, a, b) => pg.evaluate(async ({ w, h, a, b }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, w, h); g.strokeStyle = b; g.lineWidth = w / 30; g.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88); g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) * 0.25, 0, 7); g.stroke(); const bl = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); return (await (await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: bl })).json()).key; }, { w, h, a, b });

  const A = await conta('Autora Exemplo'), F = await conta('Fundador Exemplo'), E = await conta('Aluno Exemplo', 'est');
  const av = await foto(A.pg, 200, 200, '#7c3aed', '#fde68a');
  sql(`UPDATE users SET verified = 1, is_private = 0, avatar = '${av}' WHERE id = '${A.id}'; UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'; UPDATE users SET role = 'Estudante de Radiologia' WHERE id = '${E.id}'`);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  F.estado = await F.c.storageState();
  const posta = async (x, corpo, h) => { const r = await api(x.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, ...corpo }, h); const id = r.d && (r.d.id || (r.d.post && r.d.post.id)); if (!id) throw new Error('post ' + r.s + JSON.stringify(r.d)); return id; };
  const em = await foto(A.pg, 800, 1000, '#1d4ed8', '#fbbf24');
  const pNor = await posta(A, { text: LEG, image: em });
  const pCur = await posta(A, { text: 'Legenda curta.', image: await foto(A.pg, 1000, 600, '#0f766e', '#ffffff') });
  const pAno = await posta(A, { text: LEG, image: await foto(A.pg, 800, 800, '#9f1239', '#fecdd3'), anon: true });
  const pEst = await posta(E, { text: LEG, image: await foto(E.pg, 800, 800, '#334155', '#e2e8f0'), anon: true });
  const pOfc = await posta(F, { text: LEG, image: await foto(F.pg, 800, 1000, '#14532d', '#bbf7d0'), official: true }, O);

  /* o cartão medido: conteúdo, estilo das letras e das cores, e a geometria em fração da tela do status */
  const mede = (pg, raiz) => pg.evaluate((raiz) => {
    const pal = document.querySelector(raiz), c = pal.querySelector('.sed-cartao') || pal.querySelector('.stcard'); if (!c) return null;
    const R = pal.getBoundingClientRect(), W = 1, q = c.getBoundingClientRect(), i = c.querySelector('img:not(.avatar)'), v = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;
    const st = (s) => { const e = c.querySelector(s); if (!v(e)) return null; const g = getComputedStyle(e); return [g.color, g.fontSize, g.fontWeight, g.lineHeight, g.fontFamily].join('|'); };
    const cab = c.querySelector('.sed-cab'), av = cab && cab.querySelector('.avatar,.avofc'), g = getComputedStyle(c);
    return {
      texto: { cab: v(cab) ? cab.innerText.trim() : null, mini: v(c.querySelector('.sed-mini')) ? c.querySelector('.sed-mini').innerText.trim() : null, autor: v(c.querySelector('.sed-autor')) ? c.querySelector('.sed-autor').innerText.trim() : null, txt: v(c.querySelector('.sed-txt')) },
      avatar: v(av) ? av.className + '|' + (av.tagName === 'IMG' ? av.getAttribute('data-k') : '') : null, selo: v(c.querySelector('.sed-cab .ochk')), foto: i && i.getAttribute('src'),
      estilo: { fundo: g.backgroundColor, canto: g.borderRadius, sombra: g.boxShadow, cab: st('.sed-cab b'), mini: st('.sed-mini'), mais: st('.sed-mini span'), autor: st('.sed-autor') },
      R: [R.width, R.height], cx: q.left + q.width / 2 - R.left - R.width / 2, cy: q.top + q.height / 2 - R.top - R.height / 2, w: q.width, h: q.height, iw: i.getBoundingClientRect().width, ih: i.getBoundingClientRect().height, tf: new DOMMatrix(getComputedStyle(c.closest('.stcard') || c).transform), W
    };
  }, raiz).then((m) => m && ({ ...m, giro: Math.round(Math.atan2(m.tf.b, m.tf.a) * 1800 / Math.PI) / 10 }));
  const compara = (n, e, v) => {
    if (!e || !v) return check(n + ': cartão nos dois lados', false, JSON.stringify([!!e, !!v]));
    check(n + ': mesmo conteúdo', JSON.stringify([e.texto, e.avatar, e.selo, e.foto]) === JSON.stringify([v.texto, v.avatar, v.selo, v.foto]), JSON.stringify([e.texto, e.avatar, e.selo, v.texto, v.avatar, v.selo]));
    check(n + ': mesmas letras e cores', JSON.stringify(e.estilo) === JSON.stringify(v.estilo), JSON.stringify([e.estilo, v.estilo]));
    const k = Math.min(v.R[0] / e.R[0], v.R[1] / e.R[1]), dif = [v.cx - e.cx * k, v.cy - e.cy * k, v.w - e.w * k, v.h - e.h * k, v.iw - e.iw * k, v.ih - e.ih * k];
    check(n + ': mesmo lugar e tamanho', dif.every((x) => Math.abs(x) <= 2), JSON.stringify(dif.map((x) => +x.toFixed(1))));
    check(n + ': mesmo giro', Math.abs(e.giro - v.giro) < 0.5, `${e.giro} / ${v.giro}`);
  };
  const junta = async (nome, a, b) => { if (!CAP) return; const c = await br.newContext(); const p = await c.newPage(); const u = (x) => 'data:image/png;base64,' + x.toString('base64');
    await p.setContent(`<body style="margin:0;display:inline-flex;gap:16px;background:#fff"><img src="${u(a)}" style="height:1266px"><img src="${u(b)}" style="height:1266px"></body>`); await p.waitForTimeout(200); await p.locator('body').screenshot({ path: path.join(CAP, `${nome}${SUF}.png`) }); await c.close(); };
  const abreEditor = async (pg, pid) => {
    await pg.goto(B + '/?post=' + pid); await pg.waitForSelector('.pvov [data-action="share-post"]', { timeout: 20000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
    await pg.tap('.pvov [data-action="share-post"]'); await pg.tap('[data-action="post-to-status"]'); await pg.waitForSelector('#sedCartao .sed-img');
    await pg.waitForFunction(() => { const i = document.querySelector('#sedCartao .sed-img'); return i.complete && i.offsetWidth > 60; }); await pg.waitForTimeout(400);
  };
  /* publica e abre o próprio status recém-publicado (o último) */
  const publica = async (pg, atuar) => {
    const resp = pg.waitForResponse((r) => r.url().endsWith('/api/stories') && r.request().method() === 'POST'); await pg.tap('[data-action="stedit-send"]'); const r = await resp; const id = (await r.json()).id; await abreUltimo(pg, atuar); return id;
  };
  const abreUltimo = async (pg, atuar) => {
    await pg.goto(B + '/'); const sel = `[data-action="st-open"][aria-label="${atuar ? 'Ver status do UniRad' : 'Ver seu status'}"]`; await pg.waitForSelector(sel, { timeout: 20000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
    await pg.tap(sel); await pg.waitForSelector('#stv'); const larg = pg.viewportSize().width;
    for (let i = 0; i < 12; i++) { const n = await pg.evaluate(() => [document.querySelectorAll('#stv .stprog i.done').length, document.querySelectorAll('#stv .stprog i').length]); if (n[0] >= n[1] - 1) break; await pg.touchscreen.tap(larg - 8, 330); await pg.waitForTimeout(150); }
    await pg.waitForFunction(() => { const i = document.querySelector('#stv .stcard img:not(.avatar)'); return i && i.complete && i.offsetWidth > 60; }, null, { timeout: 8000 }).catch(() => {}); await pg.waitForTimeout(400);
  };
  const arrasta = async (pg, dx, dy) => { const q = await pg.locator('#sedCartao').boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2; await pg.mouse.move(x, y); await pg.mouse.down(); for (let i = 1; i <= 8; i++) await pg.mouse.move(x + dx * i / 8, y + dy * i / 8); await pg.mouse.up(); await pg.waitForTimeout(350); };
  /* pinça e giro com dois dedos: diminui para 3/4 e gira 12 graus */
  const gira = async (pg) => { const q = await pg.locator('#sedCartao').boundingBox(), cx = q.x + q.width / 2, cy = q.y + q.height / 2, cdp = await pg.context().newCDPSession(pg);
    const d = (r, a) => [0, 180].map((m, id) => ({ x: cx + r * Math.cos((a + m) * Math.PI / 180), y: cy + r * Math.sin((a + m) * Math.PI / 180), id })), ev = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await ev('touchStart', d(100, 0)); for (let i = 1; i <= 12; i++) await ev('touchMove', d(100 - 25 * i / 12, 12 * i / 12)); await ev('touchEnd', []); await pg.waitForTimeout(350); };

  /* [nome, conta, atuando, post, largura, tema, toca no cartão, mexe] */
  const casos = [
    ['autor-390-claro', A, false, pNor, 390, 'claro', true, false],
    ['autor-360-escuro', A, false, pNor, 360, 'escuro', true, true],
    ['so-a-foto-390-claro', A, false, pCur, 390, 'claro', false, true],
    ['unirad-390-claro', F, true, pOfc, 390, 'claro', true, false],
    ['unirad-360-escuro', F, true, pOfc, 360, 'escuro', true, true],
    ['anonimo-390-escuro', E, false, pAno, 390, 'escuro', true, true],
    ['estudante-anonimo-360-claro', E, false, pEst, 360, 'claro', true, false]
  ];
  const ids = {};
  const roda = async ([nome, x, atu, pid, larg, tema, toca, mexe]) => {
    const { c, pg } = await ctx(larg, tema, atu, x.estado);
    await abreEditor(pg, pid); if (toca) { await pg.tap('#sedCartao'); await pg.waitForTimeout(150); }
    if (mexe) { await arrasta(pg, 24, -46); await gira(pg); await pg.waitForTimeout(100); }
    const e = await mede(pg, '#sedPalco'), f1 = await pg.screenshot();
    ids[nome] = await publica(pg, atu); const v = await mede(pg, '#stcanvas');
    await pg.evaluate(() => document.getElementById('stv').classList.add('paused')); await junta(nome, f1, await pg.screenshot());
    compara(nome, e, v);
    if (nome === 'autor-390-claro') check('autor: cabeçalho com nome e foto, legenda com "mais"', v && new RegExp('Autora Exemplo').test(v.texto.cab || '') && /mais$/.test(v.texto.mini || '') && !!v.avatar && v.avatar.endsWith(av) && !v.texto.autor, JSON.stringify(v && v.texto));
    if (nome === 'autor-390-claro') { const m = await ctx(360, 'claro', false, x.estado); await abreUltimo(m.pg, false); compara('quem assiste num celular menor (360)', e, await mede(m.pg, '#stcanvas')); await m.c.close(); }
    if (/^unirad/.test(nome)) check(nome + ': logo e selo oficial', v && v.texto.cab === 'UniRad' && /avofc/.test(v.avatar || '') && v.selo, JSON.stringify(v && [v.texto, v.avatar, v.selo]));
    if (/anonimo/.test(nome)) { const h = await pg.evaluate(() => document.getElementById('stv').querySelector('.stcard').outerHTML); check(nome + ': nunca mostra quem escreveu', v && /^(Profissional|Estudante) anônimo$/.test(v.texto.cab || '') && !h.includes(av) && !/Autora Exemplo|Aluno Exemplo/.test(h), JSON.stringify(v && v.texto)); }
    check(nome + ': sem erro de script', !pg.erros.length, pg.erros.join(' | '));
    if (nome === 'autor-360-escuro') {
      /* regras de toque: 1º toque mostra "Veja o post" e pausa; segurar esconde tudo; o 2º abre; deslizar fecha */
      const vis = () => pg.$eval('#stv .stvp', (b) => getComputedStyle(b).visibility === 'visible'); const pausa = () => pg.$eval('#stv', (e) => e.classList.contains('paused'));
      await pg.evaluate(() => document.getElementById('stv').classList.remove('paused'));
      const q = await pg.locator('#stv .stcard').boundingBox(), cx = q.x + q.width / 2, cy = q.y + q.height / 2;
      await pg.touchscreen.tap(cx, q.y + 40); await pg.waitForTimeout(300); check('1º toque: mostra "Veja o post" e pausa', (await vis()) && (await pausa())); if (CAP) await pg.screenshot({ path: path.join(CAP, `veja-o-post-360-escuro${SUF}.png`) });
      await pg.touchscreen.tap(cx, cy); await pg.waitForTimeout(300);
      await pg.mouse.move(cx, cy); await pg.mouse.down(); await pg.waitForTimeout(450); check('segurar: pausa e esconde tudo', await pg.$eval('#stv', (e) => e.classList.contains('segura') && e.classList.contains('paused'))); await pg.mouse.up(); await pg.waitForTimeout(200);
      check('soltar: não abre nada', !(await vis()) && !(await pg.$('.pvov')));
      await pg.waitForTimeout(700); await pg.touchscreen.tap(cx, cy); await pg.waitForTimeout(300); await pg.tap('#stv .stvp'); check('2º toque: abre o post', !!(await pg.waitForSelector('.pvov article.post', { timeout: 8000 }).catch(() => null)));
      await pg.goBack(); await pg.waitForTimeout(600); await pg.mouse.move(cx, cy); await pg.mouse.down(); for (let i = 1; i <= 8; i++) await pg.mouse.move(cx, cy + 22 * i); await pg.mouse.up(); await pg.waitForTimeout(500); check('deslizar para baixo no cartão: fecha', !(await pg.$('#stv')));
    }
    await c.close();
  };
  /* contas diferentes ao mesmo tempo; na mesma conta, um de cada vez (o status aberto é sempre o último) */
  const guarda = (p) => p.catch((e) => check('roteiro completo', false, String(e.message).split('\n')[0]));
  await Promise.all([A, F, E].map(async (x) => { for (const k of casos.filter((k) => k[1] === x)) await guarda(roda(k)); }));

  /* status antigo: sem nada guardado, e só com a posição (como a main grava hoje). Abre com o cartão completo, inteiro na tela */
  const antigo = async (nome, stk) => {
    const V = await conta('Visita Exemplo');
    const r = await api(V.pg, 'POST', '/api/stories', { fromPost: pNor, bg: 1, anon: false, ...(stk ? { stickers: stk } : {}) });
    const { c, pg } = await ctx(390, 'claro', false, V.estado); await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await pg.tap('[data-action="st-open"][aria-label="Ver seu status"]'); await pg.waitForSelector('#stv .stcard'); await pg.waitForTimeout(700);
    const v = await mede(pg, '#stcanvas'), q = await pg.locator('#stv .stcard').boundingBox();
    check(`${nome}: abre com cabeçalho, foto inteira e legenda`, r.s === 201 && v && !!v.texto.cab && !!v.texto.mini && Math.abs(v.iw / v.ih - 0.8) < 0.02 && q.x >= 0 && q.x + q.width <= 390 && q.y > 0 && q.y + q.height < 844 && !pg.erros.length, JSON.stringify([r.s, v && v.texto, q]));
    await c.close(); await V.c.close();
  };
  await guarda(antigo('status antigo sem dados do cartão')); await guarda(antigo('status antigo só com a posição', { w: 390, h: 732, items: [{ k: 'img', x: 0, y: 0.02, s: 1, r: 0, cw: 258, ch: 323 }] }));

  /* o mesmo status aberto pelo chat: mesmo cartão */
  await guarda((async () => {
    const V = await conta('Colega Exemplo'); await api(V.pg, 'POST', `/api/users/${A.id}/follow`); const cv = await api(A.pg, 'POST', '/api/chats', { userId: V.id }); const cid = cv.d.id;
    const s = await api(A.pg, 'POST', `/api/chats/${cid}/messages`, { kind: 'story', ref: ids['autor-360-escuro'] }); const r = await api(V.pg, 'GET', `/api/chats/${cid}`); const m = ((r.d && r.d.messages) || []).map((y) => y.story).find(Boolean), it = m && m.stickers && m.stickers.items[0];
    check('aberto pelo chat: leva a foto do autor, o lugar e o jeito do cartão', !!it && it.d === 1 && Math.abs((((it.r % 360) + 360) % 360) - 12) < 2 && m.post.avatar === av, JSON.stringify([cv.s, s.s, m]));
  })());
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
