/* Ano Novo e datas especiais (pedido de 30/12/2026). Sem banco: a data decide.
   1) temporadas.js: liga dia 29/12, desliga sozinho dia 3/1 (Manaus); Natal e Festa junina só na lista, sem efeito.
   2) Início: "Feliz 2027" no topo; contagem (30/12), contagem grande (31/12), últimos 60 segundos, virada pelo relógio do celular;
      tela "Feliz 2027!" uma vez; "Planos para 2027?" no campo de postar. Fora da época: nada aparece.
   3) Fogos ao tocar no logo (não bloqueiam a tela e somem); faíscas no raio sem esperar o servidor.
   4) Cartão: status 9:16 e feed 4:5, trocar a frase, fechar deslizando e com o voltar, publicar. Status guarda só a marca "fogos".
   5) Configurações › "Efeitos de datas" desliga tudo; "reduzir movimento": enfeite sem animação. Computador: nada muda.
   Contas e textos inventados. Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/ano-novo.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'ano-novo'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const M = (d, h = '12:00:00') => new Date(`${d}T${h}-04:00`); /* horário de Manaus */

(async () => {
  /* 1) a lista e as datas */
  try {
    const T = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(path.join(ROOT, 'temporadas.js'), 'utf8')));
    const f = (...a) => { const t = T.temporadaDe(M(...a).getTime()); return t ? `${t.id} ${t.fase} ${t.ano}` : null; };
    for (const [d, h, q] of [['2026-12-28', '23:59:59', null], ['2026-12-29', '00:00:00', 'ano-novo 1 2027'], ['2026-12-30', '00:00:00', 'ano-novo 2 2027'], ['2026-12-31', '00:00:00', 'ano-novo 3 2027'], ['2027-01-01', '23:59:59', 'ano-novo 3 2027'], ['2027-01-02', '00:00:00', 'ano-novo 4 2027'], ['2027-01-02', '23:59:59', 'ano-novo 4 2027'], ['2027-01-03', '00:00:00', null], ['2027-12-31', '12:00:00', 'ano-novo 3 2028'], ['2026-12-25', '12:00:00', null], ['2027-06-24', '12:00:00', null]]) check(`datas: ${d} ${h} = ${q || 'nada'}`, f(d, h) === q, String(f(d, h)));
    check('lista: Ano Novo com efeito; Natal e Festa junina só como exemplo', T.TEMPORADAS.map((t) => `${t.id}:${t.efeito}`).join() === 'ano-novo:fogos,carnaval:confete,natal:null,festa-junina:null');
    check('contagem regressiva: só no Ano Novo', T.TEMPORADAS.filter((t) => t.contagem).map((t) => t.id).join() === 'ano-novo');
    const l = T.TEMPORADAS.map((t) => ({ ...t, desligada: true })); check('"desligada: true" desliga a temporada', T.temporadaDe(M('2026-12-31').getTime(), l) === null);
  } catch (e) { check('temporadas.js existe e abre', false, String(e).slice(0, 90)); }

  const br = await chromium.launch(); const stamp = Date.now(), REG = 2 + (stamp % 18); let n = 0;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }), pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `an${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const A = await conta('Celeste Moringa'), Z = await conta('Bento Graviola');
  await api(Z.pg, 'POST', `/api/users/${A.me.id}/follow`);
  await api(Z.pg, 'POST', '/api/posts', { text: 'Plantão tranquilo por aqui. Bom descanso para quem folga!', cat: 'geral', scope: 'regiao', anon: false });
  /* tela: o relógio do celular vai para a data pedida e continua andando */
  const tela = async (X, quando, { W = 390, tema = 'claro', off = false, mov = 'no-preference', visto = false } = {}) => {
    const H = W === 360 ? 780 : 844, desk = W > 1000, c = await br.newContext({ ...(desk ? {} : devices['iPhone 13']), viewport: { width: W, height: H }, ...(desk ? {} : { screen: { width: W, height: H } }), timezoneId: 'America/Manaus', serviceWorkers: 'block', reducedMotion: mov });
    await c.addCookies(await X.c.cookies()); await c.clock.install({ time: quando }); c.setDefaultTimeout(9000);
    await c.addInitScript(([tm, off, visto]) => { try { for (const [k, v] of Object.entries({ 'unirad-tema': tm, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), 'unirad-onb': '1', unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1' })) localStorage.setItem(k, v); if (off) localStorage.setItem('unirad_efeitos_off', '1'); if (visto) localStorage.setItem('unirad_feliz_visto', '2027'); } catch {} }, [tema, off, visto]);
    const pg = await c.newPage(), err = []; pg.on('pageerror', (e) => err.push(String(e))); pg.on('console', (m) => { if (/Content Security/i.test(m.text())) err.push(m.text()); });
    const cdp = await c.newCDPSession(pg);
    const tap = async (sel, esp = 500) => { const e = pg.locator(sel).locator('visible=true').first(); await e.scrollIntoViewIfNeeded(); const b = await e.boundingBox(); if (desk) await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2); else await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(esp); };
    const desce = async (sel) => { const b = await pg.locator(sel).first().boundingBox(), x = b.x + b.width / 2, y = b.y + Math.min(20, b.height / 2), t = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map((q) => ({ x, y: q, id: 1 })) }); await t('touchStart', [y]); for (let i = 1; i <= 10; i++) { await t('touchMove', [y + i * 30]); await sleep(16); } await t('touchEnd', []); await sleep(700); };
    const foto = (nome) => { if (!CAP) return; fs.mkdirSync(DIR, { recursive: true }); return pg.screenshot({ path: path.join(DIR, `${nome}-${W}-${tema}.png`) }); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector(innerWidth > 1000 ? 'main' : 'main.feed .vtabs'), null, { timeout: 20000 }); await sleep(900);
    const v = () => pg.evaluate(() => ({ topo: (document.querySelector('.homebtn .tmpnome') || {}).textContent || '', cd: (document.querySelector('#cdf') || {}).innerText || '', feliz: !!document.querySelector('.tmpfz'), fogos: document.querySelectorAll('canvas').length, larg: document.documentElement.scrollWidth <= innerWidth }));
    return { c, pg, err, tap, desce, foto, v };
  };
  const um = async (nome, f) => { try { await f(); } catch (e) { check(nome, false, String(e).split('\n')[0].slice(0, 120) + (/ano-novo.cjs:\d+:\d+/.exec(e.stack) || '')); } };
  const PARTES = [];
  /* 2) as fases, em 390 e 360, claro e escuro */
  for (const [W, tema] of [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']]) PARTES.push(() => um(`fases ${W} ${tema}`, async () => {
    const t = `${W} ${tema}`, abre = async (d, o = {}) => tela(A, d, { W, tema, ...o });
    let V = await abre(M('2026-12-29')), v = await V.v(); check(`${t}: 29/12 só o topo enfeitado`, v.topo === 'Feliz 2027' && !v.cd && v.larg, JSON.stringify(v)); await V.foto('1-comeco'); check(`${t}: sem erro na tela`, !V.err.length, V.err.join()); await V.c.close();
    V = await abre(M('2026-12-30', '10:00:00')); v = await V.v(); check(`${t}: 30/12 mostra dias, horas, minutos e segundos`, /01\s*dia\s*(14|13)\s*horas\s*\d\d\s*min\s*\d\d\s*seg/.test(v.cd) && v.larg, JSON.stringify(v)); await V.foto('2-contagem');
    check(`${t}: contagem depois da 1ª publicação, com toque de 44 px`, await V.pg.evaluate(() => { const c = document.querySelector('#cdf'), p = document.querySelector('main article.post'), b = c.querySelector('.atvg').getBoundingClientRect(); return !!(p.compareDocumentPosition(c) & 4) && b.height >= 44 && c.getBoundingClientRect().right <= innerWidth; })); 
    { const e = await V.pg.evaluate(() => { const c = document.querySelector('#cdf'), b = c && c.querySelector('.cdb'); if (!b) return null; const r = b.getBoundingClientRect(), s = c.querySelector('.cdc small').getBoundingClientRect(), x = c.querySelector('.atvx').getBoundingClientRect(), g = c.getBoundingClientRect(); return { tx: b.textContent, seta: !!b.querySelector('svg'), azul: getComputedStyle(b).backgroundColor, h: g.height, dir: s.right <= x.left + 1 && r.right < s.left, x: [x.width, x.height, innerWidth - x.right, x.top - g.top], corta: b.scrollWidth > b.clientWidth + 1, larg: document.documentElement.scrollWidth === innerWidth }; });
    check(`${t}: convite "Criar meu cartão" azul, com seta, cartão baixinho e X no lugar`, !!e && e.tx === 'Criar meu cartão de 2027' && e.seta && /10, 108, 255/.test(e.azul) && e.h <= 110 && e.dir && e.x[0] >= 44 && e.x[1] >= 44 && e.x[2] < 1 && e.x[3] <= 12 && !e.corta && e.larg, JSON.stringify(e));
    if (e) { await V.pg.locator('#cdf .cdb').tap(); await sleep(900); check(`${t}: tocar no convite abre o Cartão de Ano Novo`, await V.pg.locator('.tmpc').count() === 1); } } await V.c.close();
    V = await abre(M('2026-12-31', '18:29:10')); v = await V.v(); check(`${t}: 31/12 conta horas e minutos`, /05\s*horas/.test(v.cd) && /30\s*min/.test(v.cd), JSON.stringify(v)); await V.foto('3-dia-31'); await V.c.close();
    V = await abre(M('2026-12-31', '23:59:30')); v = await V.v(); const s1 = +(/(\d+)\s*seg/.exec(v.cd) || [])[1]; check(`${t}: último minuto conta em segundos`, s1 > 0 && s1 <= 30, v.cd); await V.foto('4-segundos');
    await V.pg.clock.fastForward(32000); await V.pg.waitForSelector('.tmpfz', { timeout: 8000 }); await sleep(900); v = await V.v(); check(`${t}: virou: abre "Feliz 2027!" sozinho, com fogos que não bloqueiam`, v.feliz && v.fogos === 1, JSON.stringify(v)); await V.foto('5-feliz'); await sleep(4000); /* os fogos da virada duram uns 4 segundos */
    check(`${t}: os fogos somem sozinhos`, (await V.v()).fogos === 0); await V.tap('.tmpfzp .btn.out'); v = await V.v();
    check(`${t}: "Ver o Início": a contagem já sumiu`, !v.feliz && !v.cd && v.topo === 'Feliz 2027', JSON.stringify(v)); await V.foto('6-inicio-2027'); check(`${t}: virada sem erro na tela`, !V.err.length, V.err.join()); await V.c.close();
  }));
  PARTES.push(() => um('fora da época', async () => {
    for (const d of ['2026-12-28', '2027-01-03']) { const V = await tela(A, M(d)), v = await V.v(); check(`${d}: nada aparece`, !v.topo && !v.cd); await V.tap('.homebtn', 200); check(`${d}: tocar no logo não solta fogos`, !(await V.pg.$('.tmpfogos'))); await V.c.close(); }
    let V = await tela(A, M('2027-01-01', '09:00:00')); await sleep(1500); check('1º/1: a primeira abertura mostra "Feliz 2027!"', (await V.v()).feliz); await V.pg.goBack(); await sleep(600); check('voltar fecha e fica no Início', !(await V.v()).feliz && !!(await V.pg.$('main.feed')));
    await V.pg.reload(); await sleep(3500); check('só uma vez por aparelho', !(await V.v()).feliz); await V.c.close();
    V = await tela(A, M('2027-01-01', '09:00:00')); await sleep(1500); await V.desce('.tmpfzp p'); check('deslizar para baixo fecha a tela "Feliz 2027!"', !(await V.v()).feliz); await V.c.close();
    V = await tela(A, M('2027-01-02', '23:59:40'), { visto: true }); check('2/1: ainda enfeitado', (await V.v()).topo === 'Feliz 2027'); await V.pg.clock.fastForward(61000); await sleep(1200); const v = await V.v(); check('3/1 à meia-noite: some sozinho, com o app aberto', !v.topo && !v.cd, JSON.stringify(v)); await V.c.close();
  }));
  /* 3) toque no logo e raio */
  PARTES.push(() => um('fogos e raio', async () => {
    const V = await tela(A, M('2026-12-30'), {}), P = V.pg; await V.tap('.homebtn', 250);
    const f = await P.evaluate(() => { const c = document.querySelector('.tmpfogos'); return c && { n: document.querySelectorAll('.tmpfogos').length, toque: getComputedStyle(c).pointerEvents }; }); check('tocar no logo solta os fogos, sem segurar o toque', !!f && f.n === 1 && f.toque === 'none', JSON.stringify(f)); await sleep(400); await V.foto('7-fogos');
    await V.tap('.homebtn', 100); check('tocar de novo não acumula', (await P.$$('.tmpfogos')).length <= 1); await sleep(3000); check('fogos somem', !(await P.$('.tmpfogos')));
    await P.route('**/api/posts/*/like', async (r) => { await sleep(1500); await r.continue(); }); await P.locator('.act[data-action="like"]').first().scrollIntoViewIfNeeded(); await sleep(300); await V.tap('.act[data-action="like"]', 120);
    const r = await P.evaluate(() => { const b = document.querySelector('.act[data-action="like"]'); return { on: b.classList.contains('liked'), fa: document.querySelectorAll('.tmpfa i').length }; }); check('raio acende na hora, antes do servidor, com faíscas', r.on && r.fa === 9, JSON.stringify(r)); await V.foto('8-faiscas');
    await sleep(2200); check('faíscas somem e o raio continua', await P.evaluate(() => !document.querySelector('.tmpfa') && document.querySelector('.act[data-action="like"]').classList.contains('liked'))); check('fogos e raio: sem erro na tela', !V.err.length, V.err.join()); await V.c.close();
  }));
  /* 4) o cartão */
  PARTES.push(() => um('cartão', async () => {
    const V = await tela(A, M('2026-12-30')), P = V.pg, img = () => P.evaluate(async () => { const i = document.querySelector('.tmpcv img'); if (!i) return null; await i.decode(); return { r: i.naturalWidth + 'x' + i.naturalHeight, alt: i.alt, src: i.src }; });
    await V.tap('[data-action="tmp-cartao"]'); await P.waitForSelector('.tmpcv img'); await sleep(900); let i = await img(); check('cartão 9:16 com a frase do UniRad', i.r === '1080x1920' && i.alt === 'Feliz 2027! Um ano de paz e conquistas para toda a radiologia.', JSON.stringify(i)); check('cartão sem nome da pessoa', !/Celeste|Moringa/.test(await P.locator('#gsheet').innerHTML())); await V.foto('9-cartao-status');
    await V.tap('[data-action="tmp-frase"]'); check('Trocar a frase abre com a frase atual', (await P.inputValue('#tmpfr')) === 'Um ano de paz e conquistas para toda a radiologia.'); await V.foto('10-trocar-frase'); await P.goBack(); await sleep(600); check('voltar: um passo só (volta ao cartão)', !!(await P.$('.tmpcv')) && !(await P.$('#tmpfr')));
    await V.tap('[data-action="tmp-frase"]'); await P.fill('#tmpfr', 'Mais exames, menos repetição. <b>Bora!</b>'); await V.tap('[data-action="tmp-usar"]'); await P.waitForSelector('.tmpcv img'); i = await img(); check('usa a frase da pessoa (texto puro)', i.alt === 'Feliz 2027! Mais exames, menos repetição. <b>Bora!</b>', i.alt);
    await V.tap('[data-action="tmp-frase"]'); await V.tap('[data-action="tmp-padrao"]'); await P.waitForSelector('.tmpcv img'); check('volta para a frase do UniRad', /paz e conquistas/.test((await img()).alt));
    await V.tap('[data-k="feed"]'); await P.waitForSelector('.tmpcv.fd img'); await sleep(500); i = await img(); check('formato do feed 4:5', i.r === '1080x1350', i.r); await V.foto('11-cartao-feed');
    await V.tap('[data-action="so-feed"]', 900); const f = await P.evaluate(() => ({ tx: (document.querySelector('form[data-form="post"] textarea') || {}).value, fotos: document.querySelectorAll('#fotoStrip img').length })); check('Publicar no feed: abre "Nova publicação" com texto e foto', /^Feliz 2027!/.test(f.tx || '') && f.fotos === 1, JSON.stringify(f)); await V.foto('12-publicar-feed');
    await V.tap('form[data-form="post"] button[type="submit"]', 3500); const po = sql(`SELECT anon AS n, image FROM posts WHERE user_id = '${A.me.id}' ORDER BY created_at DESC LIMIT 1`); check('post publicado com nome e com a foto 4:5', /"n": 0/.test(po) && /_1080x1350/.test(po), po.replace(/\s+/g, ' ').slice(0, 200));
    await P.goto(B + '/'); await P.waitForSelector('#cdf'); await P.waitForSelector('.splash', { state: 'detached' }); await sleep(900); await V.tap('[data-action="tmp-cartao"]'); await P.waitForSelector('.tmpcv img'); await V.desce('#gsheet h3'); check('deslizar para baixo fecha o cartão', !(await P.$('.tmpcv')));
    await V.tap('[data-action="tmp-cartao"]'); await P.waitForSelector('.tmpcv img'); await V.tap('[data-action="so-status"]'); await P.waitForSelector('[data-action="stedit-send"]'); await sleep(900); await V.foto('13-editor-status'); await V.tap('[data-action="stedit-send"]', 3500);
    const st = sql(`SELECT anon AS n, stickers FROM stories WHERE user_id = '${A.me.id}' ORDER BY created_at DESC LIMIT 1`); check('status publicado com nome e com a marca dos fogos', /"n": 0/.test(st) && /fx[^a-z]+fogos/.test(st), st.replace(/\s+/g, ' ').slice(0, 260)); check('cartão: sem erro na tela', !V.err.length, V.err.join()); await V.c.close();
    /* quem segue abre o status: fogos por cima da foto; "reduzir movimento" ou a chave desligada: só a foto. Depois da temporada, o status aberto continua animado */
    const ve = async (o, d = M('2026-12-30')) => { const W = await tela(Z, d, o); await W.pg.evaluate(() => { const r = document.querySelector('.stbar [aria-label^="Status de Celeste"]'); r.scrollIntoView({ inline: 'center' }); r.click(); }); await W.pg.waitForSelector('#stv .stad-img, #stv .stimg'); await sleep(1000); const pinta = () => W.pg.evaluate(() => { const c = document.querySelector('#stv canvas.tmpst'); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 3; k < d.length; k += 40) if (d[k]) n += d[k]; return n; }); return { W, pinta }; };
    let { W, pinta } = await ve({}); check('status aberto: fogos se mexendo por cima da foto', (await pinta()) > 0); await W.foto('14-status-aberto');
    await W.pg.evaluate(() => document.getElementById('stv').classList.add('paused')); await sleep(150); const p1 = await pinta(); await sleep(400); check('status pausado: os fogos também param', p1 === (await pinta())); check('status aberto: sem erro na tela', !W.err.length, W.err.join()); await W.c.close();
    for (const [nome, o] of [['"reduzir movimento"', { mov: 'reduce' }], ['efeitos desligados', { off: true }]]) { const q = await ve(o); check(`status com ${nome}: só a foto`, (await q.pinta()) === -1); await q.W.c.close(); }
  }));
  /* modo anônimo: o cartão respeita o modo da pessoa; marca inventada não entra */
  PARTES.push(() => um('modo anônimo', async () => {
    const N = await conta('Nadir Jambo'); sql(`UPDATE users SET anon_default = 1 WHERE id = '${N.me.id}'`);
    const V = await tela(N, M('2026-12-30')), P = V.pg; await V.tap('[data-action="tmp-cartao"]'); await P.waitForSelector('.tmpcv img'); await V.tap('[data-action="so-status"]'); await P.waitForSelector('[data-action="stedit-send"]'); await V.tap('[data-action="stedit-send"]', 3500);
    const st = sql(`SELECT anon AS n FROM stories WHERE user_id = '${N.me.id}' ORDER BY created_at DESC LIMIT 1`); check('modo anônimo ligado: o status sai anônimo', /"n": 1/.test(st), st.replace(/\s+/g, ' ').slice(0, 160));
    const d = JSON.stringify((await api(Z.pg, 'GET', '/api/stories')).d); check('e ninguém vê de quem é', !d.includes(N.me.id) && !d.includes('Nadir')); await V.c.close();
    const key = /"image": "([^"]+)"/.exec(sql(`SELECT image FROM stories WHERE user_id = '${N.me.id}' LIMIT 1`)); const r = await api(N.pg, 'POST', '/api/stories', { image: key && key[1], anon: false, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }], fx: '<script>' } });
    const s2 = sql(`SELECT stickers FROM stories WHERE user_id = '${N.me.id}' ORDER BY created_at DESC LIMIT 1`); check('o servidor só aceita a marca "fogos"', r.s === 201 && !/script|fx/.test(s2), r.s + s2.slice(-160));
  }));
  /* 5) Configurações, reduzir movimento e computador */
  PARTES.push(() => um('configurações', async () => {
    let V = await tela(A, M('2026-12-30')), P = V.pg; const cfg = async () => { await P.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'cfg-open'; document.body.appendChild(b); b.click(); b.remove(); }); await P.waitForSelector('[data-action="toggle-efeitos"]'); await sleep(500); };
    await cfg(); const l = await P.evaluate(() => { const i = document.querySelector('[data-action="toggle-efeitos"]'), r = i.closest('.lrow'); return { on: i.checked, ant: r.previousElementSibling.previousElementSibling.textContent, tema: !!r.previousElementSibling.querySelector('.corg'), tx: r.innerText }; }); check('Configurações: "Efeitos de datas" abaixo de Aparência e do tema, ligado', l.on && l.tema && /Aparência/.test(l.ant) && /Efeitos de datas/.test(l.tx), JSON.stringify(l)); await V.foto('15-configuracoes');
    await V.tap('[data-action="toggle-efeitos"]', 700); await P.goBack(); await sleep(600); await P.evaluate(() => document.querySelector('nav [data-t="inicio"]').click()); await sleep(900); let v = await V.v(); check('desligou: some tudo na hora', !v.topo && !v.cd, JSON.stringify(v)); await V.tap('.homebtn', 200); check('desligou: logo sem fogos', !(await P.$('.tmpfogos')));
    await P.reload(); await P.waitForSelector('main.feed .vtabs'); await sleep(900); check('continua desligado ao abrir de novo', !(await V.v()).topo); await cfg(); await V.tap('[data-action="toggle-efeitos"]', 700); await P.goBack(); await sleep(600); check('ligou de novo: volta', (await V.v()).topo === 'Feliz 2027'); await V.c.close();
    V = await tela(A, M('2026-12-30'), { mov: 'reduce' }); P = V.pg; v = await V.v(); await V.tap('.homebtn', 200); check('"reduzir movimento": enfeite sim, animação não', v.topo === 'Feliz 2027' && !!v.cd && !(await P.$('.tmpfogos'))); await cfg(); check('Configurações explica o "reduzir movimento"', /reduzir movimento/.test(await P.locator('.lrow:has([data-action="toggle-efeitos"])').innerText())); await V.c.close();
    V = await tela(A, M('2026-12-31'), { W: 1280 }); v = await V.v(); check('computador: nada muda', !v.cd && !(await V.pg.$('.tmpnome'))); await V.c.close();
  }));
  const so = process.env.SO ? PARTES.filter((f) => String(f).includes(process.env.SO)) : PARTES; let k = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (k < so.length) await so[k++](); }));
  await br.close(); console.log(`\n${ok} OK, ${fail} FALHA(S)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERRO', e); process.exit(1); });
