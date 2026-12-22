/* Etapa 7, lote B, item 9: perfil no estilo das redes sociais.
   Foto à esquerda (sobre a faixa de capa, que continua), números (posts, seguidores, seguindo) à direita da foto,
   logo abaixo da capa, sem encostar nela; nome e cargo alinhados à esquerda. Vale para o seu perfil e o de outra pessoa,
   e os números cabem sem se encostar até no iPhone SE.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/design-perfil-redes.cjs */
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const conta = async (pg, nome, k) => { for (let i = 0; i < 5; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `${k}${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) return (await api(pg, 'GET', '/api/me')).d.user.id; } return null; };
  /* a outra pessoa */
  const c0 = await br.newContext({ serviceWorkers: 'block' }); const p0 = await c0.newPage(); await p0.goto(B + '/api/health');
  const outra = await conta(p0, 'Olga Outra', 'oo'); await c0.close();
  let cookies = null;
  /* mede a área do topo do perfil: capa, foto, números e nome */
  const mede = (root) => {
    const r = document.querySelector(root); if (!r) return null;
    const bx = (e) => (e ? e.getBoundingClientRect() : null);
    const cover = bx(r.querySelector('.pcover')), av = bx(r.querySelector('.avatar.xl, .avatar.huge'));
    const st = r.querySelector('.pstats, .ustats'), sb = bx(st);
    const labs = st ? [...st.querySelectorAll('span')].map((s) => s.getBoundingClientRect()) : [];
    const tocam = labs.some((a, i) => labs[i + 1] && a.right > labs[i + 1].left - 2);
    const corta = st ? [...st.querySelectorAll('span')].some((s) => s.scrollWidth > s.clientWidth + 1) : true;
    const nome = r.querySelector('.pname, .muted.small');
    return { cover: !!cover, coverBottom: cover ? Math.round(cover.bottom) : 0, av: av && { l: Math.round(av.left), r: Math.round(av.right), t: Math.round(av.top), b: Math.round(av.bottom) },
      st: sb && { l: Math.round(sb.left), t: Math.round(sb.top), b: Math.round(sb.bottom) }, tocam, corta, alinh: nome ? getComputedStyle(nome).textAlign : '' };
  };
  for (const dn of ['iPhone SE', 'iPhone 13', 'Pixel 7']) {
    const c = await br.newContext({ ...devices[dn], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    if (!cookies) { await conta(pg, 'Paula Perfil', 'pf'); await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post do perfil ${tag}` }); cookies = await c.cookies(); } else await c.addCookies(cookies);
    await pg.goto(B + '/'); await sleep(3800);
    await pg.click('nav.nav button:has-text("Perfil")'); await sleep(2000);
    const meu = await pg.evaluate(mede, '.phero');
    await pg.click('nav.nav button:has-text("Início")'); await sleep(1200);
    await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, outra);
    await sleep(2500);
    const out = await pg.evaluate(mede, '.sheet .uhero');
    for (const [qual, m] of [['seu perfil', meu], ['perfil de outra pessoa', out]]) {
      const t = `${dn}, ${qual}`;
      if (!m || !m.av || !m.st) { check(`${t}: perfil abriu com foto e números`, false); continue; }
      check(`${t}: a faixa de capa continua`, m.cover);
      check(`${t}: foto à esquerda e números à direita, na mesma linha`, m.av.r <= m.st.l && m.st.t < m.av.b, `foto ${m.av.l}-${m.av.r}, números a partir de ${m.st.l}; números ${m.st.t}-${m.st.b}, foto até ${m.av.b}`);
      check(`${t}: os números ficam abaixo da capa, sem encostar nela`, m.st.t >= m.coverBottom, `números em ${m.st.t}, capa até ${m.coverBottom}`);
      check(`${t}: a foto continua sobre a capa`, m.av.t < m.coverBottom, `foto em ${m.av.t}, capa até ${m.coverBottom}`);
      check(`${t}: "posts", "seguidores" e "seguindo" cabem sem se encostar`, !m.tocam && !m.corta);
      check(`${t}: nome/cargo alinhados à esquerda`, m.alinh === 'left' || m.alinh === 'start', m.alinh);
    }
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
