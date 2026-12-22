/* Post com foto do tamanho da tela (pedido urgente de 22/12/2026), só celular:
   - foto de borda a borda (largura da mídia = largura da tela), sem barras brancas;
   - o post inteiro (cabeçalho, foto, ações, legenda de 2 linhas e hora) cabe entre as abas do topo e a barra de baixo;
   - foto mais alta que o espaço: aparece inteira (sem cortar) sobre o fundo dela mesma desfocado;
   - categoria vira etiqueta pequena ao lado da região (sem faixa de linha inteira);
   - "Quer divulgar curso?" não aparece em vaga com link oficial e "curso técnico" no texto; quando aparece (link de site de venda), fica depois da hora e não empurra os botões.
   Telas 390x844 e 360x780, claro e escuro. Contas, textos e fotos inventados (desenhadas no teste).
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/post-tela-cheia.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'post-tela-cheia'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LEG = 'Legenda inventada com duas linhas ou mais, para conferir que o post inteiro cabe na tela junto com a hora e os botões. #radiologia';

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const REG = 2 + (Math.floor(stamp / 8) % 8);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  const c0 = await br.newContext({ serviceWorkers: 'block' }); const pg0 = await c0.newPage(); await pg0.goto(B + '/api/health');
  for (let i = 0; i < 5; i++) { limpa(); if ((await api(pg0, 'POST', '/api/signup', { name: 'Autora Inventada Pitomba', email: `tc${i}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break; }
  const foto = (w, h, cor) => pg0.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(w * 0.1, h * 0.04, w * 0.8, h * 0.04); x.fillRect(w * 0.1, h * 0.92, w * 0.8, h * 0.04); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h, cor });
  const post = async (b) => { limpa(); const r = await api(pg0, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, ...b }); return r.d && r.d.id; };
  const ids = {};
  ids.venda = await post({ cat: 'cursos', text: 'Curso inventado de posicionamento, inscrições em https://hotmart.com/produto-inventado', image: await foto(1000, 1000, '#7a5a2b') });
  ids.vaga = await post({ cat: 'vagas', text: 'Vaga inventada para técnico. Requisito: curso técnico em radiologia. Link oficial: https://exemplo.com/vaga-inventada', image: await foto(800, 1000, '#2b8a5a') });
  ids.muito = await post({ text: 'Foto muito alta. ' + LEG, image: await foto(500, 1500, '#8a2b5a') });
  ids.larga = await post({ text: 'Foto larga. ' + LEG, image: await foto(1200, 630, '#2b5a8a') });
  ids.quad = await post({ text: 'Foto quadrada. ' + LEG, image: await foto(1000, 1000, '#5a8a2b') });
  ids.q45 = await post({ text: 'Foto 4:5. ' + LEG, image: await foto(800, 1000, '#2b2b8a') });
  sql(`UPDATE posts SET created_at = created_at - ${5 * 365} * 86400000 WHERE id NOT IN (${Object.values(ids).map((x) => `'${x}'`).join(',')}) AND created_at > ${Date.now() - 3 * 365 * 864e5}`);
  const ck = await c0.cookies();
  if (CAP) fs.mkdirSync(DIR, { recursive: true });

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (const [W, H, tema] of TELAS) {
    const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } }); await c.addCookies(ck);
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const P = (id) => `main.feed article.post[data-pid="${id}"]`;
    const shot = async (nome) => { if (CAP) await pg.screenshot({ path: path.join(DIR, `${nome}-${W}-${tema}.png`) }); };
    await pg.goto(B + '/'); await pg.waitForFunction((s) => !document.querySelector('.splash') && document.querySelector(s), P(ids.q45), { timeout: 25000 }); await sleep(1500);
    try {
      const mede = async (id) => {
        await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), P(id)); await sleep(1100);
        return pg.evaluate((s) => {
          const a = document.querySelector(s), w = a.querySelector('.pimgwrap'), img = w.querySelector('img'), r = (e) => e.getBoundingClientRect();
          const tabs = document.querySelector('.vtabs'), nav = document.querySelector('nav.tabbar, .tabbar, nav');
          const topo = tabs ? r(tabs).bottom : 0, base = nav ? r(nav).top : innerHeight;
          const head = r(a.querySelector('.phead')), acts = r(a.querySelector('.pmain > .actions')), tempo = r(a.querySelector('.ptempo')), body = r(a.querySelector('.pmain > .body'));
          const wr = r(w), ir = img.getBoundingClientRect(); const cs = getComputedStyle(img);
          /* barra branca: sobra de área da caixa sem imagem e sem fundo desfocado */
          const alta = w.classList.contains('alta'); const fundo = alta ? getComputedStyle(w, '::before').backgroundImage : 'none';
          return { vw: innerWidth, mw: Math.round(wr.width), ml: Math.round(wr.left), mh: Math.round(wr.height), topo: Math.round(topo), base: Math.round(base), head: Math.round(head.top), fim: Math.round(Math.max(tempo.bottom, acts.bottom, body.bottom)), alta, fundo: fundo !== 'none', fit: cs.objectFit, imgBg: cs.backgroundColor, nat: img.naturalWidth && Math.round(img.naturalWidth / img.naturalHeight * 100) / 100 };
        }, P(id));
      };
      for (const [k, nome] of [['q45', 'foto 4:5'], ['quad', 'foto quadrada'], ['larga', 'foto larga'], ['muito', 'foto muito alta']]) {
        const m = await mede(ids[k]);
        check(`${tag}: ${nome}: mídia de borda a borda`, m.mw === m.vw && m.ml === 0, JSON.stringify(m));
        check(`${tag}: ${nome}: post inteiro cabe entre as abas e a barra de baixo`, m.head >= m.topo - 1 && m.fim <= m.base + 1, JSON.stringify(m));
        check(`${tag}: ${nome}: sem barra branca (cabe sem sobra, ou foto inteira sobre o fundo desfocado)`, m.alta ? m.fundo && m.fit === 'contain' && m.imgBg === 'rgba(0, 0, 0, 0)' : m.fit === 'cover', JSON.stringify(m));
        if (k === 'q45' || k === 'quad' || k === 'muito') await shot(k === 'q45' ? '1-foto-4x5' : k === 'quad' ? '2-foto-quadrada' : '3-foto-muito-alta-fundo-desfocado');
      }
      /* etiqueta "Vagas" compacta e sem aviso de curso */
      const vg = await mede(ids.vaga);
      const vgx = await pg.evaluate((s) => { const a = document.querySelector(s); const chip = a.querySelector('.pmain > .chip'); const pc = a.querySelector('.pmeta .pcat'); return { faixa: !!chip && getComputedStyle(chip).display !== 'none', pill: pc ? [pc.textContent, Math.round(pc.getBoundingClientRect().height)] : null, curso: !!a.querySelector('.vendaav') }; }, P(ids.vaga));
      check(`${tag}: vaga: categoria como etiqueta pequena ao lado da região (sem faixa)`, !vgx.faixa && !!vgx.pill && vgx.pill[0] === 'Vagas' && vgx.pill[1] <= 20, JSON.stringify(vgx));
      check(`${tag}: vaga com "curso técnico" e link oficial: sem "Quer divulgar curso?"`, !vgx.curso, JSON.stringify(vgx));
      check(`${tag}: vaga: post inteiro cabe`, vg.head >= vg.topo - 1 && vg.fim <= vg.base + 1, JSON.stringify(vg));
      await shot('4-vaga-etiqueta-compacta');
      /* curso com link de venda: aviso depois da hora, botões dentro da tela */
      await mede(ids.venda);
      const vd = await pg.evaluate((s) => { const a = document.querySelector(s), v = a.querySelector('.vendaav'), t = a.querySelector('.ptempo'), ac = a.querySelector('.pmain > .actions'), nav = document.querySelector('nav.tabbar, .tabbar, nav'); return v ? { depois: v.getBoundingClientRect().top >= t.getBoundingClientRect().bottom - 1, alt: Math.round(v.getBoundingClientRect().height), acoes: ac.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top } : null; }, P(ids.venda));
      check(`${tag}: link de venda: aviso de curso numa linha, depois da hora, sem empurrar os botões`, !!vd && vd.depois && vd.alt <= 34 && vd.acoes, JSON.stringify(vd));
      if (W === 390) { await mede(ids.q45); await shot('5-tela-cheia-post-centralizado'); }
    } catch (e) { check(`${tag}: tela`, false, e.message); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  await c0.close(); await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
