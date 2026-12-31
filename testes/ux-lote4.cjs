/* Lote 4 (experiência): busca que sugere, fim do feed e telas vazias com convite.
   - Busca vazia: recentes (só no aparelho, com X em cada e "Limpar tudo"), "Em alta" e atalhos. Nada vai ao servidor.
   - Fim do feed: "Você viu tudo da sua região" com "Ver Brasil todo" e "Seguir colegas".
   - Mural sem relatos: "Seja quem abre o caminho, de forma anônima" (estudante: sem o botão de relatar, como hoje).
   - Conversas vazias e perfil sem posts: convite.
   Toque de verdade, 390 e 360 px, claro e escuro. Uso: node testes/ux-lote4.cjs (CAPTURA=1 salva em previas/ux-lote4) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'ux-lote4');
const REG = 13; /* região com poucos posts no banco local, para o feed acabar */

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v287 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 287);
  sql('DELETE FROM pw_log');
  sql(`DELETE FROM delays WHERE region = ${REG}`);
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome, region) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ux4${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const EU = await conta('Selma Girassol', REG), ES = await conta('Kauã Aprendiz Girassol', REG); /* nomes inventados */
  sql(`UPDATE users SET role = 'Estudante de Radiologia' WHERE id = '${ES.id}'`);
  const tag = 'plantaoux' + (stamp % 100000);
  for (let i = 0; i < 2; i++) await api(EU.pg, 'POST', '/api/posts', { text: `Troca de plantão #${tag} ${i}`, cat: 'geral' });
  const tr = await api(EU.pg, 'GET', '/api/trending');
  const temAlta = !!(tr.d && tr.d.tags && tr.d.tags.length);

  const tela = async (P, W, H, tema, ls = {}) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } }); await c.addCookies(await P.c.cookies());
    await c.addInitScript(([t, ls]) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-abriu', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_mconv_x', String(Date.now())); for (const [a, b] of Object.entries(ls)) if (!localStorage.getItem('ux4-' + a)) { localStorage.setItem(a, b); localStorage.setItem('ux4-' + a, '1'); } } catch {} }, [tema, ls]);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await pg.waitForSelector('.post', { timeout: 10000 }).catch(() => {}); await sleep(700);
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(700); };
    return { c, pg, av, tap };
  };
  const recentes = (id) => JSON.stringify([{ k: 't', q: 'vaga noturna' }, { k: 't', q: 'tomografia' }, { k: 't', q: 'escala de plantão' }]);

  for (const [W, H] of [[390, 844], [360, 780]]) for (const tema of ['claro', 'escuro']) {
    const t = `${W} ${tema}`;
    const T = await tela(EU, W, H, tema, { ['unirad_srh:' + EU.id]: recentes() });
    /* ---- busca vazia */
    await T.tap('.top [data-action="open-search"]'); await T.pg.waitForSelector('#srres', { timeout: 6000 }); await sleep(900);
    const b = await T.pg.evaluate(() => { const r = document.getElementById('srres'); return { rec: r.querySelectorAll('.srhi').length, xs: r.querySelectorAll('.srhi [data-action="srh-del"]').length, limpar: !!r.querySelector('[data-action="srh-ask"]'), alta: !!r.querySelector('.srtags [data-action="sr-tag"]'), at: [...document.querySelectorAll('#srtopo .sratb .atl')].map((e) => e.textContent) }; });
    check(`${t}: busca vazia mostra as recentes com X em cada e "Limpar tudo"`, b.rec === 3 && b.xs === 3 && b.limpar, JSON.stringify(b));
    check(`${t}: busca vazia mostra "Em alta"`, b.alta || !temAlta, JSON.stringify({ alta: b.alta, temAlta }));
    check(`${t}: busca vazia mostra os atalhos`, b.at.join('|') === 'Pessoas|Cursos|Agenda|Comunidades|Vagas', b.at.join('|'));
    if (CAP && W === 390) { fs.mkdirSync(DIR, { recursive: true }); await T.pg.screenshot({ path: path.join(DIR, `depois-busca-${W}-${tema}.png`) }); }
    await T.tap('#srres .srhi [data-action="srh-del"]');
    check(`${t}: o X apaga só aquela busca`, (await T.pg.$$('#srres .srhi')).length === 2);
    await T.tap('#srres [data-action="srh-ask"]'); await T.tap('#srres [data-action="srh-clear"]');
    check(`${t}: "Limpar tudo" apaga as recentes (só no aparelho)`, (await T.pg.$$('#srres .srhi')).length === 0 && (await T.pg.evaluate((k) => localStorage.getItem(k), 'unirad_srh:' + EU.id)) === null);
    if (b.alta) { await T.tap('#srres [data-action="sr-tag"]'); await sleep(900); check(`${t}: tocar num assunto em alta busca por ele`, /^#/.test(await T.pg.$eval('#srq', (i) => i.value))); await T.pg.$eval('#srq', (i) => { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(600); }
    await T.tap('#srtopo .sratb[data-to="open-people"]'); await T.pg.waitForSelector('[data-action="ppl-invite"]', { timeout: 6000 }).catch(() => {});
    const pes = !!(await T.pg.$('[data-action="ppl-invite"]')) && !(await T.pg.$('#srres'));
    await T.pg.goBack(); await sleep(800);
    check(`${t}: atalho Pessoas sai da busca, abre Pessoas e o voltar fecha`, pes && !(await T.pg.$('.overlay')), String(pes));
    /* ---- fim do feed */
    let fim = null; for (let i = 0; i < 20 && !fim; i++) { await T.pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(700); fim = await T.pg.$('#feedfim'); }
    const ft = fim ? await fim.evaluate((e) => ({ t: e.textContent, br: !!e.querySelector('[data-v="brasil"]'), seg: !!e.querySelector('[data-action="open-people"]') })) : null;
    check(`${t}: fim do feed: "Você viu tudo da sua região" com Brasil todo e Seguir colegas`, !!ft && /Você viu tudo da sua região/.test(ft.t) && ft.br && ft.seg, JSON.stringify(ft));
    if (CAP && W === 390 && fim) await T.pg.screenshot({ path: path.join(DIR, `depois-fim-feed-${W}-${tema}.png`) });
    if (fim) { await T.tap('#feedfim [data-v="brasil"]'); await sleep(800); check(`${t}: "Ver Brasil todo" troca para o Brasil todo`, (await T.pg.$eval('.vtabs button.on', (e) => e.dataset.v).catch(() => '')) === 'brasil'); await T.tap('.vtabs [data-v="mine"]'); }
    /* ---- mural sem relatos */
    await T.tap('.nav [data-action="tab"][data-t="atrasos"]'); await T.pg.waitForSelector('.muralvazio, .grid2', { timeout: 8000 }).catch(() => {}); await sleep(500);
    const mv = await T.pg.evaluate(() => { const e = document.querySelector('.muralvazio'); return e ? { t: e.textContent, bt: !!e.querySelector('[data-action="new-delay"]') } : null; });
    check(`${t}: mural sem relatos: some o "Relatos 0 / Atraso médio —"`, await T.pg.evaluate(() => { const g = document.querySelector('main .grid2'); return !g || g.getBoundingClientRect().height === 0; }));
    check(`${t}: mural sem relatos convida: "Seja quem abre o caminho, de forma anônima"`, !!mv && /Seja quem abre o caminho, de forma anônima/.test(mv.t) && mv.bt, JSON.stringify(mv));
    if (CAP && W === 390) await T.pg.screenshot({ path: path.join(DIR, `depois-mural-vazio-${W}-${tema}.png`) });
    /* ---- conversas vazias */
    await T.tap('.top [data-action="open-inbox"]'); await sleep(1500);
    check(`${t}: conversas vazias convidam a puxar conversa`, /Comece uma conversa/.test(await T.pg.textContent('body')));
    check(`${t}: sem erros nem bloqueio de segurança`, !T.av.length, T.av.join(' | '));
    await T.c.close();
    /* ---- estudante: mural sem o botão de relatar (regra atual); perfil próprio sem posts convida */
    const E = await tela(ES, W, H, tema);
    await E.tap('.nav [data-action="tab"][data-t="atrasos"]'); await E.pg.waitForSelector('.muralvazio, .grid2', { timeout: 8000 }).catch(() => {}); await sleep(500);
    const me = await E.pg.evaluate(() => { const e = document.querySelector('.muralvazio'); return e ? { t: e.textContent, bt: !!e.querySelector('[data-action="new-delay"]') } : null; });
    check(`${t}: estudante: mural vazio sem botão de relatar`, !!me && !me.bt, JSON.stringify(me));
    await E.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, ES.id); await sleep(1500);
    check(`${t}: perfil próprio sem posts convida a publicar`, /Você ainda não publicou/.test(await E.pg.textContent('body')));
    await E.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
