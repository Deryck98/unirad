/* Editor de status, PR B: foto minha (galeria ou câmera) abre no mesmo editor novo. Toque de verdade pela tela de toque do
   navegador. iPhone 13 (claro e escuro). Confere: a foto escolhida abre no editor (imagem inteira, fundo, Aa, @, enquete,
   gestos), com Refazer, Anônimo e "Seu status" embaixo; quem pode publicar como UniRad vê as duas pílulas e, em UniRad, o
   Anônimo some; voltar com edição pergunta e "Descartar" volta para a câmera; sem edição volta direto; Refazer troca a foto;
   colagem de 2 fotos com a tira (trocar ordem e tirar); envio com as mesmas regras (foto em JPEG reduzida a 1280 px, o
   mesmo pedido de antes, anônimo e oficial), uma vez só, e "Status publicado.". Uso: node testes/status-editor-foto-minha.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
/* tamanho de um JPEG (lido do cabeçalho) */
const jpegTam = (b) => { let i = 2; while (i < b.length) { if (b[i] !== 0xff) return null; const m = b[i + 1], L = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + L; } return null; };

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v250 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 250);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `fm${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Torres'), ADM = await conta('Caio Menezes');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${ADM.id}'`);
  /* fotos desenhadas no navegador (2000×1500 e 900×1600), como se viessem da galeria */
  const foto = (w, h, cor) => EU.pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 4, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); }, { w, h, cor });
  const F1 = { name: 'plantao.png', mimeType: 'image/png', buffer: Buffer.from(await foto(2000, 1500, '#2d6cdf'), 'base64') };
  const F2 = { name: 'equipe.png', mimeType: 'image/png', buffer: Buffer.from(await foto(900, 1600, '#c0392b'), 'base64') };

  const CAP = process.env.CAPTURA; const fotos = {};
  const rodadas = [['claro', EU, 'comum'], ['escuro', EU, 'comum'], ['claro', ADM, 'adm']];
  for (const [tema, P, tipo] of rodadas) {
    const n = `${tipo === 'adm' ? 'fundador no modo normal' : 'conta comum'}, ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const bloqueios = [], erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) bloqueios.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    const arrasta = async (de, para, passos = 14) => { await tq('touchStart', [de]); for (let i = 1; i <= passos; i++) { await tq('touchMove', [[de[0] + (para[0] - de[0]) * i / passos, de[1] + (para[1] - de[1]) * i / passos]]); await sleep(16); } await tq('touchEnd', []); await sleep(350); };
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(450); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const abreCamera = async () => { await pg.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 8000 }); await sleep(600); };
    const escolhe = async (arqs) => { await pg.setInputFiles('#snFile', arqs); if (Array.isArray(arqs) && arqs.length > 1) { /* desde o PR D o app pergunta: aqui, colagem */ await pg.waitForSelector('#snew .sn-esc', { timeout: 6000 }); await tap('[data-action="sn-esc"][data-v="col"]'); } await pg.waitForSelector('#sed #sedCartao img', { timeout: 10000 }); await sleep(700); };
    const est = () => pg.evaluate(() => { const q = (s) => document.querySelector(s);
      return { sed: !!q('#sed'), foto: !!q('#sed.foto'), snew: !!q('#snew'), cam: !!q('#snew .sn-ctl'), img: (q('#sedCartao img') || {}).src || '', fundo: !!q('#sed .sed-fundo img'), ferr: [...document.querySelectorAll('#sed .sed-ferr button')].map((b) => b.getAttribute('aria-label')), refazer: !!q('#sed [data-action="stedit-refazer"]'), anon: q('#sed .sed-anon') ? q('#sed .sed-anon').getAttribute('aria-checked') : null, pilulas: [...document.querySelectorAll('#sed .sed-base .sed-pilula:not(.sed-anon)')].map((x) => x.lastChild.textContent.trim() + (x.classList.contains('on') ? '*' : '')), aviso: (q('#sed .sed-avbox b') || {}).textContent || '', autor: !!q('#sed .sed-autor'), modal: !!q('#sed, #snew') }; });
    /* 1. a foto da galeria abre no editor novo */
    await abreCamera(); await escolhe(F1);
    let e = await est();
    check(`${n}: a foto escolhida abre no editor novo (imagem, fundo, Aa, @ e enquete), não na tela antiga`, e.sed && e.foto && !e.snew && /^blob:/.test(e.img) && e.fundo && e.ferr.join() === 'Texto,Figurinhas,Desenhar,Filtro Raio-X,Revelar a chapa' && !e.autor, JSON.stringify(e));
    /* desde o editor 9:16: sem Refazer e sem escolha de quem publica (quem publica segue o modo "Atuando como UniRad") */
    check(`${n}: embaixo: "Seu status" e Anônimo (desligado), sem Refazer e sem escolha de quem publica`, !e.refazer && e.anon === 'false' && e.pilulas.join() === 'Seu status', JSON.stringify(e));
    if (CAP) fotos[`${tema}-${tipo}`] = await pg.screenshot();
    /* 2. gestos: a foto arrasta */
    const c0 = await centro('#sedCartao'); await arrasta(c0, [c0[0] - 40, c0[1] + 50]); const c1 = await centro('#sedCartao');
    check(`${n}: a foto arrasta com o dedo, como no editor do post`, Math.abs(c1[0] - c0[0] + 40) < 3 && Math.abs(c1[1] - c0[1] - 50) < 3, JSON.stringify({ c0, c1 }));
    if (tipo === 'adm') {
      /* 3a. fundador fora do modo UniRad: publica como ele mesmo; a chave Anônimo funciona */
      await tap('#sed .sed-anon');
      e = await est(); check(`${n}: tocar em Anônimo liga a chave`, e.anon === 'true', JSON.stringify(e));
    } else {
      await tap('#sed .sed-anon');
      e = await est(); check(`${n}: tocar em Anônimo liga a chave`, e.anon === 'true' && !!(await pg.$('#sed .sed-sw.on')), JSON.stringify(e));
      if (CAP && tema === 'escuro') fotos[`${tema}-anonimo`] = await pg.screenshot();
      /* 3b. voltar com edição pergunta; Descartar volta para a câmera */
      await pg.goBack(); await sleep(500);
      e = await est(); check(`${n}: com edição, o voltar do aparelho pergunta "Descartar edição?"`, e.sed && e.aviso === 'Descartar edição?', JSON.stringify(e));
      await tap('#sed .sed-avbox [data-action="stedit-sair-nao"]');
      await tap('#sed .sed-voltar');
      e = await est(); check(`${n}: a seta de voltar, com edição, também pergunta antes`, e.aviso === 'Descartar edição?', JSON.stringify(e));
      await tap('#sed .sed-avdesc'); await sleep(400);
      e = await est(); check(`${n}: "Descartar" volta para a câmera para trocar a foto`, !e.sed && e.snew && e.cam, JSON.stringify(e));
      /* 3c. sem edição, o voltar volta direto para a câmera */
      await escolhe(F1); await pg.goBack(); await sleep(500);
      e = await est(); check(`${n}: sem edição, o voltar volta direto para a câmera`, !e.sed && e.snew && e.cam && !e.aviso, JSON.stringify(e));
      /* 3d. colagem: 2 fotos com a tira (trocar a ordem e tirar uma) */
      await escolhe([F1, F2]);
      const t0 = await pg.evaluate(() => ({ n: document.querySelectorAll('#sed .sn-th:not(.add)').length, add: !!document.querySelector('#sed .sn-th.add'), dica: (document.querySelector('#sed .sn-tip') || {}).textContent, img: document.querySelector('#sedCartao img').src }));
      check(`${n}: colagem de 2 fotos no editor, com a tira, o + e a dica de antes`, t0.n === 2 && t0.add && t0.dica === 'Toque em uma foto e depois em outra para trocar a ordem.', JSON.stringify(t0));
      await tap('#sed .sn-th[data-v="0"]'); await tap('#sed .sn-th[data-v="1"]'); await sleep(600);
      const t1 = await pg.evaluate(() => document.querySelector('#sedCartao img').src);
      check(`${n}: tocar numa foto e depois na outra troca a ordem (a colagem muda)`, t1 !== t0.img && /^blob:/.test(t1));
      await tap('#sed .sn-th[data-v="1"] .sn-thx'); await sleep(700);
      const t2 = await pg.evaluate(() => ({ tira: !!document.querySelector('#sed .sn-strip'), sed: !!document.getElementById('sed') }));
      check(`${n}: tirar uma foto deixa só a outra, sem a tira`, !t2.tira && t2.sed, JSON.stringify(t2));
      e = await est(); check(`${n}: a chave Anônimo continua como estava depois de trocar a foto (igual à tela antiga)`, e.anon === 'true', JSON.stringify(e));
    }
    /* 4. legenda e envio: mesmas regras (JPEG até 1280 px), mesmo pedido, uma vez só */
    await tap('#sed .sed-legbtn'); await pg.waitForFunction(() => document.activeElement && document.activeElement.id === 'stcapin'); await pg.keyboard.type('Plantão tranquilo', { delay: 10 }); await tap('#stlegok');
    const ups = [], sts = [];
    await pg.route('**/api/upload**', async (r) => { const b = r.request().postDataBuffer(); ups.push({ tipo: r.request().headers()['content-type'], tam: b && jpegTam(b) }); await sleep(500); return r.continue(); });
    await pg.route('**/api/stories', async (r) => { if (r.request().method() === 'POST') sts.push(JSON.parse(r.request().postData())); return r.continue(); });
    const se = await centro('#sed .sed-enviar');
    await pg.touchscreen.tap(se[0], se[1]); await sleep(60); await pg.touchscreen.tap(se[0], se[1]); await sleep(60); await pg.touchscreen.tap(se[0], se[1]);
    await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 15000 }).catch(() => {}); await sleep(600);
    e = await est(); const tst = await pg.evaluate(() => (document.getElementById('toast') || {}).textContent);
    const u0 = ups[0] || {}, s0 = sts[0] || {};
    check(`${n}: a foto vai como antes: JPEG reduzido a 1280 px no lado maior`, ups.length === 1 && u0.tipo === 'image/jpeg' && u0.tam && Math.max(...u0.tam) <= 1280, JSON.stringify(ups));
    const esperado = s0.asOfc === false && s0.anon === true;
    check(`${n}: três toques rápidos publicam uma vez só, com foto, legenda e anônimo (como eu mesmo)`, sts.length === 1 && !!s0.image && /Plantão tranquilo/.test(s0.text) && esperado, JSON.stringify(sts));
    check(`${n}: fecha tudo e confirma "Status publicado."`, !e.modal && /Status publicado/.test(tst), JSON.stringify({ e, tst }));
    check(`${n}: nenhum bloqueio da regra de segurança e nenhum erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | '));
    await c.close();
  }
  try { sql(`UPDATE users SET is_admin = 0 WHERE id = '${ADM.id}'`); } catch { /* ok */ }
  if (CAP) { for (const [k2, v] of Object.entries(fotos)) fs.writeFileSync(`${CAP}-${k2}.png`, v); }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
