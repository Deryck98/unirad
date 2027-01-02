/* Compra manual por Pix do selo Básico (R$ 9,90) e do Destaque dos cursos, na mesma fila do Painel (dez/2026).
   Perfil › "Selo Básico": benefícios, valor e "Ativar 1 mês grátis" (uma única vez, sem Pix) ou "Quero o selo Básico"
   → chave Pix cadastrada pelo fundador (só chave aleatória), "Copiar chave", "Já paguei" com o nome do pagador →
   pedido "aguardando conferência" (um aberto por pessoa). Painel › Selos › "Pagamentos para conferir": plano, valor,
   pagador, data, "Confirmar pagamento" (30 dias) e "Recusar" (com motivo); aviso no sino nos dois casos.
   Destaque: depois do mês grátis, renova pelo mesmo Pix; preço vazio = "Em breve".
   Estudante e conta sem o selo azul não compram. Toque simulado em 390 e 360 px, claro e escuro.
   Antes (código antigo): falha. Depois: passa.
   Uso: node testes/pix-basico.cjs (servidor local ligado; CAPTURA=1 salva em previas/pix) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = !!process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'pix');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const DAY = 86400000;
const CHAVE = '1a2b3c4d-0000-4000-8000-0123456789ab'; /* chave aleatória inventada */

