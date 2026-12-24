/* Ajuste: tocar em "Sua vez" num status COM FOTO abre o editor já com a MESMA foto do status (a mesma chave, sem pedir
   foto, sem baixar nem enviar de novo), com o "Sua vez" já colocado e o botão "Trocar foto". Status de texto: como antes.
   Anônimo não revela autoria; bloqueio e visibilidade conferidos no servidor. Toque de verdade, 390 e 360 px, claro e escuro.
   Uso: node testes/status-vez-foto.cjs (CAPTURA=1 salva as prévias em previas/status-vez-foto) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'status-vez-foto');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v283 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 283);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `svf${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Torres'), VE = await conta('Caio Menezes'), AN = await conta('Bruna Sales'), BL = await conta('Davi Rocha'), ES = await conta('Téo Aprendiz');
  sql(`UPDATE users SET role = 'Estudante de Radiologia' WHERE id = '${ES.id}'`);
  await api(EU.pg, 'POST', `/api/users/${BL.id}/block`);
  await api(VE.pg, 'POST', `/api/users/${EU.id}/follow`);
  const png = Buffer.from(await EU.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d'); x.fillStyle = '#2d6cdf'; x.fillRect(0, 0, 1080, 1920); x.fillStyle = '#fff'; x.beginPath(); x.arc(540, 960, 260, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); }), 'base64');

  const tela = async (P, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await pg.addStyleTag({ content: '.stprog i.cur b{animation-duration:900s!important}' });
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(450); };
    const cdp = await c.newCDPSession(pg);
    const arrasta = async (de, para) => { const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 })) }); await tq('touchStart', [de]); for (let i = 1; i <= 14; i++) { await tq('touchMove', [[de[0] + (para[0] - de[0]) * i / 14, de[1] + (para[1] - de[1]) * i / 14]]); await sleep(16); } await tq('touchEnd', []); await sleep(500); };
    const foto = async (n) => { if (CAP) { fs.mkdirSync(DIR, { recursive: true }); await pg.screenshot({ path: path.join(DIR, n + '.png') }); } };
    const editor = async () => { await pg.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 8000 }); await sleep(500); await pg.setInputFiles('#snFile', { name: 'plantao.png', mimeType: 'image/png', buffer: png }); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700); };
    return { c, pg, av, tap, centro, arrasta, foto, editor };
  };
  const pills = (pg) => pg.$$eval('#sxFig .sxpil', (b) => b.filter((x) => !x.hidden).map((x) => x.lastChild.textContent.trim()));


  const sobe = (P) => P.pg.evaluate(async (b64) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/png' }, body: bin }); return (await r.json()).key; }, png.toString('base64'));
  const ups = (P) => (sql(`SELECT COUNT(*) AS n FROM uploads WHERE user_id = '${P.id}'`)[0] || {}).n;
  /* status de origem: foto + "Sua vez" (Lívia) e um anônimo da mesma região (Bruna) na mesma corrente */
  const KEY = await sobe(EU);
  const O = await api(EU.pg, 'POST', '/api/stories', { text: '', bg: 0, image: KEY, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }] }, vez: { q: 'Mostre o seu plantão' } });
  const SID = O.d && O.d.id, M = (sql(`SELECT modelo_id FROM stories WHERE id = '${SID}'`)[0] || {}).modelo_id;
  check('status de origem com foto e "Sua vez"', O.s === 201 && /^[0-9a-f-]{36}$/.test(M || ''), O.s + ' ' + O.tx.slice(0, 120));
  const KA = await sobe(AN);
  const OA = await api(AN.pg, 'POST', '/api/stories', { text: '', bg: 0, image: KA, anon: true, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }] }, vez: { m: M } });
  const SA = OA.d && OA.d.id;
  check('anônimo com foto entra na corrente', OA.s === 201, OA.s + ' ' + OA.tx.slice(0, 120));
  const abre = async (W, H, tema, rotulo) => { const V = await tela(VE, W, H, tema); await V.pg.$eval(`.stbar [data-action="st-open"][aria-label="${rotulo}"]`, (x) => x.click()); await V.pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1500); V.cdp = await V.c.newCDPSession(V.pg); return V; };
  const doVe = () => sql(`SELECT id, image, modelo_id, anon, stickers FROM stories WHERE user_id = '${VE.id}' ORDER BY created_at DESC LIMIT 1`)[0] || {};
  const ed = (pg) => pg.evaluate(() => { const s = document.getElementById('sed'); if (!s) return null; const im = [...s.querySelectorAll('#sedPalco img')].map((i) => i.getAttribute('src')); const v = s.querySelector('.sed-avez .stvzq'); const t = s.querySelector('.sed-troca'); return { im, q: v && v.textContent, troca: t && t.textContent.trim(), trocaVis: !!t && t.getBoundingClientRect().width > 0, snew: !!document.getElementById('snew'), html: s.innerHTML }; });

  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    sql(`DELETE FROM stories WHERE user_id = '${VE.id}'`);
    let V = await abre(W, H, tema, 'Status de Lívia Torres'), pg = V.pg;
    await V.tap('#stv .stvzl .stvzb'); await sleep(1200);
    let e = await ed(pg);
    check(`${n}: tocar em "Sua vez" abre o editor (não pede foto)`, !!e && !e.snew, JSON.stringify(e && { snew: e.snew }));
    check(`${n}: o editor já vem com a MESMA foto do status`, !!e && e.im.some((s) => s && s.includes(KEY)), JSON.stringify(e && e.im));
    check(`${n}: "Sua vez" já colocado, com a mesma pergunta`, !!e && e.q === 'Mostre o seu plantão', e && e.q);
    check(`${n}: botão "Trocar foto" no editor`, !!e && e.troca === 'Trocar foto' && e.trocaVis, e && e.troca);
    if (CAP && (n === '390 claro' || n === '360 escuro')) await V.foto(`editor-${n.replace(' ', '-')}`);
    if (n === '390 escuro') {
      /* voltar: um passo, de volta ao status */
      await pg.goBack(); await sleep(900);
      check(`${n}: voltar fecha o editor e volta ao status`, !(await pg.$('#sed')) && !!(await pg.$('#stv')), '');
      await V.tap('#stv .stvzl .stvzb'); await sleep(1200);
    }
    const u0 = ups(VE);
    if (n === '360 claro') {
      /* Trocar foto: escolhe outra da galeria; aí a foto é enviada como qualquer foto */
      await V.tap('#sed .sed-troca'); await pg.setInputFiles('#sedTrocaIn', { name: 'outra.png', mimeType: 'image/png', buffer: png }); await sleep(1500);
      e = await ed(pg);
      check(`${n}: "Trocar foto" põe a foto escolhida e mantém o "Sua vez"`, !!e && e.im.some((s) => /^blob:/.test(s || '')) && !e.im.some((s) => s && s.includes(KEY)) && e.q === 'Mostre o seu plantão', JSON.stringify(e && e.im));
      if (CAP) await V.foto('trocar-foto-360-claro');
    }
    await V.tap('#sed .sed-enviar'); await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 20000 }).catch(() => {}); await sleep(900);
    const nv = doVe();
    if (n === '360 claro') check(`${n}: publicado com a foto nova (um envio normal) na mesma corrente`, nv.image && nv.image !== KEY && nv.modelo_id === M && ups(VE) === u0 + 1, JSON.stringify({ img: nv.image, m: nv.modelo_id, u0, u1: ups(VE) }));
    else check(`${n}: publicado com a MESMA foto (mesma chave, nenhum envio novo) e na mesma corrente`, nv.image === KEY && nv.modelo_id === M && ups(VE) === u0, JSON.stringify({ img: nv.image, m: nv.modelo_id, u0, u1: ups(VE) }));
    check(`${n}: sem erros nem bloqueios`, !V.av.length, V.av.join(' | '));
    await V.c.close();
  }

  /* ---------- anônimo: a foto vira base sem revelar autoria ---------- */
  console.log('\n== anônimo ==');
  sql(`DELETE FROM stories WHERE user_id = '${VE.id}'`);
  sql(`DELETE FROM stories WHERE anon = 1 AND id <> '${SA}'`); /* banco local: só o anônimo deste teste */
  {
    const V = await abre(390, 844, 'claro', 'Status de Anônimo'), pg = V.pg;
    await V.tap('#stv .stvzl .stvzb'); await sleep(1200);
    const e = await ed(pg);
    check('anônimo: o editor abre com a foto do status anônimo', !!e && e.im.some((s) => s && s.includes(KA)) && !e.snew, JSON.stringify(e && e.im));
    check('anônimo: nada do autor no editor', !!e && !/Bruna|Sales/.test(e.html) && !e.html.includes(AN.id), '');
    await V.tap('#sed .sed-enviar'); await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 20000 }).catch(() => {}); await sleep(900);
    const nv = doVe();
    check('anônimo: o status novo usa a mesma foto e é de quem publicou', nv.image === KA && nv.modelo_id === M && !String(nv.stickers || '').includes(AN.id) && !/Bruna/.test(nv.stickers || ''), JSON.stringify({ img: nv.image }));
    const lista = await api(BL.pg, 'GET', '/api/stories');
    const vistos = await api(EU.pg, 'GET', `/api/stories/vez/${M}?lista=1`);
    check('anônimo: nem a lista de status nem o mural revelam a autora', !lista.tx.includes(AN.id) && !vistos.tx.includes(AN.id) && !/Bruna/.test(lista.tx + vistos.tx), '');
    await V.c.close();
  }

  /* ---------- status de TEXTO: continua abrindo o editor de texto com a pergunta ---------- */
  console.log('\n== texto ==');
  await api(VE.pg, 'POST', `/api/users/${ES.id}/follow`);
  const OT = await api(ES.pg, 'POST', '/api/stories', { text: 'Plantão de hoje', bg: 3, vez: { q: 'Qual o seu setor?' } });
  {
    const V = await abre(390, 844, 'escuro', 'Status de Téo Aprendiz'), pg = V.pg;
    await V.tap('#stv .stvzb'); await sleep(1000);
    check('status de texto: "Sua vez" abre o editor de texto com a pergunta (como antes)', OT.s === 201 && !!(await pg.$('#snew')) && !(await pg.$('#sed .sed-troca')), '');
    await V.c.close();
  }

  /* ---------- servidor: só reaproveita a foto quem pode ver aquele status, na mesma corrente ---------- */
  console.log('\n== servidor ==');
  const pede = (P, b) => api(P.pg, 'POST', '/api/stories', { text: '', bg: 0, image: KEY, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }] }, ...b });
  let r = await pede(BL, { vez: { m: M }, vezBase: SID });
  check('bloqueado não reaproveita a foto', r.s >= 400, r.s + ' ' + r.tx.slice(0, 80));
  r = await pede(VE, { vez: { q: 'Outra corrente' }, vezBase: SID });
  check('outra corrente não reaproveita a foto', r.s === 400, r.s + ' ' + r.tx.slice(0, 80));
  r = await pede(VE, {});
  check('sem "Sua vez" a foto de outra pessoa é recusada (como antes)', r.s === 400, r.s + ' ' + r.tx.slice(0, 80));
  r = await api(VE.pg, 'POST', '/api/stories', { text: '', bg: 0, image: KA, vez: { m: M }, vezBase: SID });
  check('foto diferente da do status indicado é recusada', r.s === 400, r.s + ' ' + r.tx.slice(0, 80));
  r = await pede(ES, { vez: { m: M }, vezBase: SID });
  check('estudante participa normalmente', r.s === 201, r.s + ' ' + r.tx.slice(0, 80));
  sql(`UPDATE users SET is_private = 1 WHERE id = '${EU.id}'`);
  r = await pede(AN, { vez: { m: M }, vezBase: SID });
  check('perfil privado: quem não segue não reaproveita a foto', r.s >= 400, r.s + ' ' + r.tx.slice(0, 80));
  sql(`UPDATE users SET is_private = 0 WHERE id = '${EU.id}'`);
  /* a foto só sai do armazenamento quando nenhum status a usa mais */
  sql(`UPDATE stories SET created_at = 1 WHERE id = '${SID}'`);
  await fetch(B + '/__scheduled?cron=' + encodeURIComponent('0 7 * * *')); await sleep(3000);
  const viva = sql(`SELECT COUNT(*) AS n FROM uploads WHERE key = '${KEY}'`)[0] || {};
  check('o status original venceu, mas a foto continua (ainda usada pela resposta)', viva.n === 1, JSON.stringify(viva));
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
