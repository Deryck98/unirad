/* Editor de status, PR 1: base que funciona (sem código bloqueado pela regra de segurança) + cartão e imagem (item 1).
   Toque simulado de verdade (tela de toque do iPhone 13 e de 360 px), claro e escuro.
   Confere: nenhum bloqueio no navegador; nenhum on...= no HTML do editor; imagem inteira, centrada, sem corte e sem aumentar
   além do tamanho real; fundo desfocado; cabeçalho e mini descrição só depois do toque; tocar de novo esconde;
   post sem foto vira cartão branco; busca de pessoas filtra ao digitar; texto e legenda guardam o que foi digitado.
   Antes: falha. Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/status-editor-pr1.cjs */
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
  check('sw.js v241 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 241);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sp${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Telma Arruda'), AUT = await conta('Vicente Lopo'), P1 = await conta('Clara Nogueira'), P2 = await conta('Sérgio Paiva');
  for (const x of [AUT, P1, P2]) { await api(EU.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${EU.id}/follow`); }
  /* imagem desenhada no navegador, deitada (1000×700) e em pé (600×1000), para provar que não corta nem aumenta */
  const sobe = (w, h) => AUT.pg.evaluate(async ({ w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa9e6'); g.addColorStop(1, '#d9bf86'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c00'; x.fillRect(0, 0, 40, 40); x.fillRect(w - 40, h - 40, 40, 40); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h });
  const posts = {};
  for (const [nome, w, h] of [['deitada', 1000, 700], ['empe', 600, 1000]]) posts[nome] = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: await sobe(w, h), text: `Imagem ${nome} para o teste do editor de status ${stamp}. Texto longo o bastante para a mini descrição cortar com reticências no fim.` })).d.id;
  posts.texto = (await api(AUT.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Post só de texto para o status ${stamp}` })).d.id;

  for (const [tela, opt] of TELAS) for (const tema of ['claro', 'escuro']) {
    const n = `${tela}, ${tema}`;
    const c = await br.newContext({ ...opt, reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const bloqueios = [], erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) bloqueios.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const abre = async (pid) => {
      await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="share-post"]`, { timeout: 15000 });
      await pg.$eval(`article.post[data-pid="${pid}"] [data-action="share-post"]`, (e) => e.click()); await sleep(500);
      await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
    };
    const mede = () => pg.evaluate(() => {
      const cd = document.getElementById('sedCartao'), im = cd.querySelector('.sed-img'), pl = document.getElementById('sedPalco'), fe = document.querySelector('#sed .sed-ferr'), vo = document.querySelector('#sed .sed-voltar');
      const r = cd.getBoundingClientRect(), p = pl.getBoundingClientRect(), f = fe.getBoundingClientRect(), v = vo.getBoundingClientRect(), ir = im ? im.getBoundingClientRect() : null;
      const vis = (sel) => { const e = cd.querySelector(sel); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; };
      const dica = document.querySelector('#sed .sed-dica');
      return { inteiro: r.left >= 0 && r.right <= innerWidth && r.top >= p.top - 0.5 && r.bottom <= p.bottom + 0.5, centro: Math.abs(r.left + r.width / 2 - innerWidth / 2), livre: r.right <= f.left - 2 && r.top >= v.bottom - 200,
        semFerr: r.right <= f.left - 2, prop: ir ? Math.abs(ir.width / ir.height - im.naturalWidth / im.naturalHeight) : 0, aumento: ir ? ir.width / im.naturalWidth : 0,
        cab: vis('.sed-cab'), mini: vis('.sed-mini'), branco: getComputedStyle(cd).backgroundColor, dica: !!dica && dica.getBoundingClientRect().bottom <= r.top + 1 && dica.getBoundingClientRect().top >= 0,
        blur: (getComputedStyle(document.querySelector('#sed .sed-fundo img') || document.body).filter || ''), on: [...document.querySelectorAll('#sed *')].some((e) => [...e.attributes].some((a) => /^on/i.test(a.name))) };
    });
    for (const tipo of ['deitada', 'empe']) {
      await abre(posts[tipo]);
      const m0 = await mede();
      check(`${n}, imagem ${tipo}: cartão inteiro dentro da tela, centralizado e longe das ferramentas`, m0.inteiro && m0.centro < 1.5 && m0.semFerr, JSON.stringify(m0));
      check(`${n}, imagem ${tipo}: imagem inteira (sem corte: mesma proporção) e sem aumentar além do tamanho real`, m0.prop < 0.01 && m0.aumento > 0 && m0.aumento <= 1, `prop ${m0.prop.toFixed(4)}, escala ${m0.aumento.toFixed(2)}`);
      check(`${n}, imagem ${tipo}: fundo é a própria imagem desfocada`, /blur/.test(m0.blur), m0.blur);
      check(`${n}, imagem ${tipo}: sem cabeçalho nem descrição antes do toque; "Toque para ver mais" acima do cartão`, !m0.cab && !m0.mini && m0.dica, JSON.stringify(m0));
      /* toque de verdade (tela de toque) no centro do cartão */
      const bb = await (await pg.$('#sedCartao')).boundingBox();
      await pg.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(400);
      const m1 = await mede();
      check(`${n}, imagem ${tipo}: tocar mostra o cartão branco com cabeçalho e mini descrição, ainda inteiro e longe das ferramentas`, m1.cab && m1.mini && /255, 255, 255/.test(m1.branco) && m1.inteiro && m1.semFerr && !m1.dica, JSON.stringify(m1));
      const bb2 = await (await pg.$('#sedCartao')).boundingBox();
      await pg.touchscreen.tap(bb2.x + bb2.width / 2, bb2.y + bb2.height / 2); await sleep(400);
      const m2 = await mede();
      check(`${n}, imagem ${tipo}: tocar de novo esconde a descrição`, !m2.cab && !m2.mini, JSON.stringify(m2));
      check(`${n}, imagem ${tipo}: nenhum código dentro do HTML do editor (on...=)`, !m2.on);
      await pg.goBack(); await sleep(600);
    }
    /* post sem foto */
    await abre(posts.texto);
    const mt = await pg.evaluate(() => { const cd = document.getElementById('sedCartao'), r = cd.getBoundingClientRect(); return { branco: getComputedStyle(cd).backgroundColor, txt: (cd.querySelector('.sed-txt') || {}).textContent || '', dentro: r.left >= 0 && r.right <= innerWidth }; });
    check(`${n}: post sem foto vira cartão branco com o texto`, /255, 255, 255/.test(mt.branco) && /Post só de texto/.test(mt.txt) && mt.dentro, JSON.stringify(mt));
    /* campos: legenda, texto e busca agora recebem o que é digitado */
    /* legenda na folha (PR A): abre, digita e confirma na bolinha azul; ela vira bolhinha sobre a imagem */
    await pg.tap('#sed .sed-legbtn'); await pg.waitForFunction(() => document.activeElement && document.activeElement.id === 'stcapin', null, { timeout: 5000 }); await pg.keyboard.type('Bom plantão', { delay: 10 });
    await pg.tap('#stlegok'); await sleep(400);
    await pg.tap('#sed [data-action="sx-fig"]'); await pg.tap('#sxFig [data-action="stedit-mention"]'); await pg.waitForSelector('#stmin', { timeout: 5000 });
    await pg.waitForFunction(() => document.querySelectorAll('#stplist .sed-pes').length >= 2, null, { timeout: 8000 });
    await pg.tap('#stmin'); await pg.keyboard.type('Clara', { delay: 15 }); await sleep(300);
    const fl = await pg.evaluate(() => [...document.querySelectorAll('#stplist .sed-pes')].filter((b) => !b.hidden).map((b) => b.dataset.name));
    check(`${n}: busca de pessoas filtra enquanto digita`, fl.length >= 1 && fl.every((x) => /Clara/.test(x)), JSON.stringify(fl));
    await pg.goBack(); await sleep(500);
    const cap = await pg.evaluate(() => (document.querySelector('#sed .sed-legbol span') || {}).textContent);
    check(`${n}: voltar fecha só o painel e a legenda digitada continua`, cap === 'Bom plantão' && !!(await pg.$('#sedCartao')), cap);
    await pg.tap('[data-action="stedit-text"]'); await pg.waitForSelector('#sttextin', { timeout: 5000 }); await sleep(200);
    await pg.keyboard.type('Partiu', { delay: 15 }); await pg.tap('[data-action="stedit-text-ok"]'); await sleep(500);
    const tx = await pg.evaluate(() => (document.querySelector('#sed .sed-atxt') || {}).textContent || '');
    check(`${n}: texto digitado vira adesivo sobre a imagem`, tx === 'Partiu', tx);
    check(`${n}: nenhum bloqueio da regra de segurança no navegador`, !bloqueios.length, bloqueios.slice(0, 2).join(' | '));
    check(`${n}: sem erro de JS`, !erros.length, erros.slice(0, 2).join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FALHA parou com erro:', String(e && e.stack || e).slice(0, 500)); console.log(`\n${ok} ok, ${fail + 1} falhas`); process.exit(1); });
