/* Prévia do polimento: captura as telas do app como estão ("antes") e, no MESMO estado, com o CSS de prévia
   (depois.css) por cima ("depois"). Não muda nada do app. Precisa do wrangler dev em :8787 e de seed.json
   (contas inventadas, criadas só no banco local).
   Uso: SEED=/caminho/seed.json LARG=390 TEMA=claro [SO=nome,nome] [MEDE=1] node previas/polimento/capturar.cjs */
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', L = Number(process.env.LARG || 390), T = process.env.TEMA || 'claro', D = require(process.env.SEED);
const SO = (process.env.SO || '').split(',').filter(Boolean), CSS = path.join(__dirname, 'depois.css');
const DEPOIS = fs.existsSync(CSS) ? fs.readFileSync(CSS, 'utf8') : '';
const OUT = process.env.SAIDA || __dirname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const act = async (pg, a, d = {}, ms = 1300) => { await pg.evaluate(({ a, d }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); (document.querySelector('#app') || document.body).appendChild(b); b.click(); b.remove(); }, { a, d }); await sleep(ms); };
const tab = (pg, t) => act(pg, 'tab', { t }, 1500);
const rola = (pg, y) => pg.evaluate((y) => scrollTo(0, y), y).then(() => sleep(400));
const [, , , , ] = D.P;
/* nome, quem ('A' com conteúdo, 'V' conta vazia, '' sem entrar), passos, tem depois? */
const TELAS = [
  ['01-inicio', 'A', async () => {}, 1],
  ['02-inicio-cartoes', 'A', (p) => rola(p, 900), 1],
  ['03-perfil', 'A', (p) => tab(p, 'perfil'), 1],
  ['04-perfil-outra-pessoa', 'A', (p) => act(p, 'view-user', { id: D.P[2] }, 1800), 1],
  ['05-mensagens', 'A', (p) => act(p, 'open-inbox'), 1],
  ['06-conversa', 'A', async (p) => { await act(p, 'open-inbox'); await act(p, 'chat-open', { id: D.cid }, 1500); }, 1],
  ['07-avisos', 'A', (p) => act(p, 'open-notifs', {}, 1600), 1],
  ['08-busca', 'A', (p) => act(p, 'open-search'), 1],
  ['09-busca-resultado', 'A', async (p) => { await act(p, 'open-search', {}, 700); const i = await p.$('.sheet input, .srch input, input[type=search]'); if (i) await i.fill('exemplo'); await sleep(1600); }, 1],
  ['10-pessoas', 'A', (p) => act(p, 'open-people'), 1],
  ['11-vagas', 'A', (p) => act(p, 'cat', { c: 'vagas' }), 1],
  ['12-concursos', 'A', (p) => act(p, 'cat', { c: 'concursos' }), 1],
  ['13-cursos', 'A', (p) => act(p, 'cu-vitrine'), 1],
  ['14-curso', 'A', async (p) => { await act(p, 'cu-vitrine'); await act(p, 'cu-abrir', { s: D.cslug }); }, 1],
  ['15-agenda', 'A', (p) => act(p, 'open-agenda'), 1],
  ['16-agenda-novo-evento', 'A', async (p) => { await act(p, 'open-agenda'); await act(p, 'ev-new'); }, 1],
  ['17-comunidades', 'A', (p) => act(p, 'open-comms'), 1],
  ['18-comunidade', 'A', async (p) => { await act(p, 'open-comms'); await act(p, 'comm-open', { id: D.com }); }, 1],
  ['19-quiz', 'A', (p) => act(p, 'qz-abrir', {}, 1600), 1],
  ['20-planos', 'A', (p) => act(p, 'selo-renovar', {}, 1600), 1],
  ['21-configuracoes', 'A', async (p) => { await tab(p, 'perfil'); await act(p, 'cfg-open'); }, 1],
  ['22-trocar-senha', 'A', (p) => act(p, 'senha-open'), 1],
  ['23-apagar-conta', 'A', (p) => act(p, 'ask-delete'), 1],
  ['24-status-ver', 'A', (p) => act(p, 'st-open', { g: 1 }, 1200), 0],
  ['25-status-novo', 'A', (p) => act(p, 'new-story', {}, 1500), 0],
  ['26-comentarios', 'A', (p) => act(p, 'open-comments', { id: D.ps[D.ps.length - 1] }, 1500), 1],
  ['27-menu-do-post', 'A', async (p) => { const b = await p.$('[data-action="menu-post"]'); if (b) await b.evaluate((x) => x.click()); await sleep(900); }, 1],
  ['28-compartilhar', 'A', (p) => act(p, 'share-post', { id: D.ps[D.ps.length - 1] }), 1],
  ['29-publicar', 'A', (p) => act(p, 'new-post'), 1],
  ['30-cadastrar-curso', 'A', async (p) => { await act(p, 'cu-vitrine', {}, 900); await act(p, 'cu-novo'); }, 1],
  ['31-denunciar', 'A', async (p) => { await act(p, 'view-user', { id: D.P[2] }, 1500); await act(p, 'report-user', { id: D.P[2] }, 700); }, 1],
  ['32-editar-perfil', 'A', async (p) => { await tab(p, 'perfil'); await act(p, 'edit-profile'); }, 1],
  ['33-salvos', 'A', (p) => act(p, 'open-saved'), 1],
  ['34-seguidores', 'A', (p) => act(p, 'open-followers'), 1],
  ['35-atrasos', 'A', (p) => tab(p, 'atrasos'), 1],
  ['36-novo-relato', 'A', async (p) => { await tab(p, 'atrasos'); await act(p, 'new-delay'); }, 1],
  ['37-direitos', 'A', (p) => tab(p, 'direitos'), 1],
  ['38-sugestoes', 'A', (p) => act(p, 'open-fb'), 1],
  ['39-convidar', 'A', (p) => act(p, 'invite'), 1],
  ['40-entrada', '', async () => {}, 0],
  ['41-entrar', '', (p) => act(p, 'go-login', {}, 800), 1],
  ['42-cadastro', '', (p) => act(p, 'go-signup', {}, 800), 1],
  ['43-esqueci-senha', '', async (p) => { await act(p, 'go-login', {}, 600); await act(p, 'go-forgot', {}, 800); }, 1],
  ['44-vazio-mensagens', 'V', (p) => act(p, 'open-inbox'), 1],
  ['45-vazio-avisos', 'V', (p) => act(p, 'open-notifs', {}, 1500), 1],
  ['46-vazio-salvos', 'V', (p) => act(p, 'open-saved'), 1],
  ['47-vazio-perfil', 'V', async (p) => { await tab(p, 'perfil'); await p.evaluate(() => { const e = document.querySelector('.ptabs'); if (e) e.scrollIntoView(); scrollBy(0, -120); }); await sleep(400); }, 1],
  ['48-vazio-bloqueados', 'V', (p) => act(p, 'open-blocked'), 1],
  ['49-carregando-pessoas', 'A', async (p) => { await p.route('**/api/people*', () => {}); await act(p, 'open-people', {}, 900); }, 1],
  ['50-carregando-perfil', 'A', async (p) => { await p.route(`**/api/users/${D.P[2]}*`, () => {}); await act(p, 'view-user', { id: D.P[2] }, 900); }, 1],
  ['51-carregando-cursos', 'A', async (p) => { await p.route('**/api/cursos*', () => {}); await act(p, 'cu-vitrine', {}, 900); }, 1],
  ['52-toast', 'A', async (p) => { await act(p, 'selo-info', { v: 'azul' }, 500); }, 1],
];
const mede = () => { const v = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0; }; const o = {}; const p = (k, sel, f) => { const s = {}; for (const e of document.querySelectorAll(sel)) if (v(e)) { const x = f(e, getComputedStyle(e), e.getBoundingClientRect()); s[x] = (s[x] || 0) + 1; } if (Object.keys(s).length) o[k] = s; };
  const cls = (e) => (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\s+/).slice(0, 3).join('.') : '');
  p('titulo', '.sheet h3, .phd h2, main h2, h3, .usec, h4', (e, s, r) => `${cls(e.parentElement).slice(0, 24)}>${e.tagName}${cls(e)} ${s.fontSize}/${s.fontWeight} h${Math.round(r.height)}`);
  p('botao', '.btn, button[class*=btn], .pill, .lnk', (e, s, r) => `${e.tagName}${cls(e)} h${Math.round(r.height)} r${s.borderRadius} f${s.fontSize}/${s.fontWeight} bg${s.backgroundColor}`);
  p('chip', '.chip, .chip2, .tag, .btnchip, .seg, .segtabs button, .ptabs button', (e, s, r) => `${cls(e)} h${Math.round(r.height)} r${s.borderRadius} f${s.fontSize}/${s.fontWeight}`);
  p('avatar', '.avatar', (e, s, r) => `${cls(e)} ${Math.round(r.width)}`); p('campo', 'input:not([type=checkbox]):not([type=file]), textarea, select', (e, s, r) => `${e.tagName}${cls(e)} h${Math.round(r.height)} r${s.borderRadius} f${s.fontSize}`);
  p('folha', '.sheet', (e, s, r) => `${cls(e)} top${Math.round(r.top)} r${s.borderTopLeftRadius} p${s.paddingLeft}`); p('fechar', '[aria-label="Fechar"],[aria-label="Voltar"]', (e, s, r) => `${cls(e)} ${Math.round(r.width)}x${Math.round(r.height)} x${Math.round(r.left)}`);
  p('icone', 'svg', (e, s, r) => `${Math.round(r.width)} s${e.getAttribute('stroke-width')}`); p('letra', 'body *', (e, s) => ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) ? s.fontSize : '-')); p('cartao', '.card,.post,.ecard,.list,.cuc,.ev,.crow,.drcard', (e, s) => `${cls(e)} r${s.borderRadius} p${s.padding} m${s.margin}`); return o; };
