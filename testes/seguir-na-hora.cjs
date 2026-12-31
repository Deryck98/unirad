/* SEGUIR NA HORA e BRILHO DO SELO VERDE (ajuste dos movimentos pequenos):
   1) Seguir no perfil e nos cartões do Início: vira "Seguindo" no toque, com o brilho, sem círculo e sem esperar o servidor. Falhou: volta e
      avisa só "Não deu certo". Toques repetidos enquanto a resposta não volta não desfazem, e a tela segue livre.
   2) O brilho do selo passa no perfil de todo selo verde, pago ou Cortesia (regra de 31/12/2026) e, desde a v372, no Fundador e no oficial. Plus, azul e amarelo: sem brilho.
   Contas inventadas. Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/seguir-na-hora.cjs (CAP=pasta guarda as telas; TEMA=claro|escuro) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(), stamp = Date.now(), REG = 2 + (stamp % 18); let n = 0;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }), pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sh${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  /* tela: anota toda animação feita pelo código (o que mexe, quanto dura) e toda vibração */
  const tela = async (X, { W = 390, tema = 'claro', mov = 'no-preference', ap = 'iPhone 13', ls = {}, me = null } = {}) => {
    const desk = W > 1000, base = desk ? {} : devices[ap], c = await br.newContext({ ...base, viewport: { width: W, height: 844 }, serviceWorkers: 'block', reducedMotion: mov });
    await c.addCookies(await X.c.cookies()); c.setDefaultTimeout(9000);
    await c.addInitScript(([tm, ls]) => {
      try { for (const [k, v] of Object.entries({ 'unirad-tema': tm, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), 'unirad-onb': '1', unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_efeitos_off: '1', ...ls })) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); } catch {}
      window.__an = []; window.__vb = []; const a0 = Element.prototype.animate;
      Element.prototype.animate = function (k, o) { const op = typeof o === 'number' ? { duration: o } : o || {}; window.__an.push({ e: String(this.className.baseVal ?? this.className), p: op.pseudoElement || '', tag: this.tagName.toLowerCase(), pai: this.closest('[data-action]') ? this.closest('[data-action]').dataset.action : '', props: [...new Set([].concat(k).flatMap((x) => Object.keys(x)))].filter((x) => x !== 'offset' && x !== 'easing'), laco: op.iterations === Infinity, ms: op.duration, t: Date.now() }); return a0.call(this, k, o); };
      new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((e) => { if (e.nodeType === 1 && e.matches('.mvsl')) window.__an.push({ e: 'mvsl', p: '', tag: 'div', pai: '', props: ['transform', 'opacity'], laco: false, ms: 700, t: Date.now() }); }))).observe(document, { childList: true, subtree: true }); /* o brilho do selo é CSS: anotado quando aparece */
      try { Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: (x) => { window.__vb.push(x); return true; } }); } catch {}
    }, [tema, ls]);
    const pg = await c.newPage(), err = []; pg.on('pageerror', (e) => err.push(String(e))); pg.on('console', (m) => { if (/Content Security/i.test(m.text())) err.push(m.text()); });
    if (me) await pg.route('**/api/me', async (r) => { if (r.request().method() !== 'GET') return r.continue(); const q = await r.fetch(), d = await q.json(); me(d.user); await r.fulfill({ response: q, json: d }); });
    const cdp = await c.newCDPSession(pg);
    const dedo = async (sel, ms) => { const e = pg.locator(sel).locator('visible=true').first(); await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); await sleep(250); const b = await e.boundingBox(), p = { x: b.x + Math.min(20, b.width / 2), y: b.y + b.height / 2, id: 1 }; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await sleep(ms); return () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    const an = (f = '() => true') => pg.evaluate((f) => window.__an.filter(eval(f)), f).catch(() => []), zera = () => pg.evaluate(() => { window.__an = []; window.__vb = []; });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector(innerWidth > 1000 ? 'main' : 'main.feed .composer, main.feed .fake'), null, { timeout: 20000 });
    return { c, pg, err, dedo, zera, conta: (cls, tag) => pg.evaluate(([cls, tag]) => window.__an.filter((x) => (cls === null || x.e.includes(cls)) && (!tag || x.tag === tag || x.p === tag || x.pai === tag)), [cls, tag]), tudo: () => pg.evaluate(() => window.__an), vib: () => pg.evaluate(() => window.__vb) };
  };
  /* cada parte tem a sua conta; três por vez: mais do que isso deixa o computador lento e atrasa os relógios das telas */
  const fila = [], um = (nome, f) => fila.push(async () => feito(nome, () => conta('Celeste Moringa').then((V) => { sql(`UPDATE users SET verified=1, email_ok_at=1 WHERE id = '${V.me.id}'`); return f(V); })));
  const feito = async (nome, f) => { try { await f(); } catch (e) { check(nome, false, String(e.stack).replace(/\s+/g, ' ').slice(0, 600)); } };
  const leve = (l) => l.length > 0 && l.every((x) => !x.laco && x.ms <= 7000 && x.props.every((p) => p === 'transform' || p === 'opacity'));

  const Z = await conta('Bento Graviola'); sql(`UPDATE users SET verified=1, email_ok_at=1, selo_plano='basico', selo_ate=${stamp + 864e6} WHERE id = '${Z.me.id}'`);
  const P = (await api(Z.pg, 'POST', '/api/posts', { text: 'Passagem de plantão com pão de queijo é outro nível.', cat: 'geral', scope: 'regiao', anon: false })).d.id; await api(Z.pg, 'POST', '/api/stories', { text: 'Bom plantão, gente!', bg: 2, anon: false });
  const like = `.post[data-pid="${P}"] .act[data-action="like"]`, perfil = (T) => T.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.querySelector('.shell').appendChild(b); b.click(); b.remove(); }, Z.me.id);

  const cap = process.env.CAP, foto = (T, nome) => cap && T.pg.screenshot({ path: path.join(cap, nome + '.png') });
  const n1 = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString()).pop().results[0].n;
  const segue = (V, id) => n1(`SELECT COUNT(*) AS n FROM follows WHERE follower_id='${V.me.id}' AND followee_id='${id}'`);
  const abrePerfil = async (T, id) => { await T.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.querySelector('.shell').appendChild(b); b.click(); b.remove(); }, id); await T.pg.waitForSelector('.overlay .uname, .overlay .uhero, .overlay #ufollow'); };
  const bt = (pg, sel) => pg.evaluate((s) => { const b = document.querySelector(s); return b && { tx: b.textContent.trim(), gira: b.classList.contains('espera') || !!b.querySelector('.spin') }; }, sel), aviso = (pg) => pg.evaluate(() => { const t = document.querySelector('#toast.show'); return t ? t.innerText : ''; });
  /* segura a resposta do servidor até soltar(); erro: responde com falha */
  const segura = async (T) => { const x = { n: 0, erro: false, livre: false }; let abre = []; x.solta = () => { abre.forEach((f) => f()); abre = []; }; await T.pg.route('**/api/users/*/follow', async (r) => { x.n++; if (!x.livre) await new Promise((f) => abre.push(f)); if (x.erro) return r.fulfill({ status: 500, json: { error: 'Erro de exemplo.' } }); await r.continue(); }); return x; };

  const temas = (process.env.TEMA || 'claro,escuro').split(',');
  for (const tema of temas) um('perfil ' + tema, async (V) => {
    const T = await tela(V, { tema }), pg = T.pg, S = '.overlay #ufollow', x = await segura(T), t = tema + ': perfil: '; await abrePerfil(T, Z.me.id); await sleep(1900); const seg0 = await pg.evaluate(() => Number(document.querySelector('#ufollowers').textContent));
    const f = await pg.evaluate(async (S) => { const b = document.querySelector(S), ov = document.querySelector('.overlay'); b.click(); const tx = document.querySelector(S).textContent.trim(), n = Number(document.querySelector('#ufollowers').textContent); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const g = document.querySelector('.mvsg'); return { tx, n, g: !!g, velho: g ? g.innerText.trim() : '', mesma: document.querySelector('.overlay') === ov }; }, S);
    check(t + 'vira "Seguindo" no toque, com o brilho e o número de seguidores', f.tx === 'Seguindo' && f.g && !f.velho && f.n === seg0 + 1, JSON.stringify([seg0, f])); check(t + 'a janela não é redesenhada', f.mesma);
    await sleep(1200); let b = await bt(pg, S); check(t + 'com a resposta ainda a caminho: sem círculo', b.tx === 'Seguindo' && !b.gira && x.n === 1, JSON.stringify([b, x.n]));
    await pg.locator(S).tap(); await pg.locator(S).tap(); await sleep(200); b = await bt(pg, S); check(t + 'tocar de novo antes da resposta não desfaz nem manda outra vez', b.tx === 'Seguindo' && x.n === 1, JSON.stringify([b, x.n]));
    await pg.locator('.overlay [data-action="atalho"]').first().tap(); await sleep(500); check(t + 'a tela segue livre enquanto espera', await pg.evaluate(() => /Capacita/.test(document.querySelector('.overlay').innerText))); await pg.goBack(); await sleep(500);
    x.solta(); await sleep(900); check(t + 'o servidor termina igual', segue(V, Z.me.id) === 1 && (await bt(pg, S)).tx === 'Seguindo');
    x.erro = true; x.livre = true; await pg.locator(S).tap(); await pg.waitForSelector('#toast.show').catch(() => {}); b = await bt(pg, S); const a = await aviso(pg); check(t + 'falhou ao deixar de seguir: volta para "Seguindo" e avisa só "Não deu certo"', b.tx === 'Seguindo' && a === 'Não deu certo' && !b.gira, JSON.stringify([b, a])); check(t + 'o número volta junto', await pg.evaluate((n) => Number(document.querySelector('#ufollowers').textContent) === n, seg0 + 1));
    x.erro = false; await sleep(400); await pg.locator(S).tap(); await sleep(900); check(t + 'deixar de seguir funciona', (await bt(pg, S)).tx === 'Seguir' && segue(V, Z.me.id) === 0);
    /* tela antiga: o servidor já seguia; tocar em Seguir termina seguindo */
    sql(`INSERT INTO follows (follower_id, followee_id, created_at, status) VALUES ('${V.me.id}', '${Z.me.id}', 1, 'ok')`); await sleep(300); await pg.locator(S).tap(); await sleep(1200); check(t + 'tela antiga: tocar em Seguir nunca deixa de seguir', (await bt(pg, S)).tx === 'Seguindo' && segue(V, Z.me.id) === 1); check(t + 'sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  for (const tema of temas) um('cartão ' + tema, async (V) => {
    const T = await tela(V, { tema }), pg = T.pg, t = tema + ': cartão do Início: ', x = await segura(T); await pg.waitForSelector('.sgc [data-action="sg-follow"]'); await sleep(700); const id = await pg.evaluate(() => document.querySelector('.sgc [data-action="sg-follow"]').dataset.id), S = `.sgc [data-action="sg-follow"][data-id="${id}"]`; await pg.locator(S).evaluate((e) => e.scrollIntoView({ block: 'center' })); await sleep(300);
    const nc = await pg.locator('.sgc').count(), f = await pg.evaluate(async (S) => { document.querySelector(S).click(); const b = document.querySelector(S), tx = b && b.textContent.trim(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return { tx, g: !!document.querySelector('.mvsg') }; }, S); check(t + 'vira "Seguindo" no toque, com o brilho, e o cartão fica', f.tx === 'Seguindo' && f.g && await pg.locator('.sgc').count() === nc, JSON.stringify(f));
    await sleep(900); let b = await bt(pg, S); await foto(T, 'cartao-' + tema); check(t + 'sem círculo', b && b.tx === 'Seguindo' && !b.gira, JSON.stringify(b)); await pg.locator(S).tap(); await sleep(200); check(t + 'tocar de novo antes da resposta não desfaz', (await bt(pg, S)).tx === 'Seguindo' && x.n === 1);
    x.erro = true; x.solta(); await pg.waitForSelector('#toast.show').catch(() => {}); b = await bt(pg, S); const a = await aviso(pg); check(t + 'falhou: volta para "Seguir" e avisa só "Não deu certo"', b.tx === 'Seguir' && a === 'Não deu certo', JSON.stringify([b, a])); x.erro = false; x.livre = true; await sleep(500); await pg.locator(S).tap(); await sleep(900); check(t + 'com a internet de volta, segue', (await bt(pg, S)).tx === 'Seguindo' && segue(V, id) === 1);
    await abrePerfil(T, id); await pg.waitForSelector('.overlay #ufollow'); check(t + 'o perfil abre como "Seguindo"', (await bt(pg, '.overlay #ufollow')).tx === 'Seguindo'); await pg.locator('.overlay #ufollow').tap(); await sleep(900); check(t + 'deixar de seguir no perfil muda o cartão também', (await bt(pg, S)).tx === 'Seguir'); check(t + 'sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  um('privado e UniRad', async (V) => {
    const R = await conta('Pitanga Serena'); sql(`UPDATE users SET verified=1, email_ok_at=1, is_private=1 WHERE id = '${R.me.id}'`); sql(`DELETE FROM follows WHERE follower_id='${V.me.id}' AND followee_id='unirad'`);
    const T = await tela(V), pg = T.pg, x = await segura(T); await pg.waitForSelector('.ofcsg'); await sleep(700); const o = await pg.evaluate(() => { const b = document.querySelector('.ofcsg [data-action="ofc-follow"]'); b.click(); return document.querySelector('.ofcsg [data-action="ofc-follow"]') && document.querySelector('.ofcsg [data-action="ofc-follow"]').textContent.trim(); }); check('cartão do UniRad: vira "Seguindo" no toque', o === 'Seguindo', o); x.livre = true; x.solta(); await sleep(1900); check('cartão do UniRad: depois sai, e o servidor segue', !(await pg.$('.ofcsg')) && segue(V, 'unirad') === 1);
    await abrePerfil(T, R.me.id); await pg.waitForSelector('.overlay #ufollow'); const p = await pg.evaluate(() => { document.querySelector('#ufollow').click(); return document.querySelector('#ufollow').textContent.trim(); }); await sleep(900); check('perfil privado: vira "Pedido enviado" no toque e fica', p === 'Pedido enviado' && (await bt(pg, '.overlay #ufollow')).tx === 'Pedido enviado' && n1(`SELECT COUNT(*) AS n FROM follows WHERE follower_id='${V.me.id}' AND followee_id='${R.me.id}' AND status='pending'`) === 1, p); check('privado: sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  /* selo: [nome, o que gravar, desenho do selo, brilha?] */
  const D = stamp + 864e6, SELOS = [['assinante Básico', `verified=1, selo_plano='basico', selo_ate=${D}`, '.ochk', true], ['Básico vencido', `verified=1, selo_plano='basico', selo_ate=${stamp - 1000}`, '.vchk', false], ['Cortesia', 'verified=1, cortesia=2', '.ochk', true], ['Plus', `verified=1, selo_plano='plus', selo_ate=${D}`, '.ochk', false], ['azul (CRTR conferido)', 'verified=1', '.vchk', false], ['amarelo (estudante)', "verified=0, role='Estudante de Radiologia'", '.schk', false], ['sem selo', 'verified=0', '', false]];
  um('selos', async (V) => {
    const L = []; for (const s of SELOS) { const X = await conta('Amora Silvestre'); sql(`UPDATE users SET email_ok_at=1, ${s[1]} WHERE id = '${X.me.id}'`); L.push([...s, X]); }
    for (const tema of temas) { const T = await tela(V, { tema }); for (const [nome, , des, sim, X] of L) { await T.zera(); await abrePerfil(T, X.me.id); await sleep(1400); const r = await T.pg.evaluate((d) => ({ selo: d ? !!document.querySelector('.overlay .uname ' + d) : !document.querySelector('.overlay .uname :is(.vchk,.ochk,.schk)'), br: window.__an.filter((x) => x.ms === 700).length }), des); check(`${tema}: selo ${nome}: ${sim ? 'com' : 'sem'} brilho`, r.selo && (r.br > 0) === sim, JSON.stringify(r)); if (/assinante|azul/.test(nome)) { await sleep(1000); await foto(T, `selo-${sim ? 'assinante' : 'comum'}-${tema}`); } await T.pg.goBack(); await sleep(500); } check(tema + ': selos: sem erro na tela', !T.err.length, T.err.join()); await T.c.close(); }
    const O = await tela(V); await O.zera(); await abrePerfil(O, 'unirad'); await sleep(1500); check('selo oficial do UniRad: também brilha (v372)', (await O.tudo()).some((x) => x.ms === 700)); await O.c.close();
    const [, , , , A] = L[0], M = await tela(A); await M.zera(); await M.pg.locator('.nav [data-t="perfil"]').first().tap(); await sleep(1500); check('meu perfil, assinante: com brilho', (await M.tudo()).some((x) => x.ms === 700)); await M.c.close();
    const q = await tela(V, { mov: 'reduce' }); await q.zera(); await abrePerfil(q, A.me.id); await sleep(1200); check('reduzir movimento: assinante sem animação', !(await q.tudo()).length); await q.c.close();
  });
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) await fila.shift()(); }));
  await br.close(); console.log(`\n${ok} OK, ${fail} FALHA`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.stack); process.exit(1); });
