/* Plano Plus (R$ 19,90): só abre com os três benefícios funcionando (dez/2026).
   1) prioridade na busca de pessoas (quem tem Plus vem primeiro, ninguém some);
   2) currículo digital unirad.app.br/cv/NOME, só com o que o membro marcou como público;
   3) contador de visitas do currículo, que só o dono vê.
   Compra pelo mesmo Pix manual do Básico. Quem tem o Básico pago ainda valendo não sobe sozinho (a regra do tempo que
   sobra espera a decisão do dono). Estudante não compra. Toque simulado em 390 e 360 px, claro e escuro.
   Antes (código antigo): falha. Depois: passa.
   Uso: node testes/plano-plus.cjs (servidor local ligado, migração 0048 no banco local; CAPTURA=1 salva em previas/plus) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = !!process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'plus');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const DAY = 86400000;
const CHAVE = '1a2b3c4d-0000-4000-8000-0123456789ab'; /* chave aleatória inventada */
const LETRAS = 'abcdefghijklmnopqrstuvwxyz';

(async () => {
  try { sql('DELETE FROM pw_log'); } catch {}
  if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const tok = [...String(stamp % 1e7)].map((d) => LETRAS[Number(d)]).join(''); /* palavra única, sem números */
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, { azul = true, extra = {} } = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { name: nome, email: `pl${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: 16, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d; if (!me || !me.user) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    const id = me && me.user && me.user.id;
    if (azul && id) rows(`UPDATE users SET verified = 1 WHERE id = '${id}'`);
    return { c, pg, id, nome };
  };
  const F = await conta('Fundador Teste Plus'); rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  await api(F.pg, 'PUT', '/api/admin/selos/pix', { chave: CHAVE });
  const E = await conta('Elo Estudante', { azul: false, extra: { kind: 'estudante', mat: `PL${stamp % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined } });
  /* quem compra o Plus: já usou o mês grátis do Básico e ele venceu */
  const plusCompra = async (w) => { await api(w.pg, 'POST', '/api/selo/gratis', {}); rows(`UPDATE users SET selo_ate = ${Date.now() - DAY} WHERE id = '${w.id}'`); const r = await api(w.pg, 'POST', '/api/selo/pedido', { plano: 'plus', pagador: w.nome }); return r; };
  const confirma = async (pid) => api(F.pg, 'POST', '/api/admin/selos/pedido', { id: pid, acao: 'ativar' });

  /* ---- servidor ---- */
  const P = await conta(`Zeca Plus ${tok}`), A = await conta(`Abel Comum ${tok}`), V = await conta('Vivi Visitante');
  let me = (await api(P.pg, 'GET', '/api/me')).d.user, meE = (await api(E.pg, 'GET', '/api/me')).d.user;
  let r = await api(P.pg, 'GET', '/api/selo/compra');
  check('Plus aberto (os três benefícios prontos): R$ 19,90; estudante não vê', me.plusAberto === true && !meE.plusAberto && r.d.planos.plus && r.d.planos.plus.centavos === 1990, JSON.stringify([me.plusAberto, meE.plusAberto, r.d.planos]));
  r = await plusCompra(P);
  check('pedido do Plus pelo mesmo Pix (R$ 19,90)', r.s === 201 && r.d.pedido.plano === 'plus' && r.d.pedido.centavos === 1990, r.tx.slice(0, 160));
  r = await confirma(r.d.pedido.id);
  me = (await api(P.pg, 'GET', '/api/me')).d.user;
  check('Confirmar pagamento: Plus por 30 dias, selo verde', r.s === 200 && me.selo && me.selo.plano === 'plus' && Math.abs(me.selo.ate - (Date.now() + 30 * DAY)) < 120000 && /^plus:/.test(me.verde || ''), JSON.stringify(me.selo));
  const Bb = await conta('Bia Basico'); await api(Bb.pg, 'POST', '/api/selo/gratis', {});
  r = await api(Bb.pg, 'POST', '/api/selo/pedido', { plano: 'plus', pagador: 'Bia Basico' });
  check('quem tem o Básico pago ainda valendo não sobe sozinho (espera a regra do dono)', r.s === 409 && /suporte direto/.test(r.d.error), r.tx.slice(0, 160));
  r = await api(E.pg, 'POST', '/api/selo/pedido', { plano: 'plus', pagador: 'Elo Estudante' });
  check('estudante não compra o Plus', r.s === 403, r.tx.slice(0, 120));
  /* busca */
  r = await api(V.pg, 'GET', `/api/search?q=${tok}&type=pessoas`);
  const ids = (r.d.people || []).map((x) => x.id);
  check('busca de pessoas: quem tem Plus vem primeiro, sem esconder os outros', ids[0] === P.id && ids.includes(A.id), JSON.stringify((r.d.people || []).map((x) => x.name)));
  /* currículo */
  await api(P.pg, 'PATCH', '/api/me', { bio: 'Bio inventada do teste', trainings: 'Curso de tomografia\nCurso de ressonância', experience: 'Hospital Inventado Norte\nClínica Inventada Sul' });
  r = await api(A.pg, 'PUT', '/api/cv/meu', { mostrar: { r: true } });
  check('sem o Plus não cria currículo', r.s === 403, r.tx.slice(0, 120));
  r = await api(P.pg, 'PUT', '/api/cv/meu', { mostrar: { r: true, f: ['Curso de tomografia', 'Linha que não existe'], t: ['Clínica Inventada Sul'], b: false, a: false, w: false } });
  const slug = r.d && r.d.slug;
  check('salvar: link pelo nome e só as linhas que existem no perfil', r.s === 200 && slug === `zeca-plus-${tok}` && r.d.mostrar.f.length === 1, r.tx.slice(0, 200));
  r = await (await fetch(`${B}/api/pub/cv/${slug}`)).json();
  check('currículo público: só o que foi marcado (sem bio, sem foto, sem a outra formação)', r.cv && r.cv.nome === P.nome && r.cv.regiao === 16 && r.cv.formacao.join('|') === 'Curso de tomografia' && r.cv.locais.join('|') === 'Clínica Inventada Sul' && !r.cv.bio && r.cv.foto === false, JSON.stringify(r));
  await api(V.pg, 'GET', `/api/cv/s/${slug}`); await api(P.pg, 'GET', `/api/cv/s/${slug}`);
  r = await api(P.pg, 'GET', '/api/cv/meu');
  const rv = await api(V.pg, 'GET', '/api/cv/meu');
  check('visitas: conta quem abre (com ou sem conta); o dono abrindo não conta; só o dono vê', r.d.visitas === 2 && rv.d.visitas === 0 && !('visitas' in ((await api(V.pg, 'GET', `/api/cv/s/${slug}`)).d.cv)), JSON.stringify([r.d.visitas, rv.d.visitas]));
  const html = await (await fetch(`${B}/cv/${slug}`)).text();
  check('link /cv/nome: prévia com o nome', html.includes(`${P.nome} · Currículo UniRad`), html.slice(0, 80));
  check('foto não marcada não sai pelo link', (await fetch(`${B}/cv/${slug}/foto`)).status === 404);
  rows(`UPDATE users SET selo_ate = ${Date.now() - DAY} WHERE id = '${P.id}'`);
  r = await fetch(`${B}/api/pub/cv/${slug}`);
  check('Plus vencido: o link fica indisponível e nada é apagado', r.status === 404 && rows(`SELECT COUNT(*) AS n FROM curriculos WHERE user_id = '${P.id}'`)[0].n === 1);
  rows(`UPDATE users SET selo_ate = ${Date.now() + 20 * DAY} WHERE id = '${P.id}'`);

  /* ---- telas ---- */
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const ctx = async (who, W, H, tema, url = '/') => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    if (who) await c.addCookies(await who.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_relatou', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + url); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    const tap = async (sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await sleep(200); const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(700); };
    const perfil = async () => { await tap('nav [data-action="tab"][data-t="perfil"]'); await sleep(800); };
    return { c, pg, av, tap, perfil };
  };
  const larg = (pg) => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const tela = (pg) => pg.evaluate(() => ({ t: (document.querySelector('.sheet h3') || {}).textContent || '', txt: ((document.querySelector('.sheet') || {}).textContent || '').replace(/\s+/g, ' ') }));
  const nomeCap = (n) => n.replace(' ', '-');

  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    sql('DELETE FROM pw_log');
    /* 1) dono do Plus: Perfil › Currículo digital */
    const X = await ctx(P, W, H, tema), pg = X.pg;
    await X.perfil(); await pg.waitForSelector('[data-action="cv-meu"]', { timeout: 6000 }).catch(() => {});
    check(`${n}: Plus: Perfil mostra "Currículo digital" (e não "Selo Básico" nem "Plano Plus")`, !!(await pg.$('[data-action="cv-meu"]')) && !(await pg.$('[data-action="pg-basico"]')) && !(await pg.$('main.prof [data-action="pg-plus"]')));
    await X.tap('[data-action="cv-meu"]'); await pg.waitForSelector('.cvchk', { timeout: 8000 }).catch(() => {}); await sleep(300);
    let t = await tela(pg);
    const vis = (await api(P.pg, 'GET', '/api/cv/meu')).d.visitas;
    check(`${n}: Currículo digital: link, visitas (só o dono vê) e o que fica público`, t.t === 'Currículo digital' && t.txt.includes(`/cv/${slug}`) && new RegExp(`Aberto ${vis} ${vis === 1 ? 'vez' : 'vezes'}`).test(t.txt) && /Só você vê/.test(t.txt) && /Curso de ressonância/.test(t.txt), t.txt.slice(0, 300));
    check(`${n}: sem rolagem para o lado`, (await larg(pg)) <= 0);
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `curriculo-dono-${nomeCap(n)}.png`) });
    /* marcar a segunda formação e salvar */
    await X.tap('input[data-cvk="f"][value="Curso de ressonância"]'); await X.tap('[data-action="cv-salvar"]'); await sleep(1200);
    const mo = JSON.parse(rows(`SELECT mostrar FROM curriculos WHERE user_id = '${P.id}'`)[0].mostrar);
    check(`${n}: marcar e Salvar grava o que fica público`, mo.f.includes('Curso de ressonância') === (n === '390 claro' || n === '360 claro'), JSON.stringify(mo.f));
    await X.tap('[data-action="cv-ver"]'); await pg.waitForSelector('.cvcard', { timeout: 6000 }).catch(() => {});
    const vis2 = (await api(P.pg, 'GET', '/api/cv/meu')).d.visitas;
    check(`${n}: "Ver meu currículo" abre a prévia e não conta visita`, (await tela(pg)).t === 'Currículo' && vis2 === vis);
    await pg.goBack(); await sleep(600); const b1 = (await tela(pg)).t; await pg.goBack(); await sleep(600);
    check(`${n}: o voltar volta um passo (prévia → Currículo digital → Perfil)`, b1 === 'Currículo digital' && !(await pg.$('.sheet')), b1);
    check(`${n}: sem erro nem bloqueio (dono)`, !X.av.length, X.av.join(' | '));
    await X.c.close();

    /* 2) link aberto por quem tem conta (conta visita) */
    const Y = await ctx(V, W, H, tema, `/cv/${slug}`), py = Y.pg;
    await py.waitForSelector('.cvcard', { timeout: 8000 }).catch(() => {});
    t = await tela(py);
    check(`${n}: com conta, o link abre o currículo no app`, t.t === 'Currículo' && t.txt.includes(P.nome) && /Formação/.test(t.txt) && /Curso de tomografia/.test(t.txt) && !/Bio inventada/.test(t.txt) && !/Aberto/.test(t.txt), t.txt.slice(0, 200));
    await py.goBack(); await sleep(600);
    check(`${n}: o voltar fecha o currículo`, !(await py.$('.sheet')));
    await Y.c.close();
    /* 3) sem conta */
    const Z = await ctx(null, W, H, tema, `/cv/${slug}`), pz = Z.pg;
    await pz.waitForSelector('.cvcard .cvnome', { timeout: 8000 }).catch(() => {});
    const pub = await pz.evaluate(() => ({ txt: document.body.textContent.replace(/\s+/g, ' '), cad: !!document.querySelector('[data-action="go-signup"]') }));
    check(`${n}: sem conta, o link mostra o currículo e leva ao cadastro`, pub.txt.includes(P.nome) && /Curso de tomografia/.test(pub.txt) && pub.cad, pub.txt.slice(0, 200));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pz.screenshot({ path: path.join(PREV, `curriculo-link-sem-conta-${nomeCap(n)}.png`) });
    check(`${n}: sem erro nem bloqueio (link)`, !Y.av.length && !Z.av.length, [...Y.av, ...Z.av].join(' | '));
    await Z.c.close();

    /* 4) sem plano: Selo Básico › Conhecer o plano Plus › Quero o Plus */
    const N = await conta(`Nara Nova ${n.replace('390', 'Grande').replace('360', 'Pequeno')}`);
    await api(N.pg, 'POST', '/api/selo/gratis', {}); rows(`UPDATE users SET selo_ate = ${Date.now() - DAY} WHERE id = '${N.id}'`);
    const Wn = await ctx(N, W, H, tema), pw = Wn.pg;
    await Wn.perfil(); await Wn.tap('[data-action="pg-basico"]'); await pw.waitForSelector('[data-action="pg-plus"]', { timeout: 8000 }).catch(() => {});
    await Wn.tap('.sheet [data-action="pg-plus"]'); await pw.waitForSelector('.pgben', { timeout: 8000 }).catch(() => {}); await sleep(300);
    t = await tela(pw);
    check(`${n}: tela do Plus: tudo do Básico + busca + currículo + visitas, R$ 19,90 e "Quero o Plus"`, t.t === 'Plano Plus' && /Tudo do Básico/.test(t.txt) && /Primeiro na busca/.test(t.txt) && /Currículo digital/.test(t.txt) && /Visitas do currículo/.test(t.txt) && /R\$ 19,90 por mês/.test(t.txt) && /Quero o Plus/.test(t.txt), t.txt.slice(0, 300));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pw.screenshot({ path: path.join(PREV, `plano-plus-${nomeCap(n)}.png`) });
    await Wn.tap('[data-action="pg-pix"]'); await pw.waitForSelector('.pgchave', { timeout: 6000 }).catch(() => {});
    t = await tela(pw);
    check(`${n}: Plus pelo mesmo Pix: R$ 19,90 e a chave`, /R\$ 19,90/.test(t.txt) && t.txt.includes(CHAVE), t.txt.slice(0, 200));
    await pw.goBack(); await sleep(500); const c1 = (await tela(pw)).t; await pw.goBack(); await sleep(500); const c2 = (await tela(pw)).t;
    check(`${n}: o voltar volta um passo (Pix → Plus → Selo Básico)`, c1 === 'Plano Plus' && c2 === 'Selo Básico', JSON.stringify([c1, c2]));
    check(`${n}: sem erro nem bloqueio (compra)`, !Wn.av.length, Wn.av.join(' | '));
    await Wn.c.close();

    /* 5) busca na tela: o Plus vem primeiro */
    const S = await ctx(V, W, H, tema), ps = S.pg;
    await S.tap('header.top [data-action="open-search"]'); await ps.waitForSelector('#srq', { timeout: 6000 }).catch(() => {});
    await ps.fill('#srq', tok); await sleep(1800);
    const lista = await ps.evaluate(() => [...document.querySelectorAll('#srres [data-action="view-user"]')].map((b) => b.dataset.id));
    check(`${n}: busca na tela: o Plus aparece primeiro e o outro continua na lista`, lista[0] === P.id && lista.includes(A.id), JSON.stringify(lista));
    await S.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
