/* Anel e foto viram botão + segurar a tela no status (pedido de 21/12/2026).
   Parte 1 (regra única para toda foto de pessoa):
   - foto de quem tem status ativo que eu posso ver tem anel e abre o status; ao fechar, volto para onde estava;
   - o nome abre o perfil; foto sem anel abre o perfil; anônimo não abre nada; perfil privado sem permissão não mostra anel;
   - "Seu status" sem status abre o meu perfil; o "+" azul cria status;
   - leitor de tela: "Ver status de [nome]" / "Abrir perfil de [nome]"; alvo de toque de 44 px.
   Parte 2: segurar o dedo (200 ms) pausa e esconde barrinhas, cabeçalho e rodapé; soltar mostra tudo e não passa o status;
   arrastar segurando não passa; toque curto continua passando; "reduzir movimento" troca o esmaecer por corte seco.
   Telas em 390 e 360 px, claro e escuro, com toque simulado. Contas e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/anel-e-segurar.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'anel-e-segurar'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const REG = 2 + (stamp % 20);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ae${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  const EU = await conta('Leitora Inventada Cajá');
  const AUT = await conta('Autor Com Status Pequi');
  const SEM = await conta('Colega Sem Status Murici');
  const ANO = await conta('Pessoa Anonima Ventania');
  const PRI = await conta('Perfil Privado Jabuticaba');
  await api(PRI.pg, 'PATCH', '/api/me', { private: true });
  limpa(); await api(AUT.pg, 'POST', '/api/stories', { text: `Primeiro status ${stamp}`, bg: 1 });
  limpa(); await api(AUT.pg, 'POST', '/api/stories', { text: `Segundo status ${stamp}`, bg: 2 });
  limpa(); await api(ANO.pg, 'POST', '/api/stories', { text: `Status anônimo ${stamp}`, bg: 3, anon: true });
  limpa(); await api(PRI.pg, 'POST', '/api/stories', { text: `Status privado ${stamp}`, bg: 4 });
  limpa(); const pS = (await api(SEM.pg, 'POST', '/api/posts', { text: `Post de quem não tem status ${stamp}`, cat: 'geral', scope: 'regiao', anon: false })).d.id;
  limpa(); const pN = (await api(ANO.pg, 'POST', '/api/posts', { text: `Post anônimo ${stamp}`, cat: 'geral', scope: 'regiao' })).d.id;
  limpa(); const pA = (await api(AUT.pg, 'POST', '/api/posts', { text: `Post de quem tem status ${stamp}`, cat: 'geral', scope: 'regiao', anon: false })).d.id;
  limpa(); await api(PRI.pg, 'POST', `/api/posts/${pA}/comments`, { text: 'Comentário do perfil privado', anon: false });
  limpa(); await api(AUT.pg, 'POST', `/api/posts/${pA}/comments`, { text: 'Comentário de quem tem status', anon: false });
  limpa(); await api(ANO.pg, 'POST', `/api/posts/${pA}/comments`, { text: 'Comentário anônimo' });
  limpa(); await api(AUT.pg, 'POST', `/api/users/${EU.me.id}/follow`);
  const ck = await EU.c.cookies();
  if (CAP) fs.mkdirSync(DIR, { recursive: true });

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (let t = 0; t < TELAS.length; t++) {
    const [W, H, tema] = TELAS[t]; const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: t === 3 ? 'reduce' : 'no-preference' }); await c.addCookies(ck);
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const cdp = await c.newCDPSession(pg);
    const tapEl = async (h) => { await h.evaluate((x) => x.scrollIntoView({ block: 'center' })); await sleep(250); const b = await h.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    const tap = async (sel) => { const h = await pg.$(sel); if (!h) throw new Error('não achei ' + sel); await tapEl(h); };
    const foto = async (nome) => { if (CAP) await pg.screenshot({ path: path.join(DIR, `${nome}-${W}-${tema}.png`) }); };
    const estado = () => pg.evaluate(() => ({ stv: !!document.getElementById('stv'), user: !!document.querySelector('.uhero, .uprof, [data-action="u-posts"]') && !document.getElementById('stv'), nome: (document.querySelector('#stv .sthead b') || {}).textContent || '', pview: !!document.querySelector('.pvpost, .cmt') }));
    const post = (id) => `main.feed article.post[data-pid="${id}"]`;
    await pg.goto(B + '/'); await pg.waitForFunction((id) => !document.querySelector('.splash') && document.querySelector(`main.feed article.post[data-pid="${id}"]`), pA, { timeout: 25000 }); await sleep(1800);
    try {
      const fd = await pg.evaluate(([a, s, n]) => { const q = (id) => document.querySelector(`main.feed article.post[data-pid="${id}"] .pcol .avbtn, main.feed article.post[data-pid="${id}"] .pcol .avatar`); const A = q(a), S = q(s), N = q(n); const r = (e) => e && e.getBoundingClientRect(); return { a: A && [A.dataset.rg ? 1 : 0, A.getAttribute('aria-label')], s: S && [S.dataset.rg ? 1 : 0, S.getAttribute('aria-label'), r(S).width], n: N && [N.dataset.rg ? 1 : 0, N.tagName, N.closest('[data-action]') ? 1 : 0] }; }, [pA, pS, pN]);
      check(`${tag}: foto de quem tem status ganha anel e diz "Ver status de"`, !!(fd.a && fd.a[0] === 1 && /^Ver status de Autor Com Status Pequi/.test(fd.a[1])), JSON.stringify(fd.a));
      check(`${tag}: foto sem status sem anel, diz "Abrir perfil de"`, !!(fd.s && fd.s[0] === 0 && /^Abrir perfil de Colega Sem Status Murici/.test(fd.s[1])), JSON.stringify(fd.s));
      check(`${tag}: anônimo não tem anel nem toque`, !!(fd.n && fd.n[0] === 0 && fd.n[2] === 0), JSON.stringify(fd.n));
      const alvo = await pg.evaluate((id) => { const b = document.querySelector(`main.feed article.post[data-pid="${id}"] .pcol .avbtn`); const a = getComputedStyle(b, '::after'); const r = b.getBoundingClientRect(); return r.width - 2 * parseFloat(a.left); }, pS);
      check(`${tag}: alvo de toque da foto com 44 px ou mais`, alvo >= 44, String(alvo));
      if (t === 0) { await pg.evaluate((id) => document.querySelector(`main.feed article.post[data-pid="${id}"]`).scrollIntoView({ block: 'center' }), pA); await sleep(300); await foto('1-anel-no-feed'); }
      /* toque na foto com anel: status; fechar volta ao feed */
      await tap(`${post(pA)} .pcol .avbtn`); await sleep(1200);
      let e = await estado();
      check(`${tag}: foto com anel abre o status da pessoa`, e.stv && /Autor Com Status Pequi/.test(e.nome), JSON.stringify(e));
      await pg.goBack(); await sleep(900); e = await estado();
      check(`${tag}: fechar o status volta para o feed`, !e.stv && !e.user && !!(await pg.$(post(pA))), JSON.stringify(e));
      /* nome: perfil */
      await tap(`${post(pA)} .pwho .linkname`); await sleep(1500); e = await estado();
      check(`${tag}: tocar no nome abre o perfil, não o status`, e.user && !e.stv, JSON.stringify(e));
      await pg.goBack(); await sleep(700);
      /* foto sem anel: perfil */
      await tap(`${post(pS)} .pcol .avbtn`); await sleep(1500); e = await estado();
      check(`${tag}: foto sem anel abre o perfil`, e.user && !e.stv, JSON.stringify(e));
      await pg.goBack(); await sleep(700);
      /* anônimo: nada abre */
      await tap(`${post(pN)} .pcol .avatar`); await sleep(900); e = await estado();
      check(`${tag}: foto de anônimo não abre nada`, !e.user && !e.stv && !(await pg.$('#gsheet')), JSON.stringify(e));
      if (t <= 1) {
        /* comentários: privado sem anel (abre perfil), autor com anel (status e volta aos comentários), anônimo sem nada */
        await tap(`${post(pA)} [data-action="open-comments"]`); await sleep(1800);
        const cm = await pg.evaluate(() => [...document.querySelectorAll('.cmt')].map((x) => ({ t: x.textContent.includes('privado') ? 'pri' : x.textContent.includes('anônimo') ? 'ano' : x.textContent.includes('quem tem status') ? 'aut' : '', rg: !!x.querySelector('[data-rg]'), tap: !!x.querySelector('.avatar').closest('[data-action="view-user"],[data-action="avatar-tap"],[data-rg]') })).filter((x) => x.t));
        const g = (k) => cm.find((x) => x.t === k) || {};
        check(`${tag}: comentário: perfil privado sem anel (não vejo o status)`, g('pri').rg === false && g('pri').tap === true, JSON.stringify(cm));
        check(`${tag}: comentário: autor com anel; anônimo sem toque`, g('aut').rg === true && g('ano').rg === false && g('ano').tap === false, JSON.stringify(cm));
        await tap('.cmt [data-rg]'); await sleep(1200); e = await estado();
        check(`${tag}: foto com anel no comentário abre o status`, e.stv, JSON.stringify(e));
        await pg.goBack(); await sleep(900); e = await estado();
        check(`${tag}: fechar o status volta para os comentários`, !e.stv && e.pview, JSON.stringify(e));
        await pg.goBack(); await sleep(700);
        /* "Seu status" sem status: abre o meu perfil; o + cria */
        await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
        const meu = await pg.evaluate(() => { const b = document.querySelector('.stbar .stitem .stav'); const p = document.querySelector('.stbar .stitem .stplus'); return { a: b && b.getAttribute('aria-label'), p: p && p.tagName, pl: p && p.getAttribute('aria-label') }; });
        check(`${tag}: "Seu status" sem status: círculo abre o perfil, + é um botão de criar`, meu.a === 'Abrir seu perfil' && meu.p === 'BUTTON' && meu.pl === 'Criar status', JSON.stringify(meu));
        await tap('.stbar .stitem .stav'); await sleep(1500); e = await estado();
        check(`${tag}: tocar em "Seu status" abre o meu perfil`, e.user && !e.stv, JSON.stringify(e));
        await pg.goBack(); await sleep(700);
        await tap('.stbar .stitem .stplus'); await sleep(1200);
        const cria = await pg.evaluate(() => !!document.querySelector('.sn, .snew, .sed-ov, [class*="sn-"]'));
        check(`${tag}: o + azul continua abrindo para criar status`, cria);
        await pg.goBack(); await sleep(800);
        if (await pg.$('#stv, .sn, .sed-ov')) { await pg.goBack(); await sleep(600); }
        /* sino: foto de quem me seguiu tem anel */
        await tap('header [data-action="open-notifs"]'); await sleep(1600);
        const nf = await pg.evaluate(() => { const b = [...document.querySelectorAll('.nfoto, .nav2')].find((x) => /Autor Com Status Pequi/.test(x.getAttribute('aria-label') || '') || x.dataset.rg); return b ? [b.dataset.rg ? 1 : 0, b.getAttribute('aria-label')] : null; });
        check(`${tag}: avisos do sino: foto com anel diz "Ver status de"`, !!(nf && nf[0] === 1 && /^Ver status de/.test(nf[1])), JSON.stringify(nf));
        await pg.goBack(); await sleep(700);
      }
      /* Parte 2: segurar no status */
      await tap(`${post(pA)} .pcol .avbtn`); await sleep(1200);
      const idx = () => pg.evaluate(() => { const o = document.getElementById('stv'); if (!o) return 'fechado'; return `${(o.querySelector('.sthead b') || {}).textContent}:${[...o.querySelectorAll('.stprog i')].findIndex((i) => i.classList.contains('cur'))}`; });
      const i0 = await idx();
      const cx = Math.round(W / 2), cy = Math.round(H / 2);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] }); await sleep(600);
      const seg = await pg.evaluate(() => { const o = document.getElementById('stv'); const op = (s) => { const e = o.querySelector(s); return e ? getComputedStyle(e).opacity : 'x'; }; return { seg: o.classList.contains('segura'), pausa: o.classList.contains('paused'), prog: op('.stprog'), head: op('.sthead'), foot: op('.stfoot'), img: getComputedStyle(o.querySelector('.stwrap')).opacity, tr: getComputedStyle(o.querySelector('.stprog')).transitionDuration }; });
      check(`${tag}: segurar pausa e esconde barrinhas, cabeçalho e rodapé (fica a imagem)`, seg.seg && seg.pausa && seg.prog === '0' && seg.head === '0' && (seg.foot === '0' || seg.foot === 'x') && seg.img === '1', JSON.stringify(seg));
      if (t === 0) await foto('2-segurando');
      if (t === 3) check(`${tag}: "reduzir movimento": corte seco, sem esmaecer`, seg.tr === '0s', seg.tr);
      else check(`${tag}: esmaecer leve (0,2 s)`, seg.tr === '0.2s', seg.tr);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500);
      const sol = await pg.evaluate(() => { const o = document.getElementById('stv'); return o ? { seg: o.classList.contains('segura'), prog: getComputedStyle(o.querySelector('.stprog')).opacity } : null; });
      const i1 = await idx();
      check(`${tag}: soltar mostra tudo e não passa o status`, !!(sol && !sol.seg && sol.prog === '1' && i1 === i0), `${JSON.stringify(sol)} ${i0}→${i1}`);
      /* arrastar segurando: não passa nem fecha */
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] }); await sleep(400);
      for (let k = 1; k <= 6; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - k * 25, y: cy + k * 20 }] }); await sleep(30); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
      const i2 = await idx(); const aberto = !!(await pg.$('#stv'));
      check(`${tag}: arrastar segurando não passa nem fecha`, aberto && i2 === i0, `${i0}→${i2} aberto=${aberto}`);
      /* toque curto à direita: passa */
      await pg.touchscreen.tap(W - 40, cy); await sleep(700);
      const i3 = await idx();
      check(`${tag}: toque curto continua passando o status`, i3 !== i0, `${i0}→${i3}`);
      await pg.goBack(); await sleep(700);
    } catch (e) { check(`${tag}: tela`, false, e.message); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  /* servidor: perfil privado sem seguir não entrega o status pelo anel */
  const pv = await api(EU.pg, 'GET', `/api/stories/user/${PRI.me.id}`);
  check('perfil privado sem permissão: status não abre', pv.s === 200 && !pv.d.group, JSON.stringify(pv.d).slice(0, 80));
  for (const X of [EU, AUT, SEM, ANO, PRI]) await X.c.close();
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
