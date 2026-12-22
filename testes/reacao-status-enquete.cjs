/* Reação ao status na conversa, emojis rápidos em grade reta e enquete com voto imediato (dez/2026).
   1) Emojis rápidos ("Enviar mensagem"): 3 colunas retas (o de baixo exatamente sob o de cima), mesmo espaço na horizontal
      e na vertical, conjunto no centro da largura e no meio da imagem.
   2) Conversa: reação/resposta a status vira miniatura 9:16 com a linha "Reagiu ao seu status" / "Você reagiu ao status" /
      "Respondeu ao seu status", emoji GRANDE na quina de baixo do lado de fora, foto pequena de quem reagiu à esquerda
      (para quem recebe), resposta com texto no balão, raio com o ícone grande, "Status indisponível" quando sumiu.
      Anônimo, bloqueio e perfil privado: recusados no servidor.
   3) Enquete: o voto e as porcentagens aparecem ANTES de o servidor responder (servidor lento de propósito); trocar de voto
      sem piscar o antigo; se falhar, volta e avisa. Visual: cantos bem arredondados, sombra, cabeçalho em maiúsculas,
      barra animada (~250 ms), votada em amarelo com ícone de marcado, porcentagem em negrito; reduzir movimento respeitado.
   Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/reacao-status-enquete.cjs (servidor local ligado; CAPTURA=1 salva em previas/reacao-status-enquete) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const NOMES = ['Lara Fontes', 'Caio Mendes', 'Rita Alves', 'Teo Brandão', 'Nara Lopes'];

(async () => {
  check('sw.js v261 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 261);
  try { sql('DELETE FROM pw_log'); } catch {}
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch {}
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome, region = 6) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `rse${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const AUT = await conta('Lara Fontes'), V = await conta('Caio Mendes'), BLQ = await conta('Rita Alves'), PRIV = await conta('Teo Brandão'), ANO = await conta('Nara Lopes');
  for (const [a, b] of [[V, AUT], [AUT, V], [BLQ, AUT], [V, ANO], [ANO, V]]) await api(a.pg, 'POST', `/api/users/${b.id}/follow`);
  sql(`UPDATE users SET is_private = 1 WHERE id = '${PRIV.id}'`);
  const foto = (pg, cor) => pg.evaluate(async (cor) => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#ffd166'; x.beginPath(); x.arc(360, 640, 200, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, cor);
  const enq = (q) => ({ w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, { k: 'poll', x: 0, y: 0.1, s: 1, r: 0, q, ops: ['Sim', 'Não'] }] });
  const s1 = await api(AUT.pg, 'POST', '/api/stories', { image: await foto(AUT.pg, '#2c6e49'), bg: 0, stickers: enq('Plantão no domingo?') });
  const s3 = await api(AUT.pg, 'POST', '/api/stories', { image: await foto(AUT.pg, '#7a3b8f'), bg: 0 });
  const sp = await api(PRIV.pg, 'POST', '/api/stories', { image: await foto(PRIV.pg, '#335c81'), bg: 0 });
  const sa = await api(ANO.pg, 'POST', '/api/stories', { image: await foto(ANO.pg, '#8f3b3b'), bg: 0, anon: true });
  check('status de teste publicados', [s1, s3, sp, sa].every((x) => x.s === 201), [s1, s3, sp, sa].map((x) => x.s).join(' '));
  const S1 = s1.d.id, S3 = s3.d.id;

  /* ---- servidor: reação/resposta vira mensagem com a miniatura ---- */
  const cAut = (await api(V.pg, 'POST', '/api/chats', { userId: AUT.id })).d.id;
  let r = await api(V.pg, 'POST', `/api/chats/${cAut}/messages`, { kind: 'stre', ref: S1, text: '😍' });
  check('reação ao status vai para a conversa (com o status junto)', r.s === 200 || r.s === 201, r.tx);
  await api(V.pg, 'POST', `/api/chats/${cAut}/messages`, { kind: 'stre', ref: S1, text: 'Que plantão puxado!' });
  await api(V.pg, 'POST', `/api/chats/${cAut}/messages`, { kind: 'stre', ref: S3, text: '🔥' });
  await api(AUT.pg, 'DELETE', `/api/stories/${S3}`); /* o status some: fica "Status indisponível" */
  const cAno = (await api(V.pg, 'POST', '/api/chats', { userId: ANO.id })).d.id;
  r = await api(V.pg, 'POST', `/api/chats/${cAno}/messages`, { kind: 'stre', ref: sa.d.id, text: '😂' });
  check('anônimo: reação na conversa recusada (não revela quem publicou)', r.s === 400 && !r.tx.includes(ANO.id), r.tx);
  r = await api(V.pg, 'POST', `/api/chats/${cAno}/messages`, { kind: 'stre', ref: S1, text: '😂' });
  check('não dá para pendurar o status de outra pessoa na conversa', r.s === 400, r.tx);
  const cPriv = (await api(V.pg, 'POST', '/api/chats', { userId: PRIV.id })).d;
  r = cPriv && cPriv.id ? await api(V.pg, 'POST', `/api/chats/${cPriv.id}/messages`, { kind: 'stre', ref: sp.d.id, text: '😍' }) : { s: 400, tx: 'sem conversa' };
  check('perfil privado sem seguir: recusado', r.s >= 400, r.tx);
  await api(AUT.pg, 'POST', `/api/users/${BLQ.id}/block`);
  const cB = (await api(BLQ.pg, 'POST', '/api/chats', { userId: AUT.id })).d;
  r = cB && cB.id ? await api(BLQ.pg, 'POST', `/api/chats/${cB.id}/messages`, { kind: 'stre', ref: S1, text: '😍' }) : { s: 403, tx: 'sem conversa' };
  check('bloqueado: recusado', r.s >= 400, r.tx);

  /* ---- telas ---- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'reacao-status-enquete'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  let primeira = true;
  for (const [n, W, H, tema] of TELAS) {
    sql(`DELETE FROM story_votes WHERE story_id = '${S1}' AND user_id = '${V.id}'`);
    const ctx = async (who, reduce = true) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block', reducedMotion: reduce ? 'reduce' : 'no-preference' }); await c.addCookies(await who.c.cookies());
      await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
      const pg = await c.newPage(); const av = [];
      pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
      await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1000);
      const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); };
      return { c, pg, av, tap };
    };
    /* quem vê o status */
    const A = await ctx(V, !primeira), pg = A.pg;
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Lara Fontes"]', (e) => e.click()); await pg.waitForSelector('#stv .stenq', { timeout: 8000 });
    /* o status fica parado durante o teste (o tempo de espera do servidor lento passa do tempo do status) */
    await pg.evaluate(() => { window.__pausa = setInterval(() => { const o = document.getElementById('stv'); if (o) o.classList.add('paused'); }, 30); }); await sleep(600);

    /* 3) enquete: visual */
    const vis0 = await pg.evaluate(() => { const e = document.querySelector('#stv .stenq'), b = e.querySelector('b'), cs = getComputedStyle(e), bar = e.querySelector('.stvo .stvb'), o = e.querySelector('.stvo'); return { rad: parseFloat(cs.borderTopLeftRadius), sh: cs.boxShadow, up: getComputedStyle(b).textTransform, hbg: getComputedStyle(b).backgroundColor, tr: bar ? getComputedStyle(bar).transitionDuration : null, otr: getComputedStyle(o).transitionDuration }; });
    const lum = (c) => { const m = (c || '').match(/\d+/g) || [255, 255, 255]; return (+m[0] + +m[1] + +m[2]) / 3; };
    check(`${n}: enquete com cantos bem arredondados, sombra suave e cabeçalho escuro em maiúsculas`, vis0.rad >= 20 && vis0.sh !== 'none' && vis0.up === 'uppercase' && lum(vis0.hbg) < 60, JSON.stringify(vis0));
    if (primeira) check(`${n}: barra anima em ~250 ms`, vis0.tr === '0.25s', String(vis0.tr));
    else check(`${n}: "reduzir movimento": barra e toque sem animação`, vis0.tr === '0s' && vis0.otr === '0s', `${vis0.tr} ${vis0.otr}`);

    /* 3a) voto imediato com o servidor lento */
    let modo = 'lento'; const respostas = [];
    await pg.route('**/api/stories/*/vote', async (route) => { const m = modo; await sleep(m === 'falha' ? 600 : 2500); respostas.push(Date.now()); if (m === 'falha') return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Falha simulada.' }) }); return route.continue(); });
    await pg.evaluate(() => { window.__eu = []; const e = document.querySelector('#stv .stenq'); new MutationObserver(() => { const q = document.querySelector('#stv .stenq'); if (!q) return; window.__eu.push([...q.querySelectorAll('.stvo')].map((b) => b.classList.contains('eu') ? 1 : 0).join('')); }).observe(document.getElementById('stv'), { subtree: true, attributes: true, childList: true, attributeFilter: ['class'] }); return !!e; });
    const est = () => pg.evaluate(() => [...document.querySelectorAll('#stv .stenq .stvo')].map((b) => ({ eu: b.classList.contains('eu'), p: (b.querySelector('small') || {}).textContent || '', w: (b.querySelector('.stvb') || { style: {} }).style.width || '', k: b.querySelector('.stvk') ? getComputedStyle(b.querySelector('.stvk')).display : 'x', fw: b.querySelector('small') ? +getComputedStyle(b.querySelector('small')).fontWeight : 0, bg: b.querySelector('.stvb') ? getComputedStyle(b.querySelector('.stvb')).backgroundColor : '' })));
    const t0 = Date.now(); await A.tap('#stv .stenq .stvo[data-o="0"]'); await sleep(120);
    let e = await est();
    check(`${n}: voto aparece NA HORA, antes do servidor responder (voto, porcentagens e barra)`, respostas.length === 0 && e[0].eu && e[0].p === '100%' && e[1].p === '0%' && e[0].w === '100%', JSON.stringify({ e, resp: respostas.length, ms: Date.now() - t0 }));
    check(`${n}: votada em amarelo, com ícone de marcado e porcentagem em negrito`, e[0].k === 'block' && e[1].k === 'none' && /245, 179, 1/.test(e[0].bg) && e[0].fw >= 800, JSON.stringify(e));
    if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, 'enquete-votou-390-claro.png') });
    await pg.evaluate(() => { window.__eu = []; });
    await A.tap('#stv .stenq .stvo[data-o="1"]'); await sleep(120);
    e = await est();
    check(`${n}: trocar o voto também é imediato`, respostas.length === 0 && e[1].eu && !e[0].eu && e[1].p === '100%' && e[0].p === '0%', JSON.stringify({ e, resp: respostas.length }));
    await sleep(5600); /* as duas respostas do servidor chegam */
    e = await est(); const hist = await pg.evaluate(() => window.__eu);
    check(`${n}: depois da confirmação do servidor, o voto antigo não pisca`, e[1].eu && !e[0].eu && hist.includes('01') && !hist.slice(hist.indexOf('01')).includes('10'), JSON.stringify({ hist, e }));
    modo = 'falha'; await pg.evaluate(() => document.getElementById('stv').classList.add('paused')); await A.tap('#stv .stenq .stvo[data-o="0"]'); await sleep(100);
    const otim = await est();
    await sleep(1300); e = await est(); if (e.length < 2) console.log('DEBUG', await pg.evaluate(() => ({ stv: !!document.getElementById('stv'), cls: (document.getElementById('stv') || {}).className, html: (document.querySelector('#stv .sthead, #stv .stname') || {}).textContent }))); const aviso = await pg.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
    check(`${n}: se o servidor falhar, volta ao voto anterior e mostra aviso curto`, e.length === 2 && otim[0].eu && e[1].eu && !e[0].eu && /Voto não enviado/.test(aviso), JSON.stringify({ otim: otim.map((x) => x.eu), e: e.map((x) => x.eu), aviso }));
    if (CAP && n === '360 escuro') await pg.screenshot({ path: path.join(PREV, 'enquete-trocou-360-escuro.png') });
    await pg.unroute('**/api/stories/*/vote');

    /* 1) emojis rápidos em grade reta */
    await A.tap('#strin'); await pg.waitForFunction(() => document.getElementById('stv').classList.contains('digitando'), null, { timeout: 4000 }).catch(() => {}); await sleep(500);
    const g = await pg.evaluate(() => { const bs = [...document.querySelectorAll('#stv .stemo button')].map((b) => b.getBoundingClientRect()); const cv = document.getElementById('stcanvas').getBoundingClientRect(), wr = document.querySelector('#stv .stwrap').getBoundingClientRect(); const emo = parseFloat(getComputedStyle(document.querySelector('#stv .stwrap')).getPropertyValue('--st-emo')); return { bs: bs.map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })), cx: cv.left + cv.width / 2, emoY: wr.top + emo }; });
    const b = g.bs, ok6 = b.length === 6;
    const colunas = ok6 && [0, 1, 2].every((j) => Math.abs(b[j].l - b[j + 3].l) < 0.5 && Math.abs(b[j].r - b[j + 3].r) < 0.5);
    const gh = ok6 ? [b[1].l - b[0].r, b[2].l - b[1].r] : [], gv = ok6 ? [0, 1, 2].map((j) => b[j + 3].t - b[j].b) : [];
    const iguais = ok6 && Math.abs(gh[0] - gh[1]) < 0.5 && gv.every((v) => Math.abs(v - gh[0]) < 0.5);
    const meioX = ok6 ? (b[0].l + b[2].r) / 2 : 0, meioY = ok6 ? (b[0].t + b[5].b) / 2 : 0;
    check(`${n}: emojis em 3 colunas retas (o de baixo exatamente sob o de cima)`, colunas, JSON.stringify(b.map((x) => Math.round(x.l))));
    check(`${n}: mesmo espaço entre os emojis na horizontal e na vertical`, iguais, JSON.stringify({ gh, gv }));
    check(`${n}: grade no centro da largura e no meio da imagem`, ok6 && Math.abs(meioX - g.cx) < 1 && Math.abs(meioY - g.emoY) < 1.5, JSON.stringify({ meioX, cx: g.cx, meioY, emoY: g.emoY }));
    if (CAP && n === '390 escuro') await pg.screenshot({ path: path.join(PREV, 'emojis-grade-390-escuro.png') });
    if (primeira) {
      /* emoji rápido e raio viram mensagens na conversa */
      const env = pg.waitForRequest((q) => q.method() === 'POST' && /\/api\/chats\/[^/]+\/messages/.test(q.url()) && /"stre"/.test(q.postData() || ''), { timeout: 6000 }).catch(() => null);
      await A.tap('#stv .stemo button:first-child'); const q1 = await env;
      check('emoji rápido vai para a conversa como reação ao status', !!q1 && JSON.parse(q1.postData()).ref === S1, q1 ? q1.postData() : 'nada');
      await sleep(1300);
      const env2 = pg.waitForRequest((q) => q.method() === 'POST' && /\/api\/chats\/[^/]+\/messages/.test(q.url()) && /"stre"/.test(q.postData() || ''), { timeout: 6000 }).catch(() => null);
      await pg.evaluate(() => document.getElementById('stv').classList.add('paused'));
      await A.tap('#stv [data-action="st-zap"][data-r="raio"]'); const q2 = await env2;
      check('raio no status também aparece na conversa', !!q2 && JSON.parse(q2.postData()).text === '⚡', q2 ? q2.postData() : 'nada'); await sleep(800);
    }
    check(`${n}: sem erro nem bloqueio de segurança (quem vê)`, !A.av.length, A.av.join(' | '));
    await A.c.close();

    /* 2) a conversa de quem recebeu */
    const D = await ctx(AUT), pd = D.pg;
    await D.tap('.top [data-action="open-inbox"]'); await pd.waitForSelector(`[data-action="chat-open"][data-id="${cAut}"]`, { timeout: 6000 }).catch(() => {});
    await D.tap(`[data-action="chat-open"][data-id="${cAut}"]`); await pd.waitForSelector('#chmsgs .stre', { timeout: 6000 }).catch(() => {}); await sleep(700);
    const cv = await pd.evaluate(() => [...document.querySelectorAll('#chmsgs .stre')].map((s) => { const th = s.querySelector('.strth'), em = s.querySelector('.stremo'), row = s.closest('.brow'), av = row && row.querySelector('.bav'); const R = (x) => { const r = x.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }; return { lab: (s.querySelector('.strl') || {}).textContent, th: th ? R(th) : null, btn: th ? th.tagName : '', gone: th ? th.classList.contains('gone') : false, tx: th ? th.textContent : '', em: em ? { ...R(em), raio: em.classList.contains('raio'), fs: parseFloat(getComputedStyle(em).fontSize), t: em.textContent } : null, bal: (s.querySelector('.strb') || {}).textContent || '', av: av ? R(av) : null, cor: getComputedStyle(s.querySelector('.strl')).color, fsl: parseFloat(getComputedStyle(s.querySelector('.strl')).fontSize) }; }));
    const rea = cv.find((x) => x.em && x.em.t === '😍'), resp = cv.find((x) => x.bal === 'Que plantão puxado!'), raio = cv.find((x) => x.em && x.em.raio), gone = cv.find((x) => x.gone);
    check(`${n}: recebe: linha pequena e cinza "Reagiu ao seu status"`, !!rea && rea.lab === 'Reagiu ao seu status' && rea.fsl <= 13 && lum(rea.cor) > 80 && lum(rea.cor) < 200, JSON.stringify(rea && { lab: rea.lab, cor: rea.cor, fs: rea.fsl }));
    check(`${n}: miniatura 9:16 com cantos arredondados, logo abaixo da linha`, !!rea && rea.th && Math.abs(rea.th.h / rea.th.w - 16 / 9) < 0.03 && rea.btn === 'BUTTON', JSON.stringify(rea && rea.th));
    check(`${n}: emoji GRANDE sobre a quina de baixo, do lado de fora da miniatura`, !!rea && rea.em.fs >= 40 && rea.em.r > rea.th.r + 8 && rea.em.l < rea.th.r && Math.abs(rea.em.b - rea.th.b) < 18, JSON.stringify(rea && { em: rea.em, th: rea.th }));
    check(`${n}: foto pequena de quem reagiu ao lado esquerdo`, !!rea && rea.av && rea.av.r <= rea.th.l && rea.av.w <= 34, JSON.stringify(rea && rea.av));
    check(`${n}: resposta com texto: "Respondeu ao seu status", a miniatura e o texto no balão logo abaixo`, !!resp && resp.lab === 'Respondeu ao seu status' && resp.th && !resp.em, JSON.stringify(resp && { lab: resp.lab, bal: resp.bal }));
    check(`${n}: raio da UniRad: mesmo desenho, com o ícone do raio grande`, !!raio && raio.lab === 'Reagiu ao seu status' && raio.em.w >= 44, JSON.stringify(raio && raio.em));
    check(`${n}: status apagado: moldura cinza "Status indisponível" (não abre nada)`, !!gone && /Status indisponível/.test(gone.tx) && gone.btn === 'SPAN', JSON.stringify(gone));
    if (CAP && (n === '390 claro' || n === '360 escuro')) { await pd.evaluate(() => { const s = [...document.querySelectorAll('#chmsgs .stre')].find((x) => /😍/.test(x.textContent)); if (s) s.scrollIntoView({ block: 'start' }); }); await sleep(300); await pd.screenshot({ path: path.join(PREV, `conversa-recebeu-${n.replace(' ', '-')}.png`) }); }
    /* tocar na miniatura abre o status (quem recebe é o dono: pode ver) */
    await pd.evaluate(() => { const s = [...document.querySelectorAll('#chmsgs .stre')].find((x) => /😍/.test(x.textContent)); s.querySelector('.strth').scrollIntoView({ block: 'center' }); });
    await sleep(200); await pd.evaluate(() => { const s = [...document.querySelectorAll('#chmsgs .stre')].find((x) => /😍/.test(x.textContent)); s.querySelector('.strth').setAttribute('data-alvo', '1'); });
    await D.tap('[data-alvo="1"]'); await pd.waitForSelector('#stv', { timeout: 5000 }).catch(() => {});
    check(`${n}: tocar na miniatura abre o status`, await pd.evaluate(() => !!document.getElementById('stv')));
    check(`${n}: sem erro nem bloqueio de segurança (quem recebe)`, !D.av.length, D.av.join(' | '));
    await D.c.close();

    /* quem enviou vê "Você reagiu ao status", sem foto ao lado */
    if (n === '390 escuro' || n === '360 claro') {
      const E = await ctx(V), pe = E.pg;
      await E.tap('.top [data-action="open-inbox"]'); await pe.waitForSelector(`[data-action="chat-open"][data-id="${cAut}"]`, { timeout: 6000 }).catch(() => {});
      await E.tap(`[data-action="chat-open"][data-id="${cAut}"]`); await pe.waitForSelector('#chmsgs .stre', { timeout: 6000 }).catch(() => {}); await sleep(600);
      const me = await pe.evaluate(() => [...document.querySelectorAll('#chmsgs .stre.me')].map((s) => ({ lab: s.querySelector('.strl').textContent, av: !!(s.closest('.brow') && s.closest('.brow').querySelector('.bav')) })));
      check(`${n}: quem enviou vê "Você reagiu ao status" e "Você respondeu ao status", sem foto ao lado`, me.some((x) => x.lab === 'Você reagiu ao status') && me.some((x) => x.lab === 'Você respondeu ao status') && me.every((x) => !x.av), JSON.stringify(me));
      if (CAP && n === '390 escuro') { await pe.evaluate(() => { const s = document.querySelector('#chmsgs .stre.me'); if (s) s.scrollIntoView({ block: 'start' }); }); await sleep(300); await pe.screenshot({ path: path.join(PREV, 'conversa-enviou-390-escuro.png') }); }
      await E.c.close();
    }
    primeira = false;
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
