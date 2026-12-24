/* PR 4 (Fase 6): deslizante de emoji (0 a 100, uma resposta por pessoa e pode trocar; o dono vê a média e quem respondeu,
   anônimo sem nome) e contagem regressiva (até 90 dias, tempo ao vivo, "Lembrar" e aviso no sino quando acaba, pelo
   agendamento de 10 em 10 min que já existe). Sem a tabela no banco: "ainda não disponível". Toque de verdade, 390 claro e 360 escuro.
   Uso: node testes/status-deslizante-contagem.cjs (CAPTURA=1 salva as prévias em previas/status-deslizante-contagem) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'status-deslizante-contagem');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v281 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 281);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sdc${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Torres'), VE = await conta('Caio Menezes'), AN = await conta('Bruna Sales');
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

  const figura = async (T, acao) => { await T.tap('#sed [data-action="sx-fig"]'); await T.tap(`#sxFig [data-action="${acao}"]`); };
  const toastTxt = (pg) => pg.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
  const MIG = 'migrations/0052_status_deslizante_contagem.sql';
  await api(AN.pg, 'POST', `/api/users/${EU.id}/follow`);
  sql(`UPDATE users SET anon_default = 1 WHERE id = '${AN.id}'`); /* Bruna responde no modo anônimo */
  const dl = (t) => { const d = new Date(t), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };

  /* ---------- sem a migração 0052 (só no banco local): "ainda não disponível", nada quebra ---------- */
  console.log('\n== sem a tabela ==');
  sql('DROP TABLE IF EXISTS story_deslizes'); sql('DROP TABLE IF EXISTS story_contagem_avisos');
  sql(`DELETE FROM stories WHERE user_id = '${EU.id}'`);
  const A0 = await tela(EU, 390, 844, 'claro'), p0 = A0.pg;
  await A0.editor();
  await A0.tap('#sed [data-action="sx-fig"]');
  const ps = await pills(p0);
  check('a folha de Figurinhas tem Deslizante e Contagem', ps.includes('Deslizante') && ps.includes('Contagem'), ps.join());
  await p0.goBack(); await sleep(500);
  /* deslizante: a pergunta é opcional; escolhe o emoji */
  await figura(A0, 'sx-sld');
  check('deslizante: pergunta marcada como opcional', /opcional/.test(await p0.$eval('#sxSldQ', (e) => e.placeholder).catch(() => '')), '');
  await A0.tap('#sxSldQ'); await p0.keyboard.type('Quanto você ama plantão noturno?');
  await A0.tap('.sxsldemo [data-e="🔥"]');
  check('o emoji escolhido fica marcado (e a pergunta não se perde)', (await p0.$eval('.sxsldemo .on', (e) => e.dataset.e).catch(() => '')) === '🔥' && (await p0.$eval('#sxSldQ', (e) => e.value)) === 'Quanto você ama plantão noturno?', '');
  await A0.foto('deslizante-criar-390-claro');
  await A0.tap('[data-action="sx-sld-ok"]');
  check('o deslizante aparece no editor com a pergunta e o emoji', /plantão noturno/.test(await p0.$eval('#sed .stsld', (e) => e.textContent).catch(() => '')) && (await p0.$eval('#sed .stsld .stsldk', (e) => e.textContent).catch(() => '')) === '🔥', '');
  const s0 = await p0.$eval('#sed .stsld', (e) => e.style.transform), cs = await A0.centro('#sed .stsld b'); await A0.arrasta(cs, [cs[0], cs[1] + 90]);
  check('o deslizante arrasta no editor', (await p0.$eval('#sed .stsld', (e) => e.style.transform)) !== s0, '');
  /* contagem: nome, data no futuro e no máximo 90 dias */
  await figura(A0, 'sx-cnt');
  await A0.tap('#sxCntT'); await p0.keyboard.type('Prova de título');
  for (const [d, re, nm] of [[Date.now() - 3600000, /no futuro/, 'no passado'], [Date.now() + 95 * 86400000, /até 90 dias/, 'depois de 90 dias']]) {
    await p0.fill('#sxCntD', dl(d)); await A0.tap('[data-action="sx-cnt-ok"]');
    check(`contagem ${nm} é recusada com explicação`, re.test(await p0.$eval('#sxCntErr', (e) => e.textContent).catch(() => '')), await p0.$eval('#sxCntErr', (e) => e.textContent).catch(() => ''));
    if (/90/.test(nm)) await A0.foto('contagem-criar-390-claro');
  }
  const ALVO = Date.now() + 2 * 86400000 + 3 * 3600000; await p0.fill('#sxCntD', dl(ALVO));
  await A0.tap('[data-action="sx-cnt-ok"]');
  const t1 = await p0.$eval('#sed .stcnt .stcntt', (e) => e.textContent).catch(() => ''); await sleep(1300); const t2 = await p0.$eval('#sed .stcnt .stcntt', (e) => e.textContent).catch(() => '');
  check('a contagem aparece no editor com o tempo correndo', /^2d \d\d:\d\d:\d\d$/.test(t1) && t1 !== t2, t1 + ' → ' + t2);
  { const cc = await A0.centro('#sed .stcnt b'); await A0.arrasta(cc, [cc[0], cc[1] - 120]); }
  await A0.foto('editor-390-claro');
  await A0.tap('#sed .sed-enviar'); await sleep(1500);
  check('sem a tabela no banco: avisa "ainda não disponível" e o editor continua aberto', /ainda não está disponível/.test(await toastTxt(p0)) && !!(await p0.$('#sed .stsld')), await toastTxt(p0));
  check('sem erros na tela', !A0.av.length, A0.av.join(' | '));
  /* aplica a 0052 só no banco local e publica de novo */
  execSync(`npx wrangler d1 execute unirad-db --local --file ${MIG}`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  const env = []; await p0.route('**/api/stories', async (rt) => { if (rt.request().method() === 'POST') env.push(JSON.parse(rt.request().postData())); return rt.continue(); });
  await A0.tap('#sed .sed-enviar'); await p0.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 15000 }).catch(() => {}); await sleep(800);
  const st = sql(`SELECT id, stickers FROM stories WHERE user_id = '${EU.id}' ORDER BY created_at DESC LIMIT 1`)[0] || {};
  const it = (JSON.parse(st.stickers || '{}').items) || [], SL = it.find((x) => x.k === 'sld') || {}, CT = it.find((x) => x.k === 'cnt') || {};
  check('com a tabela: publica com o deslizante e a contagem', SL.q === 'Quanto você ama plantão noturno?' && SL.e === '🔥' && CT.t === 'Prova de título' && Math.abs(CT.at - ALVO) < 61000, JSON.stringify({ SL, CT }));
  const SID = st.id; await A0.c.close();

  /* ---------- quem vê ---------- */
  for (const [P, alvo, nome] of [[VE, 0.75, 'Caio'], [AN, 0.85, 'Bruna (anônima)']]) {
    console.log(`\n== ${nome} vê (390 claro) ==`);
    const V = await tela(P, 390, 844, 'claro'), pv = V.pg;
    await pv.$eval('.stbar [data-action="st-open"][aria-label="Status de Lívia Torres"]', (x) => x.click()); await pv.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1500);
    const r = await pv.$eval('#stv .stsld .stsldt', (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top + b.height / 2, w: b.width }; });
    const de = await V.centro('#stv .stsld .stsldk');
    await V.arrasta(de, [r.x + r.w * 0.35, r.y]); await sleep(300);
    if (P === VE) {
      const v1 = (sql(`SELECT valor FROM story_deslizes WHERE story_id = '${SID}' AND user_id = '${VE.id}'`)[0] || {}).valor;
      check(`${nome}: arrastar o emoji e soltar responde (≈35)`, Math.abs(v1 - 35) <= 3 && !!(await pv.$('#stv')), String(v1));
      await V.arrasta(await V.centro('#stv .stsld .stsldk'), [r.x + r.w * alvo, r.y]); await sleep(300);
    } else await V.arrasta(await V.centro('#stv .stsld .stsldk'), [r.x + r.w * alvo, r.y]), await sleep(300);
    const linhas = sql(`SELECT valor, anon FROM story_deslizes WHERE story_id = '${SID}' AND user_id = '${P.id}'`);
    check(`${nome}: trocar a resposta guarda só a última (uma por pessoa)`, linhas.length === 1 && Math.abs(linhas[0].valor - alvo * 100) <= 3 && linhas[0].anon === (P === AN ? 1 : 0), JSON.stringify(linhas));
    const leg = await pv.$eval('#stv .stsld .stsldl', (e) => e.textContent).catch(() => '');
    check(`${nome}: depois de responder vê a média`, /^Média \d+$/.test(leg), leg);
    check(`${nome}: arrastar o deslizante não passa nem fecha o status`, (await pv.$eval('#stv .stsld b', (e) => e.textContent).catch(() => '')) === 'Quanto você ama plantão noturno?', '');
    /* contagem: tempo ao vivo e "Lembrar" */
    const c1 = await pv.$eval('#stv .stcntt', (e) => e.textContent); await sleep(1300); const c2 = await pv.$eval('#stv .stcntt', (e) => e.textContent);
    check(`${nome}: a contagem corre ao vivo`, c1 !== c2 && /^\dd \d\d:\d\d:\d\d$/.test(c2), c1 + ' → ' + c2);
    if (P === VE) {
      await V.tap('#stv [data-action="st-cnt-av"]'); await sleep(500);
      const on1 = sql(`SELECT evento, quando, dono_anon FROM story_contagem_avisos WHERE story_id = '${SID}' AND user_id = '${VE.id}'`);
      check(`${nome}: "Lembrar" guarda o pedido e o botão vira "Vou lembrar"`, on1.length === 1 && on1[0].evento === 'Prova de título' && /Vou lembrar/.test(await pv.$eval('#stv .stcntav', (e) => e.textContent)), JSON.stringify(on1));
      await V.foto('visualizador-390-claro');
      await V.tap('#stv [data-action="st-cnt-av"]'); await sleep(500);
      check(`${nome}: tocar de novo desfaz o pedido`, !sql(`SELECT 1 AS x FROM story_contagem_avisos WHERE story_id = '${SID}' AND user_id = '${VE.id}'`).length && /Lembrar/.test(await pv.$eval('#stv .stcntav', (e) => e.textContent)), '');
      await V.tap('#stv [data-action="st-cnt-av"]'); await sleep(500);
    }
    check(`${nome}: sem erros nem bloqueios`, !V.av.length, V.av.join(' | '));
    await V.c.close();
  }

  /* ---------- o dono (360 escuro) ---------- */
  console.log('\n== dono (360 escuro) ==');
  const D = await tela(EU, 360, 780, 'escuro'), pd = D.pg;
  await pd.$eval('.stbar [data-action="st-open"][aria-label="Ver seu status"]', (x) => x.click()); await pd.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1500);
  const lg = await pd.$eval('#stv .stsld .stsldl', (e) => e.textContent).catch(() => '');
  check('dono: a figurinha mostra a média e quantas respostas', lg === 'Média 80 · 2 respostas', lg);
  check('dono: a contagem mostra quantas pessoas pediram aviso (sem botão)', /1 pessoa pediu para lembrar/.test(await pd.$eval('#stv .stcnt', (e) => e.textContent)) && !(await pd.$('#stv .stcntav')), '');
  check('dono: não dá para responder o próprio deslizante', !(await pd.$('#stv .stsld .stsldt[role="slider"]')), '');
  await D.tap('#stv .stsld .stsldl'); await sleep(1200);
  const pn = await pd.evaluate(() => { const p = document.querySelector('#stv .stpanel'); return p ? { t: (p.querySelector('.stsldlista') || {}).textContent, rows: [...p.querySelectorAll('.stsldr')].map((r) => r.textContent.trim()), html: [...p.querySelectorAll('.stsldr')].filter((r) => /anônima/.test(r.textContent)).map((r) => r.outerHTML).join('') } : null; });
  check('dono: tocar na média abre quem respondeu, com o valor', pn && /plantão noturno/.test(pn.t) && pn.rows.some((x) => /Caio Menezes\s*75/.test(x)), JSON.stringify(pn && pn.rows));
  check('dono: resposta anônima aparece sem nome nem foto', pn && pn.rows.some((x) => /^Resposta anônima\s*85$/.test(x)) && !pn.rows.some((x) => /Bruna/.test(x)) && !/Bruna|<img|BS</.test(pn.html), JSON.stringify(pn && pn.rows));
  await D.foto('dono-painel-360-escuro');
  check('dono: sem erros nem bloqueios', !D.av.length, D.av.join(' | '));
  await D.c.close();

  /* ---------- servidor ---------- */
  console.log('\n== servidor ==');
  const base = (items) => ({ text: 'Status de teste', bg: 1, stickers: { w: 390, h: 693, items } });
  const ruins = [['deslizante com emoji inválido', [{ k: 'sld', x: 0, y: 0, s: 1, r: 0, q: 'Oi?', e: '<b>' }]], ['contagem no passado', [{ k: 'cnt', x: 0, y: 0, s: 1, r: 0, t: 'Evento', at: Date.now() - 1000 }]], ['contagem depois de 90 dias', [{ k: 'cnt', x: 0, y: 0, s: 1, r: 0, t: 'Evento', at: Date.now() + 91 * 86400000 }]], ['contagem sem nome', [{ k: 'cnt', x: 0, y: 0, s: 1, r: 0, t: '', at: Date.now() + 86400000 }]]];
  for (const [nm, its] of ruins) { const r = await api(EU.pg, 'POST', '/api/stories', base(its)); check(`servidor recusa ${nm}`, r.s === 400, r.s + ' ' + r.tx.slice(0, 80)); }
  const dono = await api(EU.pg, 'POST', `/api/stories/${SID}/deslize`, { v: 50 });
  check('o dono não responde o próprio deslizante', dono.s === 403, String(dono.s));
  const fora = await api(VE.pg, 'POST', `/api/stories/${SID}/deslize`, { v: 150 });
  check('valor fora de 0 a 100 é recusado', fora.s === 400, String(fora.s));
  const lista = await api(VE.pg, 'GET', `/api/stories/${SID}/deslize`);
  check('quem não é dono não recebe a lista de quem respondeu', lista.s === 200 && !lista.d.lista && lista.d.media === 80, JSON.stringify(lista.d));
  /* aviso no sino: quando a hora chega, o agendamento de 10 em 10 min avisa uma vez e apaga o pedido */
  sql(`UPDATE story_contagem_avisos SET quando = ${Date.now() - 5000} WHERE story_id = '${SID}'`);
  await fetch(B + '/__scheduled?cron=' + encodeURIComponent('*/10 * * * *')).catch(() => {});
  for (let i = 0; i < 15 && sql(`SELECT 1 AS x FROM story_contagem_avisos WHERE story_id = '${SID}'`).length; i++) await sleep(1000);
  await sleep(800);
  const nt = sql(`SELECT type, actor_id, snippet FROM notifications WHERE user_id = '${VE.id}' AND type = 'stcontagem'`);
  check('quando a contagem acaba, o sino avisa quem pediu (uma vez)', nt.length === 1 && nt[0].snippet === 'Prova de título' && nt[0].actor_id === EU.id && !sql(`SELECT 1 AS x FROM story_contagem_avisos WHERE story_id = '${SID}'`).length, JSON.stringify(nt));
  await fetch(B + '/__scheduled?cron=' + encodeURIComponent('*/10 * * * *')).catch(() => {}); await sleep(2500);
  check('rodar o agendamento de novo não repete o aviso', sql(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${VE.id}' AND type = 'stcontagem'`)[0].n === 1, '');
  const av = await api(VE.pg, 'GET', '/api/notifications');
  const it0 = ((av.d && av.d.items) || []).find((x) => x.type === 'stcontagem') || {};
  check('o aviso aparece na lista do sino', /A contagem de Lívia Torres chegou ao fim/.test(it0.text || '') && it0.snippet === 'Prova de título', JSON.stringify(it0).slice(0, 200));
  /* apagar o status leva junto as respostas e os pedidos de aviso */
  await api(VE.pg, 'POST', `/api/stories/${SID}/contagem`);
  const del = await api(EU.pg, 'DELETE', `/api/stories/${SID}`);
  check('apagar o status apaga as respostas e os pedidos de aviso', del.s === 200 && !sql(`SELECT 1 AS x FROM story_deslizes WHERE story_id = '${SID}'`).length && !sql(`SELECT 1 AS x FROM story_contagem_avisos WHERE story_id = '${SID}'`).length, String(del.s));

  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
