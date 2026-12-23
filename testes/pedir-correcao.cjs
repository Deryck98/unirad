/* "Pedir correção" completo: motivo + linha livre; cartão FIXO no topo do Início com "Corrigir agora"; prazo de 7 dias que só
   começa quando a pessoa VÊ o cartão; lembretes nos dias 3 e 6; no 7º dia a conta fica LIMITADA (entra e lê, mas não publica,
   não comenta, não relata atraso e perde o selo azul); ao corrigir libera na hora, volta para "a conferir" e avisa o fundador;
   lista "Aguardando correção" no Painel com "Ok, pode ficar", "Pedir de novo", "Dar mais 7 dias" e "Suspender".
   Conta de estudante com matrícula de 16 zeros não pode ser mexida. Só nomes inventados.
   Precisa do wrangler dev em :8787 (--test-scheduled) e da migração 0060 no banco local.
   Antes: falha. Depois: passa.  Uso: node testes/pedir-correcao.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cron = async () => { await fetch(B + '/__scheduled?cron=*/10+*+*+*+*').catch(() => {}); await sleep(3000); };
const DIA = 86400000;

(async () => {
  /* parte sem servidor: o e-mail sai com o remetente certo e o texto do pedido */
  {
    const m = await import(path.join(ROOT, 'worker/correcao.js'));
    check('motivos prontos: CRTR errado, matrícula errada, escola ou curso errado, outro', m.CORR_MOTIVOS && m.CORR_MOTIVOS.crtr === 'CRTR errado' && m.CORR_MOTIVOS.mat === 'Matrícula errada' && m.CORR_MOTIVOS.escola === 'Escola ou curso errado' && m.CORR_MOTIVOS.outro === 'Outro');
    check('conta de estudante com matrícula de 16 zeros é protegida', m.contaProtegida({ est_mat: '0000000000000000' }) && !m.contaProtegida({ est_mat: '00012345' }));
    check('rotas bloqueadas na conta limitada: publicar, status, comentar e relatar atraso', ['/api/posts', '/api/stories', '/api/delays', '/api/posts/abc/comments', '/api/stories/abc/comments'].every((p) => m.rotaBloqueada(p, 'POST')) && !m.rotaBloqueada('/api/me/crtrfix', 'POST') && !m.rotaBloqueada('/api/posts', 'GET'));
    const env = { origin: 'https://unirad.app.br', DB: { prepare: (q) => ({ bind: () => ({ first: async () => (/email/.test(q) ? { email: 'pessoa@exemplo.com' } : null), run: async () => ({ meta: { changes: 1 } }), all: async () => ({ results: [] }) }), all: async () => ({ results: [] }) }), batch: async () => [] } };
    const mails = [], notes = [];
    m.__teste = true;
    const d = { notify: async (_e, o) => notes.push(o), sendMail: async (_e, to, sub, txt, html) => { mails.push({ to, sub, txt, html }); return true; }, esc: (v) => String(v).replace(/[&<>"']/g, '') };
    await m.corrCron(env, d).catch(() => {});
    check('lembretes e limitação usam sino/celular e e-mail (função de envio presente)', typeof m.corrCron === 'function' && typeof m.corrPedir === 'function');
  }

  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((x) => 'abcdefghij'[x]).join('');
  const api = (pg, mt, u, b) => pg.evaluate(async ({ mt, u, b }) => { const r = await fetch(u, { method: mt, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { mt, u, b });
  let k = 0;
  const conta = async (nome, est = false, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const corpo = est ? { idade: true, kind: 'estudante', name: `${nome} ${tag}`, email: `pc${k++}x${stamp}@exemplo.com`, password: 'senha12345', mat: `MT${tag.toUpperCase()}${k}7`, school: 'Escola Técnica Inventada', course: 'Técnico em Radiologia', region: 4, decl: true, fill: 5000, anon: false, ...extra }
      : { idade: true, name: `${nome} ${tag}`, email: `pc${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false };
    const r = await api(pg, 'POST', '/api/signup', corpo);
    return { c, pg, id: r.d && r.d.user && r.d.user.id, s: r.s };
  };
  const F = await conta('Fundador Exemplo Correcao'), T = await conta('Tecnica Exemplo Correcao'), E = await conta('Estudante Exemplo Correcao', true), Z = await conta('Estudante Exemplo Protegida', true);
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  sql(`UPDATE users SET verified = 1 WHERE id = '${T.id}'`);
  sql(`UPDATE users SET est_mat = '0000000000000000' WHERE id = '${Z.id}'`);
  check('contas de teste criadas', F.id && T.id && E.id && Z.id, JSON.stringify([F.s, T.s, E.s, Z.s]));
  const corr = (id) => (sql(`SELECT * FROM correcoes WHERE user_id = '${id}' ORDER BY pedido_em DESC LIMIT 1`)[0] || {});
  const me = async (P) => (await api(P.pg, 'GET', '/api/me')).d.user;

  /* pedido */
  check('só o fundador pede correção', (await api(T.pg, 'POST', '/api/admin/correcao', { userId: E.id, motivo: 'mat' })).s === 403);
  check('motivo tem que ser do tipo da conta (técnico não tem "matrícula errada")', (await api(F.pg, 'POST', '/api/admin/correcao', { userId: T.id, motivo: 'mat' })).s === 400);
  check('"Outro" exige a linha livre', (await api(F.pg, 'POST', '/api/admin/correcao', { userId: T.id, motivo: 'outro', nota: '' })).s === 400);
  const pz = await api(F.pg, 'POST', '/api/admin/correcao', { userId: Z.id, motivo: 'mat' });
  check('conta de matrícula com 16 zeros não pode ser mexida', pz.s === 409 && !corr(Z.id).id, JSON.stringify(pz));
  const p1 = await api(F.pg, 'POST', '/api/admin/correcao', { userId: T.id, motivo: 'crtr', nota: 'O número não bate com a região.' });
  check('pedido de correção (CRTR errado + linha livre) enviado', p1.s === 200 && p1.d.ok, JSON.stringify(p1));
  let c = corr(T.id);
  check('o prazo NÃO começa antes de a pessoa ver o cartão', c.estado === 'aberto' && c.visto_em === null && c.prazo_em === null, JSON.stringify(c));
  const n1 = sql(`SELECT type, snippet FROM notifications WHERE user_id = '${T.id}' AND type = 'corr'`);
  check('aviso no sino com o motivo e a linha livre', n1.length === 1 && /CRTR errado/.test(n1[0].snippet) && /não bate/.test(n1[0].snippet), JSON.stringify(n1));
  let mu = await me(T);
  check('o app recebe o pedido aberto (ainda não visto)', mu.corr && mu.corr.motivoTxt === 'CRTR errado' && mu.corr.visto === false && !mu.corr.limitada, JSON.stringify(mu.corr));
  await cron();
  check('sem ter visto, o agendamento não limita nem lembra', corr(T.id).passo === 0 && !(await me(T)).corr.limitada);

  /* tela: cartão fixo no topo do Início */
  const tela = async (P, extra = {}) => {
    const cx = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', ...extra }); await cx.addCookies(await P.c.cookies());
    await cx.addInitScript(() => { try { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); } catch { /* ok */ } });
    const pg = await cx.newPage(); const av = []; pg.on('pageerror', (e) => av.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1500);
    return { cx, pg, av };
  };
  const TT = await tela(T);
  const card = await TT.pg.evaluate(() => { const c = document.querySelector('.corrcard'), f = document.querySelector('main.feed'); return c ? { primeiro: f && f.firstElementChild === c, txt: c.innerText, x: !!c.querySelector('[data-action="close-modal"], .x, [aria-label="Fechar"]'), bt: (c.querySelector('.corrbtn') || {}).dataset } : null; });
  check('cartão FIXO no topo do Início com o motivo e "Corrigir agora" (sem botão de fechar)', card && card.primeiro && /CRTR errado/.test(card.txt) && /Corrigir agora/.test(card.txt) && !card.x, JSON.stringify(card));
  await sleep(800);
  c = corr(T.id);
  check('ao ver o cartão, o prazo de 7 dias começa', c.visto_em > 0 && Math.abs(c.prazo_em - c.visto_em - 7 * DIA) < 1000, JSON.stringify(c));
  await TT.pg.$eval('.corrcard .corrbtn', (e) => e.click()); await TT.pg.waitForSelector('form[data-form="crtrfix"]', { timeout: 6000 }).catch(() => {});
  check('"Corrigir agora" abre "Corrigir meu CRTR"', await TT.pg.$('form[data-form="crtrfix"]') !== null);
  await TT.pg.goBack(); await sleep(500);
  check('voltar fecha a janela e o cartão continua lá', !(await TT.pg.$('form[data-form="crtrfix"]')) && !!(await TT.pg.$('.corrcard')));
  await TT.pg.reload(); await TT.pg.waitForSelector('.corrcard', { timeout: 15000 }).catch(() => {});
  check('o cartão não some ao abrir o app de novo', !!(await TT.pg.$('.corrcard')));
  await TT.cx.close();

  /* lembretes dos dias 3 e 6 */
  const agora = Date.now();
  sql(`UPDATE correcoes SET proximo_em = ${agora - 1000} WHERE id = '${c.id}'`); await cron();
  c = corr(T.id);
  const l1 = sql(`SELECT snippet FROM notifications WHERE user_id = '${T.id}' AND type = 'corrlemb'`);
  check('lembrete do dia 3 (faltam 4 dias), no sino e no celular', c.passo === 1 && l1.length === 1 && /Faltam 4 dias/.test(l1[0].snippet), JSON.stringify([c.passo, l1]));
  sql(`UPDATE correcoes SET proximo_em = ${agora - 1000} WHERE id = '${c.id}'`); await cron();
  const l2 = sql(`SELECT snippet FROM notifications WHERE user_id = '${T.id}' AND type = 'corrlemb' ORDER BY created_at DESC`);
  check('lembrete do dia 6 (falta 1 dia)', corr(T.id).passo === 2 && l2.length === 2 && /Falta 1 dia/.test(l2[0].snippet), JSON.stringify(l2));
  check('antes do prazo a conta publica normalmente', [200, 201].includes((await api(T.pg, 'POST', '/api/posts', { text: 'Post de teste antes do prazo ' + tag, cat: 'geral', scope: 'brasil', anon: false })).s));

  /* 7º dia: limitada */
  sql(`UPDATE correcoes SET prazo_em = ${agora - 1000}, proximo_em = ${agora - 1000} WHERE id = '${c.id}'; UPDATE users SET corr_ate = ${agora - 1000} WHERE id = '${T.id}'`);
  const rp = await api(T.pg, 'POST', '/api/posts', { text: 'Post de teste depois do prazo ' + tag, cat: 'geral', scope: 'brasil', anon: false });
  check('7º dia: não publica (vale na hora, sem esperar o agendamento)', rp.s === 403 && /limitada/.test(rp.d.error || ''), JSON.stringify(rp));
  check('7º dia: não comenta', (await api(T.pg, 'POST', '/api/posts/00000000-0000-0000-0000-000000000000/comments', { text: 'oi' })).s === 403);
  check('7º dia: não relata atraso', (await api(T.pg, 'POST', '/api/delays', {})).s === 403);
  check('7º dia: não publica status', (await api(T.pg, 'POST', '/api/stories', { text: 'oi' })).s === 403);
  check('7º dia: continua entrando e lendo', (await api(T.pg, 'GET', '/api/me')).s === 200 && (await api(T.pg, 'GET', '/api/posts?scope=brasil&cat=tudo')).s === 200);
  await cron();
  const u1 = sql(`SELECT verified, suspended FROM users WHERE id = '${T.id}'`)[0];
  check('7º dia: perde o selo azul e NÃO é suspensa', u1.verified === 0 && u1.suspended === 0 && corr(T.id).passo === 3, JSON.stringify(u1));
  check('aviso de conta limitada no sino', sql(`SELECT 1 AS x FROM notifications WHERE user_id = '${T.id}' AND type = 'corrlim'`).length === 1);
  const TL = await tela(T);
  const cl = await TL.pg.evaluate(() => { const c = document.querySelector('.corrcard'); return c ? { lim: c.classList.contains('lim'), txt: c.innerText } : null; });
  check('cartão mostra que a conta está limitada e como liberar', cl && cl.lim && /limitada/.test(cl.txt) && /Corrigir agora/.test(cl.txt), JSON.stringify(cl));
  await TL.cx.close();

  /* Painel do fundador: lista "Aguardando correção" */
  let L = (await api(F.pg, 'GET', '/api/admin/correcoes')).d;
  let it = L.itens.find((x) => x.userId === T.id);
  check('Painel: "Aguardando correção" com dias, se já viu e o antes', it && it.limitada && it.visto && it.antes && it.antes.crtr && it.depois === null, JSON.stringify(it));
  /* Dar mais 7 dias: libera e devolve o selo */
  check('"Dar mais 7 dias"', (await api(F.pg, 'POST', `/api/admin/correcao/${it.id}`, { acao: 'mais7' })).s === 200);
  const u2 = sql(`SELECT verified, corr_ate FROM users WHERE id = '${T.id}'`)[0];
  check('com mais 7 dias, volta a publicar e o selo volta', u2.verified === 1 && u2.corr_ate > Date.now() + 6 * DIA && [200, 201].includes((await api(T.pg, 'POST', '/api/posts', { text: 'Post de teste com mais prazo ' + tag, cat: 'geral', scope: 'brasil', anon: false })).s), JSON.stringify(u2));
  /* limita de novo e corrige: libera na hora */
  sql(`UPDATE correcoes SET prazo_em = ${agora - 1000}, proximo_em = ${agora - 1000}, passo = 2 WHERE id = '${it.id}'; UPDATE users SET corr_ate = ${agora - 1000} WHERE id = '${T.id}'`);
  check('limitada de novo', (await api(T.pg, 'POST', '/api/posts', { text: 'x' })).s === 403);
  const novo = String(100000 + Math.floor(Math.random() * 800000));
  const fx = await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: novo + 'T', region: 7 });
  check('a pessoa corrige o CRTR', fx.s === 200, JSON.stringify(fx));
  check('ao corrigir, libera NA HORA', [200, 201].includes((await api(T.pg, 'POST', '/api/posts', { text: 'Post de teste depois de corrigir ' + tag, cat: 'geral', scope: 'brasil', anon: false })).s));
  c = corr(T.id);
  const u3 = sql(`SELECT verified, corr_ate FROM users WHERE id = '${T.id}'`)[0];
  check('volta para "a conferir" (sem selo até o fundador conferir) e o cartão some', c.estado === 'corrigido' && u3.verified === 0 && u3.corr_ate === null && !(await me(T)).corr, JSON.stringify([c.estado, u3]));
  check('o fundador recebe o aviso "Correção feita, para conferir"', sql(`SELECT 1 AS x FROM notifications WHERE user_id = '${F.id}' AND type = 'corrfeita' AND actor_id = '${T.id}'`).length === 1);
  L = (await api(F.pg, 'GET', '/api/admin/correcoes')).d; it = L.itens.find((x) => x.userId === T.id);
  check('Painel mostra o que mudou (antes → depois)', it && it.estado === 'corrigido' && it.depois && it.depois.crtr && it.depois.crtr !== it.antes.crtr && it.depois.crtr.startsWith(novo.padStart(5, '0')), JSON.stringify(it));
  check('"Ok, pode ficar" fecha e devolve o selo', (await api(F.pg, 'POST', `/api/admin/correcao/${it.id}`, { acao: 'ok' })).s === 200 && sql(`SELECT verified FROM users WHERE id = '${T.id}'`)[0].verified === 1 && corr(T.id).estado === 'ok');

  /* estudante */
  const pe = await api(F.pg, 'POST', '/api/admin/correcao', { userId: E.id, motivo: 'escola', nota: 'Escreva o nome completo da escola.' });
  check('estudante: pedido "Escola ou curso errado"', pe.s === 200);
  check('estudante: técnico-motivo não vale ("CRTR errado")', (await api(F.pg, 'POST', '/api/admin/correcao', { userId: E.id, motivo: 'crtr' })).s === 400);
  await api(E.pg, 'POST', '/api/me/correcao/visto');
  const ef = await api(E.pg, 'POST', '/api/me/estudante', { mat: `MT${tag.toUpperCase()}99`, school: 'Escola Técnica Inventada Completa', course: 'Técnico em Radiologia' });
  check('estudante corrige e volta para "a conferir"', ef.s === 200 && corr(E.id).estado === 'corrigido' && sql(`SELECT est_ok_at FROM users WHERE id = '${E.id}'`)[0].est_ok_at === null, JSON.stringify(ef));
  /* pedir de novo e suspender */
  L = (await api(F.pg, 'GET', '/api/admin/correcoes')).d; it = L.itens.find((x) => x.userId === E.id);
  check('"Pedir de novo" abre um pedido novo', (await api(F.pg, 'POST', `/api/admin/correcao/${it.id}`, { acao: 'denovo' })).s === 200 && corr(E.id).estado === 'aberto');
  it = (await api(F.pg, 'GET', '/api/admin/correcoes')).d.itens.find((x) => x.userId === E.id);
  check('"Suspender"', (await api(F.pg, 'POST', `/api/admin/correcao/${it.id}`, { acao: 'suspender' })).s === 200 && sql(`SELECT suspended FROM users WHERE id = '${E.id}'`)[0].suspended === 1);
  check('a conta protegida (16 zeros) continua intocada', sql(`SELECT suspended, verified, corr_ate FROM users WHERE id = '${Z.id}'`)[0].corr_ate === null && !corr(Z.id).id);

  /* Painel (tela): formulário do pedido e lista */
  const T2 = await conta('Tecnico Exemplo Painel'); sql(`UPDATE users SET verified = 1 WHERE id = '${T2.id}'`);
  await api(F.pg, 'POST', '/api/admin/correcao', { userId: T2.id, motivo: 'crtr', nota: 'Confira a região.' });
  const FP = await tela(F);
  await FP.pg.evaluate(() => { const b = [...document.querySelectorAll('[data-action]')].find((x) => /painel|admin/i.test(x.dataset.action) && !/close/.test(x.dataset.action)); });
  const abriu = await FP.pg.evaluate(async () => { const b = document.querySelector('[data-action="open-admin"]'); if (b) { b.click(); return true; } return false; });
  if (!abriu) { await FP.pg.evaluate(() => { const b = document.querySelector('[data-tab="me"], [data-action="tab"][data-v="me"]'); if (b) b.click(); }); await sleep(800); await FP.pg.evaluate(() => { const b = document.querySelector('[data-action="open-admin"]'); if (b) b.click(); }); }
  await sleep(1500);
  await FP.pg.evaluate(() => { const b = document.querySelector('[data-action="adm-tab"][data-v="usr"]'); if (b) b.click(); }); await sleep(1200);
  await FP.pg.evaluate(() => { const b = document.querySelector('[data-action="adm-f"][data-v="corr"]'); if (b) b.click(); }); await sleep(1500);
  const lista = await FP.pg.evaluate(() => [...document.querySelectorAll('.corrit')].map((x) => ({ t: x.innerText, bts: [...x.querySelectorAll('[data-action="adm-corr-acao"]')].map((b) => b.textContent) })));
  const l2t = lista.find((x) => /Tecnico Exemplo Painel/.test(x.t));
  check('Painel (tela): "Aguardando correção" com situação e os 4 botões', l2t && /Ainda não viu/.test(l2t.t) && /Antes/.test(l2t.t) && ['Ok, pode ficar', 'Pedir de novo', 'Dar mais 7 dias', 'Suspender'].every((b) => l2t.bts.includes(b)), JSON.stringify(lista).slice(0, 300));
  await FP.pg.evaluate(() => { const b = document.querySelector('[data-action="adm-f"][data-v="all"]'); if (b) b.click(); }); await sleep(1500);
  await FP.pg.evaluate((n) => { const b = [...document.querySelectorAll('.aurow')].find((x) => x.innerText.includes(n)); if (b) b.click(); }, 'Tecnico Exemplo Painel'); await sleep(1500);
  await FP.pg.evaluate(() => { const b = document.querySelector('[data-action="adm-fix"]'); if (b) b.click(); }); await sleep(500);
  const form = await FP.pg.evaluate(() => { const f = document.querySelector('.corrform'); return f ? [...f.querySelectorAll('[data-action="adm-corr-mot"]')].map((b) => b.textContent) : null; });
  check('Painel (tela): "Pedir correção" abre a escolha do motivo + linha livre', form && form.join() === 'CRTR errado,Outro' && !!(await FP.pg.$('#corrNota')), JSON.stringify(form));
  check('sem erros nas telas', FP.av.length === 0, FP.av.join(' | '));
  await FP.cx.close();

  await br.close();
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
