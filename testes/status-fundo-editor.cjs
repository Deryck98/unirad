/* Fundo do editor de post no status = fundo do status publicado, e o feed nunca aparece atrás do editor.
   1) a cor sorteada já aparece no editor, é a que fica guardada no status e a que se vê ao assistir (o mesmo degradê; e o mesmo
      tom na tela, medido na captura); com foto, o fundo é a foto desfocada, no mesmo tom;
   2) escondendo o feed, a tela do editor não muda nem um pixel (antes, no escuro e sem foto, o feed aparecia apagado atrás).
   Conta pessoal, UniRad (atuando como UniRad) e anônimo; com e sem foto; 360 e 390; claro e escuro; e um status com outra cor.
   Antes: falha. Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/status-fundo-editor.cjs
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
const LEG = 'Dica de posicionamento: confira a centralização, o tamanho do campo e a identificação do lado antes de disparar. Vale para todo exame do plantão. Antes de repetir a exposição, veja se dá para aproveitar a imagem e anote o motivo da repetição no livro do setor.';

(async () => {
  try { sql("DELETE FROM pw_log; DELETE FROM stories WHERE user_id = 'unirad'"); } catch { /* ok */ } /* banco local: sem status do UniRad de rodadas antigas */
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
  const OPS = ['Manhã', 'Tarde', 'Noite', 'Só plantão de fim de semana'], PER = 'Qual turno você prefere? Conte nos comentários o porquê.';
  const pTxt = await posta(A, { text: LEG }), pEnq = await posta(A, { cat: 'enquete', poll: OPS, text: PER });
  const lisa = async (x, a) => foto(x.pg, 800, 800, a, a), pFot = await posta(A, { text: LEG, image: await lisa(A, '#1d4ed8') }), pOff = await posta(F, { text: LEG, image: await lisa(F, '#b45309'), official: true }, O);
  const pAno = await posta(A, { text: LEG, anon: true }), pEst = await posta(E, { cat: 'enquete', poll: OPS.slice(0, 2), text: PER, anon: true });
  const pOfc = await posta(F, { text: LEG, official: true }, O);

  /* tom da tela longe do cartão: média de um quadradinho nas duas beiradas, no meio da altura */
  const lupa = await (await br.newContext()).newPage();
  const tom = (png, f) => lupa.evaluate(async ([b, f]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const n = Math.round(i.width * 0.02), y = Math.round(i.height * f), s = [0, 0, 0]; for (const x of [n, i.width - 2 * n]) { const d = g.getImageData(x, y, n, n).data; for (let k = 0; k < d.length; k += 4) for (let q = 0; q < 3; q++) s[q] += d[k + q] / (d.length / 2); } return s.map(Math.round); }, [png.toString('base64'), f]);
  const mudou = (a, b) => lupa.evaluate(async ([a, b]) => { const f = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; }; const x = await f(a), y = await f(b); let n = 0; for (let k = 0; k < x.length; k += 4) if (Math.abs(x[k] - y[k]) + Math.abs(x[k + 1] - y[k + 1]) + Math.abs(x[k + 2] - y[k + 2]) > 6) n++; return n; }, [a.toString('base64'), b.toString('base64')]);
  const junta = async (nome, a, b) => { if (!CAP) return; const c = await br.newContext(); const p = await c.newPage(); const u = (x) => 'data:image/png;base64,' + x.toString('base64');
    await p.setContent(`<body style="margin:0;display:inline-flex;gap:16px;background:#fff"><img src="${u(a)}" style="height:1266px"><img src="${u(b)}" style="height:1266px"></body>`); await p.waitForTimeout(200); await p.locator('body').screenshot({ path: path.join(CAP, `${nome}${SUF}.png`) }); await c.close(); };
  const abreEditor = async (pg, pid) => {
    await pg.goto(B + '/?post=' + pid); await pg.waitForSelector('.pvov [data-action="share-post"]', { timeout: 20000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
    await pg.tap('.pvov [data-action="share-post"]'); await pg.tap('[data-action="post-to-status"]'); await pg.waitForSelector('#sedCartao'); await pg.waitForTimeout(400);
  };
  /* publica e abre o próprio status recém-publicado (o último) */
  const publica = async (pg, atuar) => {
    const resp = pg.waitForResponse((r) => r.url().endsWith('/api/stories') && r.request().method() === 'POST'); await pg.tap('[data-action="stedit-send"]'); const r = await resp; const id = (await r.json()).id; await abreUltimo(pg, atuar); return id;
  };
  const abreUltimo = async (pg, atuar) => {
    await pg.goto(B + '/'); const sel = `[data-action="st-open"][aria-label="${atuar ? 'Ver status do UniRad' : 'Ver seu status'}"]`; await pg.waitForSelector(sel, { timeout: 20000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
    await pg.tap(sel); await pg.waitForSelector('#stv'); const larg = pg.viewportSize().width;
    for (let i = 0; i < 12; i++) { const n = await pg.evaluate(() => [document.querySelectorAll('#stv .stprog i.done').length, document.querySelectorAll('#stv .stprog i').length]); if (n[0] >= n[1] - 1) break; await pg.touchscreen.tap(larg - 8, 330); await pg.waitForTimeout(150); }
    await pg.waitForSelector('#stv .stcard'); await pg.waitForTimeout(400);
  };
  /* [nome, conta, atuando, post, largura, tema, com foto] */
  const casos = [
    ['texto-390-claro', A, false, pTxt, 390, 'claro', false], ['enquete-390-escuro', A, false, pEnq, 390, 'escuro', false], ['texto-360-escuro', A, false, pTxt, 360, 'escuro', false], ['foto-390-claro', A, false, pFot, 390, 'claro', true],
    ['unirad-texto-390-escuro', F, true, pOfc, 390, 'escuro', false], ['unirad-foto-360-escuro', F, true, pOff, 360, 'escuro', true], ['unirad-texto-360-claro', F, true, pOfc, 360, 'claro', false],
    ['anonimo-texto-390-escuro', E, false, pAno, 390, 'escuro', false], ['estudante-anonimo-enquete-360-claro', E, false, pEst, 360, 'claro', false]
  ];
  const cores = new Set(), sbDe = (c) => (String(c).match(/\bsb(\d+)\b/) || [])[1];
  const roda = async ([nome, x, atu, pid, larg, tema, comFoto]) => {
    const { c, pg } = await ctx(larg, tema, atu, x.estado); let corpo = null; pg.on('request', (r) => { if (r.url().endsWith('/api/stories') && r.method() === 'POST') corpo = r.postDataJSON(); });
    await abreEditor(pg, pid); await pg.waitForFunction(() => [...document.querySelectorAll('#sed img')].every((i) => i.complete)); await pg.waitForTimeout(400);
    const fundo = (sel) => pg.$eval(sel, (e) => ({ cls: e.className, img: getComputedStyle(e).backgroundImage })), e = await fundo('#sed .sed-fundo'), f1 = await pg.screenshot();
    /* esconde tudo o que está atrás do editor: a tela tem que continuar igual (uns poucos pixels são só o serrilhado das letras) */
    await pg.evaluate(() => { for (let e = document.getElementById('sed'); e && e !== document.body; e = e.parentElement) for (const i of e.parentElement.children) if (i !== e && i.style) { i.dataset.v = i.style.visibility || '-'; i.style.visibility = 'hidden'; } }); await pg.waitForTimeout(100);
    const n = await mudou(f1, await pg.screenshot()); check(nome + ': o feed não aparece atrás do editor', n < 20, n + ' pixels');
    await pg.evaluate(() => document.querySelectorAll('[data-v]').forEach((i) => { i.style.visibility = i.dataset.v === '-' ? '' : i.dataset.v; }));
    await publica(pg, atu); const v = await fundo('#stcanvas'); await pg.evaluate(() => document.getElementById('stv').classList.add('paused')); const f2 = await pg.screenshot();
    if (CAP) await junta(nome, f1, f2);
    check(nome + ': a cor do editor é a que foi guardada e a que se vê ao assistir', sbDe(e.cls) != null && +sbDe(e.cls) === (corpo || {}).bg && sbDe(e.cls) === sbDe(v.cls) && e.img === v.img && /gradient/.test(e.img), JSON.stringify([e, (corpo || {}).bg, v]));
    const t1 = await tom(f1, 0.45), t2 = await tom(f2, 0.45), d = Math.max(...t1.map((q, k) => Math.abs(q - t2[k])));
    check(`${nome}: mesmo tom na tela${comFoto ? ' (a foto desfocada)' : ''}`, d <= 12, JSON.stringify([t1, t2]));
    if (/anonimo/.test(nome)) { const h = await pg.$eval('#stv .stcard', (q) => q.outerHTML); check(nome + ': nunca mostra quem escreveu', /(Profissional|Estudante) anônimo/.test(h) && !h.includes(av) && !/Autora Exemplo|Aluno Exemplo/.test(h)); }
    check(nome + ': sem erro de script', !pg.erros.length, pg.erros.join(' | ')); cores.add(sbDe(e.cls)); await c.close();
  };
  const guarda = (p) => p.catch((e) => check('roteiro completo', false, String(e.message).split('\n')[0]));
  await Promise.all([A, F, E].map(async (x) => { for (const k of casos.filter((k) => k[1] === x)) await guarda(roda(k)); }));
  check('a cor continua sorteada (não é sempre a mesma)', cores.size > 1, [...cores].join());
  /* status já publicado com outra cor continua com a cor dele */
  await guarda((async () => { const V = await conta('Visita Exemplo'); await api(V.pg, 'POST', '/api/stories', { fromPost: pTxt, bg: 9, anon: false }); const { c, pg } = await ctx(390, 'claro', false, V.estado); await abreUltimo(pg, false); check('status antigo: abre com a cor em que foi publicado', sbDe(await pg.$eval('#stcanvas', (e) => e.className)) === '9'); await c.close(); })());
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
