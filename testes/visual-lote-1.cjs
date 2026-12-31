/* Visual lote 1 "rede social" (pedido de 21/12/2026), igual ao "depois" da prévia aprovada.
   1) Cartão de post: avatar 48 px com anel colorido, texto 16 px com respiro, foto com cantos de 12 px,
      ações espalhadas (toque de 44 px), separação de 8 px entre posts.
   2) Fileira de status: círculos de 68 px, anel colorido para não visto, cinza para visto, "+" azul.
   3) Topo e barra de baixo: sombra suave, fundo atrás da aba ativa (que segue o toque), + amarelo de 56 px.
   4) Computador (1280 px): nada disso muda.
   Telas em 390 e 360 px, claro e escuro, com toque simulado. Conta e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/visual-lote-1.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const REG = 2 + (stamp % 20);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  try { sql('DELETE FROM pw_log'); } catch {}
  const c0 = await br.newContext({ serviceWorkers: 'block' }); const p0 = await c0.newPage(); await p0.goto(B + '/api/health');
  for (let i = 0; i < 5; i++) if ((await api(p0, 'POST', '/api/signup', { idade: true, name: 'Visual Inventada Pequi', email: `vl${i}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
  for (const t of ['Bom plantão a todos, pessoal!', 'Alguém vai no encontro da categoria no sábado?']) { try { sql('DELETE FROM pw_log'); } catch {} await api(p0, 'POST', '/api/posts', { text: t, cat: 'geral', scope: 'regiao', anon: false }); }
  const ck = await c0.cookies();

  const mede = (pg) => pg.evaluate(() => {
    const cs = (e) => e && getComputedStyle(e);
    const post = document.querySelector('main.feed article.post'), av = post && post.querySelector('.pcol .avbtn'), body = post && post.querySelector('p.body'), acts = post && post.querySelector('.actions'), act = acts && acts.querySelector('.act, button');
    const add = document.querySelector('.stav.add'), plus = document.querySelector('.stbar .stitem .stplus');
    /* anel visto / não visto: mede um círculo de amostra com as mesmas classes do app */
    const bar = document.querySelector('.stbar') || document.body; const a = document.createElement('div'); a.className = 'stitem'; a.innerHTML = '<button class="stav ring"></button><button class="stav ring seen"></button>'; bar.appendChild(a);
    const [r1, r2] = a.querySelectorAll('.stav'); const ring = cs(r1).backgroundImage, seen = cs(r2).backgroundImage, seenC = cs(r2).backgroundColor; a.remove();
    const nav = document.querySelector('nav.nav'), on = nav && nav.querySelector('button.on:not(.navplus)'), np = nav && nav.querySelector('.navplus');
    const posts = [...document.querySelectorAll('main.feed article.post')];
    return {
      av: av ? [av.getBoundingClientRect().width, cs(av).backgroundImage.includes('conic-gradient')] : null,
      body: body ? [cs(body).fontSize, cs(body).lineHeight] : null,
      acts: acts ? [cs(acts).justifyContent, act ? act.getBoundingClientRect().height : 0] : null,
      sep: posts[0] ? cs(posts[0]).marginBottom : '',
      stav: add ? add.getBoundingClientRect().width : 0, plus: plus ? cs(plus).backgroundColor : '',
      ring: ring.includes('conic-gradient'), seen: seen === 'none' ? seenC : 'imagem',
      pill: on ? getComputedStyle(on, '::before').content : '', np: np ? [np.getBoundingClientRect().width, np.getBoundingClientRect().height, cs(np).backgroundColor] : null,
      navSh: nav ? cs(nav).boxShadow : '', topSh: cs(document.querySelector('header.top, .top')).boxShadow,
      logo: !!document.querySelector('header .top, .top') && !!document.querySelector('.top svg, .top img')
    };
  });

  for (const [W, H, tema] of [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']]) {
    const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } }); await c.addCookies(ck);
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main.feed article.post'), null, { timeout: 20000 }); await sleep(1200);
    const m = await mede(pg);
    /* desde o pedido "Anel e foto viram botão": o anel colorido só aparece em quem tem status ativo (testes/anel-e-segurar.cjs) */
    check(`${tag}: avatar do post 40 px (v377) (sem status: sem anel)`, !!(m.av && m.av[0] === 40 && !m.av[1]), JSON.stringify(m.av));
    check(`${tag}: texto 16 px com respiro (linha 24 px)`, !!(m.body && m.body[0] === '16px' && m.body[1] === '24px'), JSON.stringify(m.body));
    check(`${tag}: ações agrupadas à esquerda (regra de 22/12, testes/ajustes-instagram.cjs), toque de 44 px`, !!(m.acts && ['flex-start', 'flow-start', 'start'].includes(m.acts[0]) && m.acts[1] >= 44), JSON.stringify(m.acts));
    check(`${tag}: 8 px entre um post e outro`, m.sep === '8px', m.sep);
    check(`${tag}: status em círculos de 68 px, "+" azul`, m.stav === 68 && m.plus === 'rgb(10, 108, 255)', `${m.stav} ${m.plus}`);
    check(`${tag}: anel colorido para não visto, cinza para visto`, m.ring && /^rgb/.test(m.seen), `${m.ring} ${m.seen}`);
    check(`${tag}: + azul de 56 px`, !!(m.np && m.np[0] === 56 && m.np[1] === 56 && m.np[2] === 'rgb(10, 108, 255)'), JSON.stringify(m.np));
    check(`${tag}: sombra suave no topo e na barra`, m.navSh !== 'none' && m.topSh !== 'none', `${m.navSh.slice(0, 30)} | ${m.topSh.slice(0, 30)}`);
    check(`${tag}: fundo atrás da aba ativa`, m.pill === '""', m.pill);
    /* toque: a aba Perfil passa a ter o fundo */
    const e = await pg.$('nav.nav [data-t="perfil"]'); const b = await e.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(1200);
    const pf = await pg.evaluate(() => { const b = document.querySelector('nav.nav [data-t="perfil"]'); return b.classList.contains('on') ? getComputedStyle(b, '::before').content : 'sem on'; });
    check(`${tag}: toque em Perfil leva o fundo para a aba Perfil`, pf === '""', pf);
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  { /* computador: nada muda */
    const c = await br.newContext({ viewport: { width: 1280, height: 800 } }); await c.addCookies(ck);
    await c.addInitScript(() => { try { localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} });
    const pg = await c.newPage(); await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main.feed article.post'), null, { timeout: 20000 }); await sleep(1200);
    const m = await mede(pg);
    check('1280: computador sem anel no avatar e sem fundo na aba', !!(m.av && !m.av[1] && m.pill !== '""'), JSON.stringify({ av: m.av, pill: m.pill, sep: m.sep }));
    await c.close();
  }
  await c0.close(); await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
