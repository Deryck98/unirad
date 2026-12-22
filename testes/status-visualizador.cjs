/* Visualizador de status (status de outra pessoa), como no Instagram com o visual do UniRad. Toque de verdade pela tela
   de toque do navegador. 390 e 360 px, claro e escuro. O teclado é simulado diminuindo a altura da tela (como o Android faz
   com interactive-widget=resizes-content); o teclado de verdade fica na lista para o dedo.
   Confere: sem a fileira de emojis no alto; nada por cima do nome; moldura 9:16 de ponta a ponta com cantos arredondados e
   fundo desfocado da própria imagem; pergunta da enquete em maiúsculas no cabeçalho do adesivo; barra com a pílula
   "Enviar mensagem" sem corte e raio, 😂 e compartilhar fora dela; ao escrever: emojis grandes 2×3 acima da barra
   (☢️ 💀 fixos + 4 recentes; padrão 😂 😮 😍 😢; o raio fora), pílula na largura toda, enviar só com texto, ícones somem,
   moldura parada; teclado fechado: emojis somem; tocar num emoji envia na hora e vira recente; anônimo só reage.
   Uso: node testes/status-visualizador.cjs (servidor local ligado; CAPTURA=1 salva em previas/status-visualizador) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
/* nomes inventados */
const NOMES = ['Marina Leal', 'Caio Menezes', 'Rita Moura'];

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v255 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 255);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `svz${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const AUT = await conta('Marina Leal'), EU = await conta('Caio Menezes'), ANO = await conta('Rita Moura');
  await api(EU.pg, 'POST', `/api/users/${AUT.id}/follow`); await api(AUT.pg, 'POST', `/api/users/${EU.id}/follow`);
  /* foto desenhada em pé (9:16), enviada como o app envia */
  const key = await AUT.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 1280); g.addColorStop(0, '#3c7de8'); g.addColorStop(1, '#14336e'); x.fillStyle = g; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#ffe59a'; x.beginPath(); x.arc(360, 560, 200, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; });
  const st = await api(AUT.pg, 'POST', '/api/stories', { image: key, caption: 'Equipe da noite', text: 'Equipe da noite', bg: 0, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, { k: 'poll', x: 0, y: 0.12, s: 1, r: 0, q: 'Vai ter café no plantão?', ops: ['Sim', 'Não'] }] } });
  await api(ANO.pg, 'POST', '/api/stories', { text: 'Status anônimo de teste', bg: 2, anon: true });
  check('status de teste publicados', st.s === 201, st.tx.slice(0, 120));

  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-visualizador'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const TEC = 300; /* altura do teclado simulado */
  for (const [n, W, H, tema] of TELAS) {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    if (n === '360 claro') await c.addInitScript(() => { try { localStorage.setItem('unirad_rxhist', JSON.stringify(['🔥', '⚡', '👏'])); } catch {} });
    const pg = await c.newPage(); const avisos = [], envios = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) avisos.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => avisos.push(String(e)));
    pg.on('request', (r) => { if (r.method() === 'POST' && /\/api\/chats\/[^/]+\/messages/.test(r.url())) envios.push(r.postData() || ''); });
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(500); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const abre = async (nome) => { await pg.$eval(`.stbar [data-action="st-open"][aria-label="Status de ${nome}"]`, (e) => e.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await pg.evaluate(() => document.getElementById('stv').classList.add('paused')); await sleep(800); };
    await abre('Marina Leal');
    const m = () => pg.evaluate(() => {
      const q = (s) => document.querySelector(s), R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const nome = q('.sthead b'), nr = nome.getBoundingClientRect(), topo = document.elementFromPoint(nr.left + nr.width / 2, nr.top + nr.height / 2);
      const inp = q('#strin'), ctx = document.createElement('canvas').getContext('2d'); const cs = inp && getComputedStyle(inp); if (cs) ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const emo = q('.stemo'), vis = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
      return { W: innerWidth, H: innerHeight, velha: !!q('.stqemojis'), nomeLivre: !!topo && (topo === nome || nome.contains(topo)), cv: R(q('#stcanvas')), raio: q('#stcanvas') ? parseFloat(getComputedStyle(q('#stcanvas')).borderTopLeftRadius) : 0, img: R(q('#stcanvas .stad-img')), blur: vis(q('.stwrap > .stblur')),
        enq: q('#stades .sed-aenq b') ? { t: q('#stades .sed-aenq b').textContent, tt: getComputedStyle(q('#stades .sed-aenq b')).textTransform, vis: q('#stades .sed-aenq b').innerText } : null,
        pil: R(q('.strep')), ph: inp ? { cabe: ctx.measureText(inp.placeholder).width <= inp.clientWidth, txt: inp.placeholder } : null, icones: [...document.querySelectorAll('.stfoot > button')].filter(vis).map((b) => ({ a: b.dataset.action + (b.dataset.r ? ':' + b.dataset.r : ''), ...R(b) })),
        enviar: vis(q('.strep .stsend')) ? R(q('.strep .stsend')) : null, emo: vis(emo) ? [...emo.querySelectorAll('button')].map((b) => ({ e: b.dataset.e, ...R(b) })) : null, foco: document.activeElement && document.activeElement.id };
    });
    let e = await m();
    check(`${n}: a fileira de emojis do alto saiu e nada fica por cima do nome`, !e.velha && e.nomeLivre, JSON.stringify(e));
    check(`${n}: a imagem preenche a largura toda (de ponta a ponta, 9:16, cantos arredondados) com o fundo desfocado da própria imagem`, e.cv && e.cv.l === 0 && e.cv.w === e.W && Math.abs(e.cv.h - Math.round(e.W * 16 / 9)) <= 1 && e.raio >= 10 && e.img && e.img.w === e.W && e.blur, JSON.stringify({ cv: e.cv, img: e.img, raio: e.raio, blur: e.blur }));
    check(`${n}: a pergunta da enquete aparece em maiúsculas no cabeçalho do adesivo`, e.enq && e.enq.t === 'Vai ter café no plantão?' && e.enq.tt === 'uppercase' && e.enq.vis === 'VAI TER CAFÉ NO PLANTÃO?', JSON.stringify(e.enq));
    const ic = e.icones.map((x) => x.a).join();
    check(`${n}: barra: pílula "Enviar mensagem" sem corte e, fora dela e na mesma linha, raio, comentar e compartilhar (o 😂 foi para a grade de emojis)`, e.pil && e.ph && e.ph.cabe && e.ph.txt === 'Enviar mensagem' && ic === 'st-zap:raio,st-com,st-share' && e.icones.every((x) => x.l >= e.pil.r && Math.abs((x.t + x.b) / 2 - (e.pil.t + e.pil.b) / 2) <= 2 && x.r <= e.W) && e.pil.w >= e.W * 0.45 && !e.enviar && !e.emo, JSON.stringify({ pil: e.pil, ph: e.ph, ic: e.icones, env: e.enviar }));
    if (CAP && (n === '390 claro' || n === '390 escuro' || n === '360 claro')) await pg.screenshot({ path: path.join(PREV, `normal-${n.replace(' ', '-')}.png`) });
    /* tocar em "Enviar mensagem" abre o teclado (simulado) */
    const cv0 = e.cv;
    await tap('#strin'); await pg.setViewportSize({ width: W, height: H - TEC }); await sleep(500);
    e = await m();
    const esperado = n === '360 claro' ? ['☢️', '💀', '😂', '🔥', '👏', '😮'] : ['☢️', '💀', '😂', '😮', '😍', '😢']; /* o 😂 agora é fixo na grade (saiu do rodapé) */
    check(`${n}: com o teclado, os emojis aparecem grandes, 2 fileiras de 3, nesta ordem: ${esperado.join(' ')}${n === '360 claro' ? ' (os recentes; o raio não entra)' : ' (padrão)'}`, e.foco === 'strin' && e.emo && e.emo.map((x) => x.e).join() === esperado.join() && e.emo.every((x) => x.w >= 64) && e.emo[0].t === e.emo[2].t && e.emo[3].t === e.emo[5].t && e.emo[3].t > e.emo[0].b - 1, JSON.stringify(e.emo));
    const centro = e.emo && (e.emo[0].l + e.emo[2].r) / 2;
    check(`${n}: emojis centralizados acima da barra (desde os ajustes: soltos no meio da imagem)`, e.emo && Math.abs(centro - e.W / 2) <= 2 && e.emo[5].b <= e.pil.t, JSON.stringify({ centro, emo: e.emo && e.emo[5], pil: e.pil }));
    check(`${n}: com o teclado, a pílula ocupa a largura toda, os ícones somem e o enviar só aparece com texto`, e.pil && e.pil.l <= 10 && e.pil.r >= e.W - 10 && !e.icones.length && !e.enviar && e.pil.b <= e.H, JSON.stringify({ pil: e.pil, ic: e.icones, env: e.enviar, H: e.H }));
    check(`${n}: com o teclado, a imagem não sobe, não desce e não encolhe`, e.cv && e.cv.t === cv0.t && e.cv.h === cv0.h && e.cv.w === cv0.w, JSON.stringify({ antes: cv0, depois: e.cv }));
    await pg.keyboard.type('Oi'); await sleep(200);
    e = await m();
    check(`${n}: com texto, o botão de enviar aparece dentro da pílula`, e.enviar && e.enviar.l >= e.pil.l && e.enviar.r <= e.pil.r && e.enviar.t >= e.pil.t, JSON.stringify({ env: e.enviar, pil: e.pil }));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `teclado-${n.replace(' ', '-')}.png`) });
    await pg.fill('#strin', ''); await pg.dispatchEvent('#strin', 'input');
    /* fechar o teclado (como o voltar do aparelho): o campo perde o foco e os emojis somem */
    await pg.setViewportSize({ width: W, height: H }); await sleep(600);
    e = await m();
    check(`${n}: teclado fechado: os emojis somem e a barra volta com os ícones`, !e.emo && e.foco !== 'strin' && e.icones.length === 3, JSON.stringify({ emo: e.emo, foco: e.foco, ic: e.icones.length }));
    if (n === '390 claro') {
      /* tocar num emoji envia na hora (como a resposta rápida de hoje) e ele vira recente neste aparelho */
      await tap('#strin'); await pg.setViewportSize({ width: W, height: H - TEC }); await sleep(500);
      await tap('.stemo [data-e="😍"]'); for (let i = 0; i < 40 && !envios.length; i++) await sleep(200); await sleep(400);
      check(`${n}: tocar em 😍 envia a resposta na hora`, envios.length === 1 && envios[0].includes('😍'), JSON.stringify(envios));
      await pg.setViewportSize({ width: W, height: H }); await sleep(500);
      await tap('#strin'); await pg.setViewportSize({ width: W, height: H - TEC }); await sleep(500);
      e = await m();
      check(`${n}: o emoji usado vira o 1º dos recentes (☢️ 💀 😂 fixos, depois 😍 😮 😢)`, e.emo && e.emo.map((x) => x.e).join() === ['☢️', '💀', '😂', '😍', '😮', '😢'].join(), JSON.stringify(e.emo && e.emo.map((x) => x.e)));
      await pg.setViewportSize({ width: W, height: H }); await sleep(500);
    }
    /* anônimo: sem responder, só reagir */
    await pg.goBack(); await sleep(600);
    if (await pg.$('#stv')) { await pg.$eval('#stv [data-action="close-modal"]', (x) => x.click()); await sleep(500); }
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Anônimo"]', (x) => x.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(600);
    e = await m();
    check(`${n}: status anônimo: sem campo de mensagem e sem emojis, só o raio e o comentar`, !e.pil && !e.emo && e.icones.map((x) => x.a).join() === 'st-zap:raio,st-com', JSON.stringify(e.icones));
    check(`${n}: sem erro nem bloqueio de segurança`, !avisos.length, avisos.join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
