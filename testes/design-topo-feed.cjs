/* Etapa 7, lote B, item 1: topo do feed mais leve no celular.
   Antes, "Em alta" e "Colegas que você pode conhecer" ficavam acima do feed e empurravam o primeiro post para baixo.
   Agora o topo tem só Status, as abas (Minha região / Brasil todo...). Os atalhos ficam na busca (v373) e numa linha fina logo abaixo dos status (v374);
   "Em alta" aparece como um cartão entre os posts (depois do 11º) e as sugestões de colegas depois do 13º.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/design-topo-feed.cjs */
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let cookies = null;
  for (const dn of ['iPhone 13', 'Pixel 7']) {
    const c = await br.newContext({ ...devices[dn], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    if (!cookies) {
      let okSign = false;
      for (let i = 0; i < 5 && !okSign; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `Tiago Topo ${tag}`, email: `tt${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); okSign = r.s === 201; }
      /* posts com hashtag, para "Em alta" ter o que mostrar */
      for (let i = 0; i < 6; i++) await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post ${i + 1} do topo #topo${tag}` });
      cookies = await c.cookies();
    } else await c.addCookies(cookies);
    await pg.goto(B + '/'); await sleep(4500);
    const r = await pg.evaluate(() => {
      const f = document.querySelector('main.feed'), posts = [...f.querySelectorAll('article.post')];
      const before = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
      const tr = f.querySelector('.trbar'), sg = f.querySelector('.sgbar'), pills = f.querySelector('.pills');
      const tabs = [...f.querySelectorAll('button, select')].find((e) => /Minha região/.test(e.textContent));
      const idx = (el) => posts.filter((p) => before(p, el)).length; /* quantos posts vêm antes */
      return { n: posts.length, tr: !!tr, trAfter: tr ? idx(tr) : -1, trCard: !!(tr && tr.closest('.fins')), sg: !!sg, sgAfter: sg ? idx(sg) : -1,
        tabsFirst: !pills && !!tabs && tabs.closest('.vtabs').nextElementSibling === posts[0], tagH: tr ? Math.min(...[...tr.querySelectorAll('.htag')].map((b) => b.getBoundingClientRect().height)) : 0, top: posts[0] ? Math.round(posts[0].getBoundingClientRect().top) : 9999, vh: innerHeight };
    });
    check(`${dn}: o feed tem posts e "Em alta" aparece`, r.n >= 4 && r.tr, `posts ${r.n}, em alta ${r.tr}`);
    check(`${dn}: "Em alta" vem mais para baixo (depois da 11ª, ou no fim de um feed curto), como um cartão do feed`, r.trAfter === Math.min(11, r.n) && r.trCard, `posts antes: ${r.trAfter}, cartão: ${r.trCard}`);
    check(`${dn}: as hashtags de "Em alta" têm pelo menos 44 px de altura (fácil de tocar)`, r.tagH >= 44, `${Math.round(r.tagH)} px`);
    check(`${dn}: nenhum bloco extra acima do primeiro post`, !r.sg || r.sgAfter >= 1, `sugestões depois de ${r.sgAfter} posts`);
    check(`${dn}: as abas (Minha região...) ficam logo acima da 1ª publicação, sem atalhos no meio`, r.tabsFirst);
    check(`${dn}: o primeiro post começa nos 60% de cima da tela`, r.top <= r.vh * 0.6, `${r.top} px de ${r.vh}`);
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
