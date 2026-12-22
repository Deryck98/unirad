/* Número vermelho de Atrasos (barra de baixo do celular, pedido de 22/12/2026).
   Antes: o número era o mesmo dos Avisos (⚡) e não sumia ao abrir Atrasos. Agora conta os relatos e as avaliações de local
   NOVOS na região da pessoa desde a última visita (o "visto" fica no aparelho, sem banco).
   (1) número aparece com novidade e some ao abrir Atrasos; (2) "Novo" nos itens certos e bolinha na aba certa (Avaliações);
   (3) novo relato depois da visita faz o número voltar; (4) trocar de aba e recarregar não traz o número sem novidade;
   (5) claro e escuro, 390 e 360; (6) computador (1280) sem nada novo na tela. Avisos (⚡) continuam com o próprio número.
   Contas, locais e textos inventados. Como rodar: npx wrangler dev --port 8787 e depois node testes/novidades-atrasos.cjs
   (CAPTURA=1 salva as capturas em previas/novidades-atrasos) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'novidades-atrasos'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const R = 11 + (Math.floor(stamp / 8) % 8);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  let n = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) { limpa(); const rs = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `na${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: R, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (rs.s === 200 || rs.s === 201) break; await sleep(400); }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const EU = await conta('Leitora Atrasos Inventada');
  const OU = await conta('Colega Atrasos Inventado');
  const OU2 = await conta('Colega Dois Inventado');
  /* um local antigo já avaliado (fica sem "Novo") */
  let q = 0;
  const local = (nome) => { const id = `pl${stamp}${q++}`; sql(`INSERT INTO places (id, name, name_key, kind, region, user_id, created_at) VALUES ('${id}', '${nome}', '${nome.toLowerCase()}${stamp}', 'hospital', ${R}, '${OU.me.id}', ${Date.now()})`); return id; };
  const avalia = (pid, uid) => sql(`INSERT INTO place_rates (place_id, user_id, topic, value, created_at) VALUES ('${pid}', '${uid}', 'pagamento', 1, ${Date.now()}), ('${pid}', '${uid}', 'piso', 1, ${Date.now()})`);
  const relato = (k, uid = OU.me.id) => { for (let i = 0; i < k; i++) sql(`INSERT INTO delays (id, user_id, region, hospital, type, month, days, created_at, batch_id) VALUES ('dl${stamp}${q++}', '${uid}', ${R}, 'Hospital Inventado', 'Salário atrasado', '2026-11', ${10 + i}, ${Date.now()}, NULL)`); };
  const pAntigo = local('Hospital Antigo Inventado'); avalia(pAntigo, OU.me.id);
  relato(2);
  if (CAP) fs.mkdirSync(DIR, { recursive: true });
  sql(`DELETE FROM notifications WHERE user_id = '${EU.me.id}'`);
  sql(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) VALUES ('na${stamp}', '${EU.me.id}', 'notice', NULL, 'UniRad', '', 'Aviso inventado', 1, ${Date.now()}, 0)`);

  const abre = async (W, H, tema, ctx) => {
    const c = ctx || await br.newContext({ ...(W < 1024 ? devices['iPhone 13'] : {}), viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    if (!ctx) { await c.addCookies(await EU.c.cookies()); await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema); }
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('nav.nav'), null, { timeout: 25000 }); await sleep(1800);
    return { c, pg, err };
  };
  const toque = async (pg, sel) => { const el = await pg.locator(sel).locator('visible=true').first().elementHandle({ timeout: 8000 }); const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(1400); };
  const num = (pg) => pg.evaluate(() => { const b = document.querySelector('nav.nav [data-t="atrasos"] .nbt'); return b && b.getClientRects().length ? b.textContent : null; });
  const bell = (pg) => pg.evaluate(() => { const b = document.getElementById('bbadge'); return b && !b.hidden ? b.textContent : null; });
  const tela = (pg) => pg.evaluate(() => {
    const vis = (e) => e && e.getClientRects().length && getComputedStyle(e).display !== 'none';
    const rows = [...document.querySelectorAll('.mrow')].map((r) => !!r.querySelector('.tnovo'));
    const tn = document.querySelector('.tnovo'), av = document.querySelector('.atrnov');
    const tabs = [...document.querySelectorAll('.utabs button')].map((b) => [b.dataset.v, !!b.querySelector('.adot'), b.classList.contains('on')]);
    return { rows, aviso: vis(av) ? av.textContent.trim() : null, tabs, cor: tn ? getComputedStyle(tn).backgroundColor : null,
      cards: [...document.querySelectorAll('.ecard')].map((c) => [c.querySelector('b').textContent, !!c.querySelector('.tnovo')]) };
  });

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (const [W, H, tema] of TELAS) {
    const tag = `${W} ${tema}`;
    /* aparelho novo: a primeira abertura só guarda o que já existe, nada é novo */
    let { c, pg, err } = await abre(W, H, tema);
    check(`${tag}: primeira abertura: sem número em Atrasos`, (await num(pg)) === null, String(await num(pg)));
    check(`${tag}: Avisos (⚡) continua com o próprio número`, (await bell(pg)) === '1', String(await bell(pg)));
    await pg.close();
    /* chegam 2 relatos e 1 avaliação de um local novo */
    relato(2); const pNovo = local(`Clinica Nova Inventada ${W}${tema}`); avalia(pNovo, OU2.me.id);
    ({ pg, err } = await abre(W, H, tema, c));
    check(`${tag}: (1) com 3 novidades: número "3" no ícone de Atrasos`, (await num(pg)) === '3', String(await num(pg)));
    if (CAP && W === 390) await pg.screenshot({ path: path.join(DIR, `1-numero-na-barra-${tema}.png`), clip: { x: 0, y: H - 160, width: W, height: 160 } });
    await toque(pg, 'nav.nav [data-t="atrasos"]');
    let t = await tela(pg);
    check(`${tag}: (1) ao abrir Atrasos o número some`, (await num(pg)) === null, String(await num(pg)));
    check(`${tag}: Avisos (⚡) não muda`, (await bell(pg)) === '1');
    check(`${tag}: aviso no topo "3 novidades desde sua última visita"`, t.aviso === '3 novidades desde sua última visita', String(t.aviso));
    check(`${tag}: (2) "Novo" só nos 2 relatos novos (os 2 primeiros)`, t.rows.length >= 4 && t.rows[0] && t.rows[1] && t.rows.slice(2).every((x) => !x), JSON.stringify(t.rows));
    check(`${tag}: (2) etiqueta na cor de destaque (amarela)`, t.cor === 'rgb(245, 179, 1)', String(t.cor));
    check(`${tag}: (2) bolinha só na aba Avaliações (onde está o local novo)`, JSON.stringify(t.tabs) === JSON.stringify([['mural', false, true], ['aval', true, false]]), JSON.stringify(t.tabs));
    if (CAP && W === 390) await pg.screenshot({ path: path.join(DIR, `2-atrasos-com-novidades-${tema}.png`) });
    await toque(pg, '.utabs [data-v="aval"]');
    t = await tela(pg);
    const novos = t.cards.filter((x) => x[1]).map((x) => x[0]);
    check(`${tag}: (2) em Avaliações: "Novo" só no local novo`, novos.length === 1 && novos[0].startsWith('Clinica Nova Inventada') && t.cards.some((x) => x[0] === 'Hospital Antigo Inventado' && !x[1]), JSON.stringify(t.cards));
    check(`${tag}: (2) a bolinha da aba some depois de ver`, t.tabs.every((x) => !x[1]), JSON.stringify(t.tabs));
    if (CAP && W === 390) await pg.screenshot({ path: path.join(DIR, `3-avaliacoes-local-novo-${tema}.png`) });
    /* (4) trocar de aba e voltar: sem número, sem "Novo" */
    await toque(pg, 'nav.nav [data-t="inicio"]'); await toque(pg, 'nav.nav [data-t="atrasos"]');
    t = await tela(pg);
    check(`${tag}: (4) voltar a Atrasos: sem número, sem "Novo" e sem aviso`, (await num(pg)) === null && !t.rows.some((x) => x) && !t.aviso && t.tabs.every((x) => !x[1]), JSON.stringify(t));
    if (CAP && W === 390) await pg.screenshot({ path: path.join(DIR, `4-atrasos-ja-visto-${tema}.png`) });
    await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('nav.nav'), null, { timeout: 25000 }); await sleep(1800);
    check(`${tag}: (4) recarregar não traz o número de volta`, (await num(pg)) === null, String(await num(pg)));
    await pg.close();
    /* (3) relato novo depois da visita: o número volta */
    relato(1);
    ({ pg, err } = await abre(W, H, tema, c));
    check(`${tag}: (3) 1 relato novo depois da visita: número "1"`, (await num(pg)) === '1', String(await num(pg)));
    relato(11);
    await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('nav.nav'), null, { timeout: 25000 }); await sleep(1800);
    check(`${tag}: mais de 9 novidades: "9+"`, (await num(pg)) === '9+', String(await num(pg)));
    await toque(pg, 'nav.nav [data-t="atrasos"]');
    check(`${tag}: some de novo ao abrir`, (await num(pg)) === null);
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  /* (6) computador: nada de etiqueta, aviso ou bolinha na tela de Atrasos */
  {
    const { c, pg, err } = await abre(1280, 900, 'claro');
    await pg.close(); relato(2);
    const p2 = (await abre(1280, 900, 'claro', c)).pg;
    await p2.evaluate(() => { const b = [...document.querySelectorAll('nav.nav [data-t="atrasos"]')].find((x) => x.getClientRects().length); b && b.click(); }); await sleep(1800);
    const d = await p2.evaluate(() => ({ novo: [...document.querySelectorAll('.tnovo,.atrnov,.utabs .adot')].filter((e) => e.getClientRects().length).length, nb: [...document.querySelectorAll('.nav .nbt')].filter((e) => e.getClientRects().length).length, atrasos: !!document.querySelector('.mrow') }));
    check('computador 1280: Atrasos sem etiqueta, aviso nem bolinha; barra sem número', d.atrasos && d.novo === 0 && d.nb === 0, JSON.stringify(d));
    check('computador: sem erro na página', !err.length, err.join(' | '));
    await c.close();
  }
  for (const P of [EU, OU, OU2]) await P.c.close();
  try { sql(`DELETE FROM delays WHERE id LIKE 'dl${stamp}%'`); sql(`DELETE FROM place_rates WHERE place_id LIKE 'pl${stamp}%'`); sql(`DELETE FROM places WHERE id LIKE 'pl${stamp}%'`); } catch {}
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
