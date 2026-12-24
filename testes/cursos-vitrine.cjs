/* UniRad Cursos, fase 1: vitrine e cursos (dez/2026).
   Aba Cursos (o atalho "Cursos" do Início) com filtros Todos / Online / Presencial / E-books; curso de vendedor em Destaque
   vem primeiro, com cartão maior, borda amarela e a etiqueta "Patrocinado"; sem Destaque o cartão é compacto.
   Curso só aparece aprovado; "Ver curso" abre o link externo e conta 1 clique por pessoa a cada 24 horas.
   "Divulgar meu curso": quem tem CRTR envia para análise; estudante não vende. Link unirad.app.br/curso/nome:
   sem conta mostra o curso e leva ao cadastro; com conta abre o curso. Compartilhar curso: chat, status/outras redes,
   WhatsApp, copiar link. Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/cursos-vitrine.cjs (servidor local ligado, migração 0047 no banco local; CAPTURA=1 salva em previas/cursos) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = !!process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'cursos');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const REG = 15;
/* foto desenhada (nada de foto real): um quadrado colorido em PNG */
const fotoPng = (pg, cor) => pg.evaluate(async (cor) => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, 640, 360); x.fillStyle = '#fff'; x.beginPath(); x.arc(320, 180, 90, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/png' }, body: b }); return (await r.json()).key; }, cor);

(async () => {
  try { sql('DELETE FROM pw_log'); } catch {}
  try { sql("DELETE FROM curso_cliques WHERE curso_id IN (SELECT id FROM cursos WHERE titulo LIKE '%Inventad%')"); sql("DELETE FROM cursos WHERE titulo LIKE '%Inventad%'"); } catch (e) { console.log('sem a migração 0047 no banco local?'); }
  if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `cu${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d; if (!me || !me.user) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user && me.user.id, nome };
  };
  const V = await conta('Gil Curso'), Bi = await conta('Bia Curso', { crtr: num() + 'N', role: 'Tecnólogo em Radiologia' }), C = await conta('Caio Aluno');
  const E = await conta('Edu Estudante', { kind: 'estudante', mat: `CU${stamp % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  const LINK = 'https://cursos.exemplo.com/protecao';
  const T1 = `Curso Inventado de Proteção Radiológica ${stamp % 100000}`, T2 = `Treino Inventado de Posicionamento ${stamp % 100000}`, T3 = `E-book Inventado de Tomografia ${stamp % 100000}`;

  /* servidor */
  const foto = await fotoPng(V.pg, '#1f6feb');
  let r = await api(V.pg, 'POST', '/api/cursos', { titulo: T1, descricao: 'Aulas gravadas com certificado, carga de 20 horas.', modalidade: 'online', preco: 'R$ 199,90', link: LINK, imagem: foto });
  check('técnico envia curso: fica em análise, com link pelo nome', r.s === 201 && r.d.estado === 'analise' && r.d.slug === `curso-inventado-de-protecao-radiologica-${stamp % 100000}`, r.tx.slice(0, 200));
  const S1 = r.d && r.d.slug, ID1 = r.d && r.d.id;
  r = await api(V.pg, 'POST', '/api/cursos', { titulo: T2, descricao: 'Prática em sala com aparelho de raios X.', modalidade: 'presencial', preco: '', link: LINK + '2', cidade: 'Cidade Inventada' });
  const S2 = r.d && r.d.slug;
  r = await api(Bi.pg, 'POST', '/api/cursos', { titulo: T3, descricao: 'E-book com casos e exercícios comentados.', modalidade: 'ebook', preco: '0', link: LINK + '3' });
  const S3 = r.d && r.d.slug;
  check('tecnólogo também envia curso (grátis)', r.s === 201, r.tx.slice(0, 160));
  r = await api(V.pg, 'POST', '/api/cursos', { titulo: T1, descricao: 'Mesmo nome, outro curso de teste.', modalidade: 'online', link: LINK });
  check('mesmo nome: o link ganha -2', r.s === 201 && r.d.slug === S1 + '-2', r.tx.slice(0, 160));
  r = await api(E.pg, 'POST', '/api/cursos', { titulo: 'Curso Inventado do Estudante', descricao: 'Não pode vender.', modalidade: 'online', link: LINK });
  check('estudante não vende (403)', r.s === 403, r.tx.slice(0, 120));
  r = await api(V.pg, 'POST', '/api/cursos', { titulo: 'Curso Inventado Sem Link', descricao: 'Link inválido aqui.', modalidade: 'online', link: 'javascript:alert(1)' });
  const r2 = await api(V.pg, 'POST', '/api/cursos', { titulo: 'Curso Inventado Sem Cidade', descricao: 'Presencial sem cidade.', modalidade: 'presencial', link: LINK });
  const r3 = await api(V.pg, 'POST', '/api/cursos', { titulo: 'Curso Inventado Preço Ruim', descricao: 'Preço com letras.', modalidade: 'online', link: LINK, preco: 'cem reais' });
  check('recusa link inválido, presencial sem cidade e preço inválido', r.s === 400 && r2.s === 400 && r3.s === 400, [r.s, r2.s, r3.s].join(','));
  /* link de compra: só https:// */
  const ruins = ['http://cursos.exemplo.com/x', 'data:text/html,<b>oi</b>', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'ftp://cursos.exemplo.com/x', '//cursos.exemplo.com/x', 'cursos.exemplo.com/x'];
  const rs = []; for (const lk of ruins) rs.push((await api(V.pg, 'POST', '/api/cursos', { titulo: 'Curso Inventado Link Ruim', descricao: 'Link que não começa com https.', modalidade: 'online', link: lk })).s);
  check('link de compra: recusa http://, data:, javascript:, ftp: e o que não começa com https://', rs.every((x) => x === 400), JSON.stringify(rs));
  /* HTML colado pelo vendedor vira texto */
  const XT = `<img src=x id=cuxss> Curso <b>Inventado</b> ${stamp % 100000}`;
  r = await api(V.pg, 'POST', '/api/cursos', { titulo: XT, descricao: '<script>window.cuxss=1</script><i id=cuxss2>descrição</i> com HTML', modalidade: 'online', link: LINK, cidade: '<u id=cuxss3>x</u>' });
  check('curso com HTML no título e na descrição é aceito como texto', r.s === 201, r.tx.slice(0, 160));
  const SX = r.d && r.d.slug;
  r = await api(C.pg, 'GET', '/api/cursos');
  check('curso em análise não aparece na vitrine', r.s === 200 && !r.d.cursos.some((c) => c.slug === S1), r.tx.slice(0, 160));
  r = await api(C.pg, 'GET', `/api/cursos/s/${S1}`); const rv = await api(V.pg, 'GET', `/api/cursos/s/${S1}`);
  check('curso em análise: outra pessoa não abre; o dono abre e vê o estado', r.s === 404 && rv.s === 200 && rv.d.curso.estado === 'analise', `${r.s} ${rv.tx.slice(0, 120)}`);
  r = await (await fetch(`${B}/api/pub/curso/${S1}`)).status;
  check('página pública: curso em análise não aparece', r === 404, String(r));
  /* aprovação (o painel do fundador vem no próximo PR) e Destaque / selo do vendedor, só no banco local */
  sql(`UPDATE cursos SET estado = 'aprovado' WHERE slug IN ('${S1}', '${S2}', '${S3}', '${SX}')`);
  sql(`INSERT INTO vendedores (user_id, conferido_at, destaque_ate) VALUES ('${Bi.id}', NULL, ${Date.now() + 30 * 86400000}) ON CONFLICT (user_id) DO UPDATE SET destaque_ate = excluded.destaque_ate`);
  sql(`INSERT INTO vendedores (user_id, conferido_at, destaque_ate) VALUES ('${V.id}', ${Date.now()}, ${Date.now() - 86400000}) ON CONFLICT (user_id) DO UPDATE SET conferido_at = excluded.conferido_at, destaque_ate = excluded.destaque_ate`);
  r = await api(C.pg, 'GET', '/api/cursos');
  const l = (r.d && r.d.cursos) || [];
  check('vitrine: Destaque primeiro; Destaque vencido volta ao normal', l[0] && l[0].slug === S3 && l[0].destaque === true && l.find((c) => c.slug === S1) && !l.find((c) => c.slug === S1).destaque, JSON.stringify(l.slice(0, 3).map((c) => [c.slug, c.destaque])));
  check('vitrine: preço, a combinar, grátis, cidade e selo do vendedor', l.find((c) => c.slug === S1).preco === 19990 && l.find((c) => c.slug === S2).preco === null && l.find((c) => c.slug === S2).cidade === 'Cidade Inventada' && l.find((c) => c.slug === S3).preco === 0 && l.find((c) => c.slug === S1).conferido === true, JSON.stringify(l.slice(0, 3)));
  r = await api(C.pg, 'GET', '/api/cursos?m=ebook');
  check('filtro E-books: só e-book', r.d.cursos.length >= 1 && r.d.cursos.every((c) => c.modalidade === 'ebook'), r.tx.slice(0, 160));
  const pub = await (await fetch(`${B}/api/pub/curso/${S1}`)).json();
  check('sem conta: o curso aparece, sem o link de compra', pub.curso && pub.curso.titulo === T1 && !pub.curso.link && pub.curso.foto === true && /\/curso\//.test(pub.url), JSON.stringify(pub).slice(0, 200));
  const html = await (await fetch(`${B}/curso/${S1}`)).text();
  check('link /curso/nome: prévia no WhatsApp com o título e o preço', html.includes(`${T1} · Cursos UniRad`) && /R\$ 199,90/.test(html), html.slice(0, 100));
  const fr = await fetch(`${B}/curso/${S1}/foto`);
  check('foto do curso aprovado abre pelo link', fr.status === 200 && /image/.test(fr.headers.get('content-type') || ''), String(fr.status));
  r = await api(C.pg, 'POST', `/api/cursos/${ID1}/clique`); const rr = await api(C.pg, 'POST', `/api/cursos/${ID1}/clique`); const rd = await api(V.pg, 'POST', `/api/cursos/${ID1}/clique`);
  check('clique: conta 1 por pessoa; o segundo no mesmo dia e o do dono não contam', r.d.contou === true && rr.d.contou === false && rd.d.contou === false && rows(`SELECT cliques FROM cursos WHERE id = '${ID1}'`)[0].cliques === 1, JSON.stringify([r.d, rr.d, rd.d]));
  sql(`UPDATE curso_cliques SET at = at - 90000000 WHERE curso_id = '${ID1}'`);
  r = await api(C.pg, 'POST', `/api/cursos/${ID1}/clique`);
  check('clique: depois de 24 horas conta de novo', r.d.contou === true && rows(`SELECT cliques FROM cursos WHERE id = '${ID1}'`)[0].cliques === 2, JSON.stringify(r.d));
  sql(`UPDATE curso_cliques SET at = at - 90000000 WHERE curso_id = '${ID1}'`);

  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const ctx = async (who, W, H, tema, url = '/') => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    if (who) await c.addCookies(await who.c.cookies());
    await c.route('https://cursos.exemplo.com/**', (rt) => rt.fulfill({ status: 200, contentType: 'text/html', body: '<p>site do curso</p>' }));
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_relatou', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + url); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    const tap = async (sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await sleep(200); const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(700); };
    return { c, pg, av, tap };
  };
  const larg = (pg) => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const nomeCap = (n) => n.replace(' ', '-');

  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    /* comprador: Início → atalho Cursos → vitrine */
    const X = await ctx(C, W, H, tema), pg = X.pg;
    await pg.waitForSelector('.pill[data-c="cursos"]', { timeout: 8000 }).catch(() => {});
    await X.tap('.pill[data-c="cursos"]'); await pg.waitForSelector('.cucard', { timeout: 8000 }).catch(() => {}); await sleep(500);
    const v = await pg.evaluate(() => { const sh = document.querySelector('.sheet'); const cs = [...document.querySelectorAll('.cucard')]; const d = cs[0]; return { titulo: sh && sh.querySelector('h3') && sh.querySelector('h3').textContent, fil: [...document.querySelectorAll('[data-action="cu-filtro"]')].map((b) => b.textContent), n: cs.length, dest: d && d.classList.contains('dest'), tag: d && (d.querySelector('.cutag') || {}).textContent, borda: d && getComputedStyle(d).borderTopColor, hd: d && d.getBoundingClientRect().height, hc: cs[1] && cs[1].getBoundingClientRect().height, segundoDest: cs[1] && cs[1].classList.contains('dest'), novo: !!document.querySelector('[data-action="cu-novo"]') }; });
    check(`${n}: o atalho "Cursos" abre a vitrine com Todos / Online / Presencial / E-books`, v.titulo === 'Cursos' && v.fil.join('|') === 'Todos|Online|Presencial|E-books' && v.novo, JSON.stringify(v));
    check(`${n}: Destaque primeiro, cartão maior com borda amarela e "Patrocinado"; os outros compactos`, v.dest && v.tag === 'Patrocinado' && v.borda === 'rgb(245, 179, 1)' && v.hd > v.hc * 2 && !v.segundoDest, JSON.stringify(v));
    check(`${n}: vitrine sem rolagem para o lado`, (await larg(pg)) <= 0);
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `vitrine-${nomeCap(n)}.png`) });
    await X.tap('[data-action="cu-filtro"][data-v="ebook"]'); await sleep(900);
    let f = await pg.evaluate(() => [...document.querySelectorAll('.cucard .cumeta')].map((e) => e.textContent));
    const gr = await pg.evaluate(() => [...document.querySelectorAll('.cucard .cupr')].map((e) => e.textContent));
    check(`${n}: filtro E-books mostra só e-book (grátis aparece "Grátis")`, f.length >= 1 && f.every((t) => t === 'E-book') && gr.includes('Grátis'), JSON.stringify([f, gr]));
    await X.tap('[data-action="cu-filtro"][data-v="presencial"]'); await sleep(900);
    f = await pg.evaluate(() => [...document.querySelectorAll('.cucard')].map((e) => e.textContent));
    check(`${n}: filtro Presencial mostra a cidade e "A combinar"`, f.length >= 1 && f.some((t) => /Presencial · Cidade Inventada/.test(t) && /A combinar/.test(t)), JSON.stringify(f).slice(0, 200));
    await X.tap('[data-action="cu-filtro"][data-v="todos"]'); await sleep(900);
    const xs = await pg.evaluate((sx) => { const c = document.querySelector(`.cucard[data-s="${sx}"]`); return { tem: !!c, txt: c ? c.textContent : '', inj: !!document.getElementById('cuxss') }; }, SX);
    check(`${n}: HTML no título aparece como texto (nada é montado na tela)`, xs.tem && xs.txt.includes('<img src=x id=cuxss>') && !xs.inj, JSON.stringify(xs).slice(0, 200));
    await X.tap(`.cucard[data-s="${SX}"]`); await pg.waitForSelector('.cudet', { timeout: 8000 }).catch(() => {}); await sleep(400);
    const xd = await pg.evaluate(() => ({ t: (document.querySelector('.cudt') || {}).textContent || '', corpo: (document.querySelector('.cudet') || {}).textContent || '', inj: !!(document.getElementById('cuxss') || document.getElementById('cuxss2') || document.getElementById('cuxss3') || window.cuxss) }));
    check(`${n}: curso aberto: título e descrição com HTML aparecem como texto`, xd.t.includes('<img src=x id=cuxss>') && xd.corpo.includes('<script>window.cuxss=1</script>') && !xd.inj, JSON.stringify(xd).slice(0, 200));
    await pg.goBack(); await sleep(700);
    /* abrir o curso compacto e tocar em "Ver curso" */
    await X.tap(`.cucard[data-s="${S1}"]`); await pg.waitForSelector('.cudet', { timeout: 8000 }).catch(() => {}); await sleep(400);
    const d = await pg.evaluate(() => { const a = document.querySelector('.cudet a[data-action="cu-ver"]'); return { t: (document.querySelector('.cudt') || {}).textContent, pr: (document.querySelector('.cudpr') || {}).textContent, href: a && a.href, alvo: a && a.target, rel: a && a.getAttribute('rel'), conf: !!document.querySelector('.cudet .cuconf'), share: !!document.querySelector('[data-action="cu-share"]'), img: !!document.querySelector('.cudimg') }; });
    check(`${n}: o curso abre com título, preço, foto, "Vendedor conferido", "Ver curso" e "Compartilhar"`, d.t && d.t.startsWith('Curso Inventado de Proteção') && d.pr === 'R$ 199,90' && d.href === LINK && d.alvo === '_blank' && /\bnoopener\b/.test(d.rel) && /\bnoreferrer\b/.test(d.rel) && d.conf && d.share && d.img, JSON.stringify(d));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `curso-${nomeCap(n)}.png`) });
    const antes = rows(`SELECT cliques FROM cursos WHERE id = '${ID1}'`)[0].cliques;
    const popup = X.c.waitForEvent('page', { timeout: 6000 }).catch(() => null);
    await X.tap('.cudet a[data-action="cu-ver"]'); const pp = await popup; await sleep(1200);
    const depois = rows(`SELECT cliques FROM cursos WHERE id = '${ID1}'`)[0].cliques;
    check(`${n}: "Ver curso" abre o site do curso e conta o clique (1 por dia)`, !!pp && /cursos\.exemplo\.com/.test(pp.url()) && depois === (n === '390 claro' ? antes + 1 : antes), `${pp && pp.url()} ${antes}->${depois}`);
    if (pp) await pp.close();
    /* compartilhar: as mesmas opções do post */
    await X.tap('[data-action="cu-share"]'); await sleep(500);
    const so = await pg.evaluate(() => [...document.querySelectorAll('.sheet .shrow')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    check(`${n}: compartilhar curso: chat, status e redes, WhatsApp e copiar link`, so.length === 4 && /Enviar no chat/.test(so[0]) && /Status, Stories/.test(so[1]) && /WhatsApp/.test(so[2]) && /Copiar link/.test(so[3]), JSON.stringify(so));
    await X.tap('[data-action="cu-out"]'); await pg.waitForSelector('.soimg', { timeout: 10000 }).catch(() => {}); await sleep(500);
    const o = await pg.evaluate(() => { const i = document.querySelector('.soimg'); const wa = document.querySelector('a.wa'); return { img: !!i && i.naturalWidth === 1080 && i.naturalHeight === 1920, wa: wa && decodeURIComponent(wa.href), st: !!document.querySelector('[data-action="so-status"]') }; });
    check(`${n}: imagem 9:16 do curso, WhatsApp com o link /curso/nome e "Publicar como status"`, o.img && o.wa && o.wa.includes(`/curso/${S1}`) && o.st, JSON.stringify(o));
    if (CAP && n === '390 claro') await pg.locator('.soimg').screenshot({ path: path.join(PREV, 'cartao-curso-390-claro.png') });
    /* voltar um passo de cada vez: imagem → curso → vitrine → Início */
    await pg.goBack(); await sleep(600);
    const s1 = await pg.evaluate(() => !!document.querySelector('.cudet'));
    await pg.goBack(); await sleep(600);
    const s2 = await pg.evaluate(() => !!document.querySelector('.culist') && !document.querySelector('.cudet'));
    await pg.goBack(); await sleep(600);
    const s3 = await pg.evaluate(() => !document.querySelector('.sheet') && !!document.querySelector('.pill[data-c="cursos"]'));
    check(`${n}: o voltar volta um passo (imagem → curso → vitrine → Início)`, s1 && s2 && s3, JSON.stringify([s1, s2, s3]));
    /* deslizar para fechar a vitrine */
    await X.tap('.pill[data-c="cursos"]'); await pg.waitForSelector('#grab', { timeout: 6000 }).catch(() => {}); await sleep(500);
    const g = await pg.$eval('#grab', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }).catch(() => null);
    if (g) { const cd = await pg.context().newCDPSession(pg); const ev = (type, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: g[0], y }] }); await ev('touchStart', g[1]); for (let y = g[1]; y < g[1] + 420; y += 30) { await ev('touchMove', y); await sleep(16); } await ev('touchEnd'); await sleep(900); }
    check(`${n}: deslizar para baixo fecha a vitrine`, !(await pg.$('.culist')));
    check(`${n}: sem erro nem bloqueio (comprador)`, !X.av.length, X.av.join(' | '));
    await X.c.close();

    /* vendedor: Divulgar meu curso */
    const Y = await ctx(V, W, H, tema), py = Y.pg;
    await Y.tap('.pill[data-c="cursos"]'); await py.waitForSelector('[data-action="cu-novo"]', { timeout: 8000 }).catch(() => {});
    await Y.tap('[data-action="cu-novo"]'); await py.waitForSelector('form[data-form="cursonew"]', { timeout: 6000 }).catch(() => {});
    const cidAntes = await py.$eval('#cuCid', (e) => e.hidden).catch(() => null);
    await Y.tap('[data-action="cu-mod"][data-v="presencial"]');
    const cidDepois = await py.$eval('#cuCid', (e) => e.hidden).catch(() => null);
    check(`${n}: formulário: cidade só aparece em Presencial`, cidAntes === true && cidDepois === false, `${cidAntes} ${cidDepois}`);
    const TN = `Oficina Inventada ${n} ${stamp % 100000}`;
    await py.fill('form[data-form="cursonew"] input[name="titulo"]', TN);
    await py.fill('form[data-form="cursonew"] textarea[name="descricao"]', 'Oficina prática de um dia, com certificado.');
    await py.fill('form[data-form="cursonew"] input[name="cidade"]', 'Cidade Inventada');
    await py.fill('form[data-form="cursonew"] input[name="preco"]', '89,90');
    await py.fill('form[data-form="cursonew"] input[name="link"]', LINK + '-oficina');
    const png = Buffer.from(await py.evaluate(async () => { const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d'); x.fillStyle = '#e2307e'; x.fillRect(0, 0, 320, 180); return [...new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer())]; }));
    await py.setInputFiles('#cuFotoIn', { name: 'oficina.png', mimeType: 'image/png', buffer: png }); await sleep(1200);
    const prev = await py.$eval('#cuFotoPrev', (e) => !e.hidden && !!e.src).catch(() => false);
    check(`${n}: foto escolhida aparece no formulário`, prev);
    if (CAP && n === '390 claro') await py.screenshot({ path: path.join(PREV, 'divulgar-390-claro.png'), fullPage: false });
    await Y.tap('form[data-form="cursonew"] button[type="submit"]'); await sleep(2500);
    const novo = rows(`SELECT estado, modalidade, cidade, preco, imagem FROM cursos WHERE titulo = '${TN}'`)[0];
    const naVit = await py.evaluate(() => !!document.querySelector('.culist, .empty') && !document.querySelector('form[data-form="cursonew"]'));
    check(`${n}: "Enviar para análise" grava o curso em análise e volta para a vitrine`, !!novo && novo.estado === 'analise' && novo.modalidade === 'presencial' && novo.cidade === 'Cidade Inventada' && novo.preco === 8990 && !!novo.imagem && naVit, JSON.stringify(novo));
    check(`${n}: sem erro nem bloqueio (vendedor)`, !Y.av.length, Y.av.join(' | '));
    await Y.c.close();

    /* estudante: vê a vitrine, não divulga */
    const Z = await ctx(E, W, H, tema), pz = Z.pg;
    await Z.tap('.pill[data-c="cursos"]'); await pz.waitForSelector('.cucard', { timeout: 8000 }).catch(() => {});
    const ze = await pz.evaluate(() => ({ novo: !!document.querySelector('[data-action="cu-novo"]'), nota: (document.querySelector('.cuest') || {}).textContent || '', n: document.querySelectorAll('.cucard').length }));
    check(`${n}: estudante vê os cursos e não tem "Divulgar meu curso"`, !ze.novo && /Estudante acompanha/.test(ze.nota) && ze.n >= 3, JSON.stringify(ze));
    await Z.c.close();

    /* link do curso sem conta: mostra o curso e leva ao cadastro */
    const P = await ctx(null, W, H, tema, `/curso/${S1}`), pp2 = P.pg;
    await pp2.waitForSelector('.cupub', { timeout: 8000 }).catch(() => {});
    const pb = await pp2.evaluate(() => ({ t: (document.querySelector('.cupub .cudt') || {}).textContent, pr: (document.querySelector('.cupub .cudpr') || {}).textContent, ver: !!document.querySelector('[data-action="cu-ver"]'), cad: !!document.querySelector('[data-action="go-signup"]') }));
    check(`${n}: link sem conta mostra o curso (sem o link de compra) e o botão de cadastro`, pb.t && pb.t.startsWith('Curso Inventado de Proteção') && pb.pr === 'R$ 199,90' && !pb.ver && pb.cad, JSON.stringify(pb));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pp2.screenshot({ path: path.join(PREV, `link-sem-conta-${nomeCap(n)}.png`) });
    await P.tap('[data-action="go-signup"]'); await sleep(500);
    check(`${n}: "Criar conta" abre o cadastro`, !!(await pp2.$('form[data-form^="signup"]')));
    await P.c.close();
    /* com conta: o link abre o curso */
    const Q = await ctx(C, W, H, tema, `/curso/${S1}`);
    await Q.pg.waitForSelector('.cudet', { timeout: 10000 }).catch(() => {});
    check(`${n}: link com conta abre o curso`, ((await Q.pg.$eval('.cudt', (e) => e.textContent).catch(() => '')) || '').startsWith('Curso Inventado de Proteção'));
    await Q.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
