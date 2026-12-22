/* Editor de status, PR A: folha da legenda como no Instagram. Toque de verdade pela tela de toque do navegador. O teclado é
   simulado (o navegador do teste não tem teclado): ao focar um campo, a área visível da tela diminui como no iPhone.
   iPhone 13 (claro e escuro) e tela de 360 × 640. Confere: tocar em "Adicione uma legenda…" sobe a folha escura com alça,
   foto da conta e campo, colada em cima do teclado, com a imagem inteira acima e escurecida; a bolinha azul com seta só
   aparece com texto e confirma; a legenda vira bolhinha clara no canto de baixo à esquerda; tocar nela reabre; apagar o
   texto some com ela; deslizar, voltar e fechar o teclado fecham a folha sem perder o texto.
   Uso: node testes/status-editor-legenda-folha.cjs */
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
  check('sw.js v249 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 249);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `lf${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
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
    const estado = () => pg.evaluate(() => { const q = (s) => document.querySelector(s); const r = (s) => { const e = q(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right }; };
      return { folha: !!q('#sed .sed-legf'), sed: !!q('#sed'), foco: document.activeElement.id, val: (q('#stcapin') || {}).value, bolha: (q('#sed .sed-legbol span') || {}).textContent || '', campo: !!q('#sed .sed-legbtn'), tec: innerHeight - window.visualViewport.height, rb: r('#sed .sed-legbol'), W: innerWidth, H: innerHeight }; });
    await abre(posts.empe);
    /* 1. a folha sobe colada no teclado */
    await tap('#sed .sed-legbtn'); await sleep(300);
    const F = await pg.evaluate(() => { const q = (s) => document.querySelector(s); const r = (s) => q(s).getBoundingClientRect(); const ok = q('#stlegok');
      return { foco: document.activeElement.id, alca: !!q('#sed .sed-legf .sed-alca'), foto: !!q('#sed .sed-legf .sed-legrow .avatar, #sed .sed-legf .sed-legrow img, #sed .sed-legf .sed-legrow .av'), ph: q('#stcapin').placeholder, raio: getComputedStyle(q('#sed .sed-legf')).borderTopLeftRadius, fundo: getComputedStyle(q('#sed .sed-legf')).backgroundColor,
        folha: r('#sed .sed-legf'), tecTopo: window.visualViewport.height, card: r('#sedCartao'), filtro: getComputedStyle(q('#sedPalco')).filter, ferr: +getComputedStyle(q('#sed .sed-ferr')).opacity, okEsc: !ok || ok.hidden }; });
    check(`${n}: "Adicione uma legenda…" sobe uma folha escura de cantos arredondados, com alça, foto da conta e o campo em foco`, F.foco === 'stcapin' && F.alca && F.foto && F.ph === 'Adicione uma legenda…' && parseFloat(F.raio) >= 12 && /rgb\((\d{1,2}), (\d{1,2}), (\d{1,2})\)/.test(F.fundo), JSON.stringify({ foco: F.foco, alca: F.alca, foto: F.foto, raio: F.raio, fundo: F.fundo }));
    check(`${n}: a folha fica colada em cima do teclado (o teclado não cobre a folha)`, Math.abs(F.folha.bottom - F.tecTopo) < 2 && F.folha.top > 0, JSON.stringify({ folha: [F.folha.top, F.folha.bottom], tec: F.tecTopo }));
    check(`${n}: a imagem fica inteira acima da folha, levemente escurecida, e as bolinhas apagadas`, F.card.top >= 0 && F.card.bottom <= F.folha.top + 1 && /brightness/.test(F.filtro) && F.ferr < 0.5, JSON.stringify({ card: [F.card.top, F.card.bottom], folha: F.folha.top, f: F.filtro, o: F.ferr }));
    check(`${n}: sem texto, a bolinha azul de enviar não aparece`, F.okEsc);
    if (telaN === '360 px') { check(`${n}: sem bloqueio nem erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | ')); await c.close(); continue; }
    /* 2. contador perto do limite e bolinha azul com texto */
    await pg.fill('#stcapin', 'a'.repeat(159)); await pg.dispatchEvent('#stcapin', 'input'); await sleep(80);
    const c1 = await pg.$eval('#sed .sed-legf .sed-cnt', (x) => ({ h: x.hidden, t: x.textContent }));
    await pg.keyboard.type('b'); await sleep(80);
    const c2 = await pg.$eval('#sed .sed-legf .sed-cnt', (x) => ({ h: x.hidden, t: x.textContent }));
    check(`${n}: contador (limite 200) só perto do limite: 159 escondido, 160 mostra "160/200"`, c1.h && !c2.h && c2.t === '160/200', JSON.stringify({ c1, c2 }));
    await pg.fill('#stcapin', ''); await pg.dispatchEvent('#stcapin', 'input'); await pg.keyboard.type('Bom plantão a todos', { delay: 15 }); await sleep(150);
    const B1 = await pg.evaluate(() => { const b = document.getElementById('stlegok'), f = document.querySelector('#sed .sed-legf').getBoundingClientRect(), r = b.getBoundingClientRect(), i = document.getElementById('stcapin').getBoundingClientRect(); return { vis: !b.hidden && r.width > 0, cor: getComputedStyle(b).backgroundColor, raio: parseFloat(getComputedStyle(b).borderTopLeftRadius), dentro: r.left >= f.left && r.right <= f.right && r.top >= f.top && r.bottom <= f.bottom, direita: r.left > i.left }; });
    check(`${n}: ao digitar aparece à direita, dentro da folha, a bolinha azul com seta para cima`, B1.vis && B1.dentro && B1.direita && /rgb\(59, 91, 253\)/.test(B1.cor) && B1.raio >= 16, JSON.stringify(B1));
    if (CAP && telaN === 'iPhone 13') fotos[tema + '-folha'] = await pg.screenshot();
    /* 3. confirmar: fecha o teclado e a legenda vira bolhinha clara no canto de baixo à esquerda */
    await tap('#stlegok'); await sleep(300);
    let e = await estado();
    check(`${n}: a bolinha azul confirma: a folha fecha e o teclado também`, !e.folha && e.sed && e.foco !== 'stcapin' && e.tec === 0, JSON.stringify(e));
    const cor = await pg.$eval('#sed .sed-legbol', (x) => getComputedStyle(x).backgroundColor);
    check(`${n}: a legenda aparece como bolhinha clara arredondada no canto de baixo à esquerda`, e.bolha === 'Bom plantão a todos' && e.rb && e.rb.l < e.W / 4 && e.rb.b > e.H * 0.6 && /rgba?\(255, 255, 255/.test(cor) && !e.campo, JSON.stringify({ b: e.bolha, rb: e.rb, cor, campo: e.campo }));
    if (CAP && telaN === 'iPhone 13') fotos[tema + '-bolha'] = await pg.screenshot();
    /* 4. tocar na bolhinha reabre para editar; deslizar para baixo fecha sem perder o texto */
    await tap('#sed .sed-legbol'); await sleep(300);
    e = await estado(); check(`${n}: tocar na bolhinha reabre a folha com o texto`, e.folha && e.val === 'Bom plantão a todos' && e.foco === 'stcapin', JSON.stringify(e));
    await pg.keyboard.type('!', { delay: 15 });
    const al = await centro('#sed .sed-legf .sed-alca'); await arrasta(al, [al[0], al[1] + 160]); await sleep(300);
    e = await estado(); check(`${n}: deslizar a folha para baixo fecha sem perder o texto`, !e.folha && e.sed && e.bolha === 'Bom plantão a todos!', JSON.stringify(e));
    /* 5. voltar do aparelho fecha só a folha, mantendo o texto */
    await tap('#sed .sed-legbol'); await sleep(300); await pg.keyboard.type('!', { delay: 15 });
    await pg.goBack(); await sleep(500);
    e = await estado(); check(`${n}: o voltar fecha só a folha e mantém o texto`, !e.folha && e.sed && e.bolha === 'Bom plantão a todos!!', JSON.stringify(e));
    /* 6. o aparelho fecha o teclado: a folha fecha junto, sem perder o texto */
    await tap('#sed .sed-legbol'); await sleep(300); await pg.evaluate(() => window.__tec(false)); await sleep(400);
    e = await estado(); check(`${n}: se o teclado fechar, a folha fecha junto e o texto fica`, !e.folha && e.sed && e.bolha === 'Bom plantão a todos!!', JSON.stringify(e));
    /* 7. apagar o texto: a bolhinha some e o campo volta */
    await tap('#sed .sed-legbol'); await sleep(300); await pg.fill('#stcapin', ''); await pg.dispatchEvent('#stcapin', 'input'); await sleep(100);
    const okE = await pg.$eval('#stlegok', (b) => b.hidden);
    const al2 = await centro('#sed .sed-legf .sed-alca'); await arrasta(al2, [al2[0], al2[1] + 160]); await sleep(300);
    e = await estado(); check(`${n}: apagando o texto a bolinha azul some e, ao fechar, a bolhinha também (o campo volta)`, okE && !e.folha && !e.bolha && e.campo, JSON.stringify(e));
    check(`${n}: nenhum bloqueio da regra de segurança e nenhum erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | '));
    await c.close();
  }
  if (CAP) { for (const [k, v] of Object.entries(fotos)) fs.writeFileSync(`${CAP}-${k}.png`, v); }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
