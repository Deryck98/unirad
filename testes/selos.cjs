/* Selos e planos pagos: só a ESTRUTURA, sem cobrar nada (dez/2026). Decisões aprovadas pelo fundador:
   1) Cores: azul = CRTR conferido pelo fundador; verde = plano pago ou Cortesia (e conta oficial); amarelo = estudante.
      Anônimo nunca mostra selo. O verde só existe para quem já tem o azul.
   2) Sem tela de compra e sem preço para ninguém: pedir plano é recusado ("em breve").
   3) Cortesia UniRad: o fundador marca a conta no Painel; a pessoa resgata sozinha pelo Perfil; selo verde do Básico,
      sem data e sem mensalidade; sem aviso de vencimento e sem "Renovar"; "Tirar selo" só o fundador.
      Se subir para o Plus pago e o Plus vencer, volta para a Cortesia.
   4) Plano pago: ativar soma 1 mês do fim do prazo (se não venceu) ou de hoje; mês grátis 1 vez por pessoa;
      o selo some sozinho no vencimento; avisos no sino 5 dias antes, no dia e depois, com "Renovar" (tela "em breve").
   5) Painel: aba Selos (Ativar, Recusar, Conversar, Renovar, Lembrar, Tirar selo) e a marcação da Cortesia.
   6) Telas de quem não tem selo verde: nada novo. sw.js v213 ou mais nova. Sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler d1 migrations apply unirad-db --local; npx wrangler dev --port 8787 (em outro terminal)
   e depois: node testes/selos.cjs */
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
const addMonth = (ms) => ms + 30 * DAY; /* cada mês pago (ou o grátis) vale 30 dias */

