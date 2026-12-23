/* Status já visto continua cinza depois de sair e voltar, na conta UniRad e na pessoal, sem misturar as duas.
   - Atuando como UniRad, ver o status de outra pessoa grava "visto" na conta UniRad (zap -2): não entra em "quem viu",
     não muda as contagens e não marca a conta pessoal do fundador.
   - O próprio status do UniRad visto atuando como UniRad fica cinza (antes ficava colorido depois de recarregar).
   - O anel na foto (perfil, comentários) usa o mesmo "visto" da conta que está olhando.
   - Usuário comum: o visto é do servidor e sobrevive a sair e entrar, outro aparelho/navegador e cache limpo.
   Precisa do wrangler dev em :8787. Uso: node testes/status-visto-unirad.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b, h });
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `sv${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d.user.id, nome: `${nome} ${tag}` };
  };
  const ATU = { 'x-atuar': 'unirad' };
  const F = await conta('Fundador Visto'), A = await conta('Fernanda Exemplo'), U = await conta('Ulisses Comum');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const stA = (await api(A.pg, 'POST', '/api/stories', { text: `Status de teste ${tag}`, bg: 1 })).d;
  const stO = (await api(F.pg, 'POST', '/api/stories', { text: `Status do UniRad ${tag}`, bg: 2, asOfc: true }, ATU)).d;
  check('dados prontos', stA && stA.id && stO && stO.id, JSON.stringify([stA, stO]).slice(0, 200));
  const grupo = async (pg, h, uid) => ((await api(pg, 'GET', '/api/stories', null, h)).d.groups || []).find((g) => g.userId === uid);

  /* ---- conta UniRad ---- */
  check('UniRad: antes de ver, anel colorido', (await grupo(F.pg, ATU, A.id)).seen === false);
  check('UniRad: marcar visto', (await api(F.pg, 'POST', `/api/stories/${stA.id}/view`, null, ATU)).s === 200);
  check('UniRad: depois de sair e voltar (lista nova do servidor), o status já visto fica cinza', (await grupo(F.pg, ATU, A.id)).seen === true);
  check('conta pessoal do fundador NÃO fica marcada (contas separadas)', (await grupo(F.pg, {}, A.id)).seen === false);
  const vw = sql(`SELECT user_id, zap FROM story_views WHERE story_id = '${stA.id}'`);
  check('visto da UniRad gravado na conta UniRad, escondido (não entra em "quem viu")', vw.length === 1 && vw[0].user_id === 'unirad' && vw[0].zap === -2, JSON.stringify(vw));
  const mineA = (await api(A.pg, 'GET', '/api/stories')).d.mine.stories.find((x) => x.id === stA.id);
  check('a contagem de visualizações da pessoa não muda', mineA && mineA.views === 0, JSON.stringify(mineA && mineA.views));
  const quem = await api(A.pg, 'GET', `/api/stories/${stA.id}/views`);
  check('a lista "quem viu" não mostra o UniRad nem o fundador', quem.s === 200 && !(quem.d.views || [1]).length, JSON.stringify(quem.d).slice(0, 160));
  check('ver de novo não grava outra linha', (await api(F.pg, 'POST', `/api/stories/${stA.id}/view`, null, ATU)).s === 200 && sql(`SELECT COUNT(*) AS n FROM story_views WHERE story_id = '${stA.id}'`)[0].n === 1);
  /* o próprio status do UniRad */
  await api(F.pg, 'POST', `/api/stories/${stO.id}/view`, null, ATU);
  const og = await grupo(F.pg, ATU, 'unirad');
  check('UniRad: o "Seu status" do UniRad já visto fica cinza depois de voltar', og && og.seen === true, JSON.stringify(og && og.stories.map((x) => x.seen)));
  check('conta pessoal: o status do UniRad continua colorido para o fundador (não viu como ele mesmo)', (await grupo(F.pg, {}, 'unirad')).seen === false);
  /* anel na foto (perfil da pessoa): mesma conta que está olhando */
  const ring = async (h) => { const r = await api(F.pg, 'GET', `/api/users/${A.id}`, null, h); return r.d && r.d.user ? r.d.user.ring : null; };
  check('anel na foto do perfil: cinza como UniRad, colorido na conta pessoal', (await ring(ATU)) === 'seen' && (await ring({})) === 'new', JSON.stringify([await ring(ATU), await ring({})]));
  /* status realmente novo volta a ficar colorido */
  const stA2 = (await api(A.pg, 'POST', '/api/stories', { text: `Outro status ${tag}`, bg: 3 })).d;
  check('UniRad: status REALMENTE novo da mesma pessoa deixa o anel colorido de novo', (await grupo(F.pg, ATU, A.id)).seen === false);
  await api(F.pg, 'POST', `/api/stories/${stA2.id}/view`, null, ATU);

  /* ---- no app (iPhone 13): ver o status atuando como UniRad, "Sair" e voltar ---- */
  const tela = async (P, atuar) => {
    const cx = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await cx.addCookies(await P.c.cookies());
    await cx.addInitScript((a) => { try { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); if (a) sessionStorage.setItem('unirad-atuar', '1'); } catch { /* ok */ } }, atuar);
    const pg = await cx.newPage(); await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(2000);
    return { cx, pg };
  };
  const stA3 = (await api(A.pg, 'POST', '/api/stories', { text: `Terceiro status ${tag}`, bg: 4 })).d;
  let t = await tela(F, true);
  const sel = `.stav[aria-label="Status de ${A.nome}"]`;
  check('app como UniRad: bolinha com anel colorido (status novo)', await t.pg.evaluate((s) => { const b = document.querySelector(s); return !!b && !b.classList.contains('seen'); }, sel));
  await t.pg.click(sel); await sleep(1500);
  await t.pg.evaluate(() => { const x = document.querySelector('.sv [data-action="close-modal"], [data-action="sv-close"], [data-action="close-modal"]'); if (x) x.click(); }); await sleep(800);
  await t.cx.close();
  check('o app gravou o visto da UniRad no servidor', sql(`SELECT user_id FROM story_views WHERE story_id = '${stA3.id}'`).map((r) => r.user_id).join() === 'unirad');
  t = await tela(F, true);
  check('app como UniRad: depois de sair e voltar, a bolinha já vista fica cinza', await t.pg.evaluate((s) => { const b = document.querySelector(s); return !!b && b.classList.contains('seen'); }, sel));
  await t.cx.close();

  /* ---- usuário comum: o visto é do servidor (sair e entrar, outro aparelho, cache limpo) ---- */
  await api(U.pg, 'POST', `/api/stories/${stA.id}/view`);
  const U2 = await br.newContext({ serviceWorkers: 'block' }); const p2 = await U2.newPage(); await p2.goto(B + '/api/health');
  await api(p2, 'POST', '/api/login', { email: `sv2x${stamp}@exemplo.com`, password: 'senha12345' });
  const gU = ((await api(p2, 'GET', '/api/stories')).d.groups || []).find((g) => g.userId === A.id);
  check('usuário comum: entrar em outro aparelho (sem nada guardado) mostra o já visto como visto', gU && gU.stories.find((x) => x.id === stA.id).seen === true, JSON.stringify(gU && gU.stories.map((x) => x.seen)));

  sql(`DELETE FROM stories WHERE id IN ('${stA.id}','${stA2.id}','${stA3.id}','${stO.id}'); DELETE FROM story_views WHERE story_id IN ('${stA.id}','${stA2.id}','${stA3.id}','${stO.id}')`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
