/* UniRad Cursos, fase 1: painel do vendedor e do fundador (dez/2026).
   Vendedor: aba Cursos → "Meus cursos": cada curso com estado (em análise, aprovado, recusado, precisa de correção),
   o motivo, os cliques em "Ver curso", editar (volta para análise) e apagar; o plano Destaque com o preço escolhido
   pelo fundador e o plano Destaque. Fundador: Painel → aba Cursos: fila "Cursos para aprovar"
   (aprovar, recusar com motivo, pedir correção), vendedores com cursos e cliques, "Dar selo Vendedor conferido",
   "Ativar Destaque" (o primeiro mês é grátis) e o preço do plano. Toque simulado em 390 e 360 px, claro e escuro.
   Antes (código antigo): falha. Depois: passa.
   Uso: node testes/cursos-painel.cjs (servidor local ligado, migração 0047 no banco local; CAPTURA=1 salva em previas/cursos) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = !!process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'cursos');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const REG = 16, LINK = 'https://cursos.exemplo.com/painel';

(async () => {
  try { sql('DELETE FROM pw_log'); } catch {}
  try { sql("DELETE FROM curso_cliques WHERE curso_id IN (SELECT id FROM cursos WHERE titulo LIKE '%Inventad%')"); sql("DELETE FROM cursos WHERE titulo LIKE '%Inventad%'"); sql("DELETE FROM config WHERE k = 'cursos:destaque_preco'"); } catch {}
  if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `cp${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d; if (!me || !me.user) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user && me.user.id, nome };
  };
  const V = await conta('Gil Vendedor'), C = await conta('Caio Comprador'), F = await conta('Fundador Teste Cursos');
  const E = await conta('Edu Estudante', { kind: 'estudante', mat: `CP${stamp % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  const novo = async (w, titulo, extra = {}) => (await api(w.pg, 'POST', '/api/cursos', { titulo, descricao: 'Curso de teste com certificado.', modalidade: 'online', link: LINK, ...extra })).d;
  const sfx = stamp % 100000;
  const A = await novo(V, `Curso Inventado Aprovado ${sfx}`, { preco: '150' });
  const Bc = await novo(V, `Curso Inventado Corrigir ${sfx}`, { modalidade: 'presencial', cidade: 'Cidade Inventada' });

  /* servidor */
  let r = await api(V.pg, 'GET', '/api/cursos/admin'); const r2 = await api(V.pg, 'POST', `/api/cursos/${A.id}/decisao`, { acao: 'aprovar' });
  check('só o fundador vê a fila e decide (403 para os outros)', r.s === 403 && r2.s === 403, `${r.s} ${r2.s}`);
  r = await api(F.pg, 'GET', '/api/cursos/admin');
  check('fundador: fila com os cursos em análise e lista de vendedores', r.s === 200 && r.d.fila.some((c) => c.id === A.id) && r.d.vendedores.some((v) => v.id === V.id && v.cursos.length >= 2), r.tx.slice(0, 200));
  r = await api(F.pg, 'POST', `/api/cursos/${Bc.id}/decisao`, { acao: 'recusar', motivo: '' });
  check('recusar sem motivo não vale', r.s === 400, r.tx.slice(0, 120));
  r = await api(F.pg, 'POST', `/api/cursos/${A.id}/decisao`, { acao: 'aprovar' });
  const nt = rows(`SELECT snippet FROM notifications WHERE user_id = '${V.id}' AND type = 'notice' ORDER BY created_at DESC LIMIT 1`)[0];
  check('aprovar: o curso vai para a vitrine e quem vende recebe o aviso', r.d && r.d.estado === 'aprovado' && nt && /foi aprovado/.test(nt.snippet), JSON.stringify([r.d, nt]));
  r = await api(F.pg, 'POST', `/api/cursos/${Bc.id}/decisao`, { acao: 'corrigir', motivo: 'Falta a carga horária' });
  check('pedir correção grava o motivo', r.d && r.d.estado === 'correcao' && rows(`SELECT motivo FROM cursos WHERE id = '${Bc.id}'`)[0].motivo === 'Falta a carga horária', r.tx.slice(0, 120));
  await api(C.pg, 'POST', `/api/cursos/${A.id}/clique`);
  r = await api(V.pg, 'GET', '/api/cursos/meus');
  const ma = r.d && r.d.cursos.find((c) => c.id === A.id), mb = r.d && r.d.cursos.find((c) => c.id === Bc.id);
  check('Meus cursos: estado, motivo e cliques de cada curso; mês grátis ainda disponível', ma && ma.estado === 'aprovado' && ma.cliques === 1 && mb && mb.estado === 'correcao' && mb.motivo === 'Falta a carga horária' && r.d.vendedor.gratis === true && r.d.preco === null, r.tx.slice(0, 300));
  r = await api(V.pg, 'PUT', `/api/cursos/${Bc.id}`, { titulo: `Curso Inventado Corrigido ${sfx}`, descricao: 'Agora com carga horária de 8 horas.', modalidade: 'presencial', cidade: 'Cidade Inventada', link: LINK });
  const eb = rows(`SELECT estado, motivo, slug, titulo FROM cursos WHERE id = '${Bc.id}'`)[0];
  check('editar volta para a análise e o link do curso não muda', r.s === 200 && eb.estado === 'analise' && eb.motivo === null && eb.slug === Bc.slug && /Corrigido/.test(eb.titulo), JSON.stringify(eb));
  r = await api(C.pg, 'PUT', `/api/cursos/${A.id}`, { titulo: 'Curso Inventado Invasor', descricao: 'Não é meu curso.', modalidade: 'online', link: LINK });
  const rdel = await api(C.pg, 'DELETE', `/api/cursos/${A.id}`);
  check('outra pessoa não edita nem apaga o curso (404)', r.s === 404 && rdel.s === 404, `${r.s} ${rdel.s}`);
  r = await api(F.pg, 'PUT', '/api/cursos/admin/preco', { preco: '29,90' });
  check('preço do plano Destaque escolhido pelo fundador', r.d && r.d.preco === 2990 && (await api(V.pg, 'GET', '/api/cursos/meus')).d.preco === 2990, r.tx.slice(0, 120));
  r = await api(F.pg, 'POST', `/api/cursos/vendedor/${V.id}`, { conferido: true });
  check('Dar selo Vendedor conferido: aparece nos cursos', r.d && r.d.conferido === true && (await api(C.pg, 'GET', `/api/cursos/s/${A.slug}`)).d.curso.conferido === true, r.tx.slice(0, 120));
  r = await api(F.pg, 'POST', `/api/cursos/vendedor/${V.id}`, { destaque: 'ativar' });
  const ate1 = r.d && r.d.destaque;
  check('Ativar Destaque: 1 mês, o primeiro grátis', r.d && r.d.gratis === true && ate1 > Date.now() + 29 * 86400000 && ate1 < Date.now() + 31 * 86400000, r.tx.slice(0, 160));
  r = await api(F.pg, 'POST', `/api/cursos/vendedor/${V.id}`, { destaque: 'ativar' });
  check('Ativar de novo: soma mais 1 mês (sem ser grátis)', r.d && r.d.gratis === false && r.d.destaque > ate1 + 29 * 86400000, r.tx.slice(0, 160));
  r = await api(C.pg, 'GET', '/api/cursos');
  check('vendedor em Destaque: o curso dele vem primeiro', r.d.cursos[0] && r.d.cursos[0].vendedor.id === V.id && r.d.cursos[0].destaque === true, JSON.stringify(r.d.cursos.slice(0, 2).map((c) => [c.titulo, c.destaque])));
  r = await api(F.pg, 'POST', `/api/cursos/vendedor/${V.id}`, { destaque: 'tirar' });
  const rv = await api(C.pg, 'GET', '/api/cursos');
  check('Tirar Destaque: o curso continua na vitrine, só sai do topo', r.d && r.d.destaque === null && rv.d.cursos.some((c) => c.id === A.id && !c.destaque), r.tx.slice(0, 120));
  r = await api(F.pg, 'POST', `/api/cursos/vendedor/${E.id}`, { conferido: true });
  check('estudante não vira vendedor', r.s === 400, r.tx.slice(0, 120));

  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const ctx = async (who, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    await c.addCookies(await who.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_relatou', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500); await pg.waitForSelector('.pill[data-c="cursos"]', { timeout: 10000 }).catch(() => {});
    const tap = async (sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await sleep(200); const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(700); };
    return { c, pg, av, tap };
  };
  const larg = (pg) => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const nomeCap = (n) => n.replace(' ', '-');

  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    sql('DELETE FROM pw_log'); /* o limite de 10 cursos por dia vale para o vendedor de teste também */
    const D = await novo(V, `Curso Inventado Apagar ${n} ${sfx}`), Q = await novo(V, `Curso Inventado Fila ${n} ${sfx}`), Q2 = await novo(V, `Curso Inventado Fila Dois ${n} ${sfx}`);
    sql("DELETE FROM feedback WHERE text LIKE 'Quero o plano Destaque%'");
    /* vendedor: aba Cursos → Meus cursos */
    const X = await ctx(V, W, H, tema), pg = X.pg;
    await X.tap('.pill[data-c="cursos"]'); await pg.waitForSelector('[data-action="cu-meus"]', { timeout: 8000 }).catch(() => {});
    await X.tap('[data-action="cu-meus"]'); await pg.waitForSelector('.cumeu', { timeout: 8000 }).catch(() => {}); await sleep(400);
    const mm = await pg.evaluate(() => ({ t: (document.querySelector('.sheet h3') || {}).textContent, itens: [...document.querySelectorAll('.cumeu')].map((e) => e.textContent.replace(/\s+/g, ' ')), dest: (document.querySelector('.cudest') || {}).textContent || '', conf: !!document.querySelector('.cuconfp .cuconf') }));
    const itA = mm.itens.find((t) => t.includes(`Aprovado ${sfx}`)) || '', itQ = mm.itens.find((t) => t.includes(`Fila ${n} ${sfx}`)) || '';
    check(`${n}: Meus cursos lista cada curso com o estado e os cliques`, mm.t === 'Meus cursos' && /Aprovado/.test(itA) && /1 clique em "Ver curso"/.test(itA) && /Em análise/.test(itQ) && /0 cliques/.test(itQ), JSON.stringify(mm).slice(0, 400));
    check(`${n}: Plano Destaque com o preço do fundador e o selo Vendedor conferido`, /Plano Destaque: seu curso na frente/.test(mm.dest) && /R\$ 29,90\/mês/.test(mm.dest) && /Ver benefícios/.test(mm.dest) && mm.conf, mm.dest);
    check(`${n}: Meus cursos sem rolagem para o lado`, (await larg(pg)) <= 0);
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `meus-cursos-${nomeCap(n)}.png`) });
    /* o mês grátis do Destaque já foi usado por este vendedor: aparece o Pix (testes/pix-basico.cjs) */
    check(`${n}: mês grátis já usado: "Quero o Destaque" pelo Pix, sem "Quero o mês grátis"`, !!(await pg.$('.cudest .btn[data-action="pg-destaque"]')) && !/grátis/.test(mm.dest));
    /* editar */
    await X.tap(`[data-action="cu-editar"][data-id="${Q.id}"]`); await pg.waitForSelector('form[data-form="cursonew"]', { timeout: 6000 }).catch(() => {});
    const fe = await pg.evaluate(() => ({ t: (document.querySelector('.sheet h3') || {}).textContent, v: (document.querySelector('form[data-form="cursonew"] input[name="titulo"]') || {}).value, b: (document.querySelector('form[data-form="cursonew"] button[type="submit"]') || {}).textContent }));
    check(`${n}: Editar abre o formulário preenchido com "Salvar e reenviar"`, fe.t === 'Editar curso' && (fe.v || '').includes(`Fila ${n}`) && fe.b === 'Salvar e reenviar', JSON.stringify(fe));
    if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, 'editar-curso-390-claro.png') });
    await pg.fill('form[data-form="cursonew"] textarea[name="descricao"]', 'Descrição corrigida pelo vendedor.');
    await X.tap('form[data-form="cursonew"] button[type="submit"]'); await sleep(2000);
    const qd = rows(`SELECT descricao, estado FROM cursos WHERE id = '${Q.id}'`)[0];
    const deVolta = await pg.evaluate(() => (document.querySelector('.sheet h3') || {}).textContent);
    check(`${n}: salvar grava, deixa em análise e volta para Meus cursos`, qd && qd.descricao === 'Descrição corrigida pelo vendedor.' && qd.estado === 'analise' && deVolta === 'Meus cursos', JSON.stringify([qd, deVolta]));
    /* apagar: dois toques */
    await X.tap(`[data-action="cu-apagar"][data-id="${D.id}"]`);
    const pede = await pg.$eval(`[data-action="cu-apagar"][data-id="${D.id}"]`, (b) => b.textContent).catch(() => '');
    const aindaLa = rows(`SELECT COUNT(*) AS n FROM cursos WHERE id = '${D.id}'`)[0].n;
    await X.tap(`[data-action="cu-apagar"][data-id="${D.id}"]`); await sleep(1200);
    check(`${n}: apagar pede um segundo toque e então apaga`, pede === 'Toque de novo para apagar' && aindaLa === 1 && rows(`SELECT COUNT(*) AS n FROM cursos WHERE id = '${D.id}'`)[0].n === 0 && !(await pg.$(`[data-action="cu-apagar"][data-id="${D.id}"]`)), pede);
    /* voltar: Meus cursos → vitrine → Início */
    await pg.goBack(); await sleep(600); const b1 = await pg.evaluate(() => !!document.querySelector('.cufil') && !document.querySelector('.cumeu'));
    await pg.goBack(); await sleep(600); const b2 = await pg.evaluate(() => !document.querySelector('.sheet'));
    check(`${n}: o voltar volta um passo (Meus cursos → vitrine → Início)`, b1 && b2, JSON.stringify([b1, b2]));
    check(`${n}: sem erro nem bloqueio (vendedor)`, !X.av.length, X.av.join(' | '));
    await X.c.close();

    /* fundador: Painel → aba Cursos */
    const Y = await ctx(F, W, H, tema), py = Y.pg;
    await Y.tap('nav [data-action="tab"][data-t="perfil"]'); await py.waitForSelector('main.prof [data-action="open-admin"]', { timeout: 8000 }).catch(() => {});
    await Y.tap('main.prof [data-action="open-admin"]'); await sleep(1200);
    await Y.tap('[data-action="adm-tab"][data-v="cur"]'); await py.waitForSelector('.cufila, .cuvend', { timeout: 10000 }).catch(() => {}); await sleep(500);
    const pa = await py.evaluate((ids) => ({ fila: [...document.querySelectorAll('.cufila')].map((e) => e.textContent), q: !!document.querySelector(`[data-action="adm-cu-ok"][data-id="${ids[0]}"]`), corr: !!document.querySelector(`[data-action="adm-cu-mot"][data-acao="corrigir"][data-id="${ids[0]}"]`), rec: !!document.querySelector(`[data-action="adm-cu-mot"][data-acao="recusar"][data-id="${ids[0]}"]`), vend: [...document.querySelectorAll('.cuvend')].map((e) => e.textContent.replace(/\s+/g, ' ')), preco: (document.getElementById('cuPrecoIn') || {}).value }), [Q2.id]);
    const vV = pa.vend.find((t) => t.includes('Gil Vendedor')) || '';
    check(`${n}: aba Cursos do Painel: fila com Aprovar, Pedir correção e Recusar`, pa.q && pa.corr && pa.rec && pa.fila.some((t) => t.includes(`Fila Dois ${n}`)), JSON.stringify(pa).slice(0, 300));
    check(`${n}: vendedores com cursos, cliques, selo e Destaque`, /clique/.test(vV) && /Tirar selo Vendedor conferido/.test(vV) && /Ativar Destaque \(1 mês\)|Mais 1 mês de Destaque/.test(vV) && pa.preco === '29,90', vV.slice(0, 300));
    check(`${n}: Painel sem rolagem para o lado`, (await larg(py)) <= 0);
    if (CAP && (n === '390 claro' || n === '360 escuro')) await py.screenshot({ path: path.join(PREV, `painel-cursos-${nomeCap(n)}.png`) });
    /* pedir correção com motivo */
    await Y.tap(`[data-action="adm-cu-mot"][data-acao="corrigir"][data-id="${Q2.id}"]`); await py.waitForSelector('#cuMotTx', { timeout: 4000 }).catch(() => {});
    await py.fill('#cuMotTx', 'Coloque a carga horária');
    await Y.tap('[data-action="adm-cu-env"]'); await sleep(1500);
    let q2 = rows(`SELECT estado, motivo FROM cursos WHERE id = '${Q2.id}'`)[0];
    check(`${n}: Pedir correção grava o motivo e tira da fila`, q2.estado === 'correcao' && q2.motivo === 'Coloque a carga horária' && !(await py.$(`[data-action="adm-cu-ok"][data-id="${Q2.id}"]`)), JSON.stringify(q2));
    /* aprovar */
    await py.waitForSelector(`[data-action="adm-cu-ok"][data-id="${Q.id}"]`, { timeout: 6000 }).catch(() => {});
    await Y.tap(`[data-action="adm-cu-ok"][data-id="${Q.id}"]`); await sleep(1500);
    check(`${n}: Aprovar põe o curso na vitrine`, rows(`SELECT estado FROM cursos WHERE id = '${Q.id}'`)[0].estado === 'aprovado');
    /* selo e Destaque */
    /* tirar agora pergunta antes, na janela do app */
    const sim = async () => { await py.waitForSelector('#motivo [data-why="ok"]', { timeout: 4000 }); await sleep(300); await Y.tap('#motivo [data-why="ok"]'); await sleep(1300); };
    const vsel = `.cuvend [data-action="adm-cu-selo"][data-id="${V.id}"]`;
    await Y.tap(vsel); await sim();
    const c1 = rows(`SELECT conferido_at FROM vendedores WHERE user_id = '${V.id}'`)[0].conferido_at;
    await py.waitForSelector(vsel, { timeout: 6000 }).catch(() => {}); await Y.tap(vsel); await sleep(1300);
    const c2 = rows(`SELECT conferido_at FROM vendedores WHERE user_id = '${V.id}'`)[0].conferido_at;
    check(`${n}: "Tirar selo" e "Dar selo Vendedor conferido" funcionam`, c1 === null && c2 > 0, `${c1} ${c2}`);
    await Y.tap(`.cuvend [data-action="adm-cu-dest"][data-v="ativar"][data-id="${V.id}"]`); await sleep(1300);
    const d1 = rows(`SELECT destaque_ate FROM vendedores WHERE user_id = '${V.id}'`)[0].destaque_ate;
    await py.waitForSelector(`.cuvend [data-action="adm-cu-dest"][data-v="tirar"][data-id="${V.id}"]`, { timeout: 6000 }).catch(() => {});
    await Y.tap(`.cuvend [data-action="adm-cu-dest"][data-v="tirar"][data-id="${V.id}"]`); await sim();
    const d2 = rows(`SELECT destaque_ate FROM vendedores WHERE user_id = '${V.id}'`)[0].destaque_ate;
    check(`${n}: "Ativar Destaque" e "Tirar Destaque" funcionam`, d1 > Date.now() && d2 === null, `${d1} ${d2}`);
    /* preço do plano */
    await py.fill('#cuPrecoIn', '19,90'); await Y.tap('[data-action="adm-cu-preco"]'); await sleep(1200);
    const pc = rows("SELECT v FROM config WHERE k = 'cursos:destaque_preco'")[0];
    check(`${n}: salvar o preço do plano`, pc && pc.v === '1990', JSON.stringify(pc));
    await api(F.pg, 'PUT', '/api/cursos/admin/preco', { preco: '29,90' });
    check(`${n}: sem erro nem bloqueio (fundador)`, !Y.av.length, Y.av.join(' | '));
    await Y.c.close();

    /* estudante: sem "Meus cursos" */
    const Z = await ctx(E, W, H, tema);
    await Z.tap('.pill[data-c="cursos"]'); await Z.pg.waitForSelector('.cufil', { timeout: 8000 }).catch(() => {});
    check(`${n}: estudante não tem "Meus cursos" nem "Divulgar"`, !(await Z.pg.$('[data-action="cu-meus"]')) && !(await Z.pg.$('[data-action="cu-novo"]')));
    await Z.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