(async () => {
  check('sw.js v213 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 213);
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  check('migração 0038 só acrescenta (sem DROP, DELETE ou UPDATE)', fs.existsSync(path.join(ROOT, 'migrations/0038_selos.sql')) && !/\b(DROP|DELETE|UPDATE)\b/i.test(fs.readFileSync(path.join(ROOT, 'migrations/0038_selos.sql'), 'utf8').replace(/--.*$/gm, '')));
  const seloTxt = appJs.slice(appJs.indexOf('/* ---------- Selo verde e Cortesia UniRad'), appJs.indexOf('/* ---------- Compra por Pix manual')); /* preços do UniRad só nas telas de compra (Pix) */
  check('nenhum preço em reais nos textos novos do selo', seloTxt.length > 500 && !/R\$|\d+,\d{2}|9,90|19,90/.test(seloTxt));
  const ofcPath = (appJs.match(/const obadgeS = \(\) => `[^`]*?<path d="([^"]+)" fill="#1fa85a"/) || [])[1];
  check('selo verde usa exatamente o desenho do selo oficial (borda ondulada, #1fa85a, certo branco)', !!ofcPath && appJs.includes(`const OFC_SVG = (sz) => \`<svg viewBox="0 0 24 24" width="\${sz}" height="\${sz}" aria-hidden="true"><path d="${ofcPath}" fill="#1fa85a"/><path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff"`));
  check('nada do círculo vazado da prévia (gchk) nem opção de mostrar os dois juntos', !/gchk|SELO_JUNTO/.test(appJs + fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8')));
  const cols = rows("SELECT name FROM pragma_table_info('users') WHERE name IN ('selo_ate','selo_plano','cortesia')").map((r) => r.name).sort().join(',');
  check('banco local tem as colunas e as tabelas novas', cols === 'cortesia,selo_ate,selo_plano' && rows("SELECT name FROM sqlite_master WHERE name IN ('assinaturas','pedidos')").length === 2, cols);
  try { sql('DELETE FROM pw_log'); } catch { /* sem limite para zerar */ }

  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const nova = async () => { const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health'); return { c, pg }; };
  const num = () => String(100000 + Math.floor(Math.random() * 800000)).slice(0, 6);
  const conta = async (nome, extra = {}) => {
    const { c, pg } = await nova();
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `sl${k++}x${stamp}@ex.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false, ...extra });
    return { c, pg, r, id: r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null };
  };
  const me = async (X) => (await api(X.pg, 'GET', '/api/me')).d.user;
  const F = await conta('Fundador Selo'); rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  const A = await conta('Ana Cortesia'), Bp = await conta('Bruno Pago'), C = await conta('Caio Semazul'), O = await conta('Olga Comum');
  const E = await conta('Eva Estudante', { kind: 'estudante', mat: `SL${tag.toUpperCase()}1`, school: 'Escola Técnica Teste', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  check('dados prontos', [F, A, Bp, C, O, E].every((x) => x.r.s === 201), [F, A, Bp, C, O, E].map((x) => x.r.s).join(' '));
  for (const x of [A, Bp, O]) await api(F.pg, 'POST', `/api/admin/users/${x.id}/verify`, { on: true });
  const adm = (acao, d) => api(F.pg, 'POST', '/api/admin/selos/' + acao, d);

  /* ---- ninguém compra nada nesta etapa ---- */
  check('pedido do Básico sem o nome do pagador não entra', (await api(O.pg, 'POST', '/api/selo/pedido', { plano: 'basico' })).s >= 400);
  check('pedir plano que não existe é recusado', (await api(O.pg, 'POST', '/api/selo/pedido', { plano: 'ouro', pagador: 'Fulano Teste' })).s >= 400);
  check('pedir o Plus sem o nome de quem pagou é recusado', (await api(O.pg, 'POST', '/api/selo/pedido', { plano: 'plus' })).s >= 400);
  check('só o fundador abre a aba Selos', (await api(O.pg, 'GET', '/api/admin/selos')).s === 403 && (await adm('cortesia', { id: O.id, on: true }).then(() => api(O.pg, 'POST', '/api/admin/selos/tirar', { id: O.id }))).s === 403);
  await adm('cortesia', { id: O.id, on: false });
  const om = await me(O);
  check('quem tem só o azul: sem selo verde e sem dados de plano', om.verified === true && !om.verde && !om.selo, JSON.stringify({ v: om.verified, g: om.verde, s: om.selo }));

  /* ---- Cortesia UniRad ---- */
  check('Cortesia não pode ser marcada para quem não tem o azul', (await adm('cortesia', { id: C.id, on: true })).s === 409);
  check('Cortesia não pode ser marcada para estudante', (await adm('cortesia', { id: E.id, on: true })).s === 409);
  check('estudante não resgata Cortesia', (await api(E.pg, 'POST', '/api/selo/cortesia', {})).s === 403);
  check('sem marcação, ninguém resgata', (await api(A.pg, 'POST', '/api/selo/cortesia', {})).s === 403);
  check('fundador marca a Cortesia', (await adm('cortesia', { id: A.id, on: true })).s === 200);
  let am = await me(A);
  check('marcada: vê o convite, mas ainda sem selo verde', am.selo && am.selo.convite === true && !am.verde, JSON.stringify(am.selo));
  const nA = (await api(A.pg, 'GET', '/api/notifications?full=1')).d.items || [];
  check('marcada: chega o aviso do presente no sino', nA.some((n) => n.type === 'cortesia'));
  check('marcada aparece na aba Selos, esperando o resgate', ((await api(F.pg, 'GET', '/api/admin/selos')).d.marcadas || []).some((x) => x.id === A.id));
  check('resgate funciona', (await api(A.pg, 'POST', '/api/selo/cortesia', {})).s === 200);
  check('não resgata duas vezes', (await api(A.pg, 'POST', '/api/selo/cortesia', {})).s === 403);
  am = await me(A);
  check('depois do resgate: selo verde na hora, Cortesia sem data', am.verde === 'cortesia:T' && am.selo.cortesia === true && am.selo.ate === null && am.selo.plano === 'basico', JSON.stringify(am.selo));
  const [ua] = rows(`SELECT cortesia, selo_ate FROM users WHERE id = '${A.id}'`), [sa] = rows(`SELECT plano, vence_em FROM assinaturas WHERE user_id = '${A.id}'`);
  check('no banco: cortesia resgatada, selo_ate vazio, assinatura sem vencimento', ua && ua.cortesia === 2 && ua.selo_ate === null && sa && sa.plano === 'cortesia' && sa.vence_em === null, JSON.stringify([ua, sa]));
  let S = (await api(F.pg, 'GET', '/api/admin/selos')).d;
  const sA = (S.com || []).find((x) => x.id === A.id);
  check('aba Selos: aparece como Cortesia, sem data', sA && sA.cortesia && sA.ate === null);
  check('Cortesia não tem "Lembrar" (não vence)', (await adm('lembrar', { id: A.id })).s === 409);
  check('Cortesia não precisa de "Renovar" o Básico', (await adm('renovar', { id: A.id, plano: 'basico' })).s === 409);

  /* o selo verde aparece para os outros, menos no anônimo */
  const pN = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post com nome da Ana ${tag}` })).d;
  const pA = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Post anônimo da Ana ${tag}` })).d;
  const feed = ((await api(O.pg, 'GET', '/api/posts?scope=brasil')).d.posts || []);
  const fN = feed.find((p) => p.id === pN.id), fA = feed.find((p) => p.id === pA.id);
  check('feed: post com nome traz o verde com o plano (Cortesia, técnico) e continua verificado', fN && fN.authorVerified === true && fN.authorVerde === 'cortesia:T', JSON.stringify(fN && { v: fN.authorVerified, g: fN.authorVerde }));
  check('feed: post anônimo não mostra selo nenhum', fA && !fA.authorVerified && !fA.authorVerde && !fA.authorId);
  const vO = feed.find((p) => p.authorId === O.id);
  check('feed: quem não tem verde continua sem o campo', !vO || !('authorVerde' in vO));
  const pv = (await api(O.pg, 'GET', `/api/users/${A.id}`)).d.user;
  check('perfil visto por outra pessoa: verde', pv && pv.verde === 'cortesia:T');
  const cm = (await api(O.pg, 'POST', `/api/posts/${pN.id}/comments`, { text: `Comentário da Olga ${tag}`, anon: false }), await api(A.pg, 'POST', `/api/posts/${pN.id}/comments`, { text: `Resposta da Ana ${tag}`, anon: false }), await api(A.pg, 'POST', `/api/posts/${pN.id}/comments`, { text: `Ana anônima ${tag}`, anon: true }));
  const cs = (((await api(O.pg, 'GET', `/api/posts?one=${pN.id}`)).d.posts || [])[0] || {}).comments || [];
  check('comentário com nome: verde; anônimo e quem não tem plano: sem verde', cs.some((c) => c.text.includes('Resposta da Ana') && c.verde === 'cortesia:T') && cs.some((c) => c.text.includes('Ana anônima') && !c.verde && !c.authorId) && cs.some((c) => c.text.includes('Comentário da Olga') && !('verde' in c)), JSON.stringify(cs.map((c) => [c.text.slice(0, 12), c.verde])));
  const busca = (await api(O.pg, 'GET', `/api/search?q=${encodeURIComponent('Ana Cortesia')}`)).d || {};
  check('busca: verde', (busca.people || []).some((x) => x.id === A.id && x.verde === 'cortesia:T'));

  /* ---- plano pago (pedido simula a futura tela de assinar) ---- */
  const ped = (id, uid, plano, gratis) => rows(`INSERT INTO pedidos (id, user_id, produto, plano, meses, centavos, gratis, situacao, criado_em) VALUES ('${id}', '${uid}', 'selo', '${plano}', 1, ${gratis ? 0 : 990}, ${gratis ? 1 : 0}, 'aguardando', ${Date.now()})`);
  const cod = (n) => 'UR-' + (tag.toUpperCase().slice(0, 3) + n).replace(/[^A-Z2-9]/g, 'Z');
  ped(cod('A'), C.id, 'basico', true);
  check('selo verde só para quem já tem o azul (Ativar recusado)', (await adm('pedido', { id: cod('A'), acao: 'ativar' })).s === 409);
  await adm('pedido', { id: cod('A'), acao: 'recusar', motivo: 'Pix não encontrado' });
  check('Recusar: pedido fica recusado e a pessoa é avisada', (rows(`SELECT situacao FROM pedidos WHERE id = '${cod('A')}'`)[0] || {}).situacao === 'recusado' && ((await api(C.pg, 'GET', '/api/notifications')).d.items || []).some((n) => n.type === 'selorec'));
  ped(cod('B'), Bp.id, 'basico', true);
  S = (await api(F.pg, 'GET', '/api/admin/selos')).d;
  check('aba Selos lista o pedido aguardando com o código UR-', (S.pedidos || []).some((x) => x.id === cod('B') && /^UR-[A-Z2-9]{4}$/.test(x.id)));
  const t0 = Date.now(); const r1 = await adm('pedido', { id: cod('B'), acao: 'ativar' });
  check('Ativar (mês grátis): 1 mês a partir de hoje', r1.s === 200 && Math.abs(r1.d.ate - addMonth(t0)) < 60000, r1.s + ' ' + (r1.d && r1.d.ate));
  check('Ativar: pedido já resolvido não ativa de novo', (await adm('pedido', { id: cod('B'), acao: 'ativar' })).s === 409);
  let bm = await me(Bp);
  check('plano pago: verde na hora, com data', bm.verde === 'basico:T' && bm.selo.plano === 'basico' && bm.selo.ate === r1.d.ate && !bm.selo.cortesia);
  ped(cod('C'), Bp.id, 'basico', true);
  check('mês grátis vale uma vez por pessoa', (await adm('pedido', { id: cod('C'), acao: 'ativar' })).s === 409);
  await adm('pedido', { id: cod('C'), acao: 'recusar', motivo: 'Pix não encontrado' });
  const r2 = await adm('renovar', { id: Bp.id });
  check('Renovar antes de vencer: soma 1 mês a partir do fim do prazo', r2.s === 200 && r2.d.ate === addMonth(r1.d.ate), `${r2.d && r2.d.ate} vs ${addMonth(r1.d.ate)}`);
  check('Renovar pelo fundador fica registrado como pedido ativado', (rows(`SELECT situacao FROM pedidos WHERE id = '${r2.d.pedido}'`)[0] || {}).situacao === 'ativado' && /^UR-[A-Z2-9]{4}$/.test(r2.d.pedido));
  rows(`UPDATE users SET selo_ate = ${Date.now() - DAY} WHERE id = '${Bp.id}'`); rows(`UPDATE assinaturas SET vence_em = ${Date.now() - DAY} WHERE user_id = '${Bp.id}'`);
  bm = await me(Bp);
  const fB = ((await api(O.pg, 'GET', `/api/users/${Bp.id}`)).d.user || {});
  check('venceu: o selo verde some sozinho e volta o azul (continua verificada)', !bm.verde && !fB.verde && bm.verified === true);
  const t1 = Date.now(); const r3 = await adm('renovar', { id: Bp.id });
  check('Renovar depois de vencer: 1 mês a partir de hoje', r3.s === 200 && Math.abs(r3.d.ate - addMonth(t1)) < 60000);

  /* avisos de vencimento: 5 dias antes, no dia e depois (1 vez cada), com Renovar */
  const roda = async () => { await fetch(B + '/__scheduled?cron=0+11+*+*+*').catch(() => {}); await sleep(3500); };
  const setV = (uid, t) => { rows(`UPDATE users SET selo_ate = ${t} WHERE id = '${uid}'`); rows(`UPDATE assinaturas SET vence_em = ${t} WHERE user_id = '${uid}'`); };
  const tipos = async (X) => ((await api(X.pg, 'GET', '/api/notifications')).d.items || []).map((n) => n.type);
  setV(Bp.id, Date.now() + 4.5 * DAY); await roda();
  check('aviso 5 dias antes', (await tipos(Bp)).includes('selo5'));
  await roda();
  check('não repete o mesmo aviso', (await tipos(Bp)).filter((t) => t === 'selo5').length === 1);
  const fimHoje = Math.floor((Date.now() - 3 * 3600000) / DAY) * DAY + DAY + 3 * 3600000;
  setV(Bp.id, Math.min(fimHoje - 60000, Date.now() + 3600000)); await roda();
  check('aviso no dia do vencimento', (await tipos(Bp)).includes('selo0'));
  setV(Bp.id, Date.now() - 60000); await roda();
  check('aviso depois de vencer', (await tipos(Bp)).includes('selox'));
  check('Cortesia não recebe aviso de vencimento', !(await tipos(A)).some((t) => /^selo[50x]$/.test(t)));
  check('Lembrar manda aviso no sino', (await adm('lembrar', { id: Bp.id })).s === 200 && (await tipos(Bp)).includes('selolemb'));

  /* Cortesia que sobe para o Plus pago: quando o Plus vence, volta para a Cortesia */
  const r4 = await adm('renovar', { id: A.id, plano: 'plus' });
  am = await me(A);
  check('Cortesia vira Plus pago (selo diz Plus)', r4.s === 200 && am.verde === 'plus:T' && am.selo.plano === 'plus' && am.selo.cortesia === true && !!am.selo.ate);
  check('no banco: o Plus guarda a volta para a Cortesia', (rows(`SELECT base FROM assinaturas WHERE user_id = '${A.id}'`)[0] || {}).base === 'cortesia');
  setV(A.id, Date.now() - 60000);
  am = await me(A);
  check('Plus venceu: volta para a Cortesia do Básico (selo verde continua, nunca volta ao azul)', am.verde === 'cortesia:T' && am.selo.plano === 'basico' && am.selo.cortesia === true && am.selo.ate === null, JSON.stringify(am.selo));

  /* Tirar selo e regra do azul */
  await adm('tirar', { id: Bp.id });
  check('Tirar selo (pago): some na hora', !(await me(Bp)).verde);
  check('Tirar selo: dados antigos ficam guardados (pedidos e mês grátis)', rows(`SELECT COUNT(*) AS n FROM pedidos WHERE user_id = '${Bp.id}'`)[0].n >= 4 && !!(rows(`SELECT gratis_em FROM assinaturas WHERE user_id = '${Bp.id}'`)[0] || {}).gratis_em);
  await api(F.pg, 'POST', `/api/admin/users/${A.id}/verify`, { on: false });
  check('sem o azul, o verde não aparece', !(await me(A)).verde);
  await api(F.pg, 'POST', `/api/admin/users/${A.id}/verify`, { on: true });
  check('com o azul de volta, a Cortesia volta', (await me(A)).verde === 'cortesia:T');

  /* ---- telas (iPhone 13) ---- */
  const errs = [];
  const tela = async (X, fn) => {
    const st = await X.c.storageState(); const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', storageState: st });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); });
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    try { await fn(pg); } finally { await c.close(); }
  };
  const perfil = async (pg) => { await pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="perfil"]')?.click()); await sleep(1300); };
  await tela(O, async (pg) => {
    await perfil(pg);
    check('Perfil de quem não tem verde: nada novo (sem caixa do selo, sem Resgatar, sem Renovar)', await pg.evaluate(() => !document.querySelector('main.prof .selobox, main.prof [data-action="cortesia-open"], main.prof [data-action="selo-renovar"]')));
    check('Perfil sem texto de preço ou de assinar', await pg.evaluate(() => !/R\$|assinar|assinatura/i.test(document.querySelector('main.prof').innerText)));
  });
  const N = await conta('Nara Nova'); await api(F.pg, 'POST', `/api/admin/users/${N.id}/verify`, { on: true }); await adm('cortesia', { id: N.id, on: true });
  await tela(N, async (pg) => {
    await perfil(pg);
    check('marcada: Perfil mostra "Resgatar Cortesia UniRad"', await pg.evaluate(() => /Resgatar Cortesia UniRad/.test(document.querySelector('main.prof [data-action="cortesia-open"]')?.textContent || '')));
    await pg.evaluate(() => document.querySelector('main.prof [data-action="cortesia-open"]').click()); await sleep(700);
    const t1 = await pg.evaluate(() => document.querySelector('.sheet.onb')?.innerText || '');
    check('passo a passo começa agradecendo', /Obrigado/.test(t1) && !/R\$/.test(t1), t1.slice(0, 60));
    await pg.evaluate(() => document.querySelector('.sheet.onb [data-action="cort-next"]').click()); await sleep(400);
    const t2 = await pg.evaluate(() => document.querySelector('.sheet.onb')?.innerText || '');
    check('explica: selo verde, para sempre, sem mensalidade', /Selo verde/.test(t2) && /sem mensalidade/.test(t2) && /Para sempre/i.test(t2));
    await pg.evaluate(() => document.querySelector('.sheet.onb [data-action="cort-next"]').click()); await sleep(400);
    await pg.evaluate(() => document.querySelector('.sheet.onb [data-action="cort-resgatar"]').click()); await sleep(1800);
    check('resgatou pela tela: "Pronto!"', /Pronto!/.test(await pg.evaluate(() => document.querySelector('.sheet.onb')?.innerText || '')));
    await pg.evaluate(() => document.querySelector('.sheet.onb [data-action="close-modal"]').click()); await sleep(900);
    await perfil(pg);
    const pf = await pg.evaluate(() => ({ g: !!document.querySelector('main.prof .pname .ochk[data-action="selo-info"] path[fill="#1fa85a"]'), b: !!document.querySelector('main.prof .pname .vchk'), box: document.querySelector('main.prof .selobox')?.innerText || '', ren: !!document.querySelector('main.prof [data-action="selo-renovar"]'), res: !!document.querySelector('main.prof [data-action="cortesia-open"]') }));
    check('Perfil depois: só o selo verde ao lado do nome (sem o azul junto)', pf.g && !pf.b, JSON.stringify(pf));
    await pg.evaluate(() => document.querySelector('main.prof .pname [data-action="selo-info"]').click()); await sleep(300);
    check('tocar no selo verde explica: "Cortesia UniRad · Técnico verificado"', /Cortesia UniRad · Técnico verificado/.test(await pg.evaluate(() => document.body.innerText)));
    check('Perfil depois: "Cortesia UniRad", sem data e sem Renovar', /Cortesia UniRad/.test(pf.box) && /Sem vencimento/.test(pf.box) && !pf.ren && !pf.res, pf.box);
  });
  setV(Bp.id, Date.now() + 2 * DAY); rows(`UPDATE users SET selo_plano = 'basico' WHERE id = '${Bp.id}'`);
  await tela(Bp, async (pg) => {
    await perfil(pg);
    await pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="inicio"]')?.click()); await sleep(1500);
    const fe = await pg.evaluate((t) => { const a = [...document.querySelectorAll('article')].find((x) => x.innerText.includes('Post com nome da Ana ' + t)); return a ? { g: !!a.querySelector('.pwho [data-action="selo-info"] svg[width="19"]'), b: !!a.querySelector('.pwho .vchk') } : null; }, tag);
    check('feed na tela: só o selo verde (tamanho do oficial), sem o azul', fe && fe.g && !fe.b, JSON.stringify(fe));
    await perfil(pg);
    check('plano pago: Perfil mostra vencimento e Renovar', await pg.evaluate(() => /Vence em/.test(document.querySelector('main.prof .selobox')?.innerText || '') && !!document.querySelector('main.prof .selobox [data-action="selo-renovar"]')));
    await pg.evaluate(() => document.querySelector('[data-action="open-notifs"]')?.click()); await sleep(1500);
    check('sino: aviso de vencimento com botão Renovar', await pg.evaluate(() => !!document.querySelector('.nrow [data-action="selo-renovar"]')));
    await pg.evaluate(() => document.querySelector('.nrow button.nfol[data-action="selo-renovar"]').click()); await pg.waitForSelector('.pgben', { timeout: 6000 }).catch(() => {}); await sleep(300);
    const rv = await pg.evaluate(() => document.querySelector('.sheet')?.innerText || '');
    check('Renovar abre a tela do selo Básico, com o valor', /Selo Básico/.test(rv) && /R\$ 9,90/.test(rv), rv.slice(0, 80));
  });
  await tela(F, async (pg) => {
    await pg.evaluate(() => document.querySelector('[data-action="open-admin"]')?.click()); await sleep(1500);
    check('Painel: aba Selos existe', await pg.evaluate(() => [...document.querySelectorAll('.utabs.adm button')].some((b) => b.textContent.trim() === 'Selos')));
    await pg.evaluate(() => [...document.querySelectorAll('.utabs.adm button')].find((b) => b.textContent.trim() === 'Selos').click()); await sleep(1800);
    const ac = await pg.evaluate(() => [...document.querySelectorAll('.sheet [data-action^="adm-selo-"]')].map((b) => b.dataset.action));
    check('aba Selos: Renovar, Lembrar, Conversar e Tirar selo', ['adm-selo-renovar', 'adm-selo-lembrar', 'adm-selo-conv', 'adm-selo-tirar'].every((x) => ac.includes(x)), [...new Set(ac)].join(','));
    check('aba Selos: Cortesia aparece "sem data"', await pg.evaluate(() => /Cortesia · sem data/.test(document.querySelector('.sheet')?.innerText || '')));
    await pg.evaluate(() => [...document.querySelectorAll('.utabs.adm button')].find((b) => b.textContent.trim() === 'Usuários').click()); await sleep(1500);
    await pg.evaluate(() => [...document.querySelectorAll('.sheet .chip2')].find((b) => b.textContent.trim() === 'Todos')?.click()); await sleep(1500);
    await pg.fill('#admq', 'Olga Comum'); await sleep(1800);
    await pg.evaluate(() => document.querySelector('.sheet [data-action="adm-sel"]')?.click()); await sleep(700);
    check('Usuários: "Marcar Cortesia UniRad" para quem tem o azul', await pg.evaluate(() => /Marcar Cortesia UniRad/.test(document.querySelector('.sheet [data-action="adm-cortesia"]')?.textContent || '')));
  });
  check('sem erro de JavaScript', !errs.length, errs.join(' | ').slice(0, 300));
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
