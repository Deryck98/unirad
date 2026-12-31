/* Lote 2 (experiência): Início compacto e atalhos à vista (celular).
   - "Seu pagamento atrasou?" e "Instale o app" viram UM cartão fino de uma linha, um de cada vez (atraso primeiro).
     As regras de quando aparecem continuam (atraso: só técnico/tecnólogo que nunca relatou; fechar esconde 7 dias).
   - Pessoas, Cursos, Agenda, Comunidades e Vagas numa fileira só, com ícone, sem rolar para o lado.
   - Convidar colegas fica no alto da janela Pessoas; voltar volta para Pessoas.
   Toque de verdade, 390 e 360 px, claro e escuro. Uso: node testes/ux-lote2.cjs (CAPTURA=1 salva em previas/ux-lote2) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'ux-lote2');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v285 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 285);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ux2${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const TEC = await conta('Otávio Lumen'), EST = await conta('Nina Aprendiz Lumen'); /* nomes inventados */
  sql(`UPDATE users SET role = 'Estudante de Radiologia' WHERE id = '${EST.id}'`);
  sql(`UPDATE users SET email_ok_at = 1 WHERE id IN ('${TEC.id}','${EST.id}')`);
  for (let i = 0; i < 3; i++) await api(TEC.pg, 'POST', '/api/posts', { text: 'Plantão tranquilo hoje, equipe ' + i, cat: 'geral' });

  const tela = async (P, W, H, tema, ls = {}) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript(([t, ls]) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-abriu', '1'); for (const [a, b] of Object.entries(ls)) localStorage.setItem(a, b); } catch {} }, [tema, ls]);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await pg.waitForSelector('.post', { timeout: 10000 }).catch(() => {}); await sleep(900);
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(700); };
    return { c, pg, av, tap };
  };
  const cartoes = (pg) => pg.$$eval('main .instbar, main .mconv', (a) => a.map((e) => { const r = e.getBoundingClientRect(), t = e.querySelector('.tct'); return { cls: e.className, h: Math.round(r.height), linha: t ? t.scrollHeight <= parseFloat(getComputedStyle(t).lineHeight) * 1.5 : false, txt: e.textContent.trim() }; }));
  const atalhos = (pg) => pg.evaluate(() => {
    const row = document.querySelector('#srtopo .pills, #srtopo'); if (!row) return null; const W = document.documentElement.clientWidth;
    const bs = [...row.querySelectorAll('button')];
    return { W, sw: row.scrollWidth, cw: row.clientWidth, nomes: bs.map((b) => (b.querySelector('.atl') || b).textContent.trim()), inteiros: bs.every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= W + 0.5 && r.width > 0; }), icones: bs.every((b) => { const e = b.querySelector('.atic'); return !!e && /\p{Extended_Pictographic}/u.test(e.textContent); }), cortado: bs.some((b) => { const l = b.querySelector('.atl'); return l && l.scrollWidth > l.clientWidth + 0.5; }), alto: Math.round(row.getBoundingClientRect().height) };
  });
  const primeiroPost = (pg) => pg.$eval('main.feed .post', (e) => Math.round(e.getBoundingClientRect().top)).catch(() => -1);
  const fundo = (pg) => pg.evaluate(() => { const o = [...document.querySelectorAll('.overlay')].pop(); const h = o && o.querySelector('.sheet h3, .sheet h2, .shead b, .sheet .stitle'); return o ? (h ? h.textContent.trim() : 'janela') : ''; });

  for (const [W, H] of [[390, 844], [360, 780]]) for (const tema of ['claro', 'escuro']) {
    const tag = `${W} ${tema}`;
    /* técnico que nunca relatou (servidor já conferido nesta semana): no Início, só o de instalar; o do atraso fica na aba Atrasos (v373) */
    const T = await tela(TEC, W, H, tema, { unirad_mconv_chk: String(Date.now()) });
    let cs = await cartoes(T.pg);
    check(`${tag}: técnico: no Início, um cartão só, o de instalar, fino`, cs.length === 1 && /instbar/.test(cs[0].cls) && cs[0].h <= 56 && cs[0].linha, JSON.stringify(cs));
    const y1 = await primeiroPost(T.pg);
    check(`${tag}: o 1º post começa no alto`, y1 > 0 && y1 <= 260, y1 + ' px');
    await T.pg.evaluate(() => document.querySelector('.nav [data-t="atrasos"]').click()); await sleep(1000); cs = await cartoes(T.pg);
    check(`${tag}: aba Atrasos: o convite do atraso`, cs.length === 1 && /mconv/.test(cs[0].cls), JSON.stringify(cs));
    await T.tap('main .mconv [data-action="mconv-x"]'); check(`${tag}: fechou o convite do atraso`, (await cartoes(T.pg)).length === 0); await T.pg.evaluate(() => document.querySelector('.nav [data-t="inicio"]').click()); await sleep(900);
    const busca = async () => { await T.pg.evaluate(() => scrollTo(0, 0)); await sleep(500); await T.tap('.top [data-action="open-search"]'); await T.pg.waitForSelector('#srtopo'); await sleep(500); }; await busca();
    const at = await atalhos(T.pg);
    check(`${tag}: atalhos Pessoas, Cursos, Agenda, Comunidades, Vagas`, at && at.nomes.join('|') === 'Pessoas|Cursos|Agenda|Comunidades|Vagas', at && at.nomes.join('|'));
    check(`${tag}: atalhos inteiros na tela, sem rolar para o lado, com emoji colorido e nome inteiro`, at && at.inteiros && at.sw <= at.cw + 1 && at.icones && !at.cortado, at && JSON.stringify({ sw: at.sw, cw: at.cw }));
    if (CAP && W === 390) { fs.mkdirSync(DIR, { recursive: true }); await T.pg.screenshot({ path: path.join(DIR, `depois-inicio-${W}-${tema}.png`) }); }
    await T.pg.goBack(); await sleep(700); await T.pg.evaluate(() => { const e = document.querySelector('main.feed .instbar'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 300); }); await sleep(300);
    await T.tap('main.feed .instbar [data-action="inst-hide"]');
    check(`${tag}: fechou o de instalar: nenhum cartão`, (await cartoes(T.pg)).length === 0);
    /* Vagas filtra; "Ver tudo" volta */
    await busca(); await T.tap('#srtopo [data-to="vagas"]'); await sleep(700);
    check(`${tag}: Vagas filtra o feed`, await T.pg.evaluate(() => !!document.querySelector('main.feed .atfil') && !document.querySelector('.overlay')));
    await T.tap('main.feed .atfil [data-c="tudo"]');
    check(`${tag}: "Ver tudo" volta a tudo`, await T.pg.evaluate(() => !document.querySelector('main.feed .atfil')));
    /* Cursos abre a vitrine e voltar fecha */
    await busca(); await T.tap('#srtopo [data-to="cu-vitrine"]'); await sleep(600);
    const vit = await T.pg.evaluate(() => !!document.querySelector('.overlay'));
    await T.pg.goBack(); await sleep(700);
    check(`${tag}: Cursos abre e o voltar fecha`, vit && !(await T.pg.$('.overlay')));
    /* Pessoas: Convidar colegas no alto; voltar volta para Pessoas */
    await busca(); await T.tap('#srtopo [data-to="open-people"]'); await T.pg.waitForSelector('[data-action="ppl-invite"]', { timeout: 6000 }).catch(() => {});
    const temInv = !!(await T.pg.$('[data-action="ppl-invite"]'));
    if (temInv) { await T.tap('[data-action="ppl-invite"]'); }
    const inv = await T.pg.evaluate(() => !!document.querySelector('[data-action="invite-share"]'));
    await T.pg.goBack(); await sleep(700);
    const volta = await T.pg.evaluate(() => !!document.querySelector('[data-action="ppl-invite"]'));
    check(`${tag}: Pessoas > Convidar colegas abre o convite e voltar volta para Pessoas`, temInv && inv && volta, JSON.stringify({ temInv, inv, volta }));
    check(`${tag}: sem erros nem bloqueio de segurança`, !T.av.length, T.av.join(' | '));
    await T.c.close();

    /* estudante: nunca vê o convite do atraso (regra atual); vê só o de instalar, fino */
    const E = await tela(EST, W, H, tema, { unirad_mconv_chk: String(Date.now()) });
    cs = await cartoes(E.pg);
    check(`${tag}: estudante: só o cartão de instalar, sem o do atraso`, cs.length === 1 && /instbar/.test(cs[0].cls), JSON.stringify(cs.map((x) => x.cls)));
    if (CAP && W === 390) await E.pg.screenshot({ path: path.join(DIR, `depois-estudante-${W}-${tema}.png`) });
    await E.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
