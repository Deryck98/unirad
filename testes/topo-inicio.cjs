/* Topo do Início (dez/2026): decisões do fundador.
   Confere no celular (iPhone 13, claro e escuro), num celular estreito (320 px) e no computador (1280 px):
   1) o botão "Painel" saiu do topo do Início; "Painel do fundador" fica em Perfil > Configurações, só para o fundador;
      para a pessoa comum não aparece nenhum botão de painel em lugar nenhum;
   2) o botão de tema (claro/escuro/automático) saiu do topo; a troca fica em Perfil > Configurações > Aparência e funciona;
   3) "Pessoas" e "Convidar colegas" continuam no topo, e o "Convidar colegas" aparece inteiro, sem corte;
   4) sw.js v206 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/topo-inicio.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();

(async () => {
  check('sw.js v206 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 206);
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `ti${k++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user; const st = await c.storageState(); await c.close(); return { me, st };
  };
  const F = await conta('Fundador Topo');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const P = await conta('Ana Topo');
  check('contas prontas', !!(F.me && P.me));

  const abre = async (st, tema, vista) => {
    const c = await br.newContext({ ...vista, serviceWorkers: 'block', storageState: st });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, tema);
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1200);
    return { c, pg, errs };
  };
  /* o que está no topo do Início */
  /* no celular, desde a v373, os atalhos ficam no alto da busca */
  const topo = async (pg) => { const cel = !!(await pg.$('.nav .navplus')) && (await pg.evaluate(() => innerWidth < 1024)); if (cel) { await pg.click('.top [data-action="open-search"]'); await pg.waitForSelector('#srtopo'); await sleep(500); } const r = await leTopo(pg); if (cel) { await pg.goBack(); await sleep(600); } return r; };
  const leTopo = (pg) => pg.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none'; };
    const pills = document.querySelector('#srtopo .sratal') || document.querySelector('.pills'), W = document.documentElement.clientWidth;
    const pill = (a) => { const e = pills && pills.querySelector(`[data-action="${a}"],[data-to="${a}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { txt: e.textContent.trim(), left: Math.round(r.left), right: Math.round(r.right), inteiro: r.left >= 0 && r.right <= W }; };
    return {
      W, tema: document.documentElement.dataset.theme,
      painelNoTopo: !!(pills && pills.querySelector('[data-action="open-admin"]')),
      temaNoTopo: [...document.querySelectorAll('.top [data-action="quick-theme"], .top .tth')].length,
      topoBotoes: [...document.querySelectorAll('.top button')].filter(vis).map((b) => b.getAttribute('aria-label')),
      painelVisivel: [...document.querySelectorAll('[data-action="open-admin"]')].filter(vis).length,
      pessoas: pill('open-people'), convidar: pill('invite'),
      primeiros: pills ? [...pills.children].slice(0, 2).map((e) => e.dataset.to || e.dataset.action) : [],
    };
  });
  const perfil = async (pg) => {
    await pg.locator('.nav [data-action="tab"][data-t="perfil"]').click(); await sleep(1000);
    if (await pg.$('.phero .pmenu')) { /* celular: Configurações no ☰ do canto do perfil */
      await pg.evaluate(() => document.querySelector('.phero .pmenu').click()); await sleep(800);
      const r = await pg.evaluate(() => { const sh = document.querySelector('.sheet'), ap = sh && sh.querySelector('.themerow');
        return { temConfig: !!(sh && document.getElementById('cfgBusca')), aparencia: ap ? [...ap.querySelectorAll('[data-action="theme"]')].map((b) => b.textContent.trim()) : [],
          aparenciaPrimeiro: !!(ap && ap.parentElement.firstElementChild === ap && ap.parentElement === sh.querySelector('.cfglist')),
          painel: sh ? [...sh.querySelectorAll('.cfglist [data-action="open-admin"]')].map((b) => b.textContent.trim()) : [] }; });
      return r; /* deixa as Configurações abertas: os passos seguintes trocam o tema e abrem o Painel por elas */
    }
    await pg.evaluate(() => { const h = [...document.querySelectorAll('h4.usec')].find((e) => /Configura/.test(e.textContent)); if (h) h.scrollIntoView({ block: 'start' }); }); await sleep(300);
    return pg.evaluate(() => {
      const h = [...document.querySelectorAll('h4.usec')].find((e) => /Configura/.test(e.textContent)), list = h && h.nextElementSibling;
      const ap = list && list.querySelector('.themerow');
      return { temConfig: !!h, aparencia: ap ? [...ap.querySelectorAll('[data-action="theme"]')].map((b) => b.textContent.trim()) : [],
        aparenciaPrimeiro: !!(ap && list.firstElementChild === ap),
        painel: list ? [...list.querySelectorAll('[data-action="open-admin"]')].map((b) => b.textContent.trim()) : [] };
    });
  };

  const iphone = devices['iPhone 13'];
  for (const [quem, U, fund] of [['fundador', F, true], ['pessoa comum', P, false]]) for (const tema of ['claro', 'escuro']) {
    const rot = `celular ${tema}, ${quem}`;
    const X = await abre(U.st, tema, iphone);
    let t = await topo(X.pg);
    check(`${rot}: tema aplicado`, t.tema === (tema === 'claro' ? 'light' : 'dark'), t.tema);
    check(`${rot}: sem botão Painel no topo do Início`, !t.painelNoTopo && t.painelVisivel === 0, JSON.stringify(t));
    check(`${rot}: sem botão de tema no topo`, t.temaNoTopo === 0 && !t.topoBotoes.some((l) => /Apar[eê]ncia/.test(l || '')), JSON.stringify(t.topoBotoes));
    check(`${rot}: topo com Buscar, Início, Avisos e Mensagens`, JSON.stringify(t.topoBotoes) === JSON.stringify(['Buscar', 'Ir para o início', 'Avisos', 'Mensagens']), JSON.stringify(t.topoBotoes));
    /* lote 2 (celular): a fileira é Pessoas, Cursos, Agenda, Comunidades, Vagas; Convidar colegas foi para o alto da janela Pessoas */
    check(`${rot}: Pessoas é o primeiro do topo, seguido de Cursos`, JSON.stringify(t.primeiros) === JSON.stringify(['open-people', 'cu-vitrine']), JSON.stringify(t.primeiros));
    check(`${rot}: "Pessoas" inteiro na tela (sem corte)`, !!(t.pessoas && t.pessoas.inteiro), JSON.stringify(t));
    const p = await perfil(X.pg);
    check(`${rot}: Configurações > Aparência com Claro, Escuro e Automático`, p.temConfig && p.aparenciaPrimeiro && JSON.stringify(p.aparencia) === JSON.stringify(['Claro', 'Escuro', 'Automático']), JSON.stringify(p));
    check(`${rot}: "Painel do fundador" em Configurações ${fund ? 'aparece' : 'não aparece'}`, fund ? JSON.stringify(p.painel) === JSON.stringify(['Painel do fundador']) : p.painel.length === 0, JSON.stringify(p.painel));
    /* trocar o tema pela Aparência */
    const outro = tema === 'claro' ? 'Escuro' : 'Claro';
    await X.pg.locator(`.themerow [data-action="theme"]:has-text("${outro}")`).tap(); await sleep(500);
    const depois = await X.pg.evaluate(() => ({ tema: document.documentElement.dataset.theme, salvo: localStorage.getItem('unirad-tema'), on: (document.querySelector('.themerow .on') || {}).textContent }));
    check(`${rot}: Aparência > ${outro} troca o tema e fica salvo`, depois.tema === (outro === 'Escuro' ? 'dark' : 'light') && depois.salvo === outro.toLowerCase() && depois.on === outro, JSON.stringify(depois));
    await X.pg.locator('.themerow [data-action="theme"]:has-text("Automático")').tap(); await sleep(400);
    check(`${rot}: Aparência > Automático fica salvo`, await X.pg.evaluate(() => localStorage.getItem('unirad-tema')) === 'auto');
    if (fund) {
      await X.pg.locator('.list [data-action="open-admin"]').tap(); await sleep(1500);
      const titulo = await X.pg.evaluate(() => { const s = document.querySelector('.sheet h3, .sheet h2, .sheet .shh'); return s ? s.textContent.trim() : (document.querySelector('.sheet') || {}).textContent || ''; });
      check(`${rot}: "Painel do fundador" de Configurações abre o painel`, /Painel do fundador/.test(titulo), titulo.slice(0, 80));
    }
    check(`${rot}: sem erro de JS`, X.errs.length === 0, X.errs.join(' | '));
    await X.c.close();
  }

  /* celular estreito (iPhone SE de 1ª geração, 320 px): Convidar colegas ainda inteiro */
  for (const [quem, U] of [['fundador', F], ['pessoa comum', P]]) {
    const X = await abre(U.st, 'claro', { ...devices['iPhone SE'] });
    const t = await topo(X.pg);
    check(`celular 320 px, ${quem}: "Pessoas" inteiro e sem Painel/tema no topo`, t.W <= 320 && !!(t.pessoas && t.pessoas.inteiro) && !t.painelNoTopo && t.temaNoTopo === 0, JSON.stringify(t));
    check(`celular 320 px, ${quem}: sem erro de JS`, X.errs.length === 0, X.errs.join(' | '));
    await X.c.close();
  }

  /* computador: sem Painel no topo do feed; menu lateral do fundador mantém "Painel do fundador"; pessoa comum não vê */
  for (const [quem, U, fund] of [['fundador', F, true], ['pessoa comum', P, false]]) {
    const X = await abre(U.st, 'claro', { viewport: { width: 1280, height: 860 } });
    const t = await topo(X.pg);
    const lado = await X.pg.evaluate(() => [...document.querySelectorAll('.nav .dk[data-action="open-admin"]')].filter((e) => e.getBoundingClientRect().width > 0).length);
    check(`computador, ${quem}: sem Painel no topo do Início; Pessoas nos atalhos e Convidar colegas no menu`, !t.painelNoTopo && await X.pg.isVisible('.atlin [data-action="open-people"]') && await X.pg.isVisible('.nav [data-action="invite"]'), JSON.stringify(t));
    check(`computador, ${quem}: Painel no menu lateral ${fund ? 'aparece' : 'não aparece'}`, fund ? lado === 1 : lado === 0 && t.painelVisivel === 0, String(lado));
    const p = await perfil(X.pg);
    check(`computador, ${quem}: Configurações com Aparência${fund ? ' e Painel do fundador' : ', sem Painel'}`, p.aparencia.length === 3 && (fund ? p.painel.length === 1 : p.painel.length === 0), JSON.stringify(p));
    check(`computador, ${quem}: sem erro de JS`, X.errs.length === 0, X.errs.join(' | '));
    await X.c.close();
  }

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
