/* Ajustes do visualizador de status (celular). Toque de verdade pela tela de toque do navegador; 390 e 360 px, claro e
   escuro; teclado simulado diminuindo a altura da tela (como o Android com interactive-widget=resizes-content).
   Confere: pílula transparente só com contorno branco, redonda, que esconde o que passa dela, e o campo sem fundo, sem
   borda e sem destaque de foco (no escuro o campo ficava pintado e vazava), sem passar da borda, aberto e fechado;
   escrevendo: status mais escuro, emojis soltos (sem caixa) no meio da imagem, 2 fileiras de 3 com a segunda deslocada,
   pílula encostada no teclado; tocar num emoji: envia, o teclado fecha, o status volta a andar e o emoji aparece grande e
   sobe sumindo em ~1 s (parado com "reduzir movimento"); sombra suave no alto atrás da foto, do nome e das barrinhas;
   fechado: raio, 😂 e compartilhar fora da pílula.
   Uso: node testes/status-visualizador-ajustes.cjs (servidor local ligado; CAPTURA=1 salva em previas/status-visualizador-ajustes) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
/* nomes inventados */
const NOMES = ['Marina Leal', 'Caio Menezes', 'Rita Moura'];

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v256 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 256);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sva${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const AUT = await conta('Marina Leal'), EU = await conta('Caio Menezes'), ANO = await conta('Rita Moura');
  await api(EU.pg, 'POST', `/api/users/${AUT.id}/follow`); await api(AUT.pg, 'POST', `/api/users/${EU.id}/follow`);
  /* foto desenhada em pé (9:16), enviada como o app envia */
  const key = await AUT.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 1280); g.addColorStop(0, '#3c7de8'); g.addColorStop(1, '#14336e'); x.fillStyle = g; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#ffe59a'; x.beginPath(); x.arc(360, 560, 200, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; });
  const st = await api(AUT.pg, 'POST', '/api/stories', { image: key, caption: 'Equipe da noite', text: 'Equipe da noite', bg: 0, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, { k: 'poll', x: 0, y: 0.12, s: 1, r: 0, q: 'Vai ter café no plantão?', ops: ['Sim', 'Não'] }] } });
  await api(ANO.pg, 'POST', '/api/stories', { text: 'Status anônimo de teste', bg: 2, anon: true });
  check('status de teste publicados', st.s === 201, st.tx.slice(0, 120));
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-visualizador-ajustes'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro', 'no-preference'], ['390 escuro', 390, 844, 'escuro', 'reduce'], ['360 claro', 360, 780, 'claro', 'reduce'], ['360 escuro', 360, 780, 'escuro', 'no-preference']];
  const TEC = 300;
  for (const [n, W, H, tema, mov] of TELAS.filter((t) => !process.env.SO || t[0] === process.env.SO)) {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: mov }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const avisos = [], envios = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) avisos.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => avisos.push(String(e)));
    pg.on('request', (r) => { if (r.method() === 'POST' && /\/api\/chats\/[^/]+\/messages/.test(r.url())) envios.push(r.postData() || ''); });
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Marina Leal"]', (e) => e.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 });
    await pg.evaluate(() => document.getElementById('stv').classList.add('paused')); await sleep(800);
    const m = () => pg.evaluate(() => {
      const q = (s) => document.querySelector(s), R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
      const vis = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
      const pil = q('.strep'), inp = q('#strin'), cp = pil && getComputedStyle(pil), ci = inp && getComputedStyle(inp), emo = q('.stemo'), so = q('.stsombra'), cv = q('#stcanvas');
      return { W: innerWidth, H: innerHeight, foco: document.activeElement && document.activeElement.id, cls: q('#stv') ? q('#stv').className : '',
        pil: R(pil), inp: R(inp), pilS: cp && { bg: cp.backgroundColor, bc: cp.borderTopColor, raio: parseFloat(cp.borderTopLeftRadius), ov: cp.overflow }, inpS: ci && { bg: ci.backgroundColor, bgi: ci.backgroundImage, bw: ci.borderTopWidth, sh: ci.boxShadow, ol: ci.outlineStyle + ' ' + ci.outlineWidth },
        cv: R(cv), escuro: cv ? getComputedStyle(cv, '::after').backgroundColor : '', so: vis(so) ? { ...R(so), g: getComputedStyle(so).backgroundImage } : null, nome: R(q('.sthead b')), av: R(q('.sthead .avatar, .sthead img')), prog: R(q('.stprog')),
        emo: vis(emo) ? [...emo.querySelectorAll('button')].map((b) => ({ e: b.dataset.e, ...R(b), bg: getComputedStyle(b).backgroundColor, bd: getComputedStyle(b).borderTopWidth })) : null, emoBg: emo && getComputedStyle(emo).backgroundColor,
        icones: [...document.querySelectorAll('.stfoot > button')].filter(vis).map((b) => b.dataset.action + (b.dataset.r ? ':' + b.dataset.r : '')),
        fl: q('.stflut') ? { ...R(q('.stflut')), e: (q('.stflut img') || { alt: '' }).alt, fs: parseFloat(getComputedStyle(q('.stflut')).fontSize), an: getComputedStyle(q('.stflut')).animationName } : null };
    });
    const dentro = (a, b, f = 0) => a && b && a.l >= b.l + f - 0.5 && a.r <= b.r - f + 0.5 && a.t >= b.t + f - 0.5 && a.b <= b.b - f + 0.5;
    const transp = (x) => x === 'rgba(0, 0, 0, 0)' || x === 'transparent';
    const pilula = (e, onde) => {
      check(`${n} ${onde}: pílula transparente, só contorno branco, cantos totalmente redondos e nada vaza dela`, e.pilS && transp(e.pilS.bg) && e.pilS.bc === 'rgb(255, 255, 255)' && e.pilS.raio >= e.pil.h / 2 && e.pilS.ov === 'hidden', JSON.stringify(e.pilS));
      check(`${n} ${onde}: o campo dentro da pílula não tem fundo, borda nem destaque de foco e não passa da borda`, e.inpS && transp(e.inpS.bg) && e.inpS.bgi === 'none' && e.inpS.bw === '0px' && e.inpS.sh === 'none' && /^none|0px$/.test(e.inpS.ol.split(' ')[0]) && dentro(e.inp, e.pil, 1.5), JSON.stringify({ s: e.inpS, inp: e.inp, pil: e.pil }));
    };
    let e = await m();
    pilula(e, 'fechada');
    check(`${n}: fechada: raio, comentar e compartilhar continuam fora da pílula`, e.icones.join() === 'st-zap:raio,st-com,st-share', e.icones.join());
    check(`${n}: sombra escura suave no alto da imagem, atrás da foto, do nome e das barrinhas`, e.so && /linear-gradient/.test(e.so.g) && Math.abs(e.so.t - e.cv.t) <= 1 && e.so.h >= 100 && e.nome.b <= e.so.b && e.prog.t >= e.so.t && e.av && e.av.b <= e.so.b, JSON.stringify({ so: e.so, nome: e.nome, prog: e.prog, cv: e.cv }));
    if (CAP && (n === '390 claro' || n === '390 escuro')) await pg.screenshot({ path: path.join(PREV, `normal-${n.replace(' ', '-')}.png`) });
    await tap('#strin'); await sleep(300); await pg.setViewportSize({ width: W, height: H - TEC }); await sleep(600);
    e = await m();
    pilula(e, 'aberta');
    const a = parseFloat((e.escuro.match(/[\d.]+\)$/) || ['0'])[0]);
    check(`${n}: escrevendo, o status escurece mais`, /digitando/.test(e.cls) && a >= 0.6, e.escuro);
    const vt = Math.max(e.cv.t, 0), vb = Math.min(e.cv.b, e.pil.t), cy = e.emo && (e.emo[0].t + e.emo[5].b) / 2, cx = e.emo && (e.emo[0].l + e.emo[2].r) / 2;
    check(`${n}: emojis soltos (sem caixa) no meio da imagem, 2 fileiras de 3`, e.emo && e.emo.length === 6 && transp(e.emoBg) && e.emo.every((x) => transp(x.bg) && x.bd === '0px') && Math.abs(cy - (vt + vb) / 2) <= 14 && Math.abs(cx - e.W / 2) <= 3 && e.emo[0].t === e.emo[2].t && e.emo[3].t === e.emo[5].t && e.emo[3].t >= e.emo[0].b, JSON.stringify({ cy, meio: (vt + vb) / 2, cx, emo: e.emo && e.emo.map((x) => [x.l, x.t]) }));
    const desl = e.emo && e.emo[3].l - e.emo[0].l;
    check(`${n}: a segunda fileira fica exatamente embaixo da primeira (grade reta, dez/2026)`, Math.abs(desl) < 0.5, String(desl));
    check(`${n}: a pílula fica logo acima do teclado, sem espaço entre os dois`, e.pil && e.H - e.pil.b >= 0 && e.H - e.pil.b <= 4, JSON.stringify({ H: e.H, pil: e.pil }));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `teclado-${n.replace(' ', '-')}.png`) });
    /* tocar num emoji */
    await tap('.stemo [data-e="😮"]'); await pg.setViewportSize({ width: W, height: H }); /* o teclado fecha */ await sleep(150);
    const f1 = await m(); await sleep(450); const f2 = await m();
    for (let i = 0; i < 30 && !envios.length; i++) await sleep(200);
    check(`${n}: tocar no emoji envia a reação`, envios.length === 1 && envios[0].includes('😮'), JSON.stringify(envios));
    check(`${n}: o teclado fecha e o status volta ao normal (anda de novo)`, f2.foco !== 'strin' && !/digitando|paused/.test(f2.cls), JSON.stringify({ foco: f2.foco, cls: f2.cls }));
    check(`${n}: o emoji escolhido aparece GRANDE em cima da imagem`, f1.fl && f1.fl.e === '😮' && f1.fl.fs >= 96 && f1.fl.l >= f1.cv.l && f1.fl.r <= f1.cv.r, JSON.stringify(f1.fl));
    if (mov === 'reduce') check(`${n}: com "reduzir movimento", o emoji aparece parado (sem animação)`, f1.fl && f2.fl && f1.fl.an === 'none' && Math.abs(f2.fl.t - f1.fl.t) < 1, JSON.stringify({ a: f1.fl, b: f2.fl }));
    else check(`${n}: o emoji sobe flutuando`, f1.fl && f2.fl && f1.fl.an === 'stflut' && f2.fl.t < f1.fl.t - 20, JSON.stringify({ a: f1.fl && f1.fl.t, b: f2.fl && f2.fl.t }));
    await sleep(700);
    const f3 = await m();
    check(`${n}: o emoji some em cerca de 1 segundo`, !f3.fl, JSON.stringify(f3.fl));
    if (CAP && n === '390 escuro') { /* captura: outro toque, foto na hora */
      await pg.evaluate(() => document.getElementById('stv').classList.add('paused'));
      await tap('#strin'); await sleep(300); await pg.setViewportSize({ width: W, height: H - TEC }); await sleep(500);
      await tap('.stemo [data-e="😍"]'); await pg.setViewportSize({ width: W, height: H }); await sleep(60);
      await pg.evaluate(() => { const f = document.querySelector('.stflut'); if (f) document.body.appendChild(f.cloneNode(true)); }); /* a foto leva ~2 s: uma cópia segura o emoji na tela só para a captura */
      await pg.screenshot({ path: path.join(PREV, 'emoji-grande-390-escuro.png') });
    }
    check(`${n}: sem erro nem bloqueio de segurança`, !avisos.length, avisos.join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
