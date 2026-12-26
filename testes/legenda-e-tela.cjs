/* Legenda com "mais", hora embaixo do post e post do tamanho da tela (pedido de 21/12/2026). Só celular; computador não muda.
   - texto longo cortado (2 linhas com foto, 5 só texto) com "… mais"; "mais" abre ali mesmo, sem abrir o post, e vira "menos";
   - texto curto sem "mais"; Aviso também cortado (desde 22/12, testes/ajustes-instagram.cjs); post aberto sempre inteiro; ao voltar ao feed, cortado de novo;
   - hora pequena embaixo do post ("há 46 min", "há 7 horas", "ontem", "21 de dez.", "21 de dez. de 2025"); some do cabeçalho; tocar nela não abre nada;
   - anônimo: só "há menos de 1 h" / "há X h", sem minuto, data ou relógio;
   - foto alta e foto larga: o post inteiro cabe na tela; o feed encaixa por proximidade e a rolagem não trava;
   - computador (1280): sem "mais", sem hora embaixo, hora no cabeçalho como antes.
   Telas 390x844 e 360x780, claro e escuro, toque simulado. Contas e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/legenda-e-tela.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'legenda-e-tela'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LONGO = 'Plantão de hoje foi puxado, mas valeu cada minuto. Revisamos o protocolo de proteção, conferimos os dosímetros e ainda deu tempo de organizar a sala de laudos. '
  + 'Quem estiver começando agora: anote tudo, pergunte sempre e não tenha vergonha de pedir ajuda. Aprendi mais com as dúvidas do que com as certezas. '
  + 'Na próxima semana vamos montar um grupo de estudo para revisar posicionamento de tórax e coluna. Quem topar, comenta aqui embaixo. '
  + '#radiologia #plantao #estudo';

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const REG = 2 + (Math.floor(stamp / 8) % 20);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  let n = 0;
  const conta = async (nome) => {
    limpa(); const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if (limpa() || (await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `lt${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false }).then((r) => { if (r.s !== 201) console.log('SIGNUP', r.s, JSON.stringify(r.d)); return r; })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const foto = (pg, w, h, cor) => pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.05); x.fillRect(w * 0.1, h * 0.85, w * 0.8, h * 0.05); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h, cor });
  const V = await conta('Leitora Inventada Graviola');
  const A = await conta('Autora Inventada Siriguela');
  const post = async (b) => { limpa(); const r = await api(A.pg, "POST", "/api/posts", { cat: "geral", scope: "regiao", anon: false, ...b }); if (r.s !== 201) console.log("POST", r.s, JSON.stringify(r.d)); return r.d && r.d.id; };
  const ids = {};
  ids.ano = await post({ text: `Post anônimo de teste ${stamp}`, anon: true });
  ids.velho2 = await post({ text: `Post do ano passado ${stamp}` });
  ids.velho = await post({ text: `Post de semanas atrás ${stamp}` });
  ids.aviso = await post({ text: `Aviso de teste ${stamp}. ` + LONGO }); sql(`UPDATE posts SET cat = 'aviso' WHERE id = '${ids.aviso}'`); /* Aviso de pessoa: só existe de antes (hoje é só da conta oficial) */
  ids.curto = await post({ text: `Texto curto ${stamp}` });
  ids.alta = await post({ text: `Foto alta ${stamp}`, image: await foto(A.pg, 600, 1200, '#2b5aa8') });
  ids.larga = await post({ text: `Foto larga ${stamp}. ` + LONGO, image: await foto(A.pg, 1200, 600, '#a8452b') });
  ids.longo = await post({ text: `Só texto ${stamp}. ` + LONGO });
  const agora = Date.now(), DIA = 864e5;
  sql(`UPDATE posts SET created_at = ${agora - 20 * DIA} WHERE id = '${ids.velho}'`);
  sql(`UPDATE posts SET created_at = ${agora - 400 * DIA} WHERE id = '${ids.velho2}'`);
  sql(`UPDATE posts SET created_at = ${agora - 3 * 3600e3 - 17 * 60e3} WHERE id = '${ids.ano}'`);
  /* só no banco local: os posts de outros testes vão para 5 anos atrás, para os deste teste (inclusive os antigos) ficarem na primeira página do feed */
  sql(`UPDATE posts SET created_at = created_at - ${5 * 365} * 86400000 WHERE id NOT IN (${Object.values(ids).map((x) => `'${x}'`).join(',')}) AND created_at > ${agora - 3 * 365 * DIA}`);
  const ck = await V.c.cookies();
  if (CAP) fs.mkdirSync(DIR, { recursive: true });
  const meses = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const dt = (t, ano) => { const d = new Date(t); return `${d.getDate()} de ${meses[d.getMonth()]}${ano ? ` de ${d.getFullYear()}` : ''}`; };

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (let t = 0; t < TELAS.length; t++) {
    const [W, H, tema] = TELAS[t]; const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, timezoneId: 'America/Manaus' }); await c.addCookies(ck);
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    const P = (id) => `main.feed article.post[data-pid="${id}"]`;
    const ver = async (id, bloco = 'center') => { await pg.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ block: b }), [P(id), bloco]); await sleep(900); };
    const tapSel = async (sel) => { const h = await pg.$(sel); const b = await h.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    const shot = async (nome) => { if (CAP && t < 2) await pg.screenshot({ path: path.join(DIR, `${nome}-${W}-${tema}.png`) }); };
    await pg.goto(B + '/'); await pg.waitForFunction((s) => !document.querySelector('.splash') && document.querySelector(s), P(ids.ano), { timeout: 25000 }).catch(async (e) => { console.log('DBG', JSON.stringify(ids), await pg.evaluate(() => [...document.querySelectorAll('main.feed article.post')].map((a) => a.dataset.pid.slice(0, 8) + ' ' + a.querySelector('.body').textContent.slice(0, 30)).join(' | '))); await pg.screenshot({ path: '/tmp/claude-0/s/910724778003/scratchpad/dbg.png' }); throw e; }); await sleep(1500);
    try {
      const leg = (id) => pg.evaluate((s) => { const b = document.querySelector(s + ' .body'); const m = b.querySelector('.legmais'); const lh = parseFloat(getComputedStyle(b).lineHeight); const tg = b.querySelector('.htag'); return { lg: !!b.dataset.lg, linhas: Math.round(b.clientHeight / lh), vis: !!m && getComputedStyle(m).display !== 'none', txt: m && m.textContent, lab: m && m.getAttribute('aria-label'), exp: m && m.getAttribute('aria-expanded'), mh: m ? Math.round(m.getBoundingClientRect().height) : 0, ab: b.classList.contains('aberta'), cor: tg ? getComputedStyle(tg).color : '', corT: getComputedStyle(b).color }; }, P(id));
      /* só texto, longo: 5 linhas com "mais" */
      await ver(ids.longo); await sleep(400);
      let l = await leg(ids.longo);
      check(`${tag}: só texto longo: corta em 5 linhas com "mais"`, l.lg && l.linhas === 5 && l.vis && l.txt === 'mais' && l.lab === 'Ver mais' && l.exp === 'false', JSON.stringify(l));
      await shot('1-post-longo-cortado');
      const alvo = await pg.evaluate((s) => { const m = document.querySelector(s + ' .legmais'); return Math.round(parseFloat(getComputedStyle(m, '::after').height)); }, P(ids.longo));
      check(`${tag}: "mais" com área de toque de 44 px`, alvo >= 44, String(alvo));
      if (process.env.DBG) console.log('DBG', W, await pg.evaluate((s) => { const m = document.querySelector(s + ' .legmais'); const r = m.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return JSON.stringify([Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), innerHeight, e && (e.className || e.tagName), e && e.textContent.slice(0, 20)]); }, P(ids.longo)));
      await tapSel(`${P(ids.longo)} .legmais`); await sleep(600);
      l = await leg(ids.longo);
      const abriu = await pg.evaluate(() => !!document.querySelector('.pvpost, .modal, #gsheet'));
      check(`${tag}: "mais" abre o texto ali mesmo, sem abrir o post`, l.ab && !abriu && l.txt === 'menos' && l.lab === 'Ver menos' && l.exp === 'true' && l.linhas > 5, JSON.stringify(l));
      check(`${tag}: aberto: hashtags coloridas`, !!l.cor && l.cor !== l.corT, `${l.cor} / ${l.corT}`);
      await shot('2-post-expandido');
      await tapSel(`${P(ids.longo)} .legmais`); await sleep(500);
      l = await leg(ids.longo);
      check(`${tag}: "menos" recolhe`, !l.ab && l.linhas === 5 && l.txt === 'mais', JSON.stringify(l));
      /* com foto: 2 linhas */
      await ver(ids.larga); l = await leg(ids.larga);
      check(`${tag}: com foto: corta em 2 linhas com "mais"`, l.lg && l.linhas === 2 && l.vis, JSON.stringify(l));
      /* curto: sem "mais"; Aviso: inteiro */
      await ver(ids.curto); l = await leg(ids.curto);
      check(`${tag}: texto curto sem "mais"`, !l.lg && !l.vis, JSON.stringify(l));
      await ver(ids.aviso); l = await leg(ids.aviso);
      check(`${tag}: Aviso também cortado em 2 linhas com "mais" (regra de 22/12)`, l.vis && l.linhas === 2, JSON.stringify(l));
      /* hora embaixo; cabeçalho só com a região */
      const hora = (id) => pg.evaluate((s) => { const a = document.querySelector(s); const t = a.querySelector('.ptempo'); return { t: t && getComputedStyle(t).display !== 'none' ? t.textContent : null, head: a.querySelector('.pmeta').innerText, abaixo: t ? t.getBoundingClientRect().top >= a.querySelector('.pmain > .actions').getBoundingClientRect().bottom - 1 : false }; }, P(id));
      let h = await hora(ids.curto);
      if (process.env.DBG) { console.log('DBG', await pg.evaluate((s) => { const a = document.querySelector(s); return [...a.querySelector('.pmain').children].map((e) => e.className + ':' + Math.round(e.getBoundingClientRect().top) + '-' + Math.round(e.getBoundingClientRect().bottom)).join(' | '); }, P(ids.curto))); await pg.screenshot({ path: '/tmp/claude-0/s/910724778003/scratchpad/curto.png' }); }
      check(`${tag}: hora embaixo do post ("agora"/"há N min") e fora do cabeçalho`, /^(agora|há \d+ min)$/.test(h.t || '') && h.abaixo && !/há|agora/.test(h.head), JSON.stringify(h));
      await ver(ids.ano); h = await hora(ids.ano);
      check(`${tag}: anônimo: só "há X h", sem minuto, data ou relógio`, /^há [34] h$/.test(h.t || ''), JSON.stringify(h));
      await shot('3-anonimo-com-hora');
      await ver(ids.velho); h = await hora(ids.velho);
      check(`${tag}: post de 20 dias: mostra a data`, h.t === dt(agora - 20 * DIA, new Date(agora - 20 * DIA).getFullYear() !== new Date().getFullYear()), JSON.stringify(h));
      await shot('4-post-antigo-data');
      await ver(ids.velho2); h = await hora(ids.velho2);
      check(`${tag}: post de outro ano: data com o ano`, h.t === dt(agora - 400 * DIA, true), JSON.stringify(h));
      const u0 = await pg.evaluate(() => location.hash + document.querySelectorAll('.modal, .pvpost, #gsheet').length);
      await tapSel(`${P(ids.velho2)} .ptempo`); await sleep(600);
      const u1 = await pg.evaluate(() => location.hash + document.querySelectorAll('.modal, .pvpost, #gsheet').length);
      check(`${tag}: tocar na hora não abre nada`, u0 === u1, `${u0} → ${u1}`);
      /* foto alta e larga: post inteiro cabe na tela */
      const cabe = async (id) => { await ver(id); return pg.evaluate((s) => { const a = document.querySelector(s).getBoundingClientRect(); const hd = document.querySelector('header'); const nv = document.querySelector('nav.tabbar, .tabbar, nav.bnav, nav'); const top = hd ? hd.getBoundingClientRect().bottom : 0; const bot = nv ? nv.getBoundingClientRect().top : innerHeight; const w = document.querySelector(s + ' .pimgwrap').getBoundingClientRect(); return { a: [Math.round(a.top), Math.round(a.bottom)], area: [Math.round(top), Math.round(bot)], cabe: a.top >= top - 1 && a.bottom <= bot + 1, fw: Math.round(w.width), fh: Math.round(w.height), alta: document.querySelector(s + ' .pimgwrap').classList.contains('alta') && getComputedStyle(document.querySelector(s + ' .pimg')).objectFit === 'contain', pw: Math.round(document.querySelector(s + ' .pmain').getBoundingClientRect().width) }; }, P(id)); };
      let k = await cabe(ids.alta);
      check(`${tag}: foto alta: post inteiro cabe na tela, foto sem esticar (proporção 4:5, ou inteira sobre o fundo desfocado quando não cabe: regra de 22/12)`, k.cabe && (k.alta || Math.abs(k.fw / k.fh - 0.8) < 0.02), JSON.stringify(k));
      await shot('5-foto-alta-cabe');
      k = await cabe(ids.larga);
      check(`${tag}: foto larga: ocupa a largura e o post cabe na tela`, k.cabe && k.fw >= k.pw - 2, JSON.stringify(k));
      if (t < 2) await shot('6-foto-larga-cabe');
      const z0 = await pg.evaluate(() => history.length + ':' + document.querySelectorAll('[role="dialog"], .modal, .sheet').length);
      await tapSel(`${P(ids.larga)} .pimgwrap`); await sleep(800);
      const z1 = await pg.evaluate(() => history.length + ':' + document.querySelectorAll('[role="dialog"], .modal, .sheet').length);
      check(`${tag}: tocar na foto do feed não abre nada (ela já aparece aberta)`, z0 === z1, `${z0} → ${z1}`);
      /* só texto curto: altura natural */
      const hc = await pg.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().height), P(ids.curto));
      check(`${tag}: post só de texto curto não estica`, hc < 220, String(hc));
      if (t < 2) { await ver(ids.curto); await shot('7-texto-curto'); }
      /* rolagem livre: arrastar rola e não puxa de volta */
      await ver(ids.alta);
      const y0 = await pg.evaluate(() => scrollY);
      const arrasta = async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: W - 30, y: H - 200 }] }); await sleep(30);
        for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: W - 30, y: H - 200 - i * 25 }] }); await sleep(16); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(1200); };
      await arrasta(); let y1 = await pg.evaluate(() => scrollY);
      if (y1 === y0) { await arrasta(); y1 = await pg.evaluate(() => scrollY); } /* o primeiro toque do navegador de teste às vezes só "acorda" a tela */
      const st = await pg.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType);
      check(`${tag}: rolagem não trava (22/12: sem encaixe, como no Instagram)`, y1 > y0 + 120 && /^(none|y( proximity)?)$/.test(st), `${y0} → ${y1} ${st}`);
      /* abrir em outra aba e voltar ao feed: volta cortado */
      await ver(ids.longo); await tapSel(`${P(ids.longo)} .legmais`); await sleep(400);
      await tapSel('[data-action="tab"][data-t="direitos"]'); await sleep(900);
      await tapSel('[data-action="tab"][data-t="inicio"]'); await sleep(1500);
      l = await leg(ids.longo);
      check(`${tag}: ao voltar ao feed, o texto volta cortado`, !l.ab && l.linhas === 5, JSON.stringify(l));
      /* post aberto (pelo link do post): texto sempre inteiro */
      await pg.goto(B + '/?post=' + ids.longo); await pg.waitForSelector('.pvpost .body', { timeout: 20000 }); await sleep(800);
      const pv = await pg.evaluate(() => { const b = document.querySelector('.pvpost .body'); const m = b.querySelector('.legmais'); return { inteiro: b.scrollHeight <= b.clientHeight + 1, alt: b.clientHeight, mais: !!m && getComputedStyle(m).display !== 'none' }; });
      check(`${tag}: post aberto mostra o texto inteiro, sem "mais"`, pv.inteiro && pv.alt > 150 && !pv.mais, JSON.stringify(pv));
    } catch (e) { check(`${tag}: tela`, false, e.message); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  /* computador: nada muda (sem "mais", sem hora embaixo, hora no cabeçalho) */
  {
    const c = await br.newContext({ viewport: { width: 1280, height: 900 } }); await c.addCookies(ck);
    await c.addInitScript(() => { try { localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} });
    const pg = await c.newPage(); await pg.goto(B + '/');
    await pg.waitForFunction((s) => document.querySelector(s), `main.feed article.post[data-pid="${ids.longo}"]`, { timeout: 25000 }); await sleep(1200);
    const d = await pg.evaluate((s) => { const a = document.querySelector(s); const m = a.querySelector('.legmais'), t = a.querySelector('.ptempo'); return { mais: m ? getComputedStyle(m).display : '-', tempo: t ? getComputedStyle(t).display : '-', head: a.querySelector('.pmeta').innerText, snap: getComputedStyle(document.documentElement).scrollSnapType }; }, `main.feed article.post[data-pid="${ids.longo}"]`);
    check('computador: sem "mais", sem hora embaixo, hora no cabeçalho, sem encaixe', d.mais !== 'block' && d.mais !== 'inline' && d.tempo === 'none' && / · (agora|há)/.test(d.head) && d.snap === 'none', JSON.stringify(d));
    await c.close();
  }
  await V.c.close(); await A.c.close(); await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
