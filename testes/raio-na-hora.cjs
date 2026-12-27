/* RAIO NA HORA: curtir acende e muda o número no toque, sem rodinha e sem travar o botão; falhou, volta e avisa "Não deu certo".
   Lugares: feed, comunidade, post aberto, comentário, resposta, status e mensagem. No código antigo falha. Só nomes inventados.
   Uso: node testes/raio-na-hora.cjs (servidor local; LARG=360|390, TEMA=claro|escuro; PARTE=feed|post|comentario|comunidade|status|mensagem|servidor; CAP=pasta guarda as telas) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 400) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe', maxBuffer: 3e7 }).toString()).pop().results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), T0 = Date.now();
const larg = (process.env.LARG || '390,360').split(',').map(Number), temas = (process.env.TEMA || 'claro,escuro').split(','), quer = (n) => !process.env.PARTE || process.env.PARTE.split(',').includes(n);
if (CAP) fs.mkdirSync(CAP, { recursive: true });
(async () => {
  sql('DELETE FROM pw_log'); const br = await chromium.launch();
  const conta = async (name, i) => { const r = await fetch(B + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name, email: `rh${i}x${T0}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 8e5)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false }) }); const d = await r.json(); if (!d.user) throw new Error(JSON.stringify(d)); return { id: d.user.id, tk: /unirad_session=([^;]+)/.exec(r.headers.get('set-cookie'))[1] }; };
  const A = await conta('Autora Exemplo', 1);
  const J = async (U, m, u, b) => { const r = await fetch(B + u, { method: m, headers: { cookie: 'unirad_session=' + U.tk, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return r.json().catch(() => ({})); };
  sql('DELETE FROM posts; DELETE FROM stories');

  for (const W of larg) for (const tema of temas) {
    const tag = `${W} ${tema}`, V = await conta('Leitora Exemplo', `${W}${tema}`), H = W === 390 ? 844 : 640;
    sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${V.id}','${A.id}',1,'ok'),('${A.id}','${V.id}',1,'ok')`);
    const cm = (await J(V, 'POST', '/api/communities', { name: 'Grupo ' + String(Date.now()).slice(-6).replace(/\d/g, (d) => 'abcdefghij'[d]), description: 'Grupo de exemplo', color: 1 })).id;
    const post = async (U, b) => (await J(U, 'POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'geral', scope: 'brasil', anon: false, ...b })).id;
    const PC = await post(V, { text: 'Publicação de exemplo da comunidade.', community: cm }), P = await post(A, { text: 'Publicação de exemplo.' });
    const C1 = (await J(A, 'POST', `/api/posts/${P}/comments`, { text: 'Comentário de exemplo.', anon: false })).id, C2 = (await J(A, 'POST', `/api/posts/${P}/comments`, { text: 'Resposta de exemplo.', anon: false, parent: C1 })).id;
    const ST = (await J(A, 'POST', '/api/stories', { text: 'Status de exemplo', bg: 0 })).id;
    const cv = crypto.randomUUID(), M = crypto.randomUUID(), [ua, ub] = [A.id, V.id].sort();
    sql(`INSERT INTO convs (id, user_a, user_b, created_at, last_at, a_read, b_read) VALUES ('${cv}','${ua}','${ub}',${T0},${T0},${T0},${T0}); INSERT INTO messages (id, conv_id, sender_id, text, created_at) VALUES ('${M}','${cv}','${A.id}','Mensagem de exemplo',${T0})`);
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: CAP ? 2 : 1, serviceWorkers: 'block' }); await c.addCookies([{ name: 'unirad_session', value: V.tk, url: B }]);
    await c.addInitScript(([t, now]) => { for (const [a, z] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(now), unirad_inst_hide: String(now + 9e9), unirad_chtip: '1' })) try { localStorage.setItem(a, z); } catch { /* página em branco */ } }, [tema, T0]);
    await c.addInitScript(() => addEventListener('animationend', (e) => { if (e.animationName === 'stp') e.stopImmediatePropagation(); }, true)); /* o status não passa sozinho no meio do teste */
    const p = await c.newPage(), erros = []; p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push(String(e)));
    let lento = 0, pedidos = 0; const RT = /\/api\/(posts|comments)\/[^/]+\/like$|\/zap$|\/react/;
    await p.route(RT, async (r) => { pedidos++; if (lento) await sleep(lento); await r.continue().catch(() => {}); });
    const foto = async (n) => { if (CAP) await p.screenshot({ path: path.join(CAP, `${n}-${W}-${tema}.png`) }); };
    const vai = async (go, sel) => { await p.goto('about:blank'); await p.goto(B + '/' + go); await p.waitForSelector(sel); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(600); };
    const q1 = (q) => sql(q)[0].n;
    /* o estado do botão; "carregando" = rodinha, botão travado ou algo girando em cima dele (rxglow é só o brilho de 0,3 s ao acender) */
    const ve = (s) => p.evaluate((s) => { const b = document.querySelector(s); if (!b) return null; const a = getComputedStyle(b, '::after'), n = b.querySelector('span, .qrn'); return { on: b.classList.contains('liked') || b.classList.contains('on'), n: n ? parseInt(n.textContent, 10) || 0 : 0, carrega: b.classList.contains('espera') || b.disabled || b.getAttribute('aria-busy') === 'true' || !['none', 'rxglow'].includes(a.animationName) }; }, s);
    const toca = (s) => p.evaluate((s) => document.querySelector(s).click(), s);
    const aviso = () => p.evaluate(() => { const t = document.getElementById('toast'); let vis = false; if (t && t.classList.contains('show')) { const r = t.getBoundingClientRect(); t.style.pointerEvents = 'auto'; vis = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === t; t.style.pointerEvents = ''; } /* por cima de tudo, não atrás da janela */ return { tx: vis ? t.textContent : '', jan: document.querySelectorAll('.overlay').length, tenta: /Tentar de novo/.test(document.body.innerText) }; });
    const lugar = async (nome, s, conta, cap) => {
      try {
        await p.waitForSelector(s); const v0 = await ve(s), jan = (await aviso()).jan;
        /* internet lenta: acende e conta na hora; nada gira nem trava até o servidor responder */
        lento = 1200; await toca(s); const v1 = await ve(s); const giros = []; for (let i = 0; i < 9; i++) { await sleep(100); giros.push(await ve(s)); } if (cap) await foto(cap + '-aceso');
        check(`${tag}, ${nome}: acende e muda o número na hora`, !v0.on && v1.on && (nome === 'status' || v1.n === v0.n + 1), [v0, v1]);
        check(`${tag}, ${nome}: sem rodinha nem quadrado, e o botão não trava`, giros.every((g) => g && g.on && !g.carrega), giros.find((g) => !g || !g.on || g.carrega));
        await toca(s); const v2 = await ve(s); check(`${tag}, ${nome}: com o envio ainda a caminho, tocar de novo já apaga na hora`, !v2.on && v2.n === v0.n, v2);
        await sleep(2900); check(`${tag}, ${nome}: o servidor termina igual à tela (sem raio)`, q1(conta) === 0 && !(await ve(s)).on, [q1(conta), await ve(s)]);
        /* toques rápidos: 5 toques = com raio, contado uma vez só */
        lento = 250; pedidos = 0; for (let i = 0; i < 5; i++) { await toca(s); await sleep(25); } await sleep(1100); const v3 = await ve(s);
        check(`${tag}, ${nome}: 5 toques rápidos terminam com um raio só, na tela e no servidor`, v3.on && q1(conta) === 1 && (nome === 'status' || v3.n === v0.n + 1), [v3, q1(conta)]); check(`${tag}, ${nome}: os toques rápidos não viram uma fila de pedidos`, pedidos <= 2, pedidos);
        lento = 0; await toca(s); await sleep(500); check(`${tag}, ${nome}: tirar o raio`, q1(conta) === 0 && !(await ve(s)).on);
        /* modo avião: volta ao que era, com um aviso pequeno */
        await c.setOffline(true); await toca(s); await sleep(350); const v4 = await ve(s), av = await aviso(); if (cap) await foto(cap + '-aviao'); await c.setOffline(false);
        check(`${tag}, ${nome}: modo avião: o raio volta e aparece "Não deu certo"`, !v4.on && v4.n === v0.n && !v4.carrega && av.tx === 'Não deu certo', [v4, av]); check(`${tag}, ${nome}: sem janela e sem "Tentar de novo"`, av.jan === jan && !av.tenta, [jan, av]);
        await sleep(300); await toca(s); await sleep(500); check(`${tag}, ${nome}: com a internet de volta, curtir funciona`, (await ve(s)).on && q1(conta) === 1);
      } catch (e) { check(`${tag}, ${nome}: sem erro no teste`, false, String(e.stack)); } finally { lento = 0; await c.setOffline(false); }
    };
    const nl = (id) => `SELECT COUNT(*) AS n FROM likes WHERE post_id='${id}' AND user_id='${V.id}'`, nc = (id) => `SELECT COUNT(*) AS n FROM comment_likes WHERE comment_id='${id}' AND user_id='${V.id}'`;
    if (quer('feed')) {
    await vai('', 'nav.nav'); await toca('[data-action="view"][data-v="brasil"]'); await p.waitForSelector(`article.post[data-pid="${P}"]`); await sleep(400); await p.evaluate((id) => scrollTo(0, document.querySelector(`article.post[data-pid="${id}"]`).getBoundingClientRect().top + scrollY - 260), P); await sleep(300);
    await lugar('feed', `article.post[data-pid="${P}"] .act[data-action="like"]`, nl(P), 'feed');
    /* o feed é lido de novo com o raio a caminho: continua aceso e contado uma vez */
    sql(`DELETE FROM likes WHERE post_id='${P}'`); await vai('', 'nav.nav'); await toca('[data-action="view"][data-v="brasil"]'); await p.waitForSelector(`article.post[data-pid="${P}"]`); await sleep(400);
    const fs1 = `article.post[data-pid="${P}"] .act[data-action="like"]`; lento = 1800; await toca(fs1); await toca('[data-action="view"][data-v="mine"], [data-action="view"]:not([data-v="brasil"])'); await sleep(500); await toca('[data-action="view"][data-v="brasil"]'); await p.waitForSelector(fs1); await sleep(300);
    const r1 = await ve(fs1); await sleep(1800); const r2 = await ve(fs1); lento = 0; check(`${tag}: feed lido de novo com o raio a caminho: continua aceso, contado uma vez`, r1.on && r1.n === 1 && r2.on && r2.n === 1, [r1, r2]);
    }
    if (quer('post')) { await vai('?post=' + P, '.pvpage'); await lugar('post aberto', `.pvpage .act[data-action="like"][data-id="${P}"]`, nl(P)); }
    const cl = (id) => `.clike[data-id="${id}"]`; if (quer('comentario')) { await vai('?post=' + P, '.pvpage'); await lugar('comentário', cl(C1), nc(C1), 'comentario');
    await toca(`[data-action="toggle-replies"][data-id="${C1}"]`); await lugar('resposta', cl(C2), nc(C2)); }
    if (quer('comunidade')) { await vai('', 'nav.nav'); await p.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'comm-open'; b.dataset.id = id; document.body.append(b); b.click(); b.remove(); }, cm);
    await lugar('comunidade', `.overlay article.post[data-pid="${PC}"] .act[data-action="like"]`, nl(PC)); }
    if (quer('status')) { await vai('', 'nav.nav'); await p.locator('.stbar [aria-label^="Status de Autora"]').first().click(); await p.waitForSelector('#stv [data-action="st-zap"]');
    await lugar('status', '#stv [data-action="st-zap"][data-r="raio"]', `SELECT COUNT(*) AS n FROM story_views WHERE story_id='${ST}' AND user_id='${V.id}' AND zap > 0`, 'status'); }
    /* conversa: dois toques na mensagem dão o raio */
    if (quer('mensagem')) try {
      await vai('?go=chat:' + cv, '.chatfs'); const bal = p.getByText('Mensagem de exemplo').last(); await bal.waitFor(); await sleep(1500); const dois = async () => { await sleep(300); const r = await bal.boundingBox(); if (CAP) await foto('mensagem-antes'); for (let i = 0; i < 2; i++) { await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await sleep(70); } }, rx = () => p.evaluate((m) => { const e = document.querySelector(`.rx[data-mid="${m}"]`); return e ? e.innerHTML.length > 0 && !document.querySelector('.espera') : false; }, M);
      pedidos = 0; await c.setOffline(true); await dois(); await sleep(600); const av = await aviso(), v1 = await rx(); await c.setOffline(false); check(`${tag}, mensagem: modo avião: o raio volta e aparece "Não deu certo"`, !v1 && av.tx === 'Não deu certo' && pedidos === 1, [v1, av, pedidos]);
      await sleep(3500); lento = 1500; await dois(); await sleep(450); const v2 = await rx(), g = pedidos; await sleep(2200); lento = 0; const n = q1(`SELECT COUNT(*) AS n FROM msg_reactions WHERE message_id='${M}'`); check(`${tag}, mensagem: o raio aparece na hora, sem esperar o servidor, e fica gravado`, v2 && n === 1, [v2, g, n]); await foto('mensagem-raio');
      /* cartões (publicação e perfil): um toque abre, dois dão o raio sem abrir */
      const MP = crypto.randomUUID(), MU = crypto.randomUUID(); sql(`INSERT INTO messages (id, conv_id, sender_id, text, kind, ref, created_at) VALUES ('${MP}','${cv}','${A.id}','','post','${P}',${Date.now()}); INSERT INTO messages (id, conv_id, sender_id, text, kind, ref, created_at) VALUES ('${MU}','${cv}','${V.id}','','profile','${A.id}',${Date.now()})`);
      await vai('?go=chat:' + cv, `.chmsgs [data-id="${MP}"] .shcard`); await sleep(900);
      for (const [nome, id, s] of [['publicação', MP, '.shcard'], ['perfil', MU, '.pcard']]) {
        const e = p.locator(`.chmsgs [data-action="chat-bub"][data-id="${id}"] ${s}`), t = async () => { const r = await e.boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); };
        await t(); await sleep(70); await t(); await sleep(900); const no = await p.evaluate(() => !document.querySelector('.chatfs') || !!document.querySelector('.pvpage, .overlay')), n = q1(`SELECT COUNT(*) AS n FROM msg_reactions WHERE message_id='${id}' AND user_id='${V.id}'`);
        check(`${tag}, mensagem: dois toques no cartão de ${nome} dão o raio e não abrem nada`, n === 1 && !no, [n, no]); if (no) { await vai('?go=chat:' + cv, `.chmsgs [data-id="${MP}"] .shcard`); await sleep(900); }
      }
      await foto('mensagem-cartoes'); const r = await p.locator(`.chmsgs [data-id="${MP}"] .shcard`).boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForSelector('.pvpage', { timeout: 5000 }).catch(() => {}); check(`${tag}, mensagem: um toque no cartão continua abrindo a publicação`, !!(await p.$('.pvpage')));
    } catch (e) { check(`${tag}, mensagem: sem erro no teste`, false, String(e.stack)); } finally { lento = 0; await c.setOffline(false); }
    /* o pedido diz o que a pessoa quer: repetir (internet que caiu depois de gravar) não desfaz nem conta duas vezes; app antigo segue alternando */
    sql('DELETE FROM likes; DELETE FROM comment_likes; UPDATE story_views SET zap = 0');
    if (quer('servidor')) for (const [n, u, q] of [['post', `/api/posts/${P}/like`, nl(P)], ['comentário', `/api/comments/${C1}/like`, nc(C1)], ['status', `/api/stories/${ST}/zap`, `SELECT COUNT(*) AS n FROM story_views WHERE story_id='${ST}' AND user_id='${V.id}' AND zap > 0`]]) {
      const v = []; for (const on of [true, true, false, false]) { await J(V, 'POST', u, { reaction: 'raio', on }); v.push(q1(q)); } await J(V, 'POST', u); v.push(q1(q)); await J(V, 'POST', u); v.push(q1(q)); check(`${tag}, servidor, ${n}: pedido repetido não muda o resultado`, v.join() === '1,1,0,0,1,0', v);
    }
    check(`${tag}: sem erros na página`, !erros.length, erros); await c.close(); sql('DELETE FROM stories');
  }
  console.log(`\n${ok} OK, ${fail} falha(s)`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FALHA parou com erro: ' + (e.stack || e)); process.exit(2); });
