/* MOVIMENTOS PEQUENOS (só no celular, sem banco novo):
   1) segurar o ⚡ solta mini raios junto com as reações; 2) seguir: brilho no botão; 3) o sino balança e o número pula quando aumenta;
   4) um brilho passa no selo ao abrir o perfil de quem tem o selo verde; 5) confete nas conquistas (25 raios), uma vez; 6) o anel gira enquanto há status novo;
   7) vibração curta no Android, com chave em Configurações.
   Só transform e opacity, nada em laço, "reduzir movimento" sem nada, computador só com o brilho do selo (v383), e o ⚡, o voto e o seguir valem na hora.
   Contas inventadas. Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/movimentos-pequenos.cjs */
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
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `mv${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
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
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector(innerWidth > 1000 ? 'main' : 'main.feed .vtabs'), null, { timeout: 20000 });
    return { c, pg, err, dedo, zera, conta: (cls, tag) => pg.evaluate(([cls, tag]) => window.__an.filter((x) => (cls === null || x.e.includes(cls)) && (!tag || x.tag === tag || x.p === tag || x.pai === tag)), [cls, tag]), tudo: () => pg.evaluate(() => window.__an), vib: () => pg.evaluate(() => window.__vb) };
  };
  /* cada parte tem a sua conta; três por vez: mais do que isso deixa o computador lento e atrasa os relógios das telas */
  const fila = [], um = (nome, f) => fila.push(async () => feito(nome, () => conta('Celeste Moringa').then((V) => { sql(`UPDATE users SET verified=1, email_ok_at=1 WHERE id = '${V.me.id}'`); return f(V); })));
  const feito = async (nome, f) => { try { await f(); } catch (e) { check(nome, false, String(e.stack).replace(/\s+/g, ' ').slice(0, 600)); } };
  const leve = (l) => l.length > 0 && l.every((x) => !x.laco && x.ms <= 7000 && x.props.every((p) => p === 'transform' || p === 'opacity'));

  const Z = await conta('Bento Graviola'); sql(`UPDATE users SET verified=1, email_ok_at=1, selo_plano='basico', selo_ate=${stamp + 864e6} WHERE id = '${Z.me.id}'`);
  const P = (await api(Z.pg, 'POST', '/api/posts', { text: 'Passagem de plantão com pão de queijo é outro nível.', cat: 'geral', scope: 'regiao', anon: false })).d.id; await api(Z.pg, 'POST', '/api/stories', { text: 'Bom plantão, gente!', bg: 2, anon: false });
  const like = `.post[data-pid="${P}"] .act[data-action="like"]`, perfil = (T) => T.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.querySelector('.shell').appendChild(b); b.click(); b.remove(); }, Z.me.id);

  um('1) segurar', async (V) => {
    const T = await tela(V); await T.pg.evaluate(() => { window.__mx = 0; new MutationObserver(() => { window.__mx = Math.max(window.__mx, document.querySelectorAll('.mvfs i').length); }).observe(document.body, { childList: true, subtree: true }); }); const solta = await T.dedo(like, 900);
    const a = await T.pg.evaluate(() => ({ rx: !!document.querySelector('#rxpick'), n: document.querySelectorAll('.mvfs i').length, pe: document.querySelector('.mvfs') && getComputedStyle(document.querySelector('.mvfs')).pointerEvents }));
    check('1) segurar o ⚡: as reações abrem e os mini raios sobem junto', a.rx && a.n >= 2 && a.pe === 'none', JSON.stringify(a)); await sleep(1800);
    check('1) nunca mais de 14 raios ao mesmo tempo', await T.pg.evaluate(() => window.__mx > 6 && window.__mx <= 14)); await solta(); await sleep(2600);
    check('1) soltou: param, e nada fica na página', await T.pg.evaluate(() => !document.querySelector('.mvfs') && !!document.querySelector('#rxpick'))); const l = (await T.tudo()).filter((x) => x.tag === 'i'); check('1) só transform e opacity, sem laço', leve(l));
    await T.zera(); await T.pg.locator('#rxpick [data-r="haha"]').tap(); await sleep(700); check('1) escolher a reação continua valendo na hora', await T.pg.evaluate((s) => document.querySelector(s).classList.contains('liked'), like)); check('1) sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  um('⚡ na hora', async (V) => {
    const T = await tela(V); let abre; await T.pg.route('**/api/posts/*/like', async (r) => { await new Promise((x) => { abre = x; }); await r.fulfill({ status: 500, json: { error: 'x' } }); });
    const era = await T.pg.evaluate((s) => document.querySelector(s).classList.contains('liked'), like); const t = await T.pg.evaluate((s) => { const b = document.querySelector(s); b.click(); return [b.classList.contains('liked'), !!b.querySelector('.spin,.bsp')]; }, like);
    check('⚡ muda no mesmo instante, sem círculo girando, com a resposta ainda a caminho', t[0] !== era && !t[1], JSON.stringify([era, t])); await sleep(300); abre && abre(); await sleep(700);
    const d = await T.pg.evaluate((s) => [document.querySelector(s).classList.contains('liked'), document.querySelector('#toast') ? document.querySelector('#toast').innerText : ''], like); check('⚡ falhou: volta e avisa "Não deu certo"', d[0] === era && /Não deu certo/.test(d[1]), JSON.stringify(d)); await T.c.close();
  });
  um('2) e 4) perfil', async (V) => {
    const T = await tela(V); await T.zera(); await perfil(T); await T.pg.waitForFunction(() => document.querySelector('.overlay .uname .mvsl'), null, { polling: 30 }).catch(() => {}); const t0 = Date.now();
    check('4) selo: o brilho passa ao abrir o perfil', await T.pg.evaluate(() => { const a = document.querySelector('.overlay .uname .mvsl'), b = document.querySelector('.overlay .uname .ochk svg'); if (!a || !b) return false; const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return Math.abs(x.left + x.width / 2 - y.left - y.width / 2) < 4 && Math.abs(x.top + x.height / 2 - y.top - y.height / 2) < 4; })); check('4) só transform e opacity', leve(await T.tudo())); await sleep(1200);
    check('4) some sozinho', !(await T.pg.$('.mvsl'))); await T.zera(); await T.pg.evaluate(() => render()).catch(() => {}); await sleep(900); check('4) redesenhar o perfil não repete o brilho', !(await T.tudo()).some((x) => x.ms === 700 && x.t - t0 < 3700)); /* o próximo é o de 4 em 4 segundos */
    await T.pg.route('**/follow*', async (r) => { await sleep(500); await r.continue(); }); await T.zera();
    const f = await T.pg.evaluate(async () => { document.querySelector('#ufollow').click(); const tx = document.querySelector('#ufollow').textContent.trim(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const g = document.querySelector('.mvsg'); return { tx, g: g && g.innerText.trim(), rd: g && parseFloat(getComputedStyle(g).borderTopLeftRadius), pe: g && getComputedStyle(g).pointerEvents }; });
    check('2) seguir: vale no mesmo instante', f.tx === 'Seguindo', f.tx); check('2) o brilho passa por cima, no formato do botão e sem segurar toque', f.g === '' && f.rd > 4 && f.pe === 'none', JSON.stringify(f)); check('2) só transform e opacity', leve(await T.tudo())); check('7) iPhone: não vibra', !(await T.vib()).length); await sleep(1300);
    check('2) some sozinho e continua "Seguindo"', await T.pg.evaluate(() => !document.querySelector('.mvsg') && document.querySelector('#ufollow').textContent.trim() === 'Seguindo')); await T.zera(); await T.pg.evaluate(() => document.querySelector('#ufollow').click()); await sleep(200); check('2) deixar de seguir não brilha', !(await T.pg.$('.mvsg'))); await sleep(900); check('2) e 4) sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  um('3) sino', async (V) => {
    let nn = 0; const T = await tela(V, { me: (u) => { u.unread = 0; } }); await sleep(600); const som = async (v) => { nn = v; await T.zera(); await T.pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(700); return (await T.tudo()).filter((x) => x.pai === 'open-notifs'); };
    await T.pg.route((u) => u.pathname === '/api/notifications' && u.searchParams.has('count'), (r) => r.fulfill({ json: { unread: nn } }));
    let l = await som(2); check('3) chegou aviso: o sino balança e o número pula', l.some((x) => x.tag === 'svg') && l.some((x) => x.e.includes('bbadge')) && await T.pg.evaluate(() => document.querySelector('#bbadge').textContent === '2'), JSON.stringify(l)); check('3) só transform e opacity', leve(l));
    check('3) mesmo número: parado', !(await som(2)).length); check('3) diminuiu: parado', !(await som(1)).length); check('3) aumentou de novo: balança', (await som(3)).length === 2); check('3) sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  um('5) conquista', async (V) => {
    let q = 1; const me = (u) => { u.badges = [{ id: 'primeiro', name: 'Primeira publicação', desc: 'x' }, ...(q ? [{ id: 'raios', name: '25 raios', desc: 'Publicações que ajudam' }] : [])]; }; q = 0;
    const T = await tela(V, { me }); await sleep(1800); check('5) conquista que a pessoa já tinha: sem festa', !(await T.pg.$('.festa'))); q = 1; await T.pg.reload(); await T.pg.waitForSelector('.festa', { timeout: 12000 }); await sleep(300);
    const f = await T.pg.evaluate(() => ({ t: document.querySelector('.festa').innerText, c: document.querySelectorAll('.festac i').length, on: /\son\w+=/i.test(document.querySelector('.festa').outerHTML) })); check('5) chegou aos 25 raios: faixa com confete', /25 raios!/.test(f.t) && f.c > 20 && !f.on, JSON.stringify(f));
    await T.pg.locator('.festa').tap(); await sleep(600); check('5) tocar na faixa abre as conquistas', await T.pg.evaluate(() => /Minhas conquistas/.test((document.querySelector('.overlay') || {}).innerText || '') && !document.querySelector('.festa'))); await T.pg.reload(); await T.pg.waitForSelector('main.feed .post'); await sleep(2600); check('5) só uma vez', !(await T.pg.$('.festa'))); check('5) sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  um('6) anel', async (V) => {
    const T = await tela(V); await T.pg.waitForSelector('.stbar .stav.ring:not(.seen)'); await T.pg.waitForFunction(() => window.__an.some((x) => x.p === '::before')).catch(() => {}); let l = await T.conta('stav', '::before'); check('6) status novo: o anel dá uma volta', l.length >= 1 && leve(l), JSON.stringify(l)); const n0 = l.length; await sleep(6300); l = await T.conta('stav', '::before'); check('6) descansa e gira de novo, sem laço sem fim', l.length > n0 && l.length <= n0 * 3 && l[l.length - 1].t - l[0].t >= 4500);
    await T.pg.locator('.stbar .stav.ring:not(.seen)').first().tap(); await T.pg.waitForSelector('#stv'); await T.zera(); await sleep(5600); check('6) com o status aberto, nada gira atrás', !(await T.conta('stav', '::before')).length); check('6) sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  um('7) vibração', async (V) => {
    const T = await tela(V, { ap: 'Pixel 5' }); await sleep(2000); await T.zera(); const era = await T.pg.evaluate((s) => document.querySelector(s).classList.contains('liked'), like); if (era) { await T.pg.locator(like).tap({ position: { x: 14, y: 20 } }); await sleep(700); } check('7) tirar o ⚡ não vibra', !(await T.vib()).length); await T.pg.locator(like).tap({ position: { x: 14, y: 20 } }); await sleep(500); check('7) Android: dar ⚡ vibra uma vez, bem curto', (await T.vib()).join() === '10', JSON.stringify(await T.vib()));
    await perfil(T); await T.pg.waitForSelector('.overlay #ufollow'); await sleep(500); await T.zera(); await T.pg.locator('#ufollow').tap(); await sleep(700); check('7) Android: seguir vibra', (await T.vib()).join() === '10'); await T.pg.locator('#ufollow').tap(); await sleep(600);
    await T.pg.reload(); await T.pg.waitForSelector('main.feed .post'); await T.pg.locator('.nav [data-t="perfil"]').first().tap(); await T.pg.locator('.pmenu').tap(); const ch = T.pg.locator('[data-action="toggle-vibra"]'); await ch.waitFor(); check('7) Configurações: a chave vem ligada', await ch.isChecked()); await ch.tap(); await sleep(400); check('7) desligar fica guardado', await T.pg.evaluate(() => localStorage.getItem('unirad_vibra_off') === '1' && !document.querySelector('[data-action="toggle-vibra"]').checked));
    await T.pg.reload(); await T.pg.waitForSelector(like); await T.zera(); await T.pg.locator(like).tap({ position: { x: 14, y: 20 } }); await sleep(500); await T.pg.locator(like).tap({ position: { x: 14, y: 20 } }); await sleep(500); check('7) desligada: não vibra', !(await T.vib()).length); check('7) sem erro na tela', !T.err.length, T.err.join()); await T.c.close();
  });
  for (const [nome, o] of [['reduzir movimento', { mov: 'reduce' }], ['computador', { W: 1280 }]]) um(nome, async (V) => {
    const T = await tela(V, { ...o, me: (u) => { u.unread = 3; } }); await sleep(1800); if (!o.W) { const s = await T.dedo(like, 700); check(nome + ': segurar abre as reações, sem mini raios', !!(await T.pg.$('#rxpick')) && !(await T.pg.$('.mvfs'))); await s(); await T.pg.mouse.click(200, 5); await sleep(700); }
    await perfil(T); await T.pg.waitForSelector('.overlay #ufollow'); await sleep(900); const tx = await T.pg.evaluate(() => { const b = document.querySelector('#ufollow'); b.click(); return document.querySelector('#ufollow').textContent.trim(); }); await sleep(120); const l = (await T.tudo()).filter((x) => !(o.W && x.e === 'mvsl') && (/mv|bbadge|stav/.test(x.e) || x.pai === 'open-notifs' || x.p)); /* v383: no computador, só o brilho do selo */ check(nome + ': nenhum movimento novo, só o estado final', !l.length && !(await T.pg.$(o.W ? '.mvsg,.mvfs' : '.mvsg,.mvsl,.mvfs')) && tx === 'Seguindo', JSON.stringify([tx, l])); await T.pg.evaluate(() => document.querySelector('#ufollow').click()); await sleep(500); await T.c.close();
  });
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) await fila.shift()(); }));
  await br.close(); console.log(`\n${ok} OK, ${fail} FALHA`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.stack); process.exit(1); });
