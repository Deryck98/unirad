/* Editor de status, foto minha como no Instagram: área 9:16 de ponta a ponta, legenda por cima da foto e uma linha só
   embaixo. Toque de verdade pela tela de toque do navegador. Telas de 390 × 844 e 360 × 780 (o app instalado, sem a barra do
   navegador). Modo normal: pílula "Seu status" sem toque e a chave Anônimo; modo "Atuando como UniRad": logo e "Como UniRad",
   sem Anônimo. O envio só é oficial com o modo UniRad ligado. Sem "Refazer" e sem escolha de quem publica no editor.
   Uso: node testes/status-editor-foto-916.cjs */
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
  check('sw.js v252 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 252);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `f9${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Torres'), ADM = await conta('Caio Menezes');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${ADM.id}'`);
  /* fotos desenhadas no navegador (2000×1500 e 900×1600), como se viessem da galeria */
  const foto = (w, h, cor) => EU.pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 4, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); }, { w, h, cor });
  const F1 = { name: 'plantao.png', mimeType: 'image/png', buffer: Buffer.from(await foto(1080, 1350, '#2d6cdf'), 'base64') };

  const CAP = process.env.CAPTURA; const fotos = {};
  /* [largura, altura, tema, conta, modo UniRad ligado?] — a conta do fundador também é testada com o modo desligado */
  const rodadas = [[390, 844, 'claro', EU, false], [390, 844, 'escuro', ADM, true], [360, 780, 'claro', ADM, false], [360, 780, 'escuro', ADM, true]];
  for (const [W, H, tema, P, atu] of rodadas) {
    const n = `${W} px, ${tema}, ${atu ? 'modo UniRad' : P === ADM ? 'fundador no modo normal' : 'conta comum'}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    if (atu) await c.addInitScript(() => sessionStorage.setItem('unirad-atuar', '1'));
    const pg = await c.newPage(); const bloqueios = [], erros = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) bloqueios.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => erros.push(String(e)));
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(450); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    await pg.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 8000 }); await sleep(500);
    const quemCam = await pg.$('#snew .sn-who');
    check(`${n}: a câmera não oferece escolha de quem publica`, !quemCam);
    await pg.setInputFiles('#snFile', F1); await pg.waitForSelector('#sed .sed-minha:not(.sem-ar) img', { timeout: 10000 }); await sleep(700);
    const m = await pg.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
      const row = [...document.querySelectorAll('#sed .sed-base > *')].map((e) => { const b = e.getBoundingClientRect(); return { cls: e.className, t: Math.round(b.top), b: Math.round(b.bottom), r: b.right, txt: e.textContent.trim() }; });
      const an = document.querySelector('#sed .sed-anon .sed-pnome');
      return { W: innerWidth, H: innerHeight, palco: r('#sedPalco'), fundo: r('#sed .sed-fundo'), raio: getComputedStyle(document.getElementById('sedPalco')).borderTopLeftRadius, img: r('#sedCartao img'), leg: r('#sed .sed-legbtn'), row, anonCorta: an ? an.scrollWidth > an.clientWidth : null,
        fundoTela: getComputedStyle(document.getElementById('sed')).backgroundColor, refazer: !!document.querySelector('#sed [data-action="stedit-refazer"]'), escolha: !!document.querySelector('#sed [data-action="stedit-quem"], #sed .sed-quem'),
        pil: (document.querySelector('#sed .sed-base .sed-pilula') || {}).textContent, pilToque: !!document.querySelector('#sed .sed-base .sed-pilula:not(.sed-anon)[data-action]'), anon: document.querySelector('#sed .sed-anon') ? document.querySelector('#sed .sed-anon').getAttribute('aria-checked') : null }; });
    const p = m.palco;
    check(`${n}: área da foto em 9:16, de ponta a ponta na largura, colada no alto e com cantos arredondados`, p.l === 0 && Math.abs(p.r - m.W) < 1 && Math.abs(p.h - Math.min(m.W * 16 / 9, m.H - 4 - 74)) < 1.5 && Math.abs(p.t - 4) < 1 && parseFloat(m.raio) >= 14 && Math.abs(m.fundo.h - p.h) < 1, JSON.stringify({ p, raio: m.raio }));
    check(`${n}: a foto (4:5) preenche a largura toda, inteira, centralizada; o resto é o fundo desfocado`, Math.abs(m.img.w - m.W) < 1.5 && m.img.t >= p.t && m.img.b <= p.b + 0.5 && Math.abs((m.img.t + m.img.b) / 2 - (p.t + p.b) / 2) < 2, JSON.stringify(m.img));
    check(`${n}: "Adicione uma legenda…" fica por cima da foto, no canto de baixo à esquerda`, m.leg && m.leg.l < 30 && m.leg.b <= p.b && m.leg.b > p.b - 60, JSON.stringify(m.leg));
    const tops = new Set(m.row.filter((x) => !/sed-envst/.test(x.cls)).map((x) => Math.round((x.t + x.b) / 2)));
    check(`${n}: embaixo uma linha só, logo abaixo da foto, cabendo na tela, sem "Refazer"`, tops.size === 1 && m.row[0].t > p.b && m.row[0].t - p.b < 24 + 64 && /* v330: o aviso de foto de exame fica entre a foto e a linha */ m.row.every((x) => x.r <= m.W + 0.5) && !m.refazer, JSON.stringify(m.row));
    check(`${n}: sem escolha de quem publica no editor; a pílula não tem toque`, !m.escolha && !m.pilToque, JSON.stringify({ escolha: m.escolha, toque: m.pilToque }));
    check(`${n}: fundo da tela preto (nada transparente)`, m.fundoTela === 'rgb(0, 0, 0)', m.fundoTela);
    if (atu) { const corta = await pg.$eval('#sed .sed-base .sed-pilula .sed-pnome', (e) => e.scrollWidth > e.clientWidth);
      check(`${n}: modo UniRad: pílula com o logo e "Como UniRad" inteiro, sem a chave Anônimo`, m.pil === 'Como UniRad' && !corta && !!(await pg.$('#sed .sed-base .sed-pilula .avofc')) && m.anon === null, JSON.stringify(m)); }
    else {
      check(`${n}: modo normal: minha foto e "Seu status", e a chave Anônimo inteira (sem cortar)`, m.pil.endsWith('Seu status') && m.anon === 'false' && m.anonCorta === false, JSON.stringify(m));
      await tap('#sed .sed-anon');
      check(`${n}: tocar em Anônimo liga a chave`, (await pg.$eval('#sed .sed-anon', (e) => e.getAttribute('aria-checked'))) === 'true' && !!(await pg.$('#sed .sed-anon .sed-sw.on')));
    }
    /* ferramentas por cima da foto */
    const cima = await pg.evaluate(() => [...document.querySelectorAll('#sed .sed-ferr button, #sed .sed-voltar')].map((b) => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === b || b.contains(e)); }));
    check(`${n}: Aa, @, enquete e voltar ficam por cima da foto`, cima.length === 4 && cima.every(Boolean), JSON.stringify(cima));
    if (CAP) fotos[`${W}-${tema}-${atu ? 'unirad' : 'normal'}`] = await pg.screenshot();
    /* legenda: folha e bolhinha por cima da foto */
    await tap('#sed .sed-legbtn'); await pg.waitForFunction(() => document.activeElement && document.activeElement.id === 'stcapin'); await pg.keyboard.type('Plantão tranquilo', { delay: 10 }); await tap('#stlegok');
    const bo = await pg.evaluate(() => { const b = document.querySelector('#sed .sed-legbol'); if (!b) return null; const r = b.getBoundingClientRect(), p = document.getElementById('sedPalco').getBoundingClientRect(); return { t: b.querySelector('span').textContent.trim(), dentro: r.left < 30 && r.bottom <= p.bottom && r.bottom > p.bottom - 60, r: [r.left, r.top, r.bottom], p: p.bottom }; });
    check(`${n}: a legenda confirmada vira bolhinha por cima da foto, no canto de baixo à esquerda`, bo && bo.t === 'Plantão tranquilo' && bo.dentro, JSON.stringify(bo));
    if (CAP && W === 390 && !atu) fotos[`${W}-${tema}-legenda`] = await pg.screenshot();
    /* voltar com edição pergunta (só numa rodada) */
    if (W === 390 && !atu) {
      await tap('#sed .sed-voltar'); const av = await pg.evaluate(() => (document.querySelector('#sed .sed-avbox b') || {}).textContent);
      check(`${n}: a seta de voltar, com edição, pergunta "Descartar edição?"`, av === 'Descartar edição?', av); await tap('#sed .sed-avbox [data-action="stedit-sair-nao"]');
    }
    /* envio: oficial só com o modo UniRad ligado */
    const sts = [];
    await pg.route('**/api/stories', async (r) => { if (r.request().method() !== 'POST') return r.continue(); sts.push(JSON.parse(r.request().postData())); await sleep(400); return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'teste' }) }); });
    const se = await centro('#sed .sed-enviar'); await pg.touchscreen.tap(se[0], se[1]); await sleep(60); await pg.touchscreen.tap(se[0], se[1]);
    await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 15000 }).catch(() => {}); await sleep(500);
    const s0 = sts[0] || {};
    const certo = atu ? s0.asOfc === true && s0.anon === false : s0.asOfc === false && s0.anon === true; /* no modo normal a chave Anônimo foi ligada acima */
    check(`${n}: envia uma vez só, ${atu ? 'como UniRad (oficial)' : 'como eu mesmo'}, com a foto e a legenda`, sts.length === 1 && certo && !!s0.image && /Plantão tranquilo/.test(s0.text) && !(await pg.$('#sed')), JSON.stringify(sts));
    check(`${n}: nenhum bloqueio da regra de segurança e nenhum erro`, !bloqueios.length && !erros.length, bloqueios.concat(erros).join(' | '));
    await c.close();
  }
  try { sql(`UPDATE users SET is_admin = 0 WHERE id = '${ADM.id}'`); } catch { /* ok */ }
  if (CAP) { for (const [k2, v] of Object.entries(fotos)) fs.writeFileSync(`${CAP}-${k2}.png`, v); }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