(async () => {
  try { sql('DELETE FROM pw_log'); sql("DELETE FROM config WHERE k IN ('pix:chave', 'cursos:destaque_preco')"); } catch {}
  if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, { azul = true, extra = {} } = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `px${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: 16, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d; if (!me || !me.user) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    const id = me && me.user && me.user.id;
    if (azul && id) rows(`UPDATE users SET verified = 1 WHERE id = '${id}'`);
    return { c, pg, id, nome };
  };
  const F = await conta('Fundador Teste Pix');
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  const T = await conta('Teo Tecnico'), N = await conta('Nina Sem Azul', { azul: false });
  const E = await conta('Eli Estudante', { azul: false, extra: { kind: 'estudante', mat: `PX${stamp % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined } });
  const notif = (uid) => rows(`SELECT type, snippet FROM notifications WHERE user_id = '${uid}' ORDER BY created_at DESC LIMIT 1`)[0] || {};

  /* ---- servidor ---- */
  let r = await api(E.pg, 'GET', '/api/selo/compra'), r2 = await api(E.pg, 'POST', '/api/selo/gratis', {}), r3 = await api(E.pg, 'POST', '/api/selo/pedido', { plano: 'basico', pagador: 'Eli Estudante' });
  check('estudante não compra (nem o mês grátis)', r.d && r.d.pode && r2.s === 403 && r3.s === 403, `${r.tx.slice(0, 80)} ${r2.s} ${r3.s}`);
  r = await api(N.pg, 'POST', '/api/selo/gratis', {});
  check('conta sem o selo azul não compra', r.s === 403 && /selo azul/.test(r.d.error), r.tx.slice(0, 120));
  r = await api(T.pg, 'GET', '/api/selo/compra');
  check('técnico com azul: pode, tem o mês grátis, R$ 9,90; sem chave Pix ainda', r.d && r.d.pode === null && r.d.gratis === true && r.d.planos.basico.centavos === 990 && r.d.chave === null, r.tx.slice(0, 200));
  r = await api(T.pg, 'POST', '/api/selo/gratis', {});
  let me = (await api(T.pg, 'GET', '/api/me')).d.user;
  check('Ativar 1 mês grátis: na hora, 30 dias, selo verde no lugar do azul', r.s === 200 && Math.abs(r.d.ate - (Date.now() + 30 * DAY)) < 120000 && me.verde && me.selo && me.selo.plano === 'basico', JSON.stringify([r.d, me.verde]));
  r = await api(T.pg, 'POST', '/api/selo/gratis', {});
  check('mês grátis só uma vez', r.s === 409, r.tx.slice(0, 120));
  r = await api(T.pg, 'POST', '/api/selo/pedido', { plano: 'basico', pagador: 'Teo Tecnico' });
  check('sem chave Pix cadastrada: não abre a cobrança (Em breve)', r.s === 409 && /Em breve/.test(r.d.error), r.tx.slice(0, 120));
  const ruins = ['12345678901', '+5584999990000', 'pix@exemplo.com', 'chave qualquer'];
  const rs = []; for (const c of ruins) rs.push((await api(F.pg, 'PUT', '/api/admin/selos/pix', { chave: c })).s);
  r = await api(T.pg, 'PUT', '/api/admin/selos/pix', { chave: CHAVE });
  check('chave Pix: só chave aleatória (recusa CPF, telefone, e-mail) e só o fundador cadastra', rs.every((x) => x === 400) && r.s === 403, JSON.stringify([rs, r.s]));
  r = await api(F.pg, 'PUT', '/api/admin/selos/pix', { chave: CHAVE.toUpperCase() });
  check('fundador cadastra a chave aleatória', r.d && r.d.chave === CHAVE && (await api(T.pg, 'GET', '/api/selo/compra')).d.chave === CHAVE, r.tx.slice(0, 120));
  r = await api(T.pg, 'POST', '/api/selo/pedido', { plano: 'basico', pagador: 'T' });
  check('"Já paguei": nome do pagador curto demais não passa', r.s === 400, r.tx.slice(0, 120));
  r = await api(T.pg, 'POST', '/api/selo/pedido', { plano: 'basico', pagador: 'Teo Tecnico' });
  const P1 = r.d && r.d.pedido && r.d.pedido.id;
  r2 = await api(T.pg, 'POST', '/api/selo/pedido', { plano: 'basico', pagador: 'Teo Tecnico' });
  check('pedido aguardando conferência (R$ 9,90); só um aberto por pessoa', r.s === 201 && r.d.pedido.centavos === 990 && rows(`SELECT situacao FROM pedidos WHERE id = '${P1}'`)[0].situacao === 'aguardando' && r2.s === 409, `${r.tx.slice(0, 120)} ${r2.s}`);
  r = await api(F.pg, 'GET', '/api/admin/selos');
  const fp = r.d && r.d.pedidos.find((x) => x.id === P1);
  check('fila do Painel: plano, valor, pagador e data', fp && fp.plano === 'basico' && fp.centavos === 990 && fp.pagador === 'Teo Tecnico' && fp.t > 0 && r.d.chave === CHAVE, JSON.stringify(fp));
  r = await api(F.pg, 'POST', '/api/admin/selos/pedido', { id: P1, acao: 'recusar', motivo: '' });
  check('recusar pede motivo', r.s === 400, r.tx.slice(0, 120));
  r = await api(F.pg, 'POST', '/api/admin/selos/pedido', { id: P1, acao: 'recusar', motivo: 'Pix não encontrado' });
  let nt = notif(T.id);
  check('recusado: aviso no sino com o motivo', r.s === 200 && nt.type === 'selorec' && /Pix não encontrado/.test(nt.snippet), JSON.stringify(nt));
  const ate0 = rows(`SELECT selo_ate FROM users WHERE id = '${T.id}'`)[0].selo_ate;
  r = await api(T.pg, 'POST', '/api/selo/pedido', { plano: 'basico', pagador: 'Ana Pagadora' });
  const P2 = r.d.pedido.id;
  r = await api(F.pg, 'POST', '/api/admin/selos/pedido', { id: P2, acao: 'ativar' });
  const ate1 = rows(`SELECT selo_ate FROM users WHERE id = '${T.id}'`)[0].selo_ate; nt = notif(T.id);
  check('Confirmar pagamento: mais 30 dias (somados ao que falta) e aviso no sino', r.s === 200 && ate1 === ate0 + 30 * DAY && nt.type === 'selook' && /Pagamento confirmado/.test(nt.snippet), JSON.stringify([ate0, ate1, nt]));
  /* aviso de 5 dias, com o botão Renovar */
  rows(`UPDATE users SET selo_ate = ${Date.now() + 4 * DAY} WHERE id = '${T.id}'`); rows(`UPDATE assinaturas SET vence_em = ${Date.now() + 4 * DAY}, avisado = NULL WHERE user_id = '${T.id}' AND produto = 'selo'`);
  await fetch(B + '/__scheduled?cron=0+11+*+*+*'); await sleep(2500);
  nt = notif(T.id);
  check('faltando 5 dias: aviso no sino (com Renovar)', /vence em 5 dias/.test(nt.snippet || '') || rows(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${T.id}' AND type = 'selo5'`)[0].n === 1, JSON.stringify(nt));
  /* vencido: o verde sai, volta o azul, nada é apagado */
  rows(`UPDATE users SET selo_ate = ${Date.now() - DAY} WHERE id = '${T.id}'`);
  me = (await api(T.pg, 'GET', '/api/me')).d.user;
  const nped = rows(`SELECT COUNT(*) AS n FROM pedidos WHERE user_id = '${T.id}'`)[0].n;
  check('vencido: o verde sai, o azul volta e nada é apagado', !me.verde && me.verified && nped === 3, JSON.stringify([me.verde, me.verified, nped]));
  r = await api(T.pg, 'GET', '/api/selo/compra');
  check('quem já usou o mês grátis não ganha de novo (vai direto ao Pix)', r.d.gratis === false && r.d.pode === null, r.tx.slice(0, 120));
  /* Destaque dos cursos: mesma fila */
  const S = await conta('Sara Vendedora');
  sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, link, estado, created_at, updated_at, cliques) VALUES ('${require('crypto').randomUUID()}', 'pb-${Date.now()}', '${S.id}', 'Curso de exemplo', 'Aulas curtas.', 'online', 'https://exemplo.com.br', 'aprovado', 1, 1, 0)`); /* o Destaque é para quem tem curso */
  await api(F.pg, 'PUT', '/api/cursos/admin/preco', { preco: '' });
  r = await api(S.pg, 'POST', '/api/selo/pedido', { plano: 'destaque', pagador: 'Sara Vendedora' });
  check('Destaque sem preço definido: não abre a cobrança', r.s === 409 && /Em breve/.test(r.d.error), r.tx.slice(0, 120));
  await api(F.pg, 'PUT', '/api/cursos/admin/preco', { preco: '29,90' });
  r = await api(S.pg, 'POST', '/api/selo/pedido', { plano: 'destaque', pagador: 'Sara Vendedora' });
  check('Destaque: o primeiro mês é o grátis do Painel (sem Pix)', r.s === 409 && /grátis/.test(r.d.error), r.tx.slice(0, 120));
  await api(F.pg, 'POST', `/api/cursos/vendedor/${S.id}`, { destaque: 'ativar' });
  const d0 = rows(`SELECT destaque_ate FROM vendedores WHERE user_id = '${S.id}'`)[0].destaque_ate;
  r = await api(S.pg, 'POST', '/api/selo/pedido', { plano: 'destaque', pagador: 'Sara Vendedora' });
  const PD = r.d && r.d.pedido && r.d.pedido.id;
  const fd = (await api(F.pg, 'GET', '/api/admin/selos')).d.pedidos.find((x) => x.id === PD);
  check('Destaque depois do mês grátis: pedido com o preço vigente, na mesma fila', r.s === 201 && fd && fd.plano === 'destaque' && fd.centavos === 2990 && fd.pagador === 'Sara Vendedora', JSON.stringify(fd));
  r = await api(F.pg, 'POST', '/api/admin/selos/pedido', { id: PD, acao: 'ativar' });
  const d1 = rows(`SELECT destaque_ate FROM vendedores WHERE user_id = '${S.id}'`)[0].destaque_ate; nt = notif(S.id);
  const sa = rows(`SELECT selo_ate FROM users WHERE id = '${S.id}'`)[0].selo_ate;
  check('Confirmar o Destaque: só o Destaque ganha mais 30 dias, e aviso no sino', d1 === d0 + 30 * DAY && !sa && /Destaque/.test(nt.snippet || ''), JSON.stringify([d0, d1, sa, nt]));
  r = await api(E.pg, 'POST', '/api/selo/pedido', { plano: 'destaque', pagador: 'Eli Estudante' });
  check('estudante não paga Destaque (não vende)', r.s === 403, r.tx.slice(0, 120));

  /* ---- telas ---- */
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const ctx = async (who, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    await c.addCookies(await who.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_relatou', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
    await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: B });
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    const tap = async (sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await sleep(200); const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(700); };
    const perfil = async () => { await tap('nav [data-action="tab"][data-t="perfil"]'); await sleep(800); };
    return { c, pg, av, tap, perfil };
  };
  const larg = (pg) => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const tela = (pg) => pg.evaluate(() => ({ t: (document.querySelector('.sheet h3') || {}).textContent || '', txt: ((document.querySelector('.sheet') || {}).textContent || '').replace(/\s+/g, ' ') }));
  const nomeCap = (n) => n.replace(' ', '-');
  const nomeT = (n) => n.replace('390', 'Grande').replace('360', 'Pequeno').replace(/^./, (c) => c);

  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    sql('DELETE FROM pw_log');
    /* 1) técnico novo: mês grátis */
    const G = await conta(`Gui Gratis ${nomeT(n)}`), X = await ctx(G, W, H, tema), pg = X.pg;
    await X.perfil(); await pg.waitForSelector('[data-action="pg-basico"]', { timeout: 6000 }).catch(() => {});
    check(`${n}: Perfil mostra "Selo Básico"`, !!(await pg.$('[data-action="pg-basico"]')));
    if (CAP && n === '390 claro') { await pg.$eval('[data-action="pg-basico"]', (e) => e.scrollIntoView({ block: 'center' })); await sleep(300); await pg.screenshot({ path: path.join(PREV, 'perfil-entrada-390-claro.png') }); }
    await X.tap('[data-action="pg-basico"]'); await pg.waitForSelector('.pgben', { timeout: 8000 }).catch(() => {}); await sleep(300);
    let t = await tela(pg);
    check(`${n}: tela Selo Básico com os 3 benefícios, o valor e "Ativar 1 mês grátis"`, t.t === 'Selo Básico' && /Selo verde/.test(t.txt) && /Suporte direto/.test(t.txt) && /Agendar posts/.test(t.txt) && /R\$ 9,90 por mês/.test(t.txt) && !!(await pg.$('[data-action="pg-gratis"]')), t.txt.slice(0, 300));
    check(`${n}: sem rolagem para o lado`, (await larg(pg)) <= 0);
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `selo-basico-gratis-${nomeCap(n)}.png`) });
    await X.tap('[data-action="pg-gratis"]'); await sleep(1500);
    t = await tela(pg);
    const gv = rows(`SELECT selo_ate FROM users WHERE id = '${G.id}'`)[0].selo_ate;
    check(`${n}: "Ativar 1 mês grátis" ativa na hora (sem Pix) e mostra "Ativo até"`, gv > Date.now() + 29 * DAY && /Ativo até/.test(t.txt) && !(await pg.$('[data-action="pg-gratis"]')), t.txt.slice(0, 200));
    await pg.goBack(); await sleep(700);
    const pv = await pg.evaluate(() => ({ sheet: !!document.querySelector('.sheet'), verde: /Selo verde · Básico/.test(document.body.textContent), entrada: !!document.querySelector('[data-action="pg-basico"]') }));
    check(`${n}: o voltar volta ao Perfil, agora com o selo verde`, !pv.sheet && pv.verde && !pv.entrada, JSON.stringify(pv));
    check(`${n}: sem erro nem bloqueio (mês grátis)`, !X.av.length, X.av.join(' | '));
    await X.c.close();

    /* 2) quem já usou o grátis: Pix */
    const Q = await conta(`Quim Pagante ${nomeT(n)}`);
    await api(Q.pg, 'POST', '/api/selo/gratis', {}); rows(`UPDATE users SET selo_ate = ${Date.now() - DAY} WHERE id = '${Q.id}'`);
    const Y = await ctx(Q, W, H, tema), py = Y.pg;
    await Y.perfil(); await py.waitForSelector('[data-action="pg-basico"]', { timeout: 6000 }).catch(() => {});
    await Y.tap('[data-action="pg-basico"]'); await py.waitForSelector('[data-action="pg-pix"]', { timeout: 8000 }).catch(() => {});
    t = await tela(py);
    check(`${n}: grátis já usado: botão "Quero o selo Básico"`, /Quero o selo Básico/.test(t.txt) && !(await py.$('[data-action="pg-gratis"]')), t.txt.slice(0, 200));
    await Y.tap('[data-action="pg-pix"]'); await py.waitForSelector('.pgchave', { timeout: 6000 }).catch(() => {});
    t = await tela(py);
    check(`${n}: Pagar por Pix: valor, chave aleatória cadastrada e "Copiar chave"`, t.t === 'Pagar por Pix' && /R\$ 9,90/.test(t.txt) && t.txt.includes(CHAVE) && !!(await py.$('[data-action="pg-copiar"]')), t.txt.slice(0, 200));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await py.screenshot({ path: path.join(PREV, `pagar-pix-${nomeCap(n)}.png`) });
    await Y.tap('[data-action="pg-copiar"]');
    const cop = await py.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    check(`${n}: "Copiar chave" copia a chave`, cop === CHAVE, cop);
    await Y.tap('[data-action="pg-ja"]'); await py.waitForSelector('#pgPag', { timeout: 4000 }).catch(() => {});
    await Y.tap('[data-action="pg-enviar"]'); await sleep(400);
    const er = await py.$eval('#pgErr', (e) => e.textContent).catch(() => '');
    await py.fill('#pgPag', 'Ana Pagadora'); await Y.tap('[data-action="pg-enviar"]'); await sleep(1600);
    t = await tela(py);
    const pq = rows(`SELECT situacao, pagador, centavos FROM pedidos WHERE user_id = '${Q.id}' AND gratis = 0`)[0] || {};
    check(`${n}: "Já paguei" pede o nome, cria o pedido e volta mostrando "aguardando conferência"`, /nome de quem pagou/.test(er) && pq.situacao === 'aguardando' && pq.pagador === 'Ana Pagadora' && pq.centavos === 990 && t.t === 'Selo Básico' && /aguardando conferência/.test(t.txt), JSON.stringify([er, pq, t.t]));
    if (CAP && n === '390 claro') await py.screenshot({ path: path.join(PREV, 'aguardando-390-claro.png') });
    await py.goBack(); await sleep(700);
    check(`${n}: o voltar volta ao Perfil`, !(await py.$('.sheet')));
    check(`${n}: sem erro nem bloqueio (Pix)`, !Y.av.length, Y.av.join(' | '));
    await Y.c.close();

    /* 3) fundador: Painel › Selos › Pagamentos para conferir */
    const Z = await ctx(F, W, H, tema), pz = Z.pg;
    await Z.perfil(); await pz.waitForSelector('main.prof [data-action="open-admin"]', { timeout: 8000 }).catch(() => {});
    await Z.tap('main.prof [data-action="open-admin"]'); await sleep(1200);
    await Z.tap('[data-action="adm-tab"][data-v="selo"]'); await pz.waitForSelector('#pixIn', { timeout: 10000 }).catch(() => {}); await sleep(500);
    const pid = rows(`SELECT id FROM pedidos WHERE user_id = '${Q.id}' AND situacao = 'aguardando'`)[0].id;
    const fila = await pz.evaluate((id) => { const b = document.querySelector(`[data-action="adm-selo-ativar"][data-id="${id}"]`); const row = b && b.closest('.selrow'); return { row: row ? row.textContent.replace(/\s+/g, ' ') : '', conf: b ? b.textContent : '', rec: !!(row && row.querySelector('[data-action="adm-selo-recusa"]')), chave: (document.getElementById('pixIn') || {}).value, tit: [...document.querySelectorAll('.acard>b')].map((e) => e.textContent) }; }, pid);
    check(`${n}: fila "Pagamentos para conferir" com plano, valor, pagador e data`, fila.tit.includes('Pagamentos para conferir') && /Básico · R\$ 9,90/.test(fila.row) && /Pagador: Ana Pagadora/.test(fila.row) && /\d{2}\/\d{2}/.test(fila.row) && fila.conf === 'Confirmar pagamento' && fila.rec && fila.chave === CHAVE && fila.tit.includes('Chave Pix'), JSON.stringify(fila).slice(0, 300));
    check(`${n}: Painel sem rolagem para o lado`, (await larg(pz)) <= 0);
    if (CAP && (n === '390 claro' || n === '360 escuro')) { await pz.$eval(`[data-action="adm-selo-ativar"][data-id="${pid}"]`, (e) => e.closest('.selrow').scrollIntoView({ block: 'center' })); await sleep(300); await pz.screenshot({ path: path.join(PREV, `painel-pagamentos-${nomeCap(n)}.png`) }); }
    if (n.includes('claro')) {
      await Z.tap(`[data-action="adm-selo-ativar"][data-id="${pid}"]`); await sleep(1500);
      const qa = rows(`SELECT selo_ate FROM users WHERE id = '${Q.id}'`)[0].selo_ate;
      check(`${n}: "Confirmar pagamento" ativa 30 dias e tira da fila`, qa > Date.now() + 29 * DAY && rows(`SELECT situacao FROM pedidos WHERE id = '${pid}'`)[0].situacao === 'ativado' && !(await pz.$(`[data-action="adm-selo-ativar"][data-id="${pid}"]`)), String(qa));
    } else {
      await Z.tap(`[data-action="adm-selo-recusa"][data-id="${pid}"]`); await pz.waitForSelector('#selRecMot', { timeout: 4000 }).catch(() => {});
      await pz.fill('#selRecMot', 'Valor diferente'); await Z.tap(`[data-action="adm-selo-recusar"][data-id="${pid}"]`); /* pergunta antes, na janela do app */ await pz.waitForSelector('#motivo [data-why="ok"]'); await sleep(300); await pz.click('#motivo [data-why="ok"]'); await sleep(1500);
      const nq = notif(Q.id);
      check(`${n}: "Recusar" pede o motivo e avisa no sino`, rows(`SELECT situacao FROM pedidos WHERE id = '${pid}'`)[0].situacao === 'recusado' && /Valor diferente/.test(nq.snippet || ''), JSON.stringify(nq));
    }
    check(`${n}: sem erro nem bloqueio (Painel)`, !Z.av.length, Z.av.join(' | '));
    await Z.c.close();

    /* 4) vendedor: Destaque pelo mesmo Pix */
    const V = await conta(`Vera Vendedora ${nomeT(n)}`);
    await api(F.pg, 'POST', `/api/cursos/vendedor/${V.id}`, { destaque: 'ativar' });
    sql(`UPDATE vendedores SET destaque_ate = ${Date.now() + 3 * DAY} WHERE user_id = '${V.id}'`); /* v339: "Renovar" só aparece nos últimos 5 dias */
    const Wc = await ctx(V, W, H, tema), pw = Wc.pg;
    await pw.waitForSelector('.pill[data-c="cursos"]', { timeout: 10000 }).catch(() => {});
    await Wc.tap('.pill[data-c="cursos"]'); await pw.waitForSelector('[data-action="cu-meus"]', { timeout: 8000 }).catch(() => {});
    await Wc.tap('[data-action="cu-meus"]'); await pw.waitForSelector('[data-action="pg-destaque"]', { timeout: 8000 }).catch(() => {});
    await Wc.tap('[data-action="pg-destaque"]'); await pw.waitForSelector('[data-action="pg-pix"]', { timeout: 8000 }).catch(() => {});
    t = await tela(pw);
    check(`${n}: Meus cursos › Renovar Destaque: preço vigente e "Renovar por mais 30 dias"`, t.t === 'Plano Destaque' && /R\$ 29,90 por mês/.test(t.txt) && /Renovar por mais 30 dias/.test(t.txt), t.txt.slice(0, 250));
    await Wc.tap('[data-action="pg-pix"]'); await pw.waitForSelector('.pgchave', { timeout: 6000 }).catch(() => {});
    t = await tela(pw);
    check(`${n}: Destaque: Pix com R$ 29,90 e a mesma chave`, /R\$ 29,90/.test(t.txt) && t.txt.includes(CHAVE), t.txt.slice(0, 200));
    await pw.goBack(); await sleep(600); const v1 = (await tela(pw)).t; await pw.goBack(); await sleep(600); const v2 = (await tela(pw)).t;
    check(`${n}: o voltar volta um passo (Pix → Destaque → Meus cursos)`, v1 === 'Plano Destaque' && v2 === 'Meus cursos', JSON.stringify([v1, v2]));
    check(`${n}: sem erro nem bloqueio (Destaque)`, !Wc.av.length, Wc.av.join(' | '));
    await Wc.c.close();

    /* 5) estudante e conta sem azul: nada novo no Perfil */
    for (const [q, who] of [['estudante', E], ['sem azul', N]]) {
      const Zq = await ctx(who, W, H, tema); await Zq.perfil();
      check(`${n}: ${q} não vê "Selo Básico"`, !(await Zq.pg.$('[data-action="pg-basico"]')));
      await Zq.c.close();
    }
  }
  /* sem chave: Em breve */
  sql("DELETE FROM config WHERE k = 'pix:chave'");
  const Qz = await conta('Quinha Em Breve'); await api(Qz.pg, 'POST', '/api/selo/gratis', {}); rows(`UPDATE users SET selo_ate = ${Date.now() - DAY} WHERE id = '${Qz.id}'`);
  const Ze = await ctx(Qz, 390, 844, 'claro'); await Ze.perfil(); await Ze.tap('[data-action="pg-basico"]'); await Ze.pg.waitForSelector('.pgben', { timeout: 8000 }).catch(() => {}); await sleep(300);
  const eb = await Ze.pg.evaluate(() => [...document.querySelectorAll('.sheet .btn')].map((b) => [b.textContent, b.disabled]));
  check('chave vazia: o botão mostra "Em breve" (desligado)', eb.some(([t, d]) => t === 'Em breve' && d) && !eb.some(([t]) => /Quero o selo/.test(t)), JSON.stringify(eb));
  await Ze.c.close();
  await api(F.pg, 'PUT', '/api/admin/selos/pix', { chave: '' });
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
