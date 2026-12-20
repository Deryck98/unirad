/* Editor de status, PR 4: legenda com teclado, envio, deslizar para fechar e criar enquete. Toque de verdade pela tela de
   toque do navegador. O teclado é simulado (o navegador do teste não tem teclado): ao focar um campo, a área visível da
   tela diminui como no iPhone. iPhone 13 (claro e escuro) e tela de 360 × 640. Confere: legenda logo acima do teclado e
   imagem inteira acima dela; contador perto do limite; tudo volta ao fechar o teclado; folha, texto e enquete fecham ao
   deslizar sem perder a edição; enquete (até 4 opções, ✓ apagado sem pergunta) vira adesivo, reabre, arrasta e vai para a
   lixeira; envio com "Enviando…", erro mantém tudo, sem envio duplo. Uso: node testes/status-editor-legenda-enquete.cjs */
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
  check('sw.js v248 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 248);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `le${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Marta Quirino'), AUT = await conta('Hélio Prado'), P1 = await conta('Nair Fontes'), P2 = await conta('Otto Brás');
  for (const x of [AUT, P1, P2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  /* imagem desenhada no navegador, deitada (1000×700) e em pé (600×1000), para provar que não corta nem aumenta */
  const sobe = (w, h) => AUT.pg.evaluate(async ({ w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa9e6'); g.addColorStop(1, '#d9bf86'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c00'; x.fillRect(0, 0, 40, 40); x.fillRect(w - 40, h - 40, 40, 40); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h });
  const posts = {};
  for (const [nome, w, h] of [['deitada', 1000, 700], ['empe', 600, 1000]]) posts[nome] = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: await sobe(w, h), text: `Imagem ${nome} para o teste do editor de status ${stamp}. Texto longo o bastante para a mini descrição cortar com reticências no fim.` })).d.id;

  const CAP = process.env.CAPTURA; const fotos = {};
  const TELAS = [['iPhone 13', { ...devices['iPhone 13'] }, 336], ['360 px', { ...devices['iPhone 13'], viewport: { width: 360, height: 640 }, screen: { width: 360, height: 640 } }, 290]];
  const rodadas = [['iPhone 13', 'claro'], ['iPhone 13', 'escuro'], ['360 px', 'claro']];
  for (const [telaN, tema] of rodadas) {
    const [, opt, KB] = TELAS.find((t) => t[0] === telaN); const n = `${telaN}, ${tema}`;
    const c = await br.newContext({ ...opt, reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    /* teclado simulado: o navegador do teste não tem teclado; ao focar um campo, a área visível da tela diminui como no
       iPhone (visualViewport menor) e volta ao sair. window.__tec(false) fecha o "teclado" sem tirar o foco. */
    await c.addInitScript((KB) => {
      const vv = new EventTarget(); let h = innerHeight; Object.defineProperty(vv, 'height', { get: () => h }); Object.defineProperty(vv, 'width', { get: () => innerWidth }); vv.offsetTop = 0; vv.offsetLeft = 0; vv.scale = 1;
      try { Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => vv }); } catch {}
      const set = (aberto) => { h = aberto ? innerHeight - KB : innerHeight; vv.dispatchEvent(new Event('resize')); };
      window.__tec = set;
      document.addEventListener('focusin', (e) => { if (e.target.matches('input:not([type=range]),textarea')) setTimeout(() => set(true), 30); });
      document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!a || !a.matches('input:not([type=range]),textarea')) set(false); }, 30));
    }, KB);
    const pg = await c.newPage(); const bloqueios = [], erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) bloqueios.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    const arrasta = async (de, para, passos = 14) => { await tq('touchStart', [de]); for (let i = 1; i <= passos; i++) { await tq('touchMove', [[de[0] + (para[0] - de[0]) * i / passos, de[1] + (para[1] - de[1]) * i / passos]]); await sleep(16); } await tq('touchEnd', []); await sleep(350); };
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { await pg.$eval(sel, (x) => x.scrollIntoView({ block: 'nearest' })).catch(() => {}); const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(450); };
    const rect = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, h: r.height }; });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const abre = async (pid) => {
      await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="share-post"]`, { timeout: 15000 });
      await pg.$eval(`article.post[data-pid="${pid}"] [data-action="share-post"]`, (e) => e.click()); await sleep(500);
      await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
    };
    /* 1. legenda com teclado (imagem em pé, a mais alta) */
    await abre(posts.empe);
    await tap('#stcapin'); await sleep(250);
    const L = await pg.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const ov = document.getElementById('sed');
      return { leg: ov.classList.contains('legenda'), foco: document.activeElement.id, tecTopo: window.visualViewport.height, baixo: r('#sed .sed-baixo'), cap: r('#stcapin'), card: r('#sedCartao'), palcoF: getComputedStyle(document.getElementById('sedPalco')).filter, ferr: +getComputedStyle(document.querySelector('#sed .sed-ferr')).opacity }; });
    check(`${n}: legenda em foco: a barra fica logo acima do teclado`, L.leg && L.foco === 'stcapin' && Math.abs(L.baixo.bottom - L.tecTopo) < 2 && L.cap.bottom <= L.tecTopo, JSON.stringify({ baixo: L.baixo.bottom, tec: L.tecTopo }));
    check(`${n}: o teclado não cobre a imagem: ela fica inteira entre o alto da tela e a legenda`, L.card.top >= 0 && L.card.bottom <= L.baixo.top + 1, JSON.stringify({ card: [L.card.top, L.card.bottom], bar: L.baixo.top }));
    check(`${n}: a imagem escurece e as bolinhas ficam apagadas`, /brightness/.test(L.palcoF) && L.ferr < 0.5, JSON.stringify({ f: L.palcoF, o: L.ferr }));
    await pg.fill('#stcapin', 'a'.repeat(159)); await sleep(100);
    const c1 = await pg.$eval('#sed .sed-legw .sed-cnt', (x) => ({ h: x.hidden, t: x.textContent }));
    await pg.keyboard.type('b'); await sleep(100);
    const c2 = await pg.$eval('#sed .sed-legw .sed-cnt', (x) => ({ h: x.hidden, t: x.textContent }));
    const mx = await pg.$eval('#stcapin', (x) => x.maxLength);
    check(`${n}: contador da legenda (limite 200) só aparece perto do limite: 159 escondido, 160 mostra "160/200"`, mx === 200 && c1.h && !c2.h && c2.t === '160/200', JSON.stringify({ mx, c1, c2 }));
    if (CAP && telaN === 'iPhone 13') fotos[tema + '-legenda'] = await pg.screenshot();
    await pg.evaluate(() => window.__tec(false)); await sleep(300);
    const L2 = await pg.evaluate(() => ({ leg: document.getElementById('sed').classList.contains('legenda'), foco: document.activeElement.id, scale: document.getElementById('sedPalco').style.scale, ferr: +getComputedStyle(document.querySelector('#sed .sed-ferr')).opacity, cap: document.getElementById('stcapin').value.length }));
    await sleep(200); const P0 = await pg.$eval('#sedPalco', (x) => { const r = x.getBoundingClientRect(); return [r.left + 40, r.bottom - 60]; });
    await tap('#stcapin'); await sleep(250); await pg.touchscreen.tap(P0[0], P0[1]); await sleep(500);
    const fora = await pg.evaluate(() => ({ ted: !!document.querySelector('#sed .sed-ted'), foco: document.activeElement.id }));
    check(`${n}: com a legenda aberta, tocar fora só fecha o teclado (não abre o texto)`, !fora.ted && fora.foco !== 'stcapin', JSON.stringify(fora));
    check(`${n}: ao fechar o teclado tudo volta ao normal e a legenda fica guardada`, !L2.leg && L2.foco !== 'stcapin' && !L2.scale && L2.ferr === 1 && L2.cap === 160, JSON.stringify(L2));
    if (telaN === '360 px') { check(`${n}: sem bloqueio nem erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | ')); await c.close(); continue; }
    /* 2. deslizar para baixo fecha a folha Marcar, o texto e a enquete, sem perder a edição */
    await tap('#sed .sed-ferr [data-action="stedit-mention"]'); await sleep(300);
    const al = await centro('#sed .sed-folha .sed-alca'); await arrasta(al, [al[0], al[1] + 220]);
    let d1 = await pg.evaluate(() => ({ folha: !!document.querySelector('#sed .sed-folha'), sed: !!document.getElementById('sed'), cap: (document.getElementById('stcapin') || {}).value || '' }));
    check(`${n}: deslizar para baixo fecha a folha Marcar e mantém a edição`, !d1.folha && d1.sed && d1.cap.length === 160, JSON.stringify(d1));
    await tap('#sed .sed-ferr [data-action="stedit-text"]'); await pg.keyboard.type('Oi turma', { delay: 30 });
    const vz = await pg.evaluate(() => { const r = document.getElementById('sttextin').getBoundingClientRect(); return [innerWidth / 2, r.top - 50]; });
    await arrasta(vz, [vz[0], vz[1] + 200]);
    let d2 = await pg.evaluate(() => ({ ted: !!document.querySelector('#sed .sed-ted'), ad: (document.querySelector('#sed .sed-atxt') || {}).textContent }));
    check(`${n}: deslizar para baixo fecha a tela de texto e o texto vira adesivo`, !d2.ted && d2.ad === 'Oi turma', JSON.stringify(d2));
    /* 3. enquete */
    await tap('#sed .sed-ferr [data-action="stedit-poll"]'); await sleep(300);
    const E = await pg.evaluate(() => ({ ph: document.getElementById('stpq').placeholder, foco: document.activeElement.id, ops: [...document.querySelectorAll('#sed .sed-opin')].map((i) => [i.value, i.placeholder]), ok: document.getElementById('stpok').disabled, topo: getComputedStyle(document.querySelector('#sed .sed-enqtop')).backgroundColor }));
    check(`${n}: enquete abre o cartão: topo escuro "Pergunte…", "Sim" e "Não" preenchidos e "Adicionar outra opção…"; ✓ apagado sem pergunta`, E.ph === 'Pergunte…' && E.foco === 'stpq' && E.ops.length === 3 && E.ops[0][0] === 'Sim' && E.ops[1][0] === 'Não' && E.ops[2][1] === 'Adicionar outra opção…' && E.ok && E.topo === 'rgb(11, 15, 23)', JSON.stringify(E));
    await pg.keyboard.type('Plantão no fim de semana?', { delay: 20 });
    const okOn = await pg.$eval('#stpok', (b) => b.disabled);
    await pg.fill('#sed .sed-op:nth-child(2) .sed-opin', ''); const ok1 = await pg.$eval('#stpok', (b) => b.disabled);
    await pg.fill('#sed .sed-op:nth-child(2) .sed-opin', 'Não');
    check(`${n}: com pergunta o ✓ acende; com menos de 2 opções apaga`, !okOn && ok1);
    await tap('#sed .sed-opadd .sed-opin'); await pg.keyboard.type('Talvez', { delay: 20 });
    await tap('#sed .sed-opadd .sed-opin'); await pg.keyboard.type('Só domingo', { delay: 20 });
    const E2 = await pg.evaluate(() => ({ n: document.querySelectorAll('#sed .sed-opin').length, add: !!document.querySelector('#sed .sed-opadd') }));
    check(`${n}: "Adicionar outra opção…" vira opção ao digitar, até 4 (depois some)`, E2.n === 4 && !E2.add, JSON.stringify(E2));
    await pg.fill('#sed .sed-op:nth-child(4) .sed-opin', 'Só domingo de manhã cedo'); /* 24 de 25 */
    const cn = await pg.$eval('#sed .sed-op:nth-child(4) .sed-cnt', (x) => ({ h: x.hidden, t: x.textContent })); const ml = await pg.$eval('#sed .sed-op:nth-child(4) .sed-opin', (x) => x.maxLength);
    check(`${n}: cada opção tem limite de 25 e o contador aparece perto do limite`, ml === 25 && !cn.h && cn.t === '24/25', JSON.stringify(cn));
    if (CAP) fotos[tema + '-enquete'] = await pg.screenshot();
    /* deslizar para baixo também fecha a enquete, mantendo a edição */
    await arrasta([30, 150], [30, 380]);
    const d3 = await pg.evaluate(() => ({ enq: !!document.querySelector('#sed .sed-enq'), ad: [...document.querySelectorAll('#sed .sed-aenq span')].map((x) => x.textContent), q: (document.querySelector('#sed .sed-aenq b') || {}).textContent }));
    check(`${n}: deslizar para baixo fecha a enquete e ela vira adesivo com as 4 opções`, !d3.enq && d3.ad.length === 4 && d3.q === 'Plantão no fim de semana?', JSON.stringify(d3));
    /* tocar no adesivo reabre para editar; ✓ conclui */
    await sleep(300); const pe = await pg.$eval('#sed .sed-aenq', (x) => { const r = x.getBoundingClientRect(); return [r.left + 20, r.top + 12]; });
    await pg.touchscreen.tap(pe[0], pe[1]); await sleep(450);
    const re = await pg.evaluate(() => ({ enq: !!document.querySelector('#sed .sed-enq'), q: (document.getElementById('stpq') || {}).value, n: document.querySelectorAll('#sed .sed-opin').length }));
    check(`${n}: tocar no adesivo da enquete reabre para editar, com tudo`, re.enq && re.q === 'Plantão no fim de semana?' && re.n === 4, JSON.stringify(re));
    await tap('#stpok'); check(`${n}: o ✓ conclui e volta o adesivo`, !(await pg.$('#sed .sed-enq')) && !!(await pg.$('#sed .sed-aenq')));
    if (CAP) fotos[tema + '-adesivo'] = await pg.screenshot();
    /* o adesivo da enquete arrasta e vai para a lixeira */
    const a0 = await pg.$eval('#sed .sed-aenq', (x) => { const r = x.getBoundingClientRect(); return [r.left + 20, r.top + 12]; });
    await arrasta(a0, [a0[0] - 30, a0[1] + 60]);
    const a1 = await pg.$eval('#sed .sed-aenq', (x) => { const r = x.getBoundingClientRect(); return [r.left + 20, r.top + 12]; });
    check(`${n}: o adesivo da enquete arrasta junto com o dedo`, Math.abs(a1[0] - a0[0] + 30) < 3 && Math.abs(a1[1] - a0[1] - 60) < 3, JSON.stringify({ a0, a1 }));
    const lx = await centro('#sed .sed-lixo b'); await arrasta(a1, lx, 18);
    check(`${n}: a enquete vai para a lixeira e some`, !(await pg.$('#sed .sed-aenq')) && !!(await pg.$('#sedCartao')));
    /* 4. envio: falha mostra o erro e mantém tudo; tocar rápido não envia duas vezes */
    let pedidos = 0, falhar = true;
    await pg.route('**/api/stories', async (r) => { if (r.request().method() !== 'POST') return r.continue(); pedidos++; await sleep(700); if (falhar) { falhar = false; return r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Falha de teste no envio' }) }); } return r.continue(); });
    await tap('#sed .sed-enviar'); const env1 = await pg.evaluate(() => ({ st: (document.querySelector('#sed .sed-envst') || {}).textContent, dis: document.querySelector('#sed .sed-enviar').disabled }));
    await sleep(900);
    const f1 = await pg.evaluate(() => ({ sed: !!document.getElementById('sed'), cap: (document.getElementById('stcapin') || {}).value.length, ad: (document.querySelector('#sed .sed-atxt') || {}).textContent, toast: (document.getElementById('toast') || {}).textContent, dis: document.querySelector('#sed .sed-enviar').disabled }));
    check(`${n}: ao tocar na seta aparece "Enviando…" e a seta trava`, env1.st === 'Enviando…' && env1.dis, JSON.stringify(env1));
    check(`${n}: se falha, mostra o erro e mantém tudo (legenda e texto) para tentar de novo`, f1.sed && f1.cap === 160 && f1.ad === 'Oi turma' && /Falha de teste/.test(f1.toast) && !f1.dis, JSON.stringify(f1));
    const se = await centro('#sed .sed-enviar');
    await pg.touchscreen.tap(se[0], se[1]); await sleep(60); await pg.touchscreen.tap(se[0], se[1]); await sleep(60); await pg.touchscreen.tap(se[0], se[1]);
    await sleep(2500);
    const f2 = await pg.evaluate(() => ({ sed: !!document.getElementById('sed'), toast: (document.getElementById('toast') || {}).textContent }));
    check(`${n}: três toques rápidos enviam uma vez só, fecha o editor e confirma`, pedidos === 2 && !f2.sed && /Compartilhado no seu status/.test(f2.toast), JSON.stringify({ pedidos, f2 }));
    await pg.unroute('**/api/stories').catch(() => {});
    check(`${n}: nenhum bloqueio da regra de segurança e nenhum erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | '));
    await c.close();
  }
  if (CAP) { for (const [k, v] of Object.entries(fotos)) fs.writeFileSync(`${CAP}-${k}.png`, v); }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
