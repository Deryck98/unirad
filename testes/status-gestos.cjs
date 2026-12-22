/* Gestos do visualizador de status no celular, com toque simulado de verdade (eventos de toque do navegador), em 390 e
   360 px, claro e escuro:
   - toque à direita: próximo status da mesma pessoa; no último, a próxima pessoa; depois da última pessoa, fecha;
   - toque à esquerda: status anterior; no primeiro, a pessoa anterior;
   - segurar: pausa e não passa;
   - arrastar para o lado: outra pessoa (← seguinte, → anterior);
   - arrastar para baixo: fecha;
   - arrastar para cima: abre "Enviar mensagem" pronto para digitar;
   - botão voltar do aparelho: fecha o status e continua no app;
   - status anônimo: nada do nome real aparece em nenhum gesto.
   Uso: node testes/status-gestos.cjs (servidor local ligado; CAPTURA=1 salva em previas/status-gestos) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
/* nomes inventados */
const NOMES = ['Lia Gesto', 'Teo Gesto', 'Bia Oculta', 'Ivo Gesto'];

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sgs${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const A = await conta('Lia Gesto'), T = await conta('Teo Gesto'), O = await conta('Bia Oculta'), EU = await conta('Ivo Gesto');
  for (const X of [A, T]) { await api(EU.pg, 'POST', `/api/users/${X.id}/follow`); await api(X.pg, 'POST', `/api/users/${EU.id}/follow`); }
  /* banco local: só os status deste teste ficam na barra (os de outros testes deixariam a fila longa e imprevisível) */
  sql(`DELETE FROM stories WHERE user_id NOT IN ('${A.id}','${T.id}','${O.id}','${EU.id}')`);
  await api(A.pg, 'POST', '/api/stories', { text: 'Primeiro da Lia', bg: 1 }); await sleep(30);
  await api(A.pg, 'POST', '/api/stories', { text: 'Segundo da Lia', bg: 3 });
  await api(T.pg, 'POST', '/api/stories', { text: 'Status do Teo', bg: 5 });
  const an = await api(O.pg, 'POST', '/api/stories', { text: 'Recado sem nome', bg: 2, anon: true });
  check('status de teste publicados (um deles anônimo)', an.s === 201, an.tx.slice(0, 120));
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-gestos'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    const cdp = await c.newCDPSession(pg);
    const ev = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    /* toque/arrasto: começa em (x, y), anda (dx, dy) em passos, segura "ms" antes de soltar */
    const dedo = async (x, y, dx = 0, dy = 0, ms = 60) => { await ev('touchStart', x, y); const N = dx || dy ? 8 : 0; for (let i = 1; i <= N; i++) { await ev('touchMove', x + dx * i / N, y + dy * i / N); await sleep(16); } await sleep(ms); await ev('touchEnd'); await sleep(450); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    /* a barrinha de 6 s não anda sozinha durante o teste (o que se mede é o gesto) */
    await pg.addStyleTag({ content: '.stprog i.cur b{animation-duration:900s!important}' });
    const ordem = await pg.$$eval('.stbar [data-action="st-open"]', (bs) => bs.map((b) => b.getAttribute('aria-label') || ''));
    const iA = ordem.findIndex((x) => /Lia Gesto/.test(x)), iT = ordem.findIndex((x) => /Teo Gesto/.test(x)), iO = ordem.findIndex((x) => /an[ôo]nimo/i.test(x) && !/Lia|Teo/.test(x));
    const estado = () => pg.evaluate(() => { const o = document.getElementById('stv'); if (!o) return null; const bs = [...o.querySelectorAll('.stprog i')]; return { nome: (o.querySelector('.sthead b') || {}).textContent || '', txt: (o.querySelector('.sttext') || {}).textContent || '', i: bs.findIndex((b) => b.querySelector('[data-cur]')), n: bs.length, foco: document.activeElement && document.activeElement.id, tudo: o.textContent, html: o.innerHTML, paused: o.classList.contains('paused') }; });
    const abre = async (rot) => { await pg.$eval(`.stbar [data-action="st-open"][aria-label="${rot}"]`, (e) => e.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(500); };
    const nomeEm = async (i) => (ordem[i] || '').replace(/^Status de /, '');
    const cx = W / 2, cy = Math.round(H * 0.22), dir = W * 0.94, esq = W * 0.06;
    check(`${n}: a barra de status mostra as 3 pessoas de teste`, iA >= 0 && iT >= 0, JSON.stringify(ordem));

    await abre(ordem[iA]); let e = await estado();
    check(`${n}: abre no 1º status da pessoa`, e && /Lia Gesto/.test(e.nome) && e.i === 0 && e.n === 2, JSON.stringify(e && [e.nome, e.i, e.n]));
    await dedo(dir, cy); e = await estado();
    check(`${n}: toque à direita → próximo status da mesma pessoa`, e && /Lia Gesto/.test(e.nome) && e.i === 1 && /Segundo da Lia/.test(e.txt), JSON.stringify(e && [e.nome, e.i, e.txt]));
    await dedo(dir, cy); e = await estado(); const prox = await nomeEm(iA + 1);
    check(`${n}: toque à direita no último → 1º status da próxima pessoa`, e && e.i === 0 && !/Lia Gesto/.test(e.nome) && (iA + 1 === iO ? e.nome === 'Anônimo' : e.nome.includes(prox)), JSON.stringify(e && [e.nome, e.i, prox]));
    await dedo(esq, cy); e = await estado();
    check(`${n}: toque à esquerda no 1º → último status da pessoa anterior`, e && /Lia Gesto/.test(e.nome) && e.i === 1, JSON.stringify(e && [e.nome, e.i]));
    await dedo(esq, cy); e = await estado();
    check(`${n}: toque à esquerda → status anterior da mesma pessoa`, e && /Lia Gesto/.test(e.nome) && e.i === 0, JSON.stringify(e && [e.nome, e.i]));
    /* segurar: pausa enquanto o dedo está na tela e, ao soltar, não passa */
    await ev('touchStart', cx, cy); await sleep(700); const pz = await estado(); await ev('touchEnd'); await sleep(450); e = await estado();
    check(`${n}: segurar pausa e, ao soltar, continua no mesmo status`, pz && pz.paused && e && /Lia Gesto/.test(e.nome) && e.i === 0, JSON.stringify([pz && pz.paused, e && e.nome, e && e.i]));
    /* arrastar para o lado */
    await dedo(W * 0.75, cy, -W * 0.5, 6, 30); e = await estado();
    check(`${n}: arrastar para a esquerda → a próxima pessoa`, e && !/Lia Gesto/.test(e.nome) && (iA + 1 === iO ? e.nome === 'Anônimo' : e.nome.includes(prox)), JSON.stringify(e && [e.nome, prox]));
    await dedo(W * 0.25, cy, W * 0.5, 6, 30); e = await estado();
    check(`${n}: arrastar para a direita → volta para a pessoa anterior`, e && /Lia Gesto/.test(e.nome), JSON.stringify(e && e.nome));
    await dedo(cx, cy, 30, 6, 30); e = await estado();
    check(`${n}: arrasto curto para o lado não troca de pessoa nem passa`, e && /Lia Gesto/.test(e.nome) && e.i === 0, JSON.stringify(e && [e.nome, e.i]));
    /* arrastar para cima: "Enviar mensagem" pronto para digitar */
    await dedo(cx, H * 0.6, 0, -200, 30); e = await estado();
    check(`${n}: arrastar para cima abre "Enviar mensagem" com o cursor no campo`, e && e.foco === 'strin', JSON.stringify(e && e.foco));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `arrastar-para-cima-${n.replace(' ', '-')}.png`) });
    await pg.evaluate(() => document.activeElement && document.activeElement.blur()); await sleep(400);
    /* arrastar para baixo fecha */
    await dedo(cx, H * 0.3, 0, 220, 30); await sleep(300);
    check(`${n}: arrastar para baixo fecha`, !(await estado()));
    /* voltar do aparelho fecha e continua no app */
    await abre(ordem[iA]); await pg.goBack(); await sleep(700);
    check(`${n}: o voltar do aparelho fecha o status e continua no app`, !(await estado()) && pg.url().startsWith(B) && !!(await pg.$('.stbar')), pg.url());
    /* última pessoa: arrastar para a esquerda nela fecha; depois, reaberta, tocar à direita no último status fecha */
    await abre(ordem[iA]); let g = 0, ult = null;
    while (g++ < 150) { const z = await estado(); if (!z) break; ult = z.nome; await dedo(W * 0.75, cy, -W * 0.5, 6, 20); }
    check(`${n}: arrastar para a esquerda na última pessoa fecha`, !(await estado()) && !!ult, String(ult));
    /* ponto livre na borda direita (fora do cartão de publicação compartilhada, cujo toque mostra "Veja o post") */
    const livre = () => pg.evaluate(([x, H]) => { for (let y = Math.round(H * 0.15); y < H * 0.85; y += 12) { const e = document.elementFromPoint(x, y); if (e && e.closest('#stzone') && !e.closest('.stcw, .stvo, .cvote, button')) return y; } return Math.round(H * 0.22); }, [dir, H]);
    const rot = ordem.find((x) => x === `Status de ${ult}`) || (ult === 'Anônimo' && iO >= 0 ? ordem[iO] : null);
    if (rot) { await abre(rot); g = 0; while (g++ < 40 && (await estado())) await dedo(dir, await livre()); }
    { const z = await estado(); check(`${n}: toque à direita no último status da última pessoa fecha`, !!rot && !z, JSON.stringify([ult, z && [z.nome, z.i, z.n]])); }
    /* anônimo: em nenhum gesto aparece o nome real */
    if (iO >= 0) {
      await abre(ordem[iO]); const vistos = [await estado()];
      await dedo(dir, cy); vistos.push(await estado());
      if (await estado()) { await dedo(esq, cy); vistos.push(await estado()); await dedo(W * 0.25, cy, W * 0.5, 6, 30); vistos.push(await estado()); await dedo(W * 0.75, cy, -W * 0.5, 6, 30); vistos.push(await estado()); }
      const anon = vistos.filter((x) => x && /Recado sem nome/.test(x.txt));
      check(`${n}: status anônimo mostra "Anônimo" e nunca o nome, a foto ou o código da conta`, anon.length >= 1 && anon.every((x) => x.nome === 'Anônimo' && !x.tudo.includes('Bia Oculta') && !x.html.includes(O.id)), JSON.stringify(anon.map((x) => x.nome)));
      if (await estado()) { await pg.goBack(); await sleep(500); }
    } else check(`${n}: o status anônimo aparece na barra`, false, JSON.stringify(ordem));
    check(`${n}: sem erro nem bloqueio`, !av.length, av.join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
