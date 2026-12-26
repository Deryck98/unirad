/* Mural de atrasos, fase 1 (dez/2026).
   - O local só aparece para todos com relatos de 2 PESSOAS DIFERENTES (conta gente, não relatos). Abaixo disso o relato
     entra nos números e mostra "Local aparece quando mais uma pessoa relatar".
   - Cada relato: local (quando liberado), tipo, dias e meses, e a hora só em horas ("há menos de 1 h", nunca minutos).
   - Local escolhido de uma LISTA (os locais do "Avaliar local") + empresa terceirizada opcional. Sem digitar o nome.
   - A empresa soma os relatos de todos os seus locais; "Locais mais citados" e a tela da empresa mostram o total + locais.
   - Falta o local? Pedido de inclusão vai para o Painel. Painel > Relatos: todos os relatos, juntar nomes, aprovar pedidos.
   - Compartilhar (imagem 9:16 + link) só com números e o nome. Texto fixo "Relatos feitos por membros...".
   - Estudante não relata nem pede inclusão.
   Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/mural-local.cjs (servidor local ligado, migração 0045 no banco local; CAPTURA=1 salva em previas/mural-local) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });

(async () => {
  check('sw.js v264 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 264);
  try { sql('DELETE FROM pw_log'); } catch {}
  /* só no banco local: apaga o que testes anteriores deste arquivo deixaram (senão ocupam o "top 5") */
  try { sql("DELETE FROM delays WHERE hospital LIKE 'Hospital Inventado %' OR hospital LIKE 'Hosp Inventado %' OR hospital LIKE 'Clinica Sozinha %' OR hospital LIKE 'Clinica Pedida %'"); sql("DELETE FROM places WHERE name LIKE 'Hospital Inventado %' OR name LIKE 'Hosp Inventado %' OR name LIKE 'Clinica Sozinha %' OR name LIKE 'Clinica Pedida %'"); sql("DELETE FROM companies WHERE name LIKE 'Empresa Ficticia %'"); } catch {}
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const sfx = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ml${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: 8, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.id, nome };
  };
  const F = await conta('Fundador Teste Mural'); rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  const A = await conta('Aldo Inventado'), Bb = await conta('Bia Inventada'), C = await conta('Caio Inventado');
  const E = await conta('Eva Estudante', { kind: 'estudante', mat: `ML${stamp % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, region: 8, crtr: undefined, role: undefined });
  const NP = `Hospital Inventado ${sfx}`, NQ = `Clinica Sozinha ${sfx}`, NP2 = `Hosp Inventado ${sfx}`, NCO = `Empresa Ficticia ${sfx}`;
  const P = (await api(A.pg, 'POST', '/api/places', { name: NP, kind: 'hospital' })).d.id;
  const Q = (await api(C.pg, 'POST', '/api/places', { name: NQ, kind: 'clinica' })).d.id;
  const P2 = (await api(C.pg, 'POST', '/api/places', { name: NP2, kind: 'hospital' })).d.id;
  const CO = (await api(A.pg, 'POST', '/api/companies', { name: NCO })).d.id;
  const mes = new Date().toISOString().slice(0, 7);
  const rel = (who, b) => api(who.pg, 'POST', '/api/delays', { type: 'Salário atrasado', items: [{ month: mes, days: 12 }], ...b });

  /* ---- servidor ---- */
  let r = await api(A.pg, 'GET', '/api/mural/opcoes');
  check('lista de locais (região de quem relata) e empresas para escolher', r.s === 200 && r.d.places.some((x) => x.id === P) && r.d.companies.some((x) => x.id === CO), r.tx.slice(0, 200));
  r = await rel(A, { hospital: 'Nome digitado qualquer' });
  check('sem escolher da lista (nome digitado) é recusado', r.s === 400, r.tx);
  r = await rel(E, { placeId: P });
  check('estudante não relata', r.s === 403, r.tx);
  r = await api(E.pg, 'POST', '/api/mural/pedido', { kind: 'hospital', name: 'Hospital Pedido Estudante' });
  check('estudante não pede inclusão', r.s === 403, r.tx);
  r = await rel(A, { placeId: P, companyId: CO });
  const r2 = await rel(A, { placeId: P, type: 'Adicional não pago' });
  check('relato com local da lista e empresa opcional', r.s === 201 && r2.s === 201, r.tx);
  const st = async () => (await api(A.pg, 'GET', '/api/stats?scope=8')).d.delays;
  let d = await st();
  const meu = d.recent.filter((x) => x.espera);
  check('1 pessoa (mesmo com 2 relatos): o local NÃO aparece, fica "esperando"', !JSON.stringify(d).includes(NP) && meu.length >= 2, JSON.stringify(d.recent.slice(0, 2)));
  check('relato não traz hora exata nem quem relatou (só horas)', d.recent.every((x) => !('t' in x) && Number.isInteger(x.h)) && !JSON.stringify(d).includes(A.id) && !JSON.stringify(d).includes('Aldo'), JSON.stringify(d.recent[0]));
  check('mesmo assim os relatos entram nos números', d.total >= 2);
  r = await rel(Bb, { placeId: P, companyId: CO });
  d = await st();
  const tp = d.top.find((x) => x.id === P), tc = (d.topC || []).find((x) => x.id === CO);
  check('2 pessoas diferentes: o local aparece para todos, nos relatos e em "Locais mais citados"', !!tp && tp.n === 3 && d.recent.some((x) => x.place && x.place.id === P), JSON.stringify(d.top));
  check('empresa com 2 pessoas: total da empresa + lista dos locais', !!tc && tc.n === 2 && tc.locais.includes(NP), JSON.stringify(d.topC));
  r = await api(C.pg, 'GET', `/api/mural/local/${P}`);
  check('números do local para compartilhar: só total, média e tipos (sem pessoas)', r.s === 200 && r.d.delays.total === 3 && r.d.delays.tipos.length === 2 && !r.tx.includes(A.id) && !('p' in r.d.delays), r.tx);
  r = await api(C.pg, 'GET', `/api/companies/${CO}`);
  check('tela da empresa mostra o total de relatos e os locais', r.s === 200 && r.d.delays && r.d.delays.total === 2 && r.d.delays.locais.includes(NP), JSON.stringify(r.d && r.d.delays));
  await rel(C, { placeId: Q });
  r = await api(C.pg, 'GET', `/api/mural/local/${Q}`);
  check('local com 1 pessoa: sem números para compartilhar', r.s === 200 && r.d.delays === null, r.tx);
  /* pedido de inclusão */
  const NN = `Clinica Pedida ${sfx}`;
  r = await api(A.pg, 'POST', '/api/mural/pedido', { kind: 'clinica', name: NN });
  check('pedido de inclusão enviado', r.s === 201, r.tx);
  r = await api(A.pg, 'GET', '/api/admin/mural');
  check('Painel > Relatos é só do fundador', r.s === 403, String(r.s));
  let M = (await api(F.pg, 'GET', '/api/admin/mural?r=8')).d;
  const pd = M.pedidos.find((x) => x.name === NN);
  check('Painel vê o pedido e TODOS os relatos, mesmo do local com 1 pessoa', !!pd && M.relatos.some((x) => x.place === NQ) && M.relatos.some((x) => x.place === NP && x.company === NCO), JSON.stringify(M.relatos.slice(0, 3)));
  r = await api(F.pg, 'POST', `/api/admin/mural/pedido/${pd.id}`, { ok: true });
  const op = (await api(Bb.pg, 'GET', '/api/mural/opcoes')).d;
  check('aprovar inclui o local na lista', r.s === 200 && op.places.some((x) => x.name === NN));
  /* juntar dois nomes do mesmo lugar */
  await rel(C, { placeId: P2 });
  r = await api(F.pg, 'POST', '/api/admin/mural/juntar', { tipo: 'local', de: P2, para: P });
  const op2 = (await api(Bb.pg, 'GET', '/api/mural/opcoes')).d, pl2 = (await api(Bb.pg, 'GET', '/api/places?scope=8')).d;
  const nP = (await api(C.pg, 'GET', `/api/mural/local/${P}`)).d.delays.total;
  check('juntar: relatos passam para o nome que fica e o outro some das listas', r.s === 200 && nP === 4 && !op2.places.some((x) => x.id === P2) && !pl2.places.some((x) => x.id === P2), `${r.tx} ${nP}`);
  r = await rel(C, { placeId: P2 });
  check('relatar no nome antigo vai para o que ficou', r.s === 201 && rows(`SELECT place_id FROM delays WHERE user_id = '${C.id}' ORDER BY created_at DESC LIMIT 1`)[0].place_id === P);

  /* ---- telas ---- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'mural-local'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  for (const [n, W, H, tema] of TELAS) {
    try { sql('DELETE FROM pw_log'); } catch {}
    const U = await conta('Ugo Inventado ' + ['Alfa', 'Beta', 'Gama', 'Delta'][TELAS.findIndex((x) => x[0] === n)]);
    const ctx = async (who) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await who.c.cookies());
      await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
      const pg = await c.newPage(); const av = []; pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
      await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1000);
      const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(400); };
      return { c, pg, av, tap };
    };
    const S = await ctx(U), pg = S.pg;
    await S.tap('.nav [data-action="tab"][data-t="atrasos"]'); await sleep(400);
    if (await pg.$('[data-action="view"][data-v="regiao"], [data-action="setview"][data-v="regiao"]')) { /* a região já vem por padrão */ }
    await pg.waitForSelector('main .mrow', { timeout: 8000 }).catch(() => {});
    const mu = await pg.evaluate(() => { const m = document.querySelector('main'); const t = m ? m.textContent : ''; return { esp: /Local aparece quando mais uma pessoa relatar/.test(t), menos: /há menos de 1 h/.test(t), min: /\d+\s*min\b/.test(t), aviso: /Relatos feitos por membros\. A UniRad não verifica cada relato\./.test(t), larg: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    const locTxt = await pg.evaluate((np) => [...document.querySelectorAll('main .mrow .mlocal')].some((b) => b.textContent === np), NP);
    const topo = await pg.evaluate((np) => [...document.querySelectorAll('main .mtop')].some((b) => b.textContent.includes(np)), NP);
    check(`${n}: mural mostra o local liberado, o "esperando" e "há menos de 1 h" (sem minutos)`, locTxt && mu.esp && mu.menos && !mu.min, JSON.stringify(mu));
    check(`${n}: "Locais mais citados" com o local e o texto fixo; sem rolar para o lado`, topo && mu.aviso && mu.larg === 0, JSON.stringify(mu));
    if (CAP && n === '390 claro') { await pg.evaluate(() => document.querySelector('main .mrow').scrollIntoView({ block: 'start' })); await pg.evaluate(() => window.scrollBy(0, -80)); await sleep(300); await pg.screenshot({ path: path.join(PREV, 'mural-390-claro.png') }); }
    if (CAP && n === '360 escuro') { await pg.evaluate(() => document.querySelector('main .mtop').scrollIntoView({ block: 'center' })); await sleep(300); await pg.screenshot({ path: path.join(PREV, 'mais-citados-360-escuro.png') }); }
    /* relatar escolhendo da lista */
    await S.tap('main [data-action="new-delay"]'); await pg.waitForSelector('.sheet #moQ', { timeout: 6000 }).catch(() => {});
    const fo = await pg.evaluate(() => { const s = document.querySelector('.sheet'); return s ? { q: !!s.querySelector('#moQ'), digitar: !!s.querySelector('input[name="hospital"]'), grab: !!s.querySelector('.grab'), pedir: !!s.querySelector('[data-action="mo-pedir"]'), aviso: /A UniRad não verifica cada relato/.test(s.textContent), larg: s.scrollWidth - s.clientWidth } : null; });
    check(`${n}: formulário: procurar na lista, sem campo de digitar o nome, com "Peça para incluir"`, !!(fo && fo.q && !fo.digitar && fo.grab && fo.pedir && fo.aviso && fo.larg === 0), JSON.stringify(fo));
    await S.tap('.sheet [data-action="dyear"][data-d="-1"]').catch(() => {}); await S.tap('.sheet .mcell:not([disabled])');
    await pg.fill('.sheet #drows input', '20');
    await S.tap('.sheet form[data-form="delay"] button[type="submit"]');
    const e1 = await pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '));
    check(`${n}: sem escolher o local, pede para escolher na lista`, /Escolha o local na lista/.test(e1), e1);
    await pg.fill('.sheet #moQ', sfx); await sleep(250);
    await S.tap(`.sheet #moPl [data-action="mo-pick"][data-id="${P}"]`);
    check(`${n}: local escolhido fica fixo com "Trocar"`, await pg.evaluate((np) => { const m = document.querySelector('.sheet .mpick'); return !!m && m.textContent.includes(np) && !!m.querySelector('[data-action="mo-clear"]'); }, NP));
    if (CAP && n === '360 escuro') { await pg.evaluate(() => document.querySelector('.sheet .mpick').scrollIntoView({ block: 'center' })); await sleep(200); await pg.screenshot({ path: path.join(PREV, 'formulario-360-escuro.png') }); }
    const n0 = rows(`SELECT COUNT(*) AS n FROM delays WHERE user_id = '${U.id}' AND place_id = '${P}'`)[0].n;
    await S.tap('.sheet form[data-form="delay"] button[type="submit"]'); await sleep(1200);
    check(`${n}: enviar grava o relato com o local escolhido e fecha a folha`, rows(`SELECT COUNT(*) AS n FROM delays WHERE user_id = '${U.id}' AND place_id = '${P}'`)[0].n === n0 + 1 && (await pg.evaluate(() => !document.querySelector('.sheet form[data-form="delay"]'))));
    /* desde dez/2026 o relato termina no "Obrigado!" (mural-compartilhar.cjs); voltar fecha */
    if (await pg.$('.sheet [data-action="mural-geral-share"]')) { await pg.goBack(); await sleep(600); }
    /* pedido de inclusão e voltar */
    await S.tap('main [data-action="new-delay"]'); await pg.waitForSelector('.sheet #moQ', { timeout: 6000 }).catch(() => {});
    await S.tap('.sheet [data-action="mo-pedir"]'); await pg.waitForSelector('.sheet form[data-form="mopedido"]', { timeout: 4000 }).catch(() => {});
    check(`${n}: "Peça para incluir" abre o pedido`, !!(await pg.$('.sheet form[data-form="mopedido"]')));
    await pg.goBack().catch(() => {}); await sleep(600);
    check(`${n}: voltar do pedido volta ao relato`, !!(await pg.$('.sheet form[data-form="delay"]')) && !(await pg.$('.sheet form[data-form="mopedido"]')));
    await pg.goBack().catch(() => {}); await sleep(600);
    check(`${n}: voltar de novo fecha e fica no mural`, !(await pg.$('.sheet')) && !!(await pg.$('main .mrow')));
    /* compartilhar */
    await pg.waitForSelector(`main .mtop [data-action="mural-share"][data-id="${P}"]`, { timeout: 6000 }).catch(() => {});
    await S.tap(`main .mtop [data-action="mural-share"][data-id="${P}"]`);
    await pg.waitForSelector('.sheet img.soimg', { timeout: 10000 }).catch(() => {});
    const im = await pg.evaluate(() => new Promise((res) => { const i = document.querySelector('.sheet img.soimg'); if (!i) return res(null); const go = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.complete ? go() : (i.onload = go); }));
    check(`${n}: compartilhar gera a imagem 9:16`, !!(im && im.w === 1080 && im.h === 1920), JSON.stringify(im));
    if (CAP && n === '390 escuro') await pg.screenshot({ path: path.join(PREV, 'compartilhar-390-escuro.png') });
    await pg.goBack().catch(() => {}); await sleep(500);
    check(`${n}: voltar fecha o compartilhar`, !(await pg.$('.sheet img.soimg')));
    check(`${n}: sem erro de JS nem de CSP`, !S.av.length, S.av.join(' | '));
    await S.c.close();
    if (n === '360 claro') {
      const Ad = await ctx(F), pa = Ad.pg;
      await pa.evaluate(() => document.querySelector('[data-action="open-admin"]').click()); await sleep(900);
      await Ad.tap('[data-action="adm-tab"][data-v="mur"]'); await pa.waitForSelector('#murDe', { timeout: 8000 }).catch(() => {});
      const pn = await pa.evaluate((nq) => { const s = document.querySelector('.sheet'); const t = s ? s.textContent : ''; return { ped: /Pedidos de inclusão/.test(t), jun: !!s.querySelector('#murDe') && !!s.querySelector('#murPara'), todos: t.includes(nq), larg: s.scrollWidth - s.clientWidth }; }, NQ);
      check(`${n}: Painel > Relatos: pedidos, juntar nomes e todos os relatos (até de 1 pessoa)`, pn.ped && pn.jun && pn.todos && pn.larg === 0, JSON.stringify(pn));
      if (CAP) await pa.screenshot({ path: path.join(PREV, 'painel-360-claro.png') });
      check(`${n}: sem erro de JS nem de CSP (Painel)`, !Ad.av.length, Ad.av.join(' | '));
      await Ad.c.close();
    }
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