(async () => {
  const br = await chromium.launch(); const med = {}, lista = TELAS.filter((t) => !SO.length || SO.some((s) => t[0].startsWith(s))).sort((a, b) => (a[0] === '06-conversa') - (b[0] === '06-conversa')); let i = 0; /* a conversa por último: abrir marca como lida */
  const dev = L === 390 ? devices['iPhone 13'] : { ...devices['iPhone 13'], viewport: { width: L, height: 780 }, screen: { width: L, height: 780 } };
  const trab = async () => { while (i < lista.length) { const [nome, q, passo, dep] = lista[i++]; const cx = await br.newContext({ ...dev, deviceScaleFactor: 2, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce', permissions: [] });
    try {
      if (q) await cx.addCookies(q === 'A' ? D.A.ck : D.V.ck);
      await cx.addInitScript((T) => { localStorage.setItem('unirad-tema', T); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); }, T);
      const pg = await cx.newPage(); const falso = (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }) : r.continue());
      for (const u of ['**/api/notifications/read', '**/api/vistas*', '**/api/stories/*/view*', '**/api/chats/*/read*', '**/api/presenca*']) await pg.route(u, falso);
      await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main,.welcome'), null, { timeout: 25000 }); await sleep(900);
      await passo(pg);
      const foto = async (d) => { const dir = path.join(OUT, d, `${L}-${T}`); fs.mkdirSync(dir, { recursive: true }); await pg.screenshot({ path: path.join(dir, nome + '.jpg'), type: 'jpeg', quality: 74 }); };
      if (process.env.MEDE) med[nome] = await pg.evaluate(mede);
      if (!process.env.SO_DEPOIS) await foto('antes');
      if (dep && DEPOIS) { await pg.addStyleTag({ content: DEPOIS }); await sleep(500); await foto('depois'); if (process.env.MEDE) med[nome + '+'] = await pg.evaluate(mede); }
    } catch (e) { console.log('FALHOU', nome, String(e).slice(0, 160)); } await cx.close(); } };
  await Promise.all([0, 1, 2, 3].map(trab)); if (process.env.MEDE) fs.writeFileSync(process.env.MEDE, JSON.stringify(med, null, 1)); await br.close(); console.log('pronto', L, T, lista.length);
})();
