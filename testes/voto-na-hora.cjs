/* VOTO NA HORA: na enquete, a escolha, as porcentagens, o total e a frase de baixo mudam no toque, sem rodinha e sem travar; o envio vai por
   trás; falhou, volta e avisa só "Não deu certo". Lugares: feed, comunidade, publicação aberta, perfil, conta UniRad e status.
   No código antigo falha. Só nomes inventados.
   Uso: node testes/voto-na-hora.cjs (servidor local; LARG=360|390, TEMA=claro|escuro; PARTE=feed|post|perfil|comunidade|contas|status|servidor; CAP=pasta guarda as telas) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 500) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe', maxBuffer: 3e7 }).toString()).pop().results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), T0 = Date.now();
const larg = (process.env.LARG || '390,360').split(',').map(Number), temas = (process.env.TEMA || 'claro,escuro').split(','), quer = (n) => !process.env.PARTE || process.env.PARTE.split(',').includes(n);
if (CAP) fs.mkdirSync(CAP, { recursive: true });
(async () => {
  sql('DELETE FROM pw_log'); const br = await chromium.launch();
  const conta = async (name, i) => { const r = await fetch(B + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name, email: `vh${i}x${T0}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 8e5)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false }) }); const d = await r.json(); if (!d.user) throw new Error(JSON.stringify(d)); return { id: d.user.id, tk: /unirad_session=([^;]+)/.exec(r.headers.get('set-cookie'))[1] }; };
  const J = async (U, m, u, b, h = {}) => { const r = await fetch(B + u, { method: m, headers: { cookie: 'unirad_session=' + U.tk, 'content-type': 'application/json', ...h }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, ...(await r.json().catch(() => ({}))) }; };
  const A = await conta('Autora Exemplo', 1), O = await conta('Outra Pessoa', 2), OPS = ['Raio X', 'Tomografia', 'Ressonância', 'Mamografia'], Q = 'Pergunta do dia: qual exame você mais faz?';
  sql('DELETE FROM posts; DELETE FROM stories; DELETE FROM poll_votes');

  for (const W of larg) for (const tema of temas) {
    const tag = `${W} ${tema}`, V = await conta('Leitora Exemplo', `${W}${tema}`), H = W === 390 ? 844 : 640;
    sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${V.id}','${A.id}',1,'ok'),('${A.id}','${V.id}',1,'ok')`);
    const cm = (await J(V, 'POST', '/api/communities', { name: 'Grupo ' + String(Date.now()).slice(-6).replace(/\d/g, (d) => 'abcdefghij'[d]), description: 'Grupo de exemplo', color: 1 })).id;
    const P = (await J(A, 'POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'enquete', scope: 'brasil', anon: false, text: Q, poll: OPS })).id;
    /* a comunidade só cria publicação comum: a enquete entra direto no banco local */
    const PC = (await J(V, 'POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'geral', scope: 'brasil', anon: false, text: Q, community: cm })).id; sql(`UPDATE posts SET cat = 'enquete', poll = '${JSON.stringify(OPS)}' WHERE id = '${PC}'`);
    const desenho = await (async () => { const g = await br.newPage(); const l = await g.evaluate(async () => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); x.fillStyle = '#0b3d5c'; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#ffd166'; x.beginPath(); x.arc(360, 420, 160, 0, 7); x.fill(); return [...new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85))).arrayBuffer())]; }); await g.close(); return (await (await fetch(B + '/api/upload', { method: 'POST', headers: { cookie: 'unirad_session=' + A.tk, 'content-type': 'image/jpeg' }, body: Buffer.from(l) })).json()).key; })();
    const ST = (await J(A, 'POST', '/api/stories', { image: desenho, bg: 0, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, { k: 'poll', q: 'Qual você prefere?', ops: ['Manhã', 'Noite'], x: 0, y: 0.1, s: 1, r: 0 }] } }));
    for (const id of [P, PC]) sql(`INSERT INTO poll_votes (post_id, user_id, opt) VALUES ('${id}','${O.id}',1)`);
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: CAP ? 2 : 1, serviceWorkers: 'block' }); await c.addCookies([{ name: 'unirad_session', value: V.tk, url: B }]);
    await c.addInitScript(([t, now]) => { for (const [a, z] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(now), unirad_inst_hide: String(now + 9e9), unirad_chtip: '1' })) try { localStorage.setItem(a, z); } catch { /* página em branco */ } }, [tema, T0]);
    await c.addInitScript(() => addEventListener('animationend', (e) => { if (e.animationName === 'stp') e.stopImmediatePropagation(); }, true)); /* o status não passa sozinho no meio do teste */
    const p = await c.newPage(), erros = []; p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push(String(e))); p.on('console', (m) => { if (/Content Security/.test(m.text())) erros.push(m.text()); });
    let lento = 0, pedidos = 0; await p.route(/\/api\/(posts|stories)\/[^/]+\/vote$/, async (r) => { pedidos++; if (lento) await sleep(lento); await r.continue().catch(() => {}); });
    const foto = async (n) => { if (CAP) await p.screenshot({ path: path.join(CAP, `${n}-${W}-${tema}.png`) }); };
    const vai = async (go, sel) => { await p.goto('about:blank'); await p.goto(B + '/' + go); await p.waitForSelector(sel); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(600); };
    /* o que a enquete mostra: marcada, porcentagens, frase, e se algo gira, some ou trava em qualquer opção */
    const ve = (s) => p.evaluate((s) => { const bs = [...document.querySelectorAll(s)]; if (!bs.length) return null; const cx = bs[0].closest('.poll, .stenq'); return {
      eu: bs.findIndex((b) => b.getAttribute('aria-pressed') === 'true'), pct: bs.map((b) => (/(\d+%)/.exec((b.querySelector('b, small') || {}).textContent || '') || [])[1] || '').join(' '), tx: (cx.querySelector(':scope > .muted') || {}).textContent || '',
      carrega: bs.some((b) => b.classList.contains('espera') || b.classList.contains('anda') || b.disabled || b.getAttribute('aria-busy') === 'true' || !['none', ''].includes(getComputedStyle(b, '::after').content.replace(/^normal$/, '')) || b.querySelector('.bspin') || getComputedStyle(b).color === 'rgba(0, 0, 0, 0)' || [...b.querySelectorAll('span,b,em')].some((x) => +getComputedStyle(x).opacity === 0) || !b.textContent.trim()) }; }, s);
    const aviso = () => p.evaluate(() => { const t = document.getElementById('toast'), v = t && t.classList.contains('show'); return { tx: v ? t.textContent.trim() : '', jan: !!document.querySelector('#motivo'), tenta: v && /Tentar de novo/i.test(t.textContent) }; });
    const lugar = async (nome, s, id, st = false) => {
      const t = (i) => p.evaluate(([s, i]) => document.querySelectorAll(s)[i].click(), [s, i]), db = () => { const r = sql(st ? `SELECT opt FROM story_votes WHERE story_id='${id}' AND user_id='${V.id}'` : `SELECT opt FROM poll_votes WHERE post_id='${id}' AND user_id='${V.id}'`); return r.length > 1 ? 'dobrado' : r.length ? r[0].opt : -1; };
      const quieto = async (ms) => { const l = []; for (let k = 0; k < ms / 100; k++) { await sleep(100); l.push(await ve(s)); } return l; }, liso = (l, eu) => l.every((x) => x && !x.carrega && x.eu === eu);
      try {
        await p.waitForSelector(s); await sleep(500); const v0 = await ve(s), cap = nome === 'feed' || st, pre = st ? 'status-' : '', um = st ? '100% 0%' : '50% 50% 0% 0%', dois = st ? '0% 100%' : '0% 100% 0% 0%';
        if (cap) { await p.evaluate((s) => { if (!document.getElementById('stv')) scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 260); }, s); await sleep(300); await foto(pre + '1-antes'); }
        await p.evaluate((s) => { const cx = document.querySelector(s).closest('.poll, .stenq'); window.__b = [...document.querySelectorAll(s)]; window.__cx = cx; }, s);
        lento = 1500; await t(0); const v1 = await ve(s); if (cap) await foto(pre + '2-no-toque');
        check(`${tag}, ${nome}: votar marca e muda as porcentagens no toque`, v0.eu === -1 && v1.eu === 0 && v1.pct === um && !v1.carrega, [v0, v1]);
        if (!st) check(`${tag}, ${nome}: total e frase de baixo mudam no toque`, v0.tx === '1 voto · escolha uma opção' && v1.tx === '2 votos · toque na sua escolha para tirar o voto', [v0.tx, v1.tx]);
        let g = []; if (cap) { g = await quieto(500); await foto(pre + '3-meio-segundo-depois'); } g.push(...await quieto(cap ? 1400 : 2100)); check(`${tag}, ${nome}: nenhuma rodinha, nada some nem muda no meio, com a internet lenta`, liso(g, 0) && g.every((x) => x.pct === um && x.tx === v1.tx), g.find((x) => !x || x.carrega || x.eu !== 0 || x.pct !== um));
        check(`${tag}, ${nome}: os botões são os mesmos (a tela não foi redesenhada)`, await p.evaluate((s) => [...document.querySelectorAll(s)].every((b, i) => b === window.__b[i]), s)); check(`${tag}, ${nome}: gravou no servidor`, db() === 0, db()); if (cap) await foto(pre + '4-servidor-respondeu');
        await t(1); const v2 = await ve(s); if (cap) await foto(pre + '5-trocou'); check(`${tag}, ${nome}: trocar de opção é na hora`, v2.eu === 1 && v2.pct === dois && !v2.carrega, v2);
        await t(1); const v3 = await ve(s); if (cap) await foto(pre + '6-tirou'); check(`${tag}, ${nome}: tirar o voto é na hora, mesmo com o envio anterior a caminho`, v3.eu === -1 && v3.pct.trim() === '' && !v3.carrega && v3.tx === v0.tx, v3);
        g = await quieto(3300); check(`${tag}, ${nome}: termina sem voto na tela e no servidor, sem rodinha`, liso(g, -1) && db() === -1, [g.find((x) => x.carrega || x.eu !== -1), db()]);
        lento = 250; pedidos = 0; await t(0); await sleep(30); await t(0); await sleep(900); check(`${tag}, ${nome}: toque duplo rápido: vale o último (sem voto)`, (await ve(s)).eu === -1 && db() === -1, [await ve(s), db()]);
        pedidos = 0; for (const i of [0, 1, 0, 1, 1, 0]) { await t(i); await sleep(20); } await sleep(1100); const v4 = await ve(s); check(`${tag}, ${nome}: seis toques rápidos: vale o último, contado uma vez, com no máximo 2 pedidos`, v4.eu === 0 && v4.pct === um && db() === 0 && pedidos <= 2, [v4, db(), pedidos]);
        /* sem internet: volta ao que era, com um aviso pequeno */
        lento = 0; await c.setOffline(true); await t(1); await sleep(400); const v5 = await ve(s), av = await aviso(); if (cap) await foto(pre + '7-sem-internet'); await c.setOffline(false);
        check(`${tag}, ${nome}: sem internet: volta ao voto anterior e avisa só "Não deu certo"`, JSON.stringify(v5) === JSON.stringify(v4) && av.tx === 'Não deu certo' && !av.jan && !av.tenta, [v4, v5, av]);
        const RT = /\/vote$/; await p.route(RT, (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' })); await sleep(200); await t(0); await sleep(400); const v6 = await ve(s); await p.unroute(RT); check(`${tag}, ${nome}: erro do servidor ao tirar o voto: o voto volta`, v6.eu === 0 && v6.pct === um && !v6.carrega && !(await aviso()).jan, v6);
        /* outra pessoa votou nesse meio-tempo: ajusta para os números do servidor */
        if (!st) { sql(`INSERT INTO poll_votes (post_id, user_id, opt) VALUES ('${id}','x1',2),('${id}','x2',2)`); await t(3); await sleep(900); const v7 = await ve(s); check(`${tag}, ${nome}: os números acertam com os do servidor`, v7.eu === 3 && v7.pct === '0% 25% 50% 25%' && /^4 votos/.test(v7.tx) && !v7.carrega, v7); }
      } catch (e) { check(`${tag}, ${nome}: sem erro no teste`, false, String(e.stack)); } finally { lento = 0; await c.setOffline(false); }
    };
    const zera = (id) => sql(`DELETE FROM poll_votes WHERE post_id='${id}' AND user_id != '${O.id}'`), opP = (id, d = '') => `${d} [data-action="vote"][data-id="${id}"]`;
    if (quer('feed')) {
      await vai('', 'nav.nav'); await p.evaluate(() => document.querySelector('[data-action="view"][data-v="brasil"]').click()); await lugar('feed', opP(P, `article.post[data-pid="${P}"]`), P); zera(P);
      /* o feed é lido de novo com o voto a caminho: o voto continua, contado uma vez */
      const s = opP(P, `article.post[data-pid="${P}"]`), cl = (x) => p.evaluate((x) => document.querySelector(x).click(), x); await vai('', 'nav.nav'); await cl('[data-action="view"][data-v="brasil"]'); await p.waitForSelector(s); await sleep(500);
      lento = 1800; await cl(s); await cl('[data-action="view"][data-v="mine"]'); await sleep(400); await cl('[data-action="view"][data-v="brasil"]'); await p.waitForSelector(s); await sleep(300); const r1 = await ve(s); await sleep(1900); const r2 = await ve(s); lento = 0; check(`${tag}: feed lido de novo com o voto a caminho: continua marcado, contado uma vez`, r1.eu === 0 && r1.pct === '50% 50% 0% 0%' && r2.eu === 0 && r2.pct === r1.pct, [r1, r2]); zera(P);
    }
    if (quer('post')) { await vai('?post=' + P, '.pvpage'); await lugar('publicação aberta', opP(P, '.pvpage'), P); zera(P); }
    const abre = (a, id) => p.evaluate(([a, id]) => { const b = document.createElement('button'); b.dataset.action = a; b.dataset.id = id; document.body.append(b); b.click(); b.remove(); }, [a, id]);
    if (quer('perfil')) { await vai('', 'nav.nav'); await abre('view-user', A.id); const q = `.overlay [data-id="${P}"]`; await p.waitForSelector(q); await sleep(500); await p.evaluate((q) => document.querySelector(q).click(), q); await lugar('perfil', opP(P, '.overlay'), P); zera(P); }
    if (quer('comunidade')) { await vai('', 'nav.nav'); await abre('comm-open', cm); await lugar('comunidade', opP(PC, '.overlay'), PC); }
    if (quer('status')) { if (!ST.id) check(`${tag}: status com enquete criado`, false, ST); else { await vai('', 'nav.nav'); await p.locator('.stbar [aria-label^="Status de Autora"]').first().click(); await lugar('status', '#stv [data-action="st-vote"]', ST.id, true); } }
    if (quer('contas')) { /* conta UniRad e conta pessoal: um voto de cada; e nunca aparece quem votou */
      zera(P); sql(`UPDATE users SET is_admin = 1 WHERE id = '${V.id}'`); await J(V, 'POST', `/api/posts/${P}/vote`, { opt: 0, on: true }); sql(`INSERT OR REPLACE INTO poll_votes (post_id, user_id, opt) VALUES ('${P}', 'unirad', 2)`);
      const r = await J(V, 'POST', `/api/posts/${P}/vote`, { opt: 0, on: true }); check(`${tag}: conta pessoal: o voto dela não se mistura com o da conta UniRad`, !!r.poll && r.poll.voted === 0 && r.poll.n.join() === '1,1,1,0' && sql(`SELECT opt FROM poll_votes WHERE post_id='${P}' AND user_id='unirad'`)[0].opt === 2, r);
      check(`${tag}: a resposta do voto só traz contagens, nunca quem votou`, !!r.poll && JSON.stringify(Object.keys(r.poll).sort()) === '["n","total","voted"]' && !JSON.stringify(r).includes(O.id) && !JSON.stringify(r).includes(V.id), r); sql(`UPDATE users SET is_admin = 0 WHERE id = '${V.id}'`); zera(P);
    }
    if (quer('servidor')) for (const [n, u, q] of [['post', `/api/posts/${P}/vote`, `SELECT COUNT(*) AS n FROM poll_votes WHERE post_id='${P}' AND user_id='${V.id}'`], ...(ST.id ? [['status', `/api/stories/${ST.id}/vote`, `SELECT COUNT(*) AS n FROM story_votes WHERE story_id='${ST.id}' AND user_id='${V.id}'`]] : [])]) {
      sql(`DELETE FROM story_votes`); zera(P); const v = []; for (const on of [true, true, false, false]) { await J(V, 'POST', u, { opt: 1, on }); v.push(sql(q)[0].n); } check(`${tag}, servidor, ${n}: pedido repetido não muda o resultado`, v.join() === '1,1,0,0', v);
      if (n === 'post') { const w = []; for (let k = 0; k < 2; k++) { await J(V, 'POST', u, { opt: 1 }); w.push(sql(q)[0].n); } check(`${tag}, servidor: app antigo, ainda aberto, continua alternando`, w.join() === '1,0', w); }
    }
    check(`${tag}: sem erros na página`, !erros.length, erros); await c.close(); sql('DELETE FROM stories');
  }
  console.log(`\n${ok} OK, ${fail} falha(s)`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FALHA parou com erro: ' + (e.stack || e)); process.exit(2); });
