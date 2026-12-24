/* Suporte direto UniRad (benefício de plano): quem tem plano (Básico, Plus, Cortesia ou o Fundador, pela regra temPlano)
   vê no Perfil "Suporte direto UniRad", que abre uma conversa com a conta oficial (o chat de sempre, mesma tabela).
   Do lado do fundador, a conversa aparece em "Mensagens do UniRad" com a etiqueta "Plano".
   Quem não tem plano (e o estudante) não vê a opção, não consegue abrir pelo servidor e continua com o
   "Reportar problema ou sugestão" de hoje. Nenhuma tabela nova. Sem prazo de resposta no texto.
   Antes: falha (a opção e a rota não existem); depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/suporte-direto.cjs */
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
  check('sw.js v217 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 217);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const tabelas0 = rows("SELECT COUNT(*) AS n FROM sqlite_master WHERE type IN ('table', 'index')")[0].n;
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const errs = [];
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b, h });
  let k = 0;
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `sd${k++}x${stamp}@ex.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null;
    return { c, pg, r, id: me && me.id };
  };
  const ATU = { 'x-atuar': 'unirad' };
  const F = await conta('Fabio Fundador'), C = await conta('Carla Cortesia'), Pl = await conta('Paulo Plus'), N = await conta('Nina Semplano'), V = await conta('Vitor Vencido');
  const E = await conta('Elisa Estudante', { kind: 'estudante', mat: `SD${stamp % 100000}`, school: 'Escola Técnica Teste', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  check('dados prontos', [F, C, Pl, N, V, E].every((x) => x.r.s === 201), [F, C, Pl, N, V, E].map((x) => x.r.s).join(' '));
  rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  rows(`UPDATE users SET verified = 1, cortesia = 2 WHERE id = '${C.id}'`); /* Cortesia = Básico para sempre */
  rows(`UPDATE users SET verified = 1, selo_plano = 'plus', selo_ate = ${stamp + 30 * 86400000} WHERE id = '${Pl.id}'`);
  rows(`UPDATE users SET verified = 1 WHERE id = '${N.id}'`);
  rows(`UPDATE users SET verified = 1, selo_plano = 'basico', selo_ate = ${stamp - 86400000} WHERE id = '${V.id}'`); /* plano vencido */
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });

  /* ===== servidor ===== */
  const sC = await api(C.pg, 'POST', '/api/chats/suporte');
  check('Cortesia (Básico) abre o suporte direto', sC.s === 200 && !!sC.d.id, sC.s);
  const sC2 = await api(C.pg, 'POST', '/api/chats/suporte');
  check('abrir de novo reaproveita a mesma conversa', sC2.s === 200 && sC2.d.id === sC.d.id);
  const sP = await api(Pl.pg, 'POST', '/api/chats/suporte');
  check('Plus abre o suporte direto', sP.s === 200 && !!sP.d.id, sP.s);
  for (const [n, x] of [['sem plano', N], ['plano vencido', V], ['estudante', E]]) {
    const r = await api(x.pg, 'POST', '/api/chats/suporte');
    check(`${n}: o servidor recusa o suporte direto`, r.s === 403, r.s);
  }
  check('o fundador não abre suporte com a própria conta oficial', (await api(F.pg, 'POST', '/api/chats/suporte')).s === 400);
  check('ninguém abre conversa com a conta oficial pelo caminho normal', (await api(N.pg, 'POST', '/api/chats', { userId: 'unirad' })).s === 400);
  const conv = rows(`SELECT user_a, user_b FROM convs WHERE id = '${sC.d.id}'`)[0] || {};
  check('a conversa é com a conta oficial (mesma tabela de conversas)', [conv.user_a, conv.user_b].sort().join() === [C.id, 'unirad'].sort().join(), JSON.stringify(conv));
  /* mensagens */
  const env1 = await api(C.pg, 'POST', `/api/chats/${sC.d.id}/messages`, { text: `Preciso de ajuda com meu perfil ${tag}` });
  check('quem tem plano escreve para o UniRad', env1.s === 200 || env1.s === 201, env1.s);
  const lida = await api(C.pg, 'GET', `/api/chats/${sC.d.id}`);
  check('a mensagem fica na conversa', lida.s === 200 && (lida.d.messages || lida.d.msgs || []).some((m) => /Preciso de ajuda/.test(m.text || '')), lida.s);
  /* o UniRad também fala com quem não tem plano (já existia): sem etiqueta */
  const cvN = await api(F.pg, 'POST', '/api/chats', { userId: N.id }, ATU);
  await api(F.pg, 'POST', `/api/chats/${cvN.d.id}/messages`, { text: `Olá ${tag}` }, ATU);
  await api(N.pg, 'POST', `/api/chats/${cvN.d.id}/messages`, { text: `Oi UniRad ${tag}` });
  const lst = (await api(F.pg, 'GET', '/api/chats', null, ATU)).d.chats || [];
  const rowC = lst.find((x) => x.id === sC.d.id), rowN = lst.find((x) => x.id === cvN.d.id);
  check('Mensagens do UniRad: a conversa de quem tem plano aparece com a etiqueta "Plano"', rowC && rowC.plano === true, JSON.stringify(rowC || {}).slice(0, 120));
  check('Mensagens do UniRad: quem não tem plano aparece sem etiqueta', rowN && !rowN.plano);
  const lstP = (await api(F.pg, 'GET', '/api/chats')).d.chats || [];
  check('as conversas do suporte não aparecem nas mensagens pessoais do fundador', !lstP.some((x) => x.id === sC.d.id));
  const meuLado = (await api(C.pg, 'GET', '/api/chats')).d.chats || [];
  check('do lado da pessoa, nenhuma etiqueta "Plano"', meuLado.some((x) => x.id === sC.d.id) && !meuLado.some((x) => x.plano));

  /* ===== tela ===== */
  const abre = async (x, on = false) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', storageState: await x.c.storageState() });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    if (on) await c.addInitScript(() => sessionStorage.setItem('unirad-atuar', '1'));
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await sleep(2500);
    for (let i = 0; i < 4; i++) { const b = await pg.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await sleep(300); }
    await pg.evaluate(() => document.querySelector('.overlay [data-action="close-modal"]')?.click()); await sleep(300);
    return { c, pg };
  };
  const perfil = async (pg) => { await pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="perfil"]').click()); await sleep(1500); await pg.evaluate(() => document.querySelector('.phero .pmenu')?.click()); await sleep(800); }; /* celular: Configurações no ☰ */
  const P1 = await abre(Pl); await perfil(P1.pg);
  const linha = await P1.pg.evaluate(() => { const b = document.querySelector('[data-action="open-suporte"]'); return b ? b.innerText : null; });
  check('Perfil de quem tem plano: "Suporte direto UniRad"', linha && /Suporte direto UniRad/.test(linha) && /Fale direto com a equipe do UniRad/.test(linha), linha);
  check('o texto não promete prazo de resposta', linha && !/\d|hora|prazo|dia|minuto|rápid|imediat/i.test(linha), linha);
  check('quem tem plano continua com "Reportar problema ou sugestão"', await P1.pg.evaluate(() => !!document.querySelector('[data-action="open-fb"]')));
  await P1.pg.evaluate(() => document.querySelector('[data-action="open-suporte"]').click()); await sleep(2000);
  const ch = await P1.pg.evaluate(() => ({ head: (document.querySelector('.chh b, .chh .chname, .chh') || {}).innerText || '', vazio: (document.querySelector('.chempty, .chola p') || {}).innerText || '', logo: !!document.querySelector('.chh .avofc') }));
  check('tocar abre a conversa com a conta oficial (logo e nome UniRad)', /UniRad/.test(ch.head) && ch.logo, JSON.stringify(ch));
  check('conversa nova: "Fale direto com a equipe do UniRad."', ch.vazio === 'Fale direto com a equipe do UniRad.', ch.vazio);
  await P1.c.close();
  for (const [n, x] of [['sem plano', N], ['plano vencido', V], ['estudante', E]]) {
    const Q = await abre(x); await perfil(Q.pg);
    const q = await Q.pg.evaluate(() => ({ sup: !!document.querySelector('[data-action="open-suporte"]'), fb: !!document.querySelector('[data-action="open-fb"]') }));
    check(`${n}: sem "Suporte direto UniRad", com o "Reportar problema ou sugestão" de hoje`, !q.sup && q.fb, JSON.stringify(q));
    await Q.c.close();
  }
  const Fu = await abre(F); await perfil(Fu.pg);
  check('fundador (conta pessoal): sem a opção (ele é quem responde)', await Fu.pg.evaluate(() => !document.querySelector('[data-action="open-suporte"]')));
  await Fu.c.close();
  const Fo = await abre(F, true);
  await Fo.pg.evaluate(() => document.querySelector('[data-action="open-inbox"]').click()); await sleep(2200);
  const et = await Fo.pg.evaluate(({ c, n }) => { const r = (id) => document.querySelector(`.chrow[data-id="${id}"]`); return { c: !!(r(c) && r(c).querySelector('.chplano')), cTxt: r(c) ? r(c).innerText : '', n: !!(r(n) && r(n).querySelector('.chplano')), nTem: !!r(n) }; }, { c: sC.d.id, n: cvN.d.id });
  check('Mensagens do UniRad na tela: etiqueta "Plano" em quem tem plano', et.c && /Plano/.test(et.cTxt), JSON.stringify(et));
  check('Mensagens do UniRad na tela: sem etiqueta em quem não tem plano', et.nTem && !et.n);
  await Fo.c.close();

  check('nenhuma tabela ou índice novo', rows("SELECT COUNT(*) AS n FROM sqlite_master WHERE type IN ('table', 'index')")[0].n === tabelas0);
  check('sem erros de JavaScript', !errs.length, errs.join(' | ').slice(0, 300));
  rows(`UPDATE users SET is_admin = 0 WHERE id = '${F.id}'`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
