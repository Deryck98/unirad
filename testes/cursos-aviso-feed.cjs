/* UniRad Cursos, fase 1: aviso de link de venda no feed (dez/2026).
   Post ou comentário com link de plataforma de curso ou pagamento, ou com a palavra "curso"/"e-book" junto de um link,
   ganha um aviso discreto "Quer divulgar curso? Publique na aba Cursos" com o botão "Abrir Cursos" (vitrine).
   Nada é bloqueado, apagado ou escondido: o texto e o link continuam lá. Não vale para a conta oficial,
   para link do próprio UniRad nem para post sem link. Toque simulado em 390 e 360 px, claro e escuro.
   Antes (código antigo): falha. Depois: passa.
   Uso: node testes/cursos-aviso-feed.cjs (servidor local ligado; CAPTURA=1 salva em previas/cursos) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = !!process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'cursos');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const AVISO = 'Quer divulgar curso? Publique na aba Cursos';

(async () => {
  try { sql('DELETE FROM pw_log'); } catch {}
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `av${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: 16, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d; if (!me || !me.user) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user && me.user.id };
  };
  const P = await conta('Rui Postador'), F = await conta('Fundador Teste Aviso');
  rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  /* um domínio da lista do app, lido do próprio app.js (o teste não escreve nome de empresa) */
  const js = await (await fetch(B + '/app.js')).text();
  const dom = ((js.match(/VENDA_DOM\s*=\s*\[\s*'([^']+)'/) || [])[1]) || 'plataforma-inexistente.com';
  const sfx = stamp % 100000;
  const post = async (w, text, extra = {}) => (await api(w.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text, ...extra })).d;
  const T = {
    dom: `Inscrições abertas ${sfx}: https://pay.${dom}/turma-tc`,
    pal: `Meu e-book de proteção radiológica ${sfx} está em www.exemplo-inventado.com/ebook`,
    normal: `Notícia boa para a categoria ${sfx}: https://noticia-inventada.com/radiologia`,
    sem: `Alguém indica curso de tomografia ${sfx}? Sem link mesmo`,
    uni: `Olha o curso que publiquei ${sfx} https://unirad.app.br/curso/curso-inventado`,
    email: `Mandem dúvida do curso ${sfx} para contato@exemplo-inventado.com`,
    ofc: `Curso gratuito do UniRad ${sfx}: https://pay.${dom}/oficial`
  };
  const id = {};
  for (const key of ['normal', 'sem', 'uni', 'email', 'pal', 'dom']) id[key] = (await post(P, T[key])).id;
  id.ofc = (await post(F, T.ofc, { official: true })).id;
  const cAlvo = (await post(P, `Post para comentários ${sfx}`)).id;
  const cmV = (await api(P.pg, 'POST', `/api/posts/${cAlvo}/comments`, { text: `Fiz esse curso aqui ${sfx}: https://cursos-inventados.com/tc`, anon: false })).d;
  const cmN = (await api(P.pg, 'POST', `/api/posts/${cAlvo}/comments`, { text: `Concordo ${sfx}, vale a pena`, anon: false })).d;
  check('posts e comentários de teste criados', Object.values(id).every(Boolean) && cmV && cmN, JSON.stringify(id));
  const cmVid = cmV && (cmV.id || (cmV.comment && cmV.comment.id)), cmNid = cmN && (cmN.id || (cmN.comment && cmN.comment.id));

  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    sql('DELETE FROM pw_log');
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_relatou', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    await pg.waitForSelector(`article.post[data-pid="${id.dom}"]`, { timeout: 10000 }).catch(() => {});
    const tap = async (sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await sleep(250); const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(800); };
    const st = await pg.evaluate((ids) => Object.fromEntries(Object.entries(ids).map(([k, v]) => { const a = document.querySelector(`article.post[data-pid="${v}"]`); const av = a && a.querySelector('.vendaav'); return [k, a ? { tem: !!av, txt: av ? av.textContent.trim() : '', corpo: a.textContent, alto: a.offsetHeight > 0 } : null]; })), id);
    check(`${n}: link de plataforma de curso ou pagamento → aviso com "Abrir Cursos"`, st.dom && st.dom.tem && st.dom.txt.includes(AVISO) && /Abrir Cursos/.test(st.dom.txt), JSON.stringify(st.dom).slice(0, 200));
    check(`${n}: palavra "e-book" junto de um link → aviso`, st.pal && st.pal.tem, JSON.stringify(st.pal).slice(0, 160));
    check(`${n}: nada é escondido: o texto e o link continuam no post`, st.dom && st.dom.alto && st.dom.corpo.includes(`pay.${dom}/turma-tc`) && st.pal.corpo.includes('www.exemplo-inventado.com/ebook'), JSON.stringify(st.dom).slice(0, 200));
    check(`${n}: link comum sem curso → sem aviso`, st.normal && !st.normal.tem);
    check(`${n}: "curso" sem link → sem aviso`, st.sem && !st.sem.tem);
    check(`${n}: link do próprio UniRad → sem aviso`, st.uni && !st.uni.tem);
    check(`${n}: e-mail não conta como link`, st.email && !st.email.tem);
    check(`${n}: conta oficial → sem aviso`, st.ofc && !st.ofc.tem, JSON.stringify(st.ofc).slice(0, 120));
    check(`${n}: feed sem rolagem para o lado`, (await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    if (CAP && (n === '390 claro' || n === '360 escuro')) { await pg.$eval(`article.post[data-pid="${id.pal}"]`, (e) => e.scrollIntoView({ block: 'start' })); await pg.evaluate(() => scrollBy(0, -70)); await sleep(500); await pg.screenshot({ path: path.join(PREV, `aviso-feed-${n.replace(' ', '-')}.png`) }); }
    /* o botão abre a vitrine e o voltar volta ao feed */
    await tap(`article.post[data-pid="${id.dom}"] .vendaav [data-action="cu-vitrine"]`);
    await pg.waitForSelector('.cufil', { timeout: 8000 }).catch(() => {});
    const abriu = await pg.evaluate(() => (document.querySelector('.sheet h3') || {}).textContent || '');
    await pg.goBack(); await sleep(700);
    const voltou = await pg.evaluate((pid) => !document.querySelector('.sheet') && !!document.querySelector(`article.post[data-pid="${pid}"]`), id.dom);
    check(`${n}: "Abrir Cursos" abre a vitrine e o voltar volta ao feed`, /Cursos/.test(abriu) && voltou, JSON.stringify([abriu, voltou]));
    /* comentários */
    await tap(`.act[data-action="open-comments"][data-id="${cAlvo}"]`);
    await pg.waitForSelector(`.cmt[data-cid="${cmVid}"]`, { timeout: 8000 }).catch(() => {});
    const cm = await pg.evaluate(([a, b]) => { const x = document.querySelector(`[role=dialog] .cmt[data-cid="${a}"]`), y = document.querySelector(`[role=dialog] .cmt[data-cid="${b}"]`); return { v: !!(x && x.querySelector('.vendaav.cm')), vt: x ? x.textContent : '', n: !!(y && y.querySelector('.vendaav')), ny: !!y }; }, [cmVid, cmNid]);
    check(`${n}: comentário com curso e link → aviso discreto, texto inteiro`, cm.v && cm.vt.includes('cursos-inventados.com/tc'), JSON.stringify(cm).slice(0, 200));
    check(`${n}: comentário comum → sem aviso`, cm.ny && !cm.n, JSON.stringify(cm).slice(0, 120));
    if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, 'aviso-comentario-390-claro.png') });
    check(`${n}: sem erro nem bloqueio`, !av.length, av.join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
