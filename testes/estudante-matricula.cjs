/* Matrícula de estudante (dez/2026), sem mudar o banco.
   1) Cadastro novo: matrícula com 4+ caracteres e pelo menos um número; palavras de teste (teste, fake, boring…)
      e repetições (0000000, aaaaaa) recusadas; escola e curso obrigatórios. Servidor e tela.
   2) Contas que já existem: nunca bloqueadas, suspensas ou alteradas. Só aparecem na lista "Suspeitos" do Painel,
      calculada na hora (nada é gravado).
   3) Perfil do estudante: "Corrigir dados de estudante" (matrícula, escola, curso) com as mesmas travas.
   4) Painel, análise do estudante: "Pedir correção" manda o Aviso do UniRad. Sem marca, sem suspensão.
   Telas com toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/estudante-matricula.cjs */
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

(async () => {
  check('sw.js v260 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 260);
  try { sql('DELETE FROM pw_log'); } catch { /* nada */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const nova = async () => { const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health'); return { c, pg }; };
  const base = (nome, extra) => ({ idade: true, kind: 'estudante', name: `${nome} ${tag}`, email: `em${k++}x${stamp}@exemplo.com`, password: 'senha12345', mat: `MT${tag.toUpperCase()}${k}7`, school: 'Escola Técnica Inventada', course: 'Técnico em Radiologia', region: 4, decl: true, fill: 5000, anon: false, ...extra });
  const estuda = async (nome, extra = {}) => { const { c, pg } = await nova(); const r = await api(pg, 'POST', '/api/signup', base(nome, extra)); return { c, pg, r, me: r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null }; };

  /* ---- 1) cadastro: travas no servidor ---- */
  const { pg: P0 } = await nova();
  const tenta = async (extra) => (await api(P0, 'POST', '/api/signup', base('Ivo Inventado', extra))).s;
  const recusas = {
    'curta (3)': await tenta({ mat: 'A12' }),
    'sem número': await tenta({ mat: 'ABCDEFG' }),
    'zeros': await tenta({ mat: '0000000' }),
    'aaaaaa': await tenta({ mat: 'aaaaaa' }),
    'teste': await tenta({ mat: 'TESTE123' }),
    'fake': await tenta({ mat: 'fake2024' }),
    'boring': await tenta({ mat: 'Boring1' }),
    'sequência': await tenta({ mat: '123456' }),
    'sem curso': await tenta({ course: '' }),
    'sem escola': await tenta({ school: '' }),
  };
  check('cadastro: matrícula curta, sem número, repetida, de teste, sem curso e sem escola são recusados', Object.values(recusas).every((s) => s === 400), JSON.stringify(recusas));
  try { sql('DELETE FROM pw_log'); } catch {}
  const E = await estuda('Elisa Inventada', { mat: '2024-RAD.0157' });
  check('cadastro: matrícula de verdade (com pontos e traço) passa', E.r.s === 201, String(E.r.s));
  const salvo = rows(`SELECT est_mat FROM users WHERE id = '${E.me && E.me.id}'`)[0] || {};
  check('cadastro: matrícula guardada sem pontos e traço', salvo.est_mat === '2024RAD0157', salvo.est_mat);

  /* ---- 2) conta antiga com matrícula ruim: nada muda nela ---- */
  const V = await estuda('Vera Antiga'); const Z = await estuda('Zeca Antigo');
  /* simula contas criadas antes das travas (só no banco local de teste) */
  rows(`UPDATE users SET est_mat = '000000${tag.length}' WHERE id = '${V.me.id}'`); rows(`UPDATE users SET est_mat = 'TESTE' WHERE id = '${Z.me.id}'`);
  const antes = rows(`SELECT est_mat, est_school, est_course, suspended, verified, est_ok_at FROM users WHERE id IN ('${V.me.id}', '${Z.me.id}') ORDER BY id`);
  const fz = await api(V.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post da conta antiga ${tag}` });
  check('conta antiga com matrícula de zeros continua usando o app (publica)', fz.s === 200 || fz.s === 201, String(fz.s));
  const meV = (await api(V.pg, 'GET', '/api/me')).d;
  check('conta antiga continua entrando e continua estudante', !!(meV && meV.user && meV.user.student && !meV.user.suspended), JSON.stringify(meV && meV.user && { st: meV.user.student, su: meV.user.suspended }));

  const F = await (async () => { const { c, pg } = await nova(); const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `Fundador Matricula ${tag}`, email: `fm${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', fill: 5000, anon: false }); const me = (await api(pg, 'GET', '/api/me')).d.user; rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${me.id}'`); return { c, pg, r, me }; })();
  const sus = (await api(F.pg, 'GET', `/api/admin/users?f=suspeitos&q=${tag}`)).d || {};
  const ids = (sus.users || []).map((u) => u.id);
  check('Painel: "Suspeitos" mostra as contas com matrícula fora das regras', ids.includes(V.me.id) && ids.includes(Z.me.id), (sus.users || []).map((u) => u.name).join(', '));
  check('Painel: "Suspeitos" não mostra quem tem matrícula boa', !ids.includes(E.me.id));
  check('Painel: a conta suspeita vem marcada (sus)', !!((sus.users || []).find((u) => u.id === V.me.id) || {}).est?.sus);
  const naoAdm = await api(E.pg, 'GET', '/api/admin/users?f=suspeitos');
  check('só administrador vê a lista', naoAdm.s === 403, String(naoAdm.s));

  /* ---- 4) Pedir correção (API usada pelo botão): só o aviso ---- */
  const av = await api(F.pg, 'POST', `/api/admin/users/${V.me.id}/notice`, { text: 'Confira seus dados de estudante.' });
  check('Pedir correção: aviso enviado', av.s === 200, String(av.s));
  const depois = rows(`SELECT est_mat, est_school, est_course, suspended, verified, est_ok_at FROM users WHERE id IN ('${V.me.id}', '${Z.me.id}') ORDER BY id`);
  check('NADA mudou nas contas antigas (matrícula, escola, curso, suspensão, selo, conferência)', JSON.stringify(antes) === JSON.stringify(depois) && antes.length === 2, JSON.stringify(depois));

  /* ---- 3) correção pelo próprio estudante (servidor) ---- */
  const g = (await api(V.pg, 'GET', '/api/me/estudante')).d || {};
  check('correção: a pessoa lê os próprios dados', g.mat === antes.find((x) => x.est_mat.startsWith('000'))?.est_mat && g.ok === false, JSON.stringify(g));
  const ruim = await api(V.pg, 'POST', '/api/me/estudante', { mat: '1111', school: 'Escola Técnica Inventada', course: 'Técnico em Radiologia' });
  const semC = await api(V.pg, 'POST', '/api/me/estudante', { mat: 'RX20245', school: 'Escola Técnica Inventada', course: '' });
  check('correção: mesmas travas (repetição e curso vazio recusados)', ruim.s === 400 && semC.s === 400, `${ruim.s} ${semC.s}`);
  const tec = await api(F.pg, 'POST', '/api/me/estudante', { mat: 'RX20245', school: 'Escola', course: 'Técnico em Radiologia' });
  check('correção: só conta de estudante usa', tec.s === 403, String(tec.s));

  /* ---- telas: 390 e 360, claro e escuro, toque simulado ---- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'estudante-matricula'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const contas = [V, Z, await estuda('Lia Inventada'), await estuda('Rui Inventado')];
  const G = await estuda('Gil Inventado');
  rows(`UPDATE users SET est_mat = 'AAAAAA' WHERE id IN ('${contas[2].me.id}', '${contas[3].me.id}', '${G.me.id}')`);
  let ti = 0;
  for (const [n, W, H, tema] of TELAS) {
    const U = contas[ti++];
    const abre = async (cookies) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); if (cookies) await c.addCookies(cookies);
      await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
      const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) errs.push(m.text().slice(0, 140)); });
      await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1200);
      const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(450); };
      return { c, pg, errs, tap };
    };
    /* perfil: botão e folha de correção */
    const S = await abre(await U.c.cookies());
    await S.tap('.nav [data-action="tab"][data-t="perfil"]'); await sleep(800);
    const bt = await S.pg.$('main.prof [data-action="estfix-open"]');
    check(`${n}: Perfil do estudante tem "Corrigir dados de estudante"`, !!bt && /Corrigir dados de estudante/.test(await bt.textContent()));
    if (!bt) { await S.c.close(); continue; }
    await S.tap('main.prof [data-action="estfix-open"]'); await S.pg.waitForSelector('.sheet form[data-form="estfix"]', { timeout: 6000 }).catch(() => {});
    const fo = await S.pg.evaluate(() => { const s = document.querySelector('.sheet'); const f = s && s.querySelector('form[data-form="estfix"]'); return f ? { mat: f.mat.value, school: f.school.value, course: f.course.value, grab: !!s.querySelector('.grab'), ops: [...f.course.options].map((o) => o.value) } : null; });
    check(`${n}: folha abre com os dados atuais (matrícula, escola, curso)`, !!(fo && fo.mat && fo.school && fo.course === 'Técnico em Radiologia' && fo.grab && !fo.ops.includes('Prefiro não dizer')), JSON.stringify(fo));
    const wi = await S.pg.evaluate(() => { const s = document.querySelector('.sheet'); return s ? Math.round(s.scrollWidth - s.clientWidth) : -1; });
    check(`${n}: folha cabe na largura (sem rolar para o lado)`, wi === 0, String(wi));
    await S.pg.fill('.sheet input[name="mat"]', 'teste99'); await S.tap('.sheet form[data-form="estfix"] button[type="submit"]');
    const e1 = await S.pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '));
    check(`${n}: folha recusa matrícula de teste na hora`, /teste/i.test(e1), e1);
    if (CAP && n === '390 claro') await S.pg.screenshot({ path: path.join(PREV, 'corrigir-erro-390-claro.png') });
    const nm = `RX${tag.toUpperCase()}${ti}2`;
    await S.pg.fill('.sheet input[name="mat"]', nm); await S.pg.fill('.sheet input[name="school"]', 'Faculdade Inventada do Norte');
    if (CAP && n === '360 escuro') await S.pg.screenshot({ path: path.join(PREV, 'corrigir-360-escuro.png') });
    await S.tap('.sheet form[data-form="estfix"] button[type="submit"]'); await sleep(900);
    const fechou = await S.pg.evaluate(() => !document.querySelector('.sheet form[data-form="estfix"]'));
    const db = rows(`SELECT est_mat, est_school, suspended, est_ok_at FROM users WHERE id = '${U.me.id}'`)[0] || {};
    check(`${n}: salvar corrige matrícula e escola e fecha a folha`, fechou && db.est_mat === nm && db.est_school === 'Faculdade Inventada do Norte' && db.suspended === 0, JSON.stringify(db));
    /* voltar fecha a folha, como nas outras */
    await S.tap('main.prof [data-action="estfix-open"]'); await S.pg.waitForSelector('.sheet form[data-form="estfix"]', { timeout: 6000 }).catch(() => {});
    await S.pg.goBack().catch(() => {}); await sleep(700);
    check(`${n}: botão voltar fecha a folha e fica no Perfil`, await S.pg.evaluate(() => !document.querySelector('.sheet form[data-form="estfix"]') && !!document.querySelector('main.prof')));
    check(`${n}: sem erro de JS nem de CSP (perfil)`, S.errs.length === 0, S.errs.join(' | '));
    await S.c.close();

    /* Painel: Suspeitos + Pedir correção */
    const A = await abre(await F.c.cookies());
    await A.pg.evaluate(() => document.querySelector('[data-action="open-admin"]').click()); await sleep(900);
    await A.tap('[data-action="adm-tab"][data-v="usr"]'); await sleep(600);
    const chip = await A.pg.$('[data-action="adm-f"][data-v="suspeitos"]');
    check(`${n}: Painel tem o filtro "Suspeitos"`, !!chip && (await chip.textContent()).trim() === 'Suspeitos');
    if (!chip) { await A.c.close(); continue; }
    await A.tap('[data-action="adm-f"][data-v="suspeitos"]'); await sleep(900);
    const alvo = G.me.id; /* conta que continua suspeita (ninguém corrige) */
    await A.pg.waitForSelector(`[data-action="adm-sel"][data-id="${alvo}"]`, { timeout: 6000 }).catch(() => {});
    await A.tap(`[data-action="adm-sel"][data-id="${alvo}"]`); await sleep(500);
    const box = await A.pg.evaluate(() => { const a = document.querySelector('.aact'); return a ? { t: a.innerText, fix: !!a.querySelector('[data-action="adm-fix"]') } : null; });
    check(`${n}: análise do estudante mostra o alerta e o botão "Pedir correção"`, !!(box && box.fix && /fora das regras novas/.test(box.t)), JSON.stringify(box && { fix: box.fix }));
    if (CAP && (n === '390 claro' || n === '390 escuro')) await A.pg.evaluate(() => document.querySelector('.aact [data-action="adm-fix"]').scrollIntoView({ block: 'center' }));
    if (CAP && (n === '390 claro' || n === '390 escuro')) await A.pg.screenshot({ path: path.join(PREV, `painel-suspeito-${n.replace(' ', '-')}.png`) });
    const antesA = rows(`SELECT est_mat, est_school, est_course, suspended, verified, est_ok_at FROM users WHERE id = '${alvo}'`)[0];
    const nAntes = rows(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${alvo}'`)[0].n;
    await A.tap('.aact [data-action="adm-fix"]'); await sleep(600); await A.tap('.aact [data-action="adm-corr-env"]'); await sleep(1200); /* agora escolhe o motivo antes de enviar */
    const okTxt = await A.pg.evaluate(() => (document.querySelector('.aact .estfixok') || {}).textContent || '');
    const nDep = rows(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${alvo}'`)[0].n;
    const ult = rows(`SELECT snippet FROM notifications WHERE user_id = '${alvo}' ORDER BY created_at DESC LIMIT 1`)[0] || {};
    const depA = rows(`SELECT est_mat, est_school, est_course, suspended, verified, est_ok_at FROM users WHERE id = '${alvo}'`)[0];
    check(`${n}: "Pedir correção" manda o aviso com o motivo e "Corrigir agora"`, nDep === nAntes + 1 && /Matrícula errada/.test(ult.snippet || '') && /Corrigir agora/.test(ult.snippet || '') && /enviado/.test(okTxt), `${nAntes}->${nDep} ${okTxt}`);
    check(`${n}: "Pedir correção" não mexe na conta (sem marca, sem suspensão)`, JSON.stringify(antesA) === JSON.stringify(depA), JSON.stringify(depA));
    check(`${n}: sem erro de JS nem de CSP (Painel)`, A.errs.length === 0, A.errs.join(' | '));
    await A.c.close();
  }

  /* ---- 1b) cadastro na tela: curso obrigatório e mesma trava ---- */
  for (const [n, W, H, tema] of [['390 claro', 390, 844, 'claro'], ['360 escuro', 360, 780, 'escuro']]) {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(800);
    await pg.evaluate(() => document.querySelector('[data-action="go-signup"]')?.click()); await sleep(500);
    await pg.fill('form[data-form="signup1"] input[name="name"], form input[name="name"]', 'Bia Inventada').catch(() => {});
    await pg.fill('input[name="email"]', `bi${stamp}${n.length}@exemplo.com`).catch(() => {}); await pg.fill('input[name="password"]', 'senha12345').catch(() => {}); await pg.fill('input[name="password2"]', 'senha12345').catch(() => {});
    await pg.evaluate(() => document.querySelector('form [type="submit"]')?.click()); await sleep(700); await pg.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); /* confere o e-mail */ await sleep(400);
    await pg.evaluate(() => document.querySelector('[data-action="su-kind"][data-v="est"]')?.click()); await sleep(500);
    const curso = await pg.evaluate(() => { const s = document.querySelector('select[name="course"]'); return s ? { req: s.required, ops: [...s.options].map((o) => o.textContent), lab: s.closest('label').innerText } : null; });
    check(`${n}: cadastro: curso obrigatório (sem "Prefiro não dizer" nem "opcional")`, !!(curso && curso.req && !curso.ops.includes('Prefiro não dizer') && !/opcional/.test(curso.lab)), JSON.stringify(curso));
    await pg.fill('input[name="mat"]', '0000000').catch(() => {}); await pg.fill('input[name="school"]', 'Escola Inventada').catch(() => {});
    await pg.evaluate(() => document.querySelector('form [type="submit"]')?.click()); await sleep(500);
    const er = await pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '));
    check(`${n}: cadastro: matrícula de zeros recusada na tela`, /inventada|teste/i.test(er), er);
    if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, 'cadastro-390-claro.png') });
    await c.close();
  }

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
