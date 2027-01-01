/* Trocar região (dez/2026).
   Confere:
   1) servidor: não logado (401); região inválida (0, 20, texto); mesma região; troca ok (1 gravação, nenhuma linha nova);
      troca bloqueada antes de 30 dias (mensagem com as datas); liberada depois de 30 dias; colisão de CRTR na região nova
      (409, mensagem clara, região continua a mesma); conta antiga sem data (vazio = pode trocar);
   2) migração 0036: só acrescenta a coluna region_changed_at;
   3) tela (iPhone 13): "Região do CRTR · Trocar" no Editar perfil; lista das 17 regiões com os estados por extenso e a atual
      marcada; confirmação com o que muda, o que não muda e "Depois de trocar, você só poderá trocar de novo em 30 dias.";
      depois de trocar: perfil, "Minha região", sugestões e o bloco "Na sua região" usam a região nova sem sair do app;
      link "Não é a sua região? Trocar" no bloco; segunda troca mostra o aviso do limite; cantos de 14px;
      escuro e computador (1280) sem estouro e sem erro de JS; sw.js v198.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/trocar-regiao.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const DAY = 86400000;
const dmy = (ms) => new Date(ms - 3 * 3600000).toISOString().slice(0, 10).split('-').reverse().join('/');

(async () => {
  /* 2) migração */
  const mig = path.join(ROOT, 'migrations', '0036_trocar_regiao.sql');
  const migTxt = fs.existsSync(mig) ? fs.readFileSync(mig, 'utf8') : '';
  const stmts = migTxt.split('\n').filter((l) => l.trim() && !l.trim().startsWith('--'));
  check('migração 0036 existe e só acrescenta a coluna region_changed_at', stmts.length === 1 && /^ALTER TABLE users ADD COLUMN region_changed_at INTEGER;$/.test(stmts[0].trim()), stmts.join(' | '));
  if (migTxt) { try { sql('SELECT region_changed_at FROM users LIMIT 1'); } catch { execSync(`npx wrangler d1 execute unirad-db --local --file "${mig}"`, { cwd: ROOT, stdio: 'pipe' }); } }

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v198 ou mais novo', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 198);

  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, region, crtr, dev, tema = 'claro') => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, tema);
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `tr${n++}x${stamp}${i}@ex.com`, crtr: crtr || String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me, errs };
  };
  const regOf = async (pg) => (await api(pg, 'GET', '/api/me')).d.user.region;

  /* 1) servidor */
  const anon = await br.newContext({ serviceWorkers: 'block' }); const ap = await anon.newPage(); await ap.goto(B + '/api/health');
  const na = await api(ap, 'PATCH', '/api/me', { region: 5 });
  check('não logado: 401 com mensagem em português', na.s === 401 && /Entre para continuar/.test(na.d && na.d.error), `${na.s} ${na.d && na.d.error}`);
  await anon.close();

  const crtr = String(10000 + Math.floor(Math.random() * 80000)) + 'T';
  const A = await conta('Ana Troca', 8, crtr);
  const Bc = await conta('Bia Mesmo Crtr', 10, crtr); /* mesmo CRTR em outra região é permitido no cadastro */
  check('duas contas de teste criadas (mesmo CRTR na 8ª e na 10ª)', !!(A.me && Bc.me && A.me.region === 8 && Bc.me.region === 10));

  /* espera o servidor enxergar a coluna nova (ele confere no máximo 1 vez por minuto) */
  let first = null;
  for (let i = 0; i < 14; i++) { first = await api(A.pg, 'PATCH', '/api/me', { region: 0 }); if (first.s !== 503) break; await sleep(5000); }

  for (const v of [0, 20, 'abc', 2.5, null]) {
    const r = v === 0 ? first : await api(A.pg, 'PATCH', '/api/me', { region: v });
    check(`região inválida (${JSON.stringify(v)}): 400 "Escolha a região do seu CRTR."`, r.s === 400 && r.d.error === 'Escolha a região do seu CRTR.', `${r.s} ${r.d && r.d.error}`);
  }
  const same = await api(A.pg, 'PATCH', '/api/me', { region: 8 });
  check('mesma região: 400 com mensagem clara', same.s === 400 && /Você já está na 8ª Região/.test(same.d.error), `${same.s} ${same.d && same.d.error}`);

  const users0 = rows('SELECT COUNT(*) AS n FROM users')[0].n;
  const col = await api(Bc.pg, 'PATCH', '/api/me', { region: 8 });
  check('colisão de CRTR na região nova: 409 com mensagem clara', col.s === 409 && /Já existe uma conta com o seu número de CRTR na 8ª Região/.test(col.d.error), `${col.s} ${col.d && col.d.error}`);
  check('colisão: região continua a mesma e não conta como troca', (await regOf(Bc.pg)) === 10 && rows(`SELECT region_changed_at AS t FROM users WHERE id = '${Bc.me.id}'`)[0].t === null);

  check('conta antiga, sem data de troca (vazio = pode trocar)', rows(`SELECT region_changed_at AS t FROM users WHERE id = '${A.me.id}'`)[0].t === null);
  const t0 = Date.now();
  const okr = await api(A.pg, 'PATCH', '/api/me', { region: 5 });
  check('troca ok: 200 e /api/me já devolve a região nova', okr.s === 200 && okr.d.region === 5 && (await regOf(A.pg)) === 5, `${okr.s} ${JSON.stringify(okr.d)}`);
  const at = rows(`SELECT region, region_changed_at AS t FROM users WHERE id = '${A.me.id}'`)[0];
  check('grava a data da troca na linha do usuário', at.region === 5 && at.t >= t0 - 5000 && at.t <= Date.now() + 5000, JSON.stringify(at));
  check('nenhuma linha nova (users igual; nenhuma tabela de eventos)', rows('SELECT COUNT(*) AS n FROM users')[0].n === users0 && rows("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE '%region%'").length === 0);

  const blk = await api(A.pg, 'PATCH', '/api/me', { region: 6 });
  check('troca bloqueada antes de 30 dias: 429 com as datas', blk.s === 429 && blk.d.error === `Você trocou de região em ${dmy(at.t)}. A próxima troca fica liberada em ${dmy(at.t + 30 * DAY)}.`, `${blk.s} ${blk.d && blk.d.error}`);
  check('bloqueada: região continua a 5ª', (await regOf(A.pg)) === 5);
  sql(`UPDATE users SET region_changed_at = ${Date.now() - 29 * DAY} WHERE id = '${A.me.id}'`);
  const b29 = await api(A.pg, 'PATCH', '/api/me', { region: 6 });
  check('29 dias depois: ainda bloqueada', b29.s === 429, String(b29.s));
  sql(`UPDATE users SET region_changed_at = ${Date.now() - 30 * DAY - 60000} WHERE id = '${A.me.id}'`);
  const a30 = await api(A.pg, 'PATCH', '/api/me', { region: 6 });
  check('30 dias depois: troca liberada', a30.s === 200 && (await regOf(A.pg)) === 6, String(a30.s));
  const colB = await api(Bc.pg, 'PATCH', '/api/me', { region: 8 });
  check('quem saiu da região libera o CRTR nela (Bia pode ir para a 8ª)', colB.s === 200 && (await regOf(Bc.pg)) === 8, `${colB.s} ${colB.d && colB.d.error}`);
  await A.c.close(); await Bc.c.close();

  /* 3) tela */
  for (const [tema, dev, nome] of [['claro', devices['iPhone 13'], 'iPhone claro'], ['escuro', devices['iPhone 13'], 'iPhone escuro'], ['claro', { viewport: { width: 1280, height: 900 } }, 'computador']]) {
    const U = await conta('Caio Tela', 8, null, dev, tema); const pg = U.pg;
    const reqs = []; pg.on('request', (r) => reqs.push(r.url()));
    await pg.goto(B + '/'); await sleep(2500);
    await pg.click('[data-action="tab"][data-t="perfil"]'); await sleep(900);
    await pg.click('[data-action="edit-profile"]'); await sleep(700);
    const row = await pg.$('.regrow[data-action="tr-open"]');
    const rowTxt = row ? (await row.innerText()).replace(/\s+/g, ' ') : '';
    check(`${nome}: Editar perfil tem "Região do CRTR · 8ª Região · Bahia · Trocar"`, /Região do CRTR/.test(rowTxt) && /8ª Região · Bahia/.test(rowTxt) && /Trocar/.test(rowTxt), rowTxt);
    await pg.fill('input[name="dname"]', 'Caio Rascunho');
    await row.click(); await sleep(600);
    const lst = await pg.$$eval('[data-action="tr-pick"]', (bs) => bs.map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
    check(`${nome}: lista com as 17 regiões e os estados por extenso`, lst.length === 17 && !lst.some((x) => /^(7|18)ª/.test(x.trim())) && /8ª Região Bahia, Alagoas e Sergipe/.test(lst[6]) && /12ª Região Mato Grosso do Sul e Mato Grosso/.test(lst[10]) && /19ª Região Amazonas e Roraima/.test(lst[16]), lst[6] + ' | ' + lst[16]);
    check(`${nome}: a atual (8ª) marcada como "Atual"`, /Atual/.test(lst[6]) && lst.filter((x) => /Atual/.test(x)).length === 1);
    await pg.click('[data-action="tr-pick"][data-v="10"]'); await sleep(600);
    const conf = (await pg.$eval('.sheet, .modal, [role="dialog"]', (e) => e.innerText).catch(() => pg.evaluate(() => document.body.innerText))).replace(/\s+/g, ' ');
    check(`${nome}: confirmação mostra de/para, o que muda e o que não muda`, /8ª Região · Bahia/.test(conf) && /10ª Região · Paraná/.test(conf) && /O que muda/i.test(conf) && /O que não muda/i.test(conf) && /continuam na região em que foram feitos/.test(conf), conf.slice(0, 160));
    check(`${nome}: confirmação com "Depois de trocar, você só poderá trocar de novo em 30 dias."`, conf.includes('Depois de trocar, você só poderá trocar de novo em 30 dias.'));
    check(`${nome}: botão "Trocar para a 10ª Região"`, !!(await pg.$('[data-action="tr-ok"]')) && /Trocar para a 10ª Região/.test(await pg.$eval('[data-action="tr-ok"]', (e) => e.innerText)));
    check(`${nome}: cantos de 14px no quadro de/para`, (await pg.$eval('.trbox', (e) => getComputedStyle(e).borderTopLeftRadius)) === '14px');
    check(`${nome}: sem estouro na confirmação`, !(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
    reqs.length = 0;
    await pg.click('[data-action="tr-ok"]'); await sleep(2500);
    check(`${nome}: aviso "Pronto: sua região agora é a 10ª."`, /Pronto: sua região agora é a 10ª\./.test(await pg.$eval('#toast', (e) => e.textContent).catch(() => '')));
    check(`${nome}: fecha a troca e o Editar perfil`, !(await pg.$('[data-action="tr-ok"]')) && !(await pg.$('form[data-form="profile"]')));
    check(`${nome}: servidor guardou a 10ª`, (await regOf(pg)) === 10);
    const prof = (await pg.$eval('.prof', (e) => e.innerText).catch(() => '')).replace(/\s+/g, ' ');
    check(`${nome}: perfil já mostra a 10ª Região sem sair do app`, /10ª Região/.test(prof), prof.slice(0, 120));
    check(`${nome}: nome em rascunho não foi salvo sem querer`, !/Caio Rascunho/.test(prof));
    await pg.click('[data-action="tab"][data-t="inicio"]'); await sleep(2000);
    check(`${nome}: "Minha região" busca os posts da 10ª`, reqs.some((u) => /\/api\/posts\?scope=10&/.test(u)), reqs.filter((u) => /posts/.test(u)).join(' '));
    check(`${nome}: sugestões recarregadas depois da troca`, reqs.some((u) => /\/api\/suggestions/.test(u)));
    await pg.click('[data-action="tab"][data-t="direitos"]'); await sleep(1800);
    const nr = (await pg.$eval('.nrcard', (e) => e.innerText).catch(() => '')).replace(/\s+/g, ' ');
    check(`${nome}: bloco "Na sua região" já é da 10ª`, /10ª Região/.test(nr) && /(PR|Paraná)/.test(nr), nr.slice(0, 160));
    const link = await pg.$('.nrtr[data-action="tr-open"]');
    check(`${nome}: link "Não é a sua região? Trocar" no bloco`, !!link && (await link.innerText()).trim() === 'Não é a sua região? Trocar');
    await link.click(); await sleep(600);
    check(`${nome}: o link abre a lista com a 10ª marcada`, /Atual/.test(await pg.$eval('[data-action="tr-pick"][data-v="10"]', (e) => e.innerText)));
    await pg.click('[data-action="tr-pick"][data-v="6"]'); await sleep(500);
    await pg.click('[data-action="tr-ok"]'); await sleep(1200);
    const tl = await pg.$eval('#toast', (e) => e.textContent).catch(() => '');
    check(`${nome}: segunda troca: aviso do limite com a data`, /A próxima troca fica liberada em \d{2}\/\d{2}\/\d{4}\./.test(tl), tl);
    check(`${nome}: segunda troca: confirmação continua aberta e a região não muda`, !!(await pg.$('[data-action="tr-ok"]')) && (await regOf(pg)) === 10);
    check(`${nome}: sem estouro e sem erro de JS`, !(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && U.errs.length === 0, U.errs[0] || '');
    await U.c.close();
  }

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
