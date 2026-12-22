/* Editor de status, PR 3: ferramentas e texto (itens 4 e 5 da Fase 1) e o aviso de voltar. Toque de verdade pela tela de
   toque do navegador, iPhone 13, claro e escuro: área vazia abre o texto; imagem não abre; fonte, cor e tamanho; ✓ vira
   adesivo arrastável; tocar no adesivo edita; bolinhas nunca cobertas; voltar com painel fecha só o painel; sem painel,
   caixa "Descartar edição?" (Continuar editando, tocar fora, voltar do aparelho, Descartar); sem edição sai direto.
   Precisa do wrangler dev em :8787. Uso: node testes/status-editor-texto.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const TELAS = [['iPhone 13', { ...devices['iPhone 13'] }], ['360 px', { ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 } }]];

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v247 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 247);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `tx${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Leonor Bastião'), AUT = await conta('Saulo Vidigal'), P1 = await conta('Vera Cordeiro'), P2 = await conta('Jonas Arraes');
  for (const x of [AUT, P1, P2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  /* imagem desenhada no navegador, deitada (1000×700) e em pé (600×1000), para provar que não corta nem aumenta */
  const sobe = (w, h) => AUT.pg.evaluate(async ({ w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa9e6'); g.addColorStop(1, '#d9bf86'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c00'; x.fillRect(0, 0, 40, 40); x.fillRect(w - 40, h - 40, 40, 40); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h });
  const posts = {};
  for (const [nome, w, h] of [['deitada', 1000, 700]]) posts[nome] = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: await sobe(w, h), text: `Imagem ${nome} para o teste do editor de status ${stamp}. Texto longo o bastante para a mini descrição cortar com reticências no fim.` })).d.id;

  const CAP = process.env.CAPTURA; const fotos = {};
  for (const tema of ['claro', 'escuro']) {
    const n = `iPhone 13, ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const bloqueios = [], erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) bloqueios.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    /* toque de verdade pela tela de toque do navegador (um ou dois dedos) */
    const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    const arrasta = async (de, para, passos = 12, meio) => { await tq('touchStart', [de]); for (let i = 1; i <= passos; i++) { await tq('touchMove', [[de[0] + (para[0] - de[0]) * i / passos, de[1] + (para[1] - de[1]) * i / passos]]); await sleep(16); } if (meio) await meio(); await tq('touchEnd', []); await sleep(250); };
    const pinca = async (c0, d0, a0, d1, a1, passos = 12, meio) => {
      const pts = (d, a) => { const r = a * Math.PI / 180, dx = Math.cos(r) * d / 2, dy = Math.sin(r) * d / 2; return [[c0[0] - dx, c0[1] - dy], [c0[0] + dx, c0[1] + dy]]; };
      await tq('touchStart', [pts(d0, a0)[0]]); await tq('touchStart', pts(d0, a0));
      for (let i = 1; i <= passos; i++) { await tq('touchMove', pts(d0 + (d1 - d0) * i / passos, a0 + (a1 - a0) * i / passos)); await sleep(16); }
      if (meio) await meio(); await tq('touchEnd', []); await sleep(250);
    };
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tf = (sel) => pg.$eval(sel, (e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return { s: Math.hypot(m.a, m.b), r: Math.atan2(m.b, m.a) * 180 / Math.PI }; });
    const tela = () => pg.evaluate(() => { const ov = document.getElementById('sed'); if (!ov) return { sed: false };
      const op = (s) => { const e = ov.querySelector(s); return e ? +getComputedStyle(e).opacity : -1; };
      const P = document.getElementById('sedPalco').getBoundingClientRect(), C = document.getElementById('sedCartao').getBoundingClientRect();
      return { sed: true, arr: ov.classList.contains('arrastando'), ferr: op('.sed-ferr'), voltar: op('.sed-voltar'), baixo: op('.sed-baixo'), lixo: op('.sed-lixo'), lixoTxt: (ov.querySelector('.sed-lixo span') || {}).textContent, lixoOn: ov.querySelector('.sed-lixo').classList.contains('on'),
        guias: [...ov.querySelectorAll('.sed-guias i')].filter((i) => +getComputedStyle(i).opacity > 0.5).map((i) => i.className.replace(' on', '')),
        dc: [C.left + C.width / 2 - (P.left + P.width / 2), C.top + C.height / 2 - (P.top + P.height / 2)], desc: document.getElementById('sedCartao').classList.contains('desc'), esq: C.left - P.left }; });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const abre = async () => {
      await pg.waitForSelector(`article.post[data-pid="${posts.deitada}"] [data-action="share-post"]`, { timeout: 15000 });
      await pg.$eval(`article.post[data-pid="${posts.deitada}"] [data-action="share-post"]`, (e) => e.click()); await sleep(500);
      await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
    };
    const tap = async (sel) => { const c = await centro(sel); await pg.touchscreen.tap(c[0], c[1]); await sleep(450); };
    const est = () => pg.evaluate(() => ({ sed: !!document.getElementById('sed'), ted: !!document.querySelector('#sed .sed-ted'), foco: (document.activeElement || {}).id || '', aviso: !!document.querySelector('#sed .sed-aviso'), adesivo: (document.querySelector('#sed .sed-atxt') || {}).textContent || '', folha: !!document.querySelector('#sed .sed-folha'), compartilhar: !!document.querySelector('[data-action="post-to-status"]') }));
    await abre();
    /* 0. sem nenhuma edição, a seta de voltar sai direto */
    await tap('#sed .sed-voltar'); let e0 = await est();
    check(`${n}: sem edição, a seta de voltar sai direto (sem caixa)`, !e0.sed && !e0.aviso, JSON.stringify(e0));
    await abre();
    /* 1. ferramentas: só as que existem, numa coluna à direita */
    const ferr = await pg.$$eval('#sed .sed-ferr button', (b) => b.map((x) => ({ a: x.dataset.action, r: x.getBoundingClientRect().right })));
    check(`${n}: coluna de bolinhas à direita só com Aa e Figurinhas (o @ e a enquete ficam na folha de Figurinhas)`, ferr.map((x) => x.a).join() === 'stedit-text,sx-fig' && ferr.every((x) => x.a && x.r > 370), JSON.stringify(ferr));
    /* 2. tocar na imagem não abre o texto */
    await tap('#sedCartao'); let e1 = await est(); const desc1 = await pg.$eval('#sedCartao', (x) => x.classList.contains('desc'));
    check(`${n}: tocar na imagem não abre o texto (mostra a descrição)`, !e1.ted && desc1, JSON.stringify(e1));
    await tap('#sedCartao');
    /* 3. tocar numa área vazia abre o texto com o foco no campo (teclado) */
    const P = await pg.$eval('#sedPalco', (x) => { const r = x.getBoundingClientRect(); return { l: r.left, b: r.bottom }; });
    await pg.touchscreen.tap(P.l + 40, P.b - 60); await sleep(500); let e2 = await est();
    check(`${n}: tocar numa área vazia abre a tela de texto já com o teclado (foco no texto)`, e2.ted && e2.foco === 'sttextin', JSON.stringify(e2));
    await pg.keyboard.type('Bom dia equipe', { delay: 30 });
    const lay = await pg.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const ted = document.querySelector('#sed .sed-ted');
      return { valor: document.getElementById('sttextin').value, altura: r('#sttextin').height, ok: r('#sed .sed-tedok'), tam: r('#sed .sed-tam'), bar: r('#sed .sed-tedbar'), fontes: document.querySelectorAll('#sed .sed-fontes button').length, cores: document.querySelectorAll('#sed .sed-cores button').length, blur: getComputedStyle(ted).backdropFilter || getComputedStyle(ted).webkitBackdropFilter, w: innerWidth, h: innerHeight }; });
    check(`${n}: o texto aparece enquanto digita`, lay.valor === 'Bom dia equipe' && lay.altura > 20, JSON.stringify(lay.valor));
    check(`${n}: ✓ no canto de cima à direita, barra de tamanho em pé à esquerda, fontes e cores embaixo, fundo desfocado`, lay.ok.right > lay.w - 30 && lay.ok.top < 70 && lay.tam.left < 10 && lay.tam.height > lay.tam.width * 3 && lay.bar.bottom > lay.h - 60 && lay.fontes === 4 && lay.cores === 6 && /blur/.test(lay.blur), JSON.stringify(lay));
    /* fonte, cor e tamanho mudam na hora, sem tirar o foco do texto */
    await tap('#sed .sed-fontes button[data-f="serif"]'); await tap('#sed .sed-cores button[data-c="#f5b301"]');
    await pg.$eval('#stsize', (x) => { x.value = '40'; x.dispatchEvent(new Event('input', { bubbles: true })); });
    const st = await pg.evaluate(() => { const t = document.getElementById('sttextin'), cs = getComputedStyle(t); return { ff: cs.fontFamily, cor: cs.color, fs: cs.fontSize, foco: (document.activeElement || {}).id }; });
    check(`${n}: fonte, cor e tamanho mudam na hora e o foco continua no texto`, /Georgia/.test(st.ff) && st.cor === 'rgb(245, 179, 1)' && st.fs === '40px' && st.foco === 'sttextin', JSON.stringify(st));
    if (CAP) fotos[tema + '-texto'] = await pg.screenshot();
    /* 4. ✓ vira adesivo sobre a imagem, com a mesma fonte, cor e tamanho */
    await tap('#sed .sed-tedok'); let e3 = await est();
    const ad = await pg.$eval('#sed .sed-atxt', (x) => { const cs = getComputedStyle(x); return { fs: cs.fontSize, cor: cs.color, ff: cs.fontFamily }; });
    check(`${n}: ao tocar no ✓ o texto vira adesivo (mesma fonte, cor e tamanho)`, !e3.ted && e3.adesivo === 'Bom dia equipe' && ad.fs === '40px' && ad.cor === 'rgb(245, 179, 1)' && /Georgia/.test(ad.ff), JSON.stringify({ e3, ad }));
    if (CAP) fotos[tema + '-adesivo'] = await pg.screenshot();
    /* 5. o adesivo arrasta (toque de verdade) e nunca cobre as ferramentas */
    const a0 = await centro('#sed .sed-atxt'); const fa = await centro('#sed .sed-ferr [data-action="stedit-text"]');
    await arrasta(a0, [fa[0] - 20, fa[1] + 10], 16);
    const a1 = await centro('#sed .sed-atxt');
    check(`${n}: o adesivo de texto foi arrastado junto com o dedo`, Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) > 100, JSON.stringify({ a0, a1 }));
    const cobre = await pg.evaluate(() => [...document.querySelectorAll('#sed .sed-ferr button')].map((b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === b || b.contains(e)); }));
    check(`${n}: mesmo com o texto arrastado por baixo, as bolinhas continuam por cima e tocáveis`, cobre.every(Boolean), JSON.stringify(cobre));
    const vis = await pg.$eval('#sed .sed-atxt', (x) => { const r = x.getBoundingClientRect(); return [r.left + 14, r.top + r.height / 2]; });
    await arrasta(vis, [a0[0] - (a1[0] - vis[0]), a0[1] - (a1[1] - vis[1])], 16);
    /* 6. tocar no texto já criado abre de novo para editar */
    await sleep(300); await tap('#sed .sed-atxt'); let e4 = await est(); const val = await pg.$eval('#sttextin', (x) => x.value).catch(() => '');
    check(`${n}: tocar no texto criado abre de novo para editar, com o texto`, e4.ted && val === 'Bom dia equipe' && e4.foco === 'sttextin', JSON.stringify({ e4, val }));
    await pg.keyboard.type('!'); await tap('#sed .sed-tedok');
    check(`${n}: a edição vale no adesivo`, (await est()).adesivo === 'Bom dia equipe!');
    /* 7. voltar com painel aberto fecha só o painel, sem a caixa */
    await tap('#sed [data-action="sx-fig"]'); await tap('#sxFig [data-action="stedit-mention"]'); await sleep(300);
    await pg.goBack(); await sleep(500); let e5 = await est();
    check(`${n}: voltar do aparelho com a folha Marcar aberta fecha só a folha (sem caixa)`, e5.sed && !e5.folha && !e5.aviso && e5.adesivo === 'Bom dia equipe!', JSON.stringify(e5));
    await pg.touchscreen.tap(P.l + 40, P.b - 60); await sleep(500);
    await pg.goBack(); await sleep(500); let e6 = await est();
    check(`${n}: voltar do aparelho com o texto aberto fecha só o texto (sem caixa)`, e6.sed && !e6.ted && !e6.aviso, JSON.stringify(e6));
    /* 8. voltar sem painel: a caixa "Descartar edição?" */
    await tap('#sed .sed-voltar'); let e7 = await est();
    const cx = await pg.evaluate(() => { const b = document.querySelector('#sed .sed-avbox'); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.querySelector('b').textContent, p: b.querySelector('p').textContent, bt: [...b.querySelectorAll('button')].map((x) => [x.textContent, getComputedStyle(x).color]), meio: Math.abs(r.left + r.width / 2 - innerWidth / 2) < 2 && Math.abs(r.top + r.height / 2 - innerHeight / 2) < 4 }; });
    check(`${n}: seta de voltar sem painel mostra a caixa no meio: título, texto, "Descartar" vermelho e "Continuar editando"`, e7.aviso && cx && cx.t === 'Descartar edição?' && cx.p === 'Se voltar agora, você perderá sua edição.' && cx.bt[0][0] === 'Descartar' && /rgb\((22\d|25\d), (\d|[1-7]\d), /.test(cx.bt[0][1]) && cx.bt[1][0] === 'Continuar editando' && cx.meio, JSON.stringify(cx));
    if (CAP) fotos[tema + '-aviso'] = await pg.screenshot();
    await tap('#sed .sed-avbox p'); check(`${n}: tocar dentro da caixa (fora dos botões) não fecha`, (await est()).aviso);
    await tap('#sed .sed-avbox [data-action="stedit-sair-nao"]'); let e8 = await est();
    check(`${n}: "Continuar editando" fecha a caixa e mantém tudo`, e8.sed && !e8.aviso && e8.adesivo === 'Bom dia equipe!', JSON.stringify(e8));
    /* 9. voltar do aparelho sem painel: a caixa; tocar fora fecha */
    await pg.goBack(); await sleep(500); let e9 = await est();
    check(`${n}: voltar do aparelho sem painel também mostra a caixa`, e9.sed && e9.aviso, JSON.stringify(e9));
    await pg.touchscreen.tap(20, 120); await sleep(450); let e10 = await est();
    check(`${n}: tocar fora da caixa fecha e mantém tudo`, e10.sed && !e10.aviso && e10.adesivo === 'Bom dia equipe!', JSON.stringify(e10));
    await pg.goBack(); await sleep(500); await pg.goBack(); await sleep(500); let e11 = await est();
    check(`${n}: com a caixa aberta, o voltar do aparelho fecha só a caixa`, e11.sed && !e11.aviso, JSON.stringify(e11));
    /* 10. "Descartar" sai do editor */
    await tap('#sed .sed-voltar'); await tap('#sed .sed-avdesc'); let e12 = await est();
    check(`${n}: "Descartar" sai do editor`, !e12.sed && !e12.aviso, JSON.stringify(e12));
    await sleep(300); check(`${n}: depois de descartar, o app continua normal (feed na tela, sem editor)`, !!(await pg.$(`article.post[data-pid="${posts.deitada}"]`)) && !(await est()).sed);
    check(`${n}: nenhum bloqueio da regra de segurança e nenhum erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | '));
    await c.close();
  }
  if (CAP) { for (const [k, v] of Object.entries(fotos)) fs.writeFileSync(`${CAP}-${k}.png`, v); }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
