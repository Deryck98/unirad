/* BRILHO DO SELO VERDE (decisão do fundador, 31/12/2026): um brilho curto passa a cada 4 segundos em toda conta que mostra o selo verde
   (plano Básico ou Cortesia, paga ou não), em todo lugar: feed, comentários, quem deu raio, busca, seguidores, conversas, status e perfil.
   Desde a v372 também no selo Fundador e no da conta oficial (UniRad). Sem brilho: azul, amarelo e Plus. Anônimo: nenhum selo. "Reduzir movimento": nada anima. Computador: igual ao celular (v383).
   Contas e textos inventados. Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/brilho-selo-verde.cjs (CAP=pasta guarda as telas; TEMA=claro|escuro) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();

(async () => {
  const br = await chromium.launch(), stamp = Date.now(), R = 2 + (Math.floor(stamp / 1000) % 18), sil = ['ta', 'ma', 'ju', 'pi', 'ca', 'ru', 'ba', 'gua', 'mi', 'ri', 'co', 'pa', 'je', 'qui', 'no', 'sa'];
  const sob = [0, 4, 8, 12].map((k) => sil[(Math.floor(stamp / 97) >> k) & 15]).join('').replace(/^./, (x) => x.toUpperCase()); /* sobrenome inventado, para achar só estas contas na busca */
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0; const conta = async (nome, set) => {
    const c = await br.newContext({ serviceWorkers: 'block' }), pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) { try { sql('DELETE FROM pw_log'); } catch {} if ((await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${sob}`, email: `bs${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: R, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user; sql(`UPDATE users SET email_ok_at=1, ${set} WHERE id='${me.id}'`); return { c, pg, id: me.id, nome: me.name };
  };
  const ate = stamp + 864e6, EU = await conta('Celeste', 'verified=1'), BA = await conta('Bento', `verified=1, selo_plano='basico', selo_ate=${ate}`), CO = await conta('Caju', 'verified=1, cortesia=2'), PL = await conta('Jambo', `verified=1, selo_plano='plus', selo_ate=${ate}`), AZ = await conta('Iara', 'verified=1'), AM = await conta('Noel', "role='Estudante de Radiologia'"), T5 = [AM, AZ, PL, CO, BA];
  const post = async (P, text, anon = false) => (await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon, text })).d.id;
  const meu = await post(EU, 'Quem aí está de plantão hoje?'), anon = await post(CO, 'Aqui ninguém sabe quem escreveu.', true), P = {};
  for (const X of T5) P[X.id] = await post(X, X === CO ? 'Passagem de plantão com pão de queijo é outro nível.' : X === BA ? 'Bom descanso para quem folga!' : 'Bom plantão, gente!');
  for (const X of T5) { await api(X.pg, 'POST', `/api/posts/${meu}/comments`, { text: 'Eu!', anon: false }); await api(X.pg, 'POST', `/api/posts/${meu}/like`); await api(X.pg, 'POST', `/api/users/${EU.id}/follow`); await api(EU.pg, 'POST', `/api/users/${X.id}/follow`); await api(X.pg, 'POST', '/api/stories', { text: 'Bom plantão!', bg: 2 }); }
  await api(CO.pg, 'POST', `/api/posts/${meu}/comments`, { text: 'Comentário sem nome', anon: true });
  sql('DELETE FROM pw_log'); for (const X of T5) { const ch = await api(X.pg, 'POST', '/api/chats', { userId: EU.id }); await api(X.pg, 'POST', `/api/chats/${ch.d.id}/messages`, { text: 'Oi! Tudo certo?' }); }

  /* tela: anota cada brilho (de que selo). rapido: o intervalo de 4 s vira 1,6 s, para não esperar em cada lugar */
  const tela = async (X, { tema = 'claro', mov = 'no-preference', desk = false, rapido = true, troca = null } = {}) => {
    const c = await br.newContext({ ...(desk ? { viewport: { width: 1280, height: 844 } } : { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }), serviceWorkers: 'block', reducedMotion: mov }); await c.addCookies(await X.c.cookies()); c.setDefaultTimeout(9000);
    await c.addInitScript(([tm, rapido]) => {
      try { for (const [k, v] of Object.entries({ 'unirad-tema': tm, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), 'unirad-onb': '1', unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_efeitos_off: '1', unirad_retro2026_x: '1' })) localStorage.setItem(k, v); } catch {}
      if (rapido) { const s0 = window.setTimeout; window.setTimeout = (f, ms, ...a) => s0(f, ms === 4000 ? 1600 : ms, ...a); }
      window.__br = []; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((e) => { if (e.nodeType === 1 && e.matches('.mvsl')) { const o = e.closest('.ochk'), a = e.closest('article.post'); window.__br.push({ t: Date.now(), l: o ? o.getAttribute('aria-label') : '?', pid: a ? a.dataset.pid : '', jan: !!e.closest('.overlay,#stv') }); } }))).observe(document, { childList: true, subtree: true });
    }, [tema, rapido]);
    const pg = await c.newPage(), err = []; pg.on('pageerror', (e) => err.push(String(e.stack || e).slice(0, 400))); pg.on('console', (m) => { if (/Content Security/i.test(m.text())) err.push(m.text()); });
    if (troca) await pg.route('**/api/**', async (r) => { const q = await r.fetch(); if (!/json/.test(q.headers()['content-type'] || '')) return r.fulfill({ response: q }); await r.fulfill({ response: q, body: (await q.text()).replaceAll(troca[0], troca[1]) }); });
    const abre = async () => { await pg.goto(B + '/'); await pg.waitForFunction((d) => !document.querySelector('.splash') && document.querySelector(d ? 'main' : 'main article.post'), desk, { timeout: 20000 }); await sleep(600); };
    const aperta = (d) => pg.evaluate((d) => { const b = document.createElement('button'); Object.assign(b.dataset, d); document.querySelector('.shell').appendChild(b); b.click(); b.remove(); }, d);
    const brilhos = async (ms) => { await pg.evaluate(() => { window.__br = []; }); await sleep(ms); return pg.evaluate(() => window.__br); };
    return { c, pg, err, abre, aperta, brilhos };
  };
  const nomes = (l) => [...new Set(l.map((x) => x.l.split(' · ')[0]).filter((x) => x !== 'Conta oficial do UniRad'))].sort().join(' + '), DOIS = 'Cortesia UniRad + Plano Básico UniRad', um = async (nome, f) => { try { await f(); } catch (e) { check(nome + ': chegou ao fim', false, String(e.stack).replace(/\s+/g, ' ').slice(0, 400)); } };
  const temas = (process.env.TEMA || 'claro,escuro').split(',');
  /* foto no meio do brilho: para as animações do selo no instante pedido */
  const foto = async (T, nome, sel) => {
    if (!CAP) return; fs.mkdirSync(CAP, { recursive: true }); if (!sel) return T.pg.screenshot({ path: path.join(CAP, nome + '.png') });
    for (const ms of [340, 600]) { await T.pg.waitForFunction(() => !document.querySelector('.mvsl')); await T.pg.waitForFunction(([sel, ms]) => { const e = document.querySelector(sel); if (!e || !e.querySelector('.mvsl')) return false; document.querySelectorAll('.ochk').forEach((o) => o.getAnimations({ subtree: true }).forEach((a) => { a.pause(); a.currentTime = ms; })); return true; }, [sel, ms], { polling: 30 }); await T.pg.screenshot({ path: path.join(CAP, `${nome}-${ms}.png`) }); await sleep(1300); }
  };
  const lugares = (tema) => [
    um(tema + ' feed', async () => {
      const T = await tela(EU, { tema }), t = tema + ': '; await T.abre(); const vis = async (id) => { await T.pg.locator(`article.post[data-pid="${id}"]`).first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await sleep(300); };
      for (const [X, sim, q] of [[BA, true, 'Básico'], [CO, true, 'Cortesia'], [PL, false, 'Plus'], [AZ, false, 'azul'], [AM, false, 'amarelo']]) { await vis(P[X.id]); const l = (await T.brilhos(3900)).filter((x) => x.pid === P[X.id]), tem = await T.pg.locator(`article.post[data-pid="${P[X.id]}"] .phead :is(.ochk,.vchk,.schk)`).count(); check(`${t}publicação, selo ${q}: ${sim ? 'brilha de tempos em tempos' : 'sem brilho'}`, tem === 1 && (sim ? new Set(l.map((x) => Math.round(x.t / 400))).size >= 2 : !l.length), JSON.stringify([tem, l])); await foto(T, `publicacao-${q}-${tema}`, sim ? `article.post[data-pid="${P[X.id]}"] .phead .ochk` : ''); }
      await vis(anon); const a = (await T.brilhos(2000)).filter((x) => x.pid === anon); check(t + 'publicação anônima de quem tem o verde: nem selo nem brilho', !a.length && await T.pg.locator(`article.post[data-pid="${anon}"] :is(.ochk,.vchk,.schk)`).count() === 0);
      check(t + 'depois de passar, nada sobra na página e sem código dentro do HTML', await T.pg.evaluate(async () => { for (let i = 0; i < 60; i++) { if (!document.querySelector('.mvsl')) return ![...document.querySelectorAll('.ochk *')].some((e) => [...e.attributes].some((x) => /^on/.test(x.name))); await new Promise((r) => setTimeout(r, 50)); } return false; })); check(t + 'feed: sem erro', !T.err.length, T.err.join()); await T.c.close();
    }),
    um(tema + ' janelas', async () => {
      const T = await tela(EU, { tema }), t = tema + ': ', so = async (onde, extra = () => true) => { const l = await T.brilhos(3000); check(`${t}${onde}: só o verde (Básico e Cortesia) brilha`, nomes(l) === DOIS && l.every(extra), JSON.stringify(l)); };
      await T.abre(); await T.pg.locator(`article.post[data-pid="${meu}"] [data-action="open-comments"]`).first().tap(); await T.pg.waitForSelector('.cmt .ochk'); await sleep(500); await so('comentários', (x) => x.jan); check(t + 'comentário anônimo: nenhum selo', await T.pg.evaluate(() => { const r = [...document.querySelectorAll('.cmt')].find((e) => e.textContent.includes('Comentário sem nome')); return !!r && !r.querySelector('.ochk,.vchk,.schk'); }));
      await T.abre(); await T.aperta({ action: 'likers', id: meu }); await T.pg.waitForSelector('.frow .ochk'); await so('quem deu raio');
      await T.abre(); await T.aperta({ action: 'u-list', id: EU.id, t: 'followers' }); await T.pg.waitForSelector('.frow .ochk'); await so('seguidores');
      await T.abre(); await T.aperta({ action: 'open-search' }); await T.pg.fill('#srq', sob); await T.pg.waitForSelector('.srp .ochk, #srres .ochk'); await so('busca'); check(t + 'janelas: sem erro', !T.err.length, T.err.join()); await T.c.close();
    }),
    um(tema + ' conversa e status', async () => {
      const T = await tela(EU, { tema }), t = tema + ': '; await T.abre(); await T.aperta({ action: 'open-inbox' }); await T.pg.waitForSelector('.chrow .ochk'); let l = await T.brilhos(2700); check(t + 'lista de conversas: só o verde brilha', nomes(l) === DOIS, JSON.stringify(l));
      await T.pg.locator('.chrow', { hasText: CO.nome }).first().locator('small').first().tap({ position: { x: 20, y: 8 } }); /* no texto: no meio da linha o toque pode cair no selo, que abre a explicação dele */ await T.pg.waitForSelector('.chwt .ochk'); l = await T.brilhos(2700); check(t + 'conversa aberta: brilha', nomes(l) === 'Cortesia UniRad', JSON.stringify(l));
      await T.abre(); await T.pg.locator(`[data-action="st-open"][aria-label="Status de ${BA.nome}"]`).first().tap(); await T.pg.waitForSelector('#stv .ochk'); l = await T.brilhos(2700); check(t + 'status: brilha', l.length > 0 && l.every((x) => x.jan), JSON.stringify(l)); check(t + 'conversa e status: sem erro', !T.err.length, T.err.join()); await T.c.close();
    }),
    um(tema + ' perfil', async () => {
      const T = await tela(EU, { tema }), t = tema + ': '; await T.abre();
      for (const [X, sim, q] of [[CO, true, 'Cortesia'], [BA, true, 'Básico'], [PL, false, 'Plus'], [AZ, false, 'azul'], [AM, false, 'amarelo'], [{ id: 'unirad' }, true, 'oficial']]) { await T.aperta({ action: 'view-user', id: X.id }); await T.pg.waitForSelector('.overlay :is(.ochk,.vchk,.schk)'); const l = (await T.brilhos(3400)).filter((x) => x.jan); check(`${t}perfil, selo ${q}: ${sim ? 'brilha ao abrir e de novo depois' : 'sem brilho'}`, sim ? l.length >= 2 : !l.length, JSON.stringify(l)); await foto(T, `perfil-${q}-${tema}`, sim ? (q === 'oficial' ? '.overlay .pname .ochk' : '.overlay .uname .ochk') : ''); await T.pg.goBack(); await sleep(500); }
      check(t + 'perfil: sem erro', !T.err.length, T.err.join()); await T.c.close(); const M = await tela(CO, { tema }); await M.abre(); await M.pg.locator('nav [data-t="perfil"]').first().tap(); await M.pg.waitForSelector('.phero .pname .ochk'); const l = await M.brilhos(2700); check(t + 'meu perfil, com Cortesia: brilha', nomes(l) === 'Cortesia UniRad', JSON.stringify(l)); await M.c.close();
    })];
  const fundador = (tema) => um('Fundador ' + tema, async () => { const T = await tela(EU, { tema, troca: ['cortesia:T', 'fundador:T'] }); await T.abre(); await T.aperta({ action: 'view-user', id: CO.id }); await T.pg.waitForSelector('.overlay .uname .ochk[aria-label^="Fundador"]'); check(tema + ': Fundador: brilha ao abrir o perfil e de novo depois', (await T.brilhos(5200)).filter((x) => x.jan && /^Fundador/.test(x.l)).length >= 2); await foto(T, `perfil-Fundador-${tema}`, '.overlay .uname .ochk'); await T.c.close(); });
  for (const tema of temas) await Promise.all([...lugares(tema), fundador(tema)]);
  if (temas.includes('claro')) await Promise.all([
    um('intervalo', async () => { const T = await tela(EU, { rapido: false }); await T.abre(); await T.aperta({ action: 'view-user', id: CO.id });
      const como = T.pg.waitForFunction(() => { const o = [...document.querySelectorAll('.overlay .ochk')].filter((e) => e.querySelector('.mvsl')); if (!o.length) return null; const a = o.flatMap((e) => e.getAnimations({ subtree: true })); return { selos: o.length, n: a.length, css: a.every((x) => x instanceof CSSAnimation), fim: a.every((x) => x.effect.getTiming().iterations === 1 && x.effect.getComputedTiming().endTime <= 1000), props: [...new Set(a.flatMap((x) => x.effect.getKeyframes().flatMap((k) => Object.keys(k))))].filter((k) => !/^(offset|easing|composite|computedOffset)$/.test(k)).sort().join() }; }, null, { polling: 30 }).then((h) => h.jsonValue());
      const br0 = (await T.brilhos(10500)).filter((x) => x.jan), l = br0.filter((x, i, a) => !i || x.t - a[i - 1].t > 300), v = l.slice(1).map((x, i) => x.t - l[i].t), c = await como;
      check('passa ao abrir o perfil e volta a cada 4 segundos', l.length === 3 && v.every((x) => x > 3700 && x < 4700), JSON.stringify(v)); check('todos os selos da tela brilham juntos', c.selos > 1 && br0.filter((x) => x.t - br0[0].t < 100).length === c.selos, JSON.stringify(c));
      check('leve: só CSS, só transform e opacity, uma vez por selo e acaba em 1 segundo', c.n === c.selos * 3 && c.css && c.fim && c.props === 'opacity,transform', JSON.stringify(c));
      await T.pg.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); check('em segundo plano: para', !(await T.brilhos(5000)).length);
      await T.pg.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); check('de volta ao app: continua', (await T.brilhos(4800)).length > 0); await T.c.close(); }),
    um('reduzir movimento', async () => { const T = await tela(EU, { mov: 'reduce' }); await T.abre(); await T.aperta({ action: 'view-user', id: CO.id }); await T.pg.waitForSelector('.overlay .uname .ochk'); check('reduzir movimento: selo normal, sem animação', !(await T.brilhos(3000)).length && await T.pg.evaluate(() => !document.querySelector('.overlay .uname .ochk').getAnimations({ subtree: true }).length)); await T.c.close(); }),
    um('oficial no feed', async () => { const T = await tela(EU, { troca: ['"official":false', '"official":true'] }); await T.abre(); await T.pg.waitForSelector('main article.post .ochk[data-action="ofc-info"]'); const l = await T.brilhos(4600); check('oficial: brilha nas publicações', l.some((x) => x.l === 'Conta oficial do UniRad'), JSON.stringify(l)); await T.c.close(); }),
    um('computador', async () => { const T = await tela(EU, { desk: true }); await T.abre(); await T.pg.waitForSelector('main .ochk'); check('computador: o selo também brilha (v383)', (await T.brilhos(4800)).length > 0); await T.c.close(); })]);
  await br.close(); console.log(`\n${ok} OK, ${fail} FALHA`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.stack); process.exit(1); });
