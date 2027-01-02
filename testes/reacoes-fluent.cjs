/* REAÇÕES COM EMOJIS FLUENT: barra nova (post, comentário, mensagem e status), reações novas aceitas no servidor, "reduzir movimento",
   imagem que falha volta ao emoji do aparelho, falha desfaz e avisa, voltar e deslizar fecham o "+". No código antigo falha. Só nomes inventados.
   Uso: node testes/reacoes-fluent.cjs (servidor local; LARG=360|390, TEMA=claro|escuro; PARTE=servidor|feed|comentario|mensagem|status|geral; CAP=pasta guarda as telas) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 400) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe', maxBuffer: 3e7 }).toString()).pop().results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), T0 = Date.now();
const larg = (process.env.LARG || '390,360').split(',').map(Number), temas = (process.env.TEMA || 'claro,escuro').split(','), quer = (n) => !process.env.PARTE || process.env.PARTE.split(',').includes(n);
const NOMES = ['Raio', 'Amei', 'Haha', 'Palmas', 'Uau', 'Apoio', 'Mais reações'];
if (CAP) fs.mkdirSync(CAP, { recursive: true });
(async () => {
  sql('DELETE FROM pw_log'); const br = await chromium.launch();
  const conta = async (name, i) => { const r = await fetch(B + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name, email: `rf${i}x${T0}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 8e5)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false }) }); const d = await r.json(); if (!d.user) throw new Error(JSON.stringify(d)); return { id: d.user.id, tk: /unirad_session=([^;]+)/.exec(r.headers.get('set-cookie'))[1] }; };
  const J = async (U, m, u, b) => { const r = await fetch(B + u, { method: m, headers: { cookie: 'unirad_session=' + U.tk, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return { st: r.status, ...(await r.json().catch(() => ({}))) }; };
  const limpa = process.env.JUNTO ? '' : 'DELETE FROM posts; DELETE FROM stories'; if (limpa) sql(limpa); /* JUNTO=1: várias partes ao mesmo tempo, sem uma apagar o que é da outra */
  const A = await conta('Autora Exemplo', 'a'), X = await conta('Colega Exemplo', 'b'), Y = await conta('Pessoa Exemplo', 'c');
  const post = async (U, text) => (await J(U, 'POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'geral', scope: 'brasil', anon: false, text })).id;

  if (quer('servidor')) {
    const P = await post(A, 'Publicação do servidor.'), C = (await J(A, 'POST', `/api/posts/${P}/comments`, { text: 'Comentário.', anon: false })).id, S = (await J(A, 'POST', '/api/stories', { text: 'Status', bg: 0 })).id;
    sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${X.id}','${A.id}',1,'ok')`);
    const le = async () => { return ((await J(X, 'GET', `/api/posts?one=${P}`)).posts || [])[0] || {}; };
    for (const [e, k] of [['raio', 'raio'], ['haha', 'haha'], ['apoio', 'apoio'], ['util', 'util'], ['revolta', 'revolta'], ['❤️', '❤️'], ['❤', '❤️'], ['👏', '👏'], ['😮', '😮'], ['🔥', '🔥'], ['☢️', '☢️'], ['🩻', '🩻'], ['😂', 'haha'], ['🤝', 'apoio'], ['texto', 'raio'], ['<b>x</b>', 'raio']]) {
      await J(X, 'POST', `/api/posts/${P}/like`, { reaction: e, on: true }); await J(X, 'POST', `/api/comments/${C}/like`, { reaction: e, on: true }); const z = await J(X, 'POST', `/api/stories/${S}/zap`, { reaction: e, on: true });
      const p = await le(), c = (p.comments || []).find((x) => x.id === C) || {}, r = [p.myRx, p.likes, p.rx, c.myRx || (c.liked ? 'raio' : null), c.likes, z.rx];
      check(`servidor: "${e}" fica guardado como ${k} no post, no comentário e no status`, p.myRx === k && p.likes === 1 && (p.rx || {})[k] === 1 && (c.myRx || 'raio') === k && c.liked && c.likes === 1 && z.rx === k, r);
    }
    await J(X, 'POST', `/api/posts/${P}/like`, { reaction: '👏', on: true }); await J(Y, 'POST', `/api/posts/${P}/like`, { reaction: 'haha', on: true }); await J(X, 'POST', `/api/comments/${C}/like`, { reaction: '👏', on: true }); await J(Y, 'POST', `/api/comments/${C}/like`, { reaction: 'haha', on: true });
    const p = await le(), c = (p.comments || []).find((x) => x.id === C) || {}; if (!p.rx) p.rx = {}; check('servidor: contagem por reação no post e no comentário (e "hahas" para o app antigo)', (p.rx || {})['👏'] === 1 && p.rx.haha === 1 && c.rx && c.rx['👏'] === 1 && c.rx.haha === 1 && c.hahas === 1, [p.rx, c.rx, c.hahas]);
    const bd = await J(X, 'POST', `/api/stories/${S}/zap`, { reaction: '🇧🇷', on: true }); check('servidor: status recusa emoji que não cabe no número, com aviso claro', bd.st === 400 && /não serve/.test(bd.error || ''), bd);
    await J(X, 'POST', `/api/stories/${S}/zap`, { reaction: '👏', on: true }); const v = await J(A, 'GET', `/api/stories/${S}/views`), l = v.views; check('servidor: "Quem viu" diz qual foi a reação', Array.isArray(l) && l[0] && l[0].rx === '👏', v);
    const q = await J(A, 'GET', `/api/posts/${P}/likers`); check('servidor: quem reagiu mostra a reação de cada um', JSON.stringify(q).includes('👏'), q);
  }

  for (const W of larg) for (const tema of temas) {
    if (process.env.PARTE === 'servidor') break;
    const tag = `${W} ${tema}`, V = await conta('Leitora Exemplo', `${W}${tema}`), H = W === 390 ? 844 : 740;
    sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${V.id}','${A.id}',1,'ok'),('${A.id}','${V.id}',1,'ok'); ${limpa}`);
    const P = await post(A, 'Plantão tranquilo hoje 🙏 Bom descanso para quem sai agora.'), C = (await J(A, 'POST', `/api/posts/${P}/comments`, { text: 'Parabéns, você merece 👏', anon: false })).id, S = (await J(A, 'POST', '/api/stories', { text: 'Status de exemplo', bg: 0 })).id;
    for (const [U, r, k] of [[X, 'haha', '👏'], [Y, 'apoio', 'haha']]) { await J(U, 'POST', `/api/posts/${P}/like`, { reaction: r, on: true }); await J(U, 'POST', `/api/comments/${C}/like`, { reaction: k, on: true }); }
    const cv = crypto.randomUUID(), M = crypto.randomUUID(), M2 = crypto.randomUUID(), [ua, ub] = [A.id, V.id].sort(), ag = Date.now();
    sql(`INSERT INTO convs (id, user_a, user_b, created_at, last_at, a_read, b_read) VALUES ('${cv}','${ua}','${ub}',${ag},${ag},${ag},${ag}); INSERT INTO messages (id, conv_id, sender_id, text, created_at) VALUES ('${M2}','${cv}','${V.id}','Consigo sim, me avisa o horário',${ag - 9000}),('${M}','${cv}','${A.id}','Das 7h às 13h 🙏',${ag}); INSERT INTO msg_reactions (message_id, user_id, emoji, created_at) VALUES ('${M2}','${A.id}','❤️',${ag})`);
    const novo = async (mais = {}) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: CAP ? 2 : 1, serviceWorkers: 'block', ...mais }); await c.addCookies([{ name: 'unirad_session', value: V.tk, url: B }]);
      await c.addInitScript(([t, now]) => { for (const [a, z] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(now), unirad_inst_hide: String(now + 9e9), unirad_chtip: '1', 'unirad-raio1': '1' })) try { localStorage.setItem(a, z); } catch { /* página em branco */ } }, [tema, T0]);
      await c.addInitScript(() => addEventListener('animationend', (e) => { if (e.animationName === 'stp') e.stopImmediatePropagation(); }, true)); /* o status não passa sozinho */
      const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push(String(e))); p.cdp = await c.newCDPSession(p); return p;
    };
    const erros = [], p = await novo(); let pg = p;
    const foto = async (n) => { if (CAP) await pg.screenshot({ path: path.join(CAP, `${n}-${W}-${tema}.png`) }); };
    const vai = async (go, sel) => { await pg.goto('about:blank'); await pg.goto(B + '/' + go); await pg.waitForSelector(sel); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(900); };
    const dedo = (type, x, y) => pg.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const meio = async (s) => { const r = await pg.locator(s).first().boundingBox(); if (!r) throw new Error('sem ' + s); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const barra = (s) => pg.evaluate((s) => { const b = document.querySelector(s); if (!b) return null; const r = b.getBoundingClientRect(), bs = [...b.querySelectorAll('button')]; return { nomes: bs.map((x) => x.getAttribute('aria-label')), tam: bs.slice(0, 6).map((x) => { const e = x.querySelector('.emj'); return e ? Math.round(e.getBoundingClientRect().width) : 0; }), img: bs.slice(1, 6).every((x) => { const i = x.querySelector('img'); return i && i.complete && i.naturalWidth > 0 && i.getAttribute('src').startsWith('/fig/rx/'); }), raio: !!(bs[0] && bs[0].querySelector('svg')), dentro: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; }, s);
    const barraOk = (b) => b && JSON.stringify(b.nomes) === JSON.stringify(NOMES) && b.tam.every((x) => x === 40) && b.img && b.raio && b.dentro;
    /* segura, desliza até a reação sem tirar o dedo e solta */
    const segura = async (alvo, bar, nome, cap) => {
      const [x, y] = await meio(alvo); await dedo('touchStart', x, y); await sleep(650); await pg.waitForSelector(bar); await sleep(350); const b = await barra(bar); if (cap) await foto(cap + '-barra');
      const [a, z] = await meio(`${bar} button[aria-label="${nome}"]`); for (let i = 1; i <= 6; i++) { await dedo('touchMove', x + (a - x) * i / 6, y + (z - y) * i / 6); await sleep(30); } await sleep(260);
      const f = await pg.evaluate((s) => { const o = document.querySelector(s + ' .foco'); if (!o) return null; const q = o.querySelector('small'); return { n: o.getAttribute('aria-label'), larg: o.querySelector('.emj').getBoundingClientRect().width, nome: getComputedStyle(q).opacity === '1' && q.textContent }; }, bar); if (cap) await foto(cap + '-dedo');
      const rol = await pg.evaluate(() => scrollY); await dedo('touchEnd'); return { b, f, rol };
    };
    const lugar = async (nome, fn) => { try { await fn(); } catch (e) { check(`${tag}, ${nome}: chegou ao fim`, false, String(e.message || e)); await foto('erro-' + nome); } };
    const centra = (s) => pg.evaluate((s) => { const e = document.querySelector(s); window.scrollBy(0, e.getBoundingClientRect().top - innerHeight * 0.55); }, s).then(() => sleep(400));
    const q1 = (q) => (sql(q)[0] || {}).v;

    if (quer('feed')) await lugar('feed', async () => {
      const s = `.act[data-action="like"][data-id="${P}"]`, pedidos = []; pg.on('request', (r) => { if (r.url().includes('/fig/rx/')) pedidos.push(r.url().split('/').pop()); });
      await vai('', s); await centra(s); const rx = await pg.locator(`${s} .rxs .emj`).evaluateAll((l) => l.map((e) => e.getBoundingClientRect().width)); check(`${tag}, feed: contagens com emoji de 20 px ou mais`, rx.length === 2 && rx.every((x) => x >= 20), rx); await foto('feed-contagens');
      check(`${tag}, feed: nada passa da largura da tela`, await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.post .actions .act')].every((a) => a.getBoundingClientRect().right <= innerWidth)));
      const r = await segura(s, '#rxpick', 'Amei', 'feed'); check(`${tag}, feed: barra com ⚡ ❤️ 😂 👏 😮 🤝 e "+", 40 px, dentro da tela`, barraOk(r.b), r.b);
      check(`${tag}, feed: o dedo por cima aumenta o emoji e mostra o nome`, r.f && r.f.n === 'Amei' && r.f.larg > 50 && r.f.nome === 'Amei', r.f);
      check(`${tag}, feed: animação só depois de escolher`, !pedidos.some((x) => x.includes('anima')) || pedidos.indexOf('amei-anima.webp') === pedidos.length - 1, pedidos);
      const na = await pg.evaluate((s) => { const b = document.querySelector(s); return { alt: (b.querySelector('.rxem img') || {}).alt, n: b.textContent.replace(/\D/g, ''), an: !!document.querySelector('.rxanim') }; }, s); check(`${tag}, feed: soltar escolhe na hora (botão, número e animação)`, na.alt === '❤️' && na.n === '3' && na.an, na);
      await sleep(420); await foto('feed-animacao'); check(`${tag}, feed: baixou a animação da escolhida, e só ela`, pedidos.filter((x) => x.includes('anima')).join() === 'amei-anima.webp', pedidos);
      await sleep(1500); check(`${tag}, feed: a animação some e o servidor guardou`, !(await pg.$('.rxanim')) && q1(`SELECT reaction AS v FROM likes WHERE post_id='${P}' AND user_id='${V.id}'`) === '❤️'); await foto('feed-depois');
      /* toque solto: abre, solta e toca numa opção; depois o "+" */
      let [x, y] = await meio(s); await dedo('touchStart', x, y); await sleep(600); await dedo('touchEnd'); await sleep(900); check(`${tag}, feed: soltar sem escolher deixa a barra aberta`, !!(await pg.$('#rxpick')));
      const [a, z] = await meio('#rxpick button[aria-label="Uau"]'); await pg.touchscreen.tap(a, z); await sleep(1700); check(`${tag}, feed: tocar na opção também escolhe`, q1(`SELECT reaction AS v FROM likes WHERE post_id='${P}' AND user_id='${V.id}'`) === '😮');
      const mais = async () => { [x, y] = await meio(s); await dedo('touchStart', x, y); await sleep(600); await dedo('touchEnd'); await sleep(700); const [m, n] = await meio('#rxpick .rmore'); await pg.touchscreen.tap(m, n); await pg.waitForSelector('#rxsheet'); await sleep(400); };
      await mais(); await foto('feed-mais'); await pg.goBack(); await sleep(400); check(`${tag}, feed: o voltar fecha só a janela do "+"`, !(await pg.$('#rxsheet')) && !!(await pg.$(s)));
      await mais(); const [gx, gy] = await meio('#rxsheet h3'); await dedo('touchStart', gx, gy); for (let i = 1; i < 9; i++) { await dedo('touchMove', gx, gy + i * 25); await sleep(20); } await dedo('touchEnd'); await sleep(600); check(`${tag}, feed: deslizar para baixo fecha a janela do "+"`, !(await pg.$('#rxsheet')) && !!(await pg.$(s)));
      await mais(); await pg.evaluate(() => document.querySelector('#rxsheet [data-e="🔥"]').click()); await sleep(1700); check(`${tag}, feed: emoji do "+" vira a reação`, q1(`SELECT reaction AS v FROM likes WHERE post_id='${P}' AND user_id='${V.id}'`) === '🔥' && !(await pg.$('#rxsheet')));
      /* falhou: volta e avisa */
      await pg.route(/\/like$/, (r) => r.abort()); await segura(s, '#rxpick', 'Palmas'); await sleep(700); const e = await pg.evaluate((s) => ({ alt: (document.querySelector(s + ' .rxem img') || {}).alt, t: (document.querySelector('#toast.show') || {}).textContent }), s); check(`${tag}, feed: sem internet, volta ao que era e avisa "Não deu certo"`, e.alt === '🔥' && e.t === 'Não deu certo', e); await pg.unroute(/\/like$/);
      check(`${tag}, feed: emoji dentro do texto continua letra`, await pg.evaluate((id) => { const t = [...document.querySelectorAll('.post')].find((x) => x.textContent.includes('Plantão tranquilo')); return t.textContent.includes('🙏') && !t.querySelector('.ptext img'); }, P));
    });

    if (quer('comentario')) await lugar('comentário', async () => {
      const s = `.clike[data-id="${C}"]`; await vai('?post=' + P, s + ', .act[data-action="comments"]'); if (!(await pg.$(s))) { await pg.locator(`.act[data-action="comments"]`).first().click(); await pg.waitForSelector(s); await sleep(700); }
      const q = await pg.$$eval('.qemojis:not(.stcjemo) button', (l) => l.map((b) => [b.dataset.e, !!b.querySelector('.emj'), b.textContent.trim()])); check(`${tag}, comentário: fileira acima de "Comentar…" no estilo novo`, q.length === 8 && q.every((x) => x[1] && !x[2]), q); await foto('comentarios'); check(`${tag}, comentário: os botões do post cabem na tela`, await pg.evaluate(() => [...document.querySelectorAll('.overlay .actions .act, .actions .act')].filter((a) => a.offsetWidth).every((a) => a.getBoundingClientRect().right <= innerWidth)));
      const r = await segura(s, '#rxpick', 'Palmas', 'comentarios'); check(`${tag}, comentário: a mesma barra`, barraOk(r.b), r.b); await sleep(1800);
      check(`${tag}, comentário: reação guardada e no botão`, q1(`SELECT reaction AS v FROM comment_likes WHERE comment_id='${C}' AND user_id='${V.id}'`) === '👏' && (await pg.locator(s + ' .rxem img').getAttribute('alt')) === '👏'); await foto('comentarios-depois');
      await pg.evaluate(() => document.querySelector('.qemojis:not(.stcjemo) [data-e="❤️"]').click()); check(`${tag}, comentário: a fileira escreve o emoji de texto no campo`, (await pg.inputValue('#cin')).includes('❤️'));
    });

    if (quer('mensagem')) await lugar('mensagem', async () => {
      const s = `#chmsgs .bub[data-id="${M}"]`; await vai('?go=chat:' + cv, s); await sleep(600); await foto('chat'); const [x, y] = await meio(s); await dedo('touchStart', x, y); await sleep(700); await dedo('touchEnd'); await pg.waitForSelector('.rbar'); await sleep(700);
      const b = await barra('.rbar'); check(`${tag}, mensagem: a mesma barra`, barraOk(b), b); const o = await pg.evaluate(() => { const a = document.querySelector('.rbar').getBoundingClientRect(), g = document.getElementById('gsheet').getBoundingClientRect(); return a.bottom <= g.top; }); check(`${tag}, mensagem: barra acima da janela de opções`, o); await foto('chat-barra');
      const [a, z] = await meio('.rbar button[aria-label="Uau"]'); await dedo('touchStart', a, z); await sleep(250); await foto('chat-dedo'); await dedo('touchEnd'); await sleep(1900); await foto('chat-depois');
      check(`${tag}, mensagem: reação guardada e mostrada`, q1(`SELECT emoji AS v FROM msg_reactions WHERE message_id='${M}' AND user_id='${V.id}'`) === '😮' && !!(await pg.$('#chmsgs .rx img[alt="😮"]')) && !(await pg.$('.rbar')));
      await pg.evaluate((id) => document.querySelector(`#chmsgs .bub[data-id="${id}"]`).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })), M); await pg.waitForSelector('.rbar'); await pg.goBack(); await sleep(600); check(`${tag}, mensagem: o voltar fecha só o menu`, !(await pg.$('.rbar')) && !!(await pg.$('.chatfs')));
    });

    if (quer('status')) await lugar('status', async () => {
      await vai('', 'nav.nav'); await pg.locator('.stbar [aria-label^="Status de Autora"]').first().click(); const s = '#stv [data-action="st-zap"]'; await pg.waitForSelector(s); await sleep(900);
      const r = await segura(s, '#rxpick', 'Amei', 'status'); check(`${tag}, status: a mesma barra`, barraOk(r.b), r.b); await sleep(1900); await foto('status-depois');
      check(`${tag}, status: reação guardada, no botão, e o status continua aberto`, q1(`SELECT zap AS v FROM story_views WHERE story_id='${S}' AND user_id='${V.id}'`) === 10084 && !!(await pg.$(s + ' img[alt="❤️"]')) && !(await pg.$('#stv.paused')));
      check(`${tag}, status: a reação chega na conversa com o emoji escolhido`, sql(`SELECT text FROM messages WHERE kind='stre' AND ref='${S}' AND sender_id='${V.id}'`).some((m) => m.text === '❤️'));
      const [x, y] = await meio(s); await dedo('touchStart', x, y); await sleep(600); await dedo('touchEnd'); await sleep(700); const [m, n] = await meio('#rxpick .rmore'); await pg.touchscreen.tap(m, n); await pg.waitForSelector('#rxsheet'); await sleep(300);
      check(`${tag}, status: "+" pausa o status e não oferece bandeiras`, await pg.evaluate(() => !!document.querySelector('#stv.paused') && !document.querySelector('#rxsheet [data-e="🇧🇷"]') && document.querySelectorAll('#rxsheet [data-e]').length > 200)); await pg.goBack(); await sleep(500); check(`${tag}, status: o voltar fecha só o "+" e o status segue`, !(await pg.$('#rxsheet')) && !!(await pg.$('#stv:not(.paused)')));
    });

    if (quer('geral')) await lugar('geral', async () => {
      const s = `.act[data-action="like"][data-id="${P}"]`; sql(`DELETE FROM likes WHERE user_id='${V.id}'`);
      /* reduzir movimento: escolhe, mas nada se mexe e a animação nem é baixada */
      pg = await novo({ reducedMotion: 'reduce' }); const ped = []; pg.on('request', (r) => ped.push(r.url())); await vai('', s); await centra(s); const r = await segura(s, '#rxpick', 'Palmas'); const an = await pg.evaluate(() => !!document.querySelector('.rxanim')); await sleep(700);
      check(`${tag}, reduzir movimento: reage com a imagem parada, sem animação nem arquivo animado`, r.f && !an && (await pg.locator(s + ' .rxem img').getAttribute('src')).endsWith('palmas.webp') && !ped.some((u) => u.includes('anima')), [r.f, an]); await pg.context().close();
      /* imagem que não carrega: emoji do aparelho */
      pg = await novo(); await pg.route('**/fig/rx/**', (q) => q.abort()); await vai('', s); await centra(s); await pg.evaluate((s) => document.querySelector(s).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })), s); await sleep(600);
      const f = await pg.evaluate(() => [...document.querySelectorAll('#rxpick button')].slice(1, 6).map((b) => b.querySelector('span').textContent)); check(`${tag}, imagem que falha: aparece o emoji do aparelho`, f.join() === '❤️,😂,👏,😮,🤝' && !(await pg.$('img[data-fx]')), f); await foto('sem-imagem'); await pg.context().close(); pg = p;
      /* crédito e arquivos */
      await vai('?go=cfg', 'nav.nav'); const li = await fetch(B + '/fig/rx/LICENSE.txt').then((x) => x.text()); check(`${tag}, licença junto das imagens`, /MIT License/.test(li) && /Microsoft/.test(li));
      const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'); check(`${tag}, crédito em Sobre o UniRad`, app.includes('Emojis: Fluent Emoji, © Microsoft,')); const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'); check(`${tag}, só as 5 paradas da barra no cache inicial`, (sw.match(/fig\/rx\/[a-z-]+\.webp/g) || []).length === 5 && !sw.includes('anima'));
    });
    check(`${tag}: sem erros na página`, !erros.length, erros); await p.context().close();
  }
  console.log(`\n${ok} OK, ${fail} falha(s)`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FALHA parou com erro: ' + (e.stack || e)); process.exit(2); });
