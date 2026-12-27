/* PRÉVIA (não faz parte do app): barra de porcentagem nas enquetes. Abre o app de verdade no servidor local e aplica a mudança só na hora de
   entregar app.js e styles.css ao navegador. Nada aqui altera o app. Só nomes inventados.
   Uso: BASE=http://127.0.0.1:PORTA CAP=pasta LARG=390 TEMA=claro node previas/barra-enquete/previa.cjs */
const { chromium, devices } = require('playwright'); const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path');
const B = process.env.BASE, CAP = process.env.CAP, RAIZ = process.env.RAIZ || path.join(__dirname, '../..'), W = +process.env.LARG || 390, tema = process.env.TEMA || 'claro', T0 = Date.now(), sleep = (m) => new Promise((r) => setTimeout(r, m));
fs.mkdirSync(CAP, { recursive: true });
const sql = (q) => JSON.parse(execFileSync(path.join(RAIZ, 'node_modules/.bin/wrangler'), ['d1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: RAIZ, stdio: 'pipe', maxBuffer: 3e7 }).toString()).pop().results;
const troca = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('trecho não achado: ' + a.slice(0, 60)); return t.replace(a, () => b); };
/* A = sempre; B = só depois de votar */
const appCom = (t, op) => {
  t = troca(t, 'const voted = pl.voted !== null && pl.voted !== undefined;\n  return `<div class="poll">${pl.options.map(', `const voted = pl.voted !== null && pl.voted !== undefined, ver = ${op === 'A' ? 'true' : 'voted'};\n  return \`<div class="poll">\${pl.options.map(`);
  t = troca(t, '"><span>${esc(o.t)}</span><b>${pct}%</b></button>`\n', '"><i class="pbar" style="width:${pct}%"></i><span>${esc(o.t)}</span><b>${pct}%</b></button>`\n');
  t = troca(t, '`<button class="opt" data-action="vote" data-id="${p.id}" data-i="${i}">${esc(o.t)}</button>`', '`<button class="opt" data-action="vote" data-id="${p.id}" data-i="${i}"><i class="pbar" style="width:${ver ? pct : 0}%"></i><span>${esc(o.t)}</span><b>${ver ? pct + \'%\' : \'\'}</b></button>`');
  /* ao votar, a barra que já está na tela só muda de largura (é isso que anima); ao rolar ou redesenhar ela já nasce pronta */
  t = troca(t, 'if (o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML;', "const x = o.querySelector('.pbar'), y = n.querySelector('.pbar'); if (x && y) { x.style.width = y.style.width; o.querySelector('b').textContent = n.querySelector('b').textContent; } else if (o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML;");
  if (op === 'A') t = troca(t, "const stEnqVer = (s) => !!(s.votes && s.votes.pct && (s.mine || s.votes.my != null));", 'const stEnqVer = (s) => !!(s.votes && s.votes.pct);');
  return t;
};
const CSS = `
.poll .opt.res,html[data-theme=dark] .poll .opt.res{background:var(--card)}
.poll .opt>span,.poll .opt>b{position:relative}
.pbar{position:absolute;left:0;top:0;bottom:0;background:#e3ecfb;transition:width .3s cubic-bezier(.2,.7,.3,1)}
.poll .mine .pbar{background:#a9caff}
html[data-theme=dark] .pbar{background:#25344f}html[data-theme=dark] .poll .mine .pbar{background:#2b5aa3}
@media(prefers-reduced-motion:reduce){.pbar{transition:none}}`;
(async () => {
  sql('DELETE FROM pw_log'); const br = await chromium.launch();
  const conta = async (name, i) => { const r = await fetch(B + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name, email: `pb${i}x${T0}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 8e5)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false }) }); const d = await r.json(); if (!d.user) throw new Error(JSON.stringify(d)); return { id: d.user.id, tk: /unirad_session=([^;]+)/.exec(r.headers.get('set-cookie'))[1] }; };
  const J = async (U, m, u, b) => { const r = await fetch(B + u, { method: m, headers: { cookie: 'unirad_session=' + U.tk, 'content-type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json(); if (r.status > 299) throw new Error(u + JSON.stringify(d)); return d; };
  sql('DELETE FROM posts; DELETE FROM stories; DELETE FROM poll_votes');
  const A = await conta('Autora Exemplo', 1), V = await conta('Leitora Exemplo', 2), OP = ['Raio X', 'Tomografia', 'Ressonância', 'Mamografia'];
  sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${V.id}','${A.id}',1,'ok')`);
  const enq = async (text, votos, meu) => { const id = (await J(A, 'POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'enquete', scope: 'brasil', anon: false, text, poll: OP })).id; const l = votos.flatMap((n, o) => Array(n).fill(o)); if (meu != null) l.splice(l.indexOf(meu), 1); l.forEach((o, k) => sql(`INSERT INTO poll_votes (post_id, user_id, opt) VALUES ('${id}','x${k}',${o})`)); if (meu != null) sql(`INSERT INTO poll_votes (post_id, user_id, opt) VALUES ('${id}','${V.id}',${meu})`); return id; };
  /* do último para o primeiro: o feed mostra o mais novo em cima */
  const P4 = await enq('4 votos (50, 25, 25 e 0), e você votou na primeira.', [2, 1, 1, 0], 0), P3 = await enq('1 voto, o seu: 100%.', [0, 1, 0, 0], 1), P2 = await enq('2 votos, e você ainda não votou.', [1, 0, 1, 0]), P1 = await enq('0 votos.', [0, 0, 0, 0]);
  const cm = (await J(V, 'POST', '/api/communities', { name: 'Grupo ' + String(T0).slice(-6).replace(/\d/g, (d) => 'abcdefghij'[d]), description: 'Grupo de exemplo', color: 1 })).id, PC = (await J(V, 'POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'geral', scope: 'brasil', anon: false, text: 'Enquete de exemplo na comunidade.', community: cm })).id;
  sql(`UPDATE posts SET cat='enquete', poll='${JSON.stringify(OP)}' WHERE id='${PC}'; INSERT INTO poll_votes (post_id,user_id,opt) VALUES ('${PC}','${V.id}',0),('${PC}','y1',0),('${PC}','y2',1),('${PC}','y3',2)`);
  const g = await br.newPage(), px = await g.evaluate(async () => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); x.fillStyle = '#0b3d5c'; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#ffd166'; x.beginPath(); x.arc(360, 420, 160, 0, 7); x.fill(); return [...new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85))).arrayBuffer())]; }); await g.close();
  const key = (await (await fetch(B + '/api/upload', { method: 'POST', headers: { cookie: 'unirad_session=' + A.tk, 'content-type': 'image/jpeg' }, body: Buffer.from(px) })).json()).key;
  const ST = (await J(A, 'POST', '/api/stories', { image: key, bg: 0, stickers: { w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, { k: 'poll', q: 'Qual você prefere?', ops: ['Manhã', 'Noite'], x: 0, y: 0.1, s: 1, r: 0 }] } })).id; sql(`INSERT INTO story_votes (story_id,user_id,opt,created_at) VALUES ('${ST}','z1',0,1),('${ST}','z2',0,1),('${ST}','z3',1,1)`);
  for (const op of ['antes', 'A', 'B']) {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: 844 }, screen: { width: W, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); await c.addCookies([{ name: 'unirad_session', value: V.tk, url: B }]);
    await c.addInitScript(([t, now]) => { for (const [a, z] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(now), unirad_inst_hide: String(now + 9e9), unirad_chtip: '1' })) try { localStorage.setItem(a, z); } catch { /* em branco */ } addEventListener('animationend', (e) => { if (e.animationName === 'stp') e.stopImmediatePropagation(); }, true); }, [tema, T0]);
    const p = await c.newPage(), er = []; p.on('pageerror', (e) => er.push(String(e))); p.on('console', (m) => { if (/Content Security/.test(m.text())) er.push(m.text()); });
    if (op !== 'antes') { const muda = (re, f) => p.route(re, async (r) => { const x = await r.fetch(); await r.fulfill({ response: x, body: f(await x.text()) }); }); await muda(/\/app\.js(\?|$)/, (t) => appCom(t, op)); await muda(/\/styles\.css(\?|$)/, (t) => t + CSS); }
    const foto = (n, e) => (e || p).screenshot({ path: path.join(CAP, `${op}-${n}-${W}-${tema}.png`) }), vai = async (go, s) => { await p.goto('about:blank'); await p.goto(B + '/' + go); await p.waitForSelector(s); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(700); };
    const abre = (a, id) => p.evaluate(([a, id]) => { const b = document.createElement('button'); b.dataset.action = a; b.dataset.id = id; document.body.append(b); b.click(); b.remove(); }, [a, id]), bt = (id) => `article.post[data-pid="${id}"] [data-action="vote"]`;
    await vai('', 'nav.nav'); await p.evaluate(() => document.querySelector('[data-action="view"][data-v="brasil"]').click()); await p.waitForSelector(bt(P1)); await sleep(500);
    for (const [n, id] of [['0votos', P1], ['2votos', P2], ['100', P3], ['4opcoes', P4]]) { await p.evaluate((s) => scrollTo(0, document.querySelector(s).closest('article').getBoundingClientRect().top + scrollY - 200), bt(id)); await sleep(200); await foto('caso-' + n, p.locator(`article.post[data-pid="${id}"]`).first()); }
    await p.evaluate((s) => scrollTo(0, document.querySelector(s).closest('article').getBoundingClientRect().top + scrollY - 110), bt(P3)); await sleep(300); await foto('feed');
    if (op !== 'antes') {
      const anim = () => p.evaluate(() => document.getAnimations().filter((a) => a.effect.target.matches('.pbar')).length); await p.evaluate(() => scrollTo(0, 0)); await p.mouse.wheel(0, 900); const n1 = await anim(); console.log(op, 'animações ao rolar:', n1);
      const ct = await p.evaluate(() => { const L = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; return [...document.querySelectorAll('.poll .opt')].map((o) => { const f = L(getComputedStyle(o.querySelector('.pbar')).backgroundColor), t = L(getComputedStyle(o.querySelector('span')).color); return ((Math.max(f, t) + 0.05) / (Math.min(f, t) + 0.05)).toFixed(1) + '/' + getComputedStyle(o.querySelector('b')).fontSize; }).filter((x, i, l) => l.indexOf(x) === i).join(' '); }); console.log(op, 'contraste/letra:', ct);
    }
    if (op === 'B') { /* sequência do voto: servidor lento de propósito; cada quadro é a animação de verdade parada naquele instante */
      await p.route(/\/vote$/, async (r) => { await sleep(1500); await r.continue().catch(() => {}); }); const el = p.locator(`article.post[data-pid="${P2}"]`).first(); await el.scrollIntoViewIfNeeded(); await foto('voto-0-antes', el);
      await p.evaluate((s) => { document.querySelector(s).click(); window.__a = document.getAnimations().filter((a) => a.effect.target.matches('.pbar')); window.__a.forEach((a) => a.pause()); }, bt(P2)); console.log('barras animando ao votar:', await p.evaluate(() => window.__a.length));
      for (const ms of [0, 75, 150, 225, 299]) { await p.evaluate((ms) => window.__a.forEach((a) => { a.currentTime = ms; }), ms); await foto('voto-' + String(ms).padStart(3, '0') + 'ms', el); if (await p.evaluate(() => document.querySelector('.poll .espera, .poll .bspin'))) er.push('rodinha'); }
      await p.evaluate(() => window.__a.forEach((a) => a.finish())); await sleep(1700); await foto('voto-fim', el); await p.unroute(/\/vote$/); sql(`DELETE FROM poll_votes WHERE post_id='${P2}' AND user_id='${V.id}'`);
    }
    if (op !== 'antes' || W === 390) {
      await vai('?post=' + P4, '.pvpage'); await p.waitForSelector('.pvpage .poll'); await foto('publicacao'); await vai('', 'nav.nav'); await abre('comm-open', cm); await p.waitForSelector('.overlay .poll'); await sleep(500); await p.evaluate(() => document.querySelector('.overlay .poll').scrollIntoView({ block: 'center' })); await sleep(300); await foto('comunidade');
      await vai('', 'nav.nav'); await abre('view-user', A.id); const q = `.overlay [data-id="${P4}"]`; await p.waitForSelector(q); await sleep(500); await p.evaluate((q) => document.querySelector(q).click(), q); await p.waitForSelector('.overlay .poll'); await sleep(700); await foto('perfil');
      await vai('', 'nav.nav'); await p.locator('.stbar [aria-label^="Status de Autora"]').first().click(); await p.waitForSelector('#stv .stvo'); await sleep(900); await foto('status-antes-de-votar'); await p.evaluate(() => document.querySelector('#stv .stvo').click()); await sleep(700); await foto('status-depois'); sql(`DELETE FROM story_votes WHERE story_id='${ST}' AND user_id='${V.id}'; DELETE FROM story_views WHERE story_id='${ST}'`);
    }
    console.log(op, W, tema, 'erros:', JSON.stringify(er)); await c.close();
  }
  await br.close();
})().catch((e) => { console.error('ERRO', e.stack); process.exit(1); });
