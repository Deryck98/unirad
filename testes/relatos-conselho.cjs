/* Relatos sobre o conselho (dez/2026). Aba Direitos, seção Conselho.
   - "Relatar problema com o conselho": só técnico/tecnólogo com CRTR; o estudante vê o botão, mas não relata.
   - Escolhe o CONTER ou o CRTR da região e um ASSUNTO fixo. Sem texto livre, sem nome; quem relatou nunca aparece.
   - 1 vez por assunto por conselho a cada 30 dias; no máximo 3 relatos por dia.
   - O assunto aparece para todos com 2 PESSOAS DIFERENTES; abaixo disso, só no total.
   - Resumo por conselho com barras + compartilhar (imagem 9:16 e link). Painel: "Relatos do conselho" com tudo.
   Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/relatos-conselho.cjs (servidor local ligado, migração 0046 no banco local; CAPTURA=1 salva em previas/relatos-conselho) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });

(async () => {
  check('sw.js v265 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 265);
  try { sql('DELETE FROM pw_log'); sql('DELETE FROM council_reports'); } catch {} /* só no banco local */
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `rc${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: 8, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.id, nome };
  };
  const F = await conta('Fundador Teste Conselho'); rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  const A = await conta('Aldo Inventado'), Bb = await conta('Bia Inventada');
  const E = await conta('Eva Estudante', { kind: 'estudante', mat: `RC${stamp % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, region: 8, crtr: undefined, role: undefined });
  const rel = (who, council, topic) => api(who.pg, 'POST', '/api/conselho/relatar', { council, topic });

  /* ---- servidor ---- */
  let r = await api(A.pg, 'GET', '/api/conselho/estado'), re = await api(E.pg, 'GET', '/api/conselho/estado');
  check('estado: ligado; técnico pode relatar, estudante não', !!(r.d && r.d.on && r.d.pode && re.d && re.d.on && !re.d.pode), r.tx + re.tx);
  r = await rel(E, 'conter', 'fisc');
  check('estudante não relata', r.s === 403, r.tx);
  const inv = [await rel(A, 'crtr-9', 'fisc'), await rel(A, 'conter', 'xingar')];
  check('só CONTER ou o CRTR da região, só assunto da lista', inv[0].s === 400 && inv[1].s === 400, inv.map((x) => x.s).join(' '));
  r = await api(A.pg, 'POST', '/api/conselho/relatar', { council: 'conter', topic: 'fisc', text: 'texto livre com Fulano' });
  check('relato aceito; 1 pessoa: assunto fica só no total', r.s === 201 && r.d.resumo.total === 1 && r.d.resumo.topics.length === 0, r.tx);
  check('texto livre é ignorado (não é gravado)', !JSON.stringify(rows('SELECT * FROM council_reports')).includes('Fulano'));
  r = await rel(A, 'conter', 'fisc');
  check('mesmo assunto, mesmo conselho em 30 dias: conta 1 vez só', r.s === 409, r.tx);
  await rel(A, 'conter', 'demora'); await rel(A, 'crtr-8', 'fisc');
  r = await rel(A, 'crtr-8', 'transp');
  check('no máximo 3 relatos por dia', r.s === 429, r.tx);
  rows(`UPDATE council_reports SET created_at = created_at - ${31 * 86400000} WHERE user_id = '${A.id}' AND topic = 'demora'`);
  r = await rel(A, 'conter', 'demora');
  check('depois de 30 dias pode relatar de novo o mesmo assunto (e continua contando 1 pessoa)', r.s === 201 && r.d.resumo.total === 1, r.tx);
  rows(`UPDATE council_reports SET created_at = created_at - ${2 * 86400000} WHERE user_id = '${A.id}'`);
  r = await rel(Bb, 'conter', 'fisc');
  const d = r.d && r.d.resumo;
  check('2 pessoas diferentes: o assunto aparece para todos, com o número de pessoas', !!(d && d.total === 2 && d.topics.length === 1 && d.topics[0].topic === 'fisc' && d.topics[0].p === 2), r.tx);
  r = await api(E.pg, 'GET', '/api/conselho/conter');
  check('estudante vê o resumo; nunca quem relatou', r.s === 200 && r.d.topics.length === 1 && !r.tx.includes(A.id) && !r.tx.includes('Aldo') && !r.tx.includes('user'), r.tx);
  r = await api(A.pg, 'GET', '/api/admin/conselho');
  check('Painel: só o fundador', r.s === 403, String(r.s));
  r = await api(F.pg, 'GET', '/api/admin/conselho');
  check('Painel: tudo, mesmo abaixo de 2 pessoas, sem quem relatou', r.s === 200 && r.d.grupos.some((g) => g.council === 'conter' && g.topic === 'demora' && g.p === 1 && g.n === 2) && !r.tx.includes(A.id), r.tx);

  /* ---- telas ---- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'relatos-conselho'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  for (const [n, W, H, tema] of TELAS) {
    try { sql('DELETE FROM pw_log'); } catch {}
    const U = await conta('Ugo Inventado ' + ['Alfa', 'Beta', 'Gama', 'Delta'][TELAS.findIndex((x) => x[0] === n)]);
    const ctx = async (who) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await who.c.cookies());
      await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
      const pg = await c.newPage(); const av = []; pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
      await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1000);
      const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(400); };
      return { c, pg, av, tap };
    };
    const S = await ctx(U), pg = S.pg;
    await S.tap('.nav [data-action="tab"][data-t="direitos"]');
    await pg.waitForSelector('main .crelbox [data-action="crel-new"]', { timeout: 8000 }).catch(() => {});
    const sec = await pg.evaluate(() => { const b = document.querySelector('main .crelbox'); return b ? { bt: /Relatar problema com o conselho/.test(b.textContent), ver: b.querySelectorAll('[data-action="crel-open"]').length, larg: document.documentElement.scrollWidth - document.documentElement.clientWidth } : null; });
    check(`${n}: seção Conselho tem "Relatar problema com o conselho" e "Ver relatos" do CONTER e do CRTR`, !!(sec && sec.bt && sec.ver === 2 && sec.larg === 0), JSON.stringify(sec));
    if (!sec) { await S.c.close(); continue; }
    if (CAP && n === '390 claro') { await pg.evaluate(() => document.querySelector('main .crelbox').scrollIntoView({ block: 'center' })); await sleep(300); await pg.screenshot({ path: path.join(PREV, 'secao-390-claro.png') }); }
    await S.tap('main .crelbox [data-action="crel-new"]'); await pg.waitForSelector('.sheet .crelopts', { timeout: 5000 }).catch(() => {});
    const fo = await pg.evaluate(() => { const s = document.querySelector('.sheet'); return s ? { n: s.querySelectorAll('[data-action="crn-t"]').length, c: s.querySelectorAll('[data-action="crn-c"]').length, texto: !!s.querySelector('textarea, input[type="text"]'), aviso: /não envia denúncias ao conselho/.test(s.textContent), grab: !!s.querySelector('.grab'), larg: s.scrollWidth - s.clientWidth } : null; });
    check(`${n}: folha com 2 conselhos e 6 assuntos, sem campo de texto, com o aviso fixo`, !!(fo && fo.n === 6 && fo.c === 2 && !fo.texto && fo.aviso && fo.grab && fo.larg === 0), JSON.stringify(fo));
    await S.tap('.sheet [data-action="crel-send"]');
    check(`${n}: sem assunto, pede para escolher`, /Escolha o assunto/.test(await pg.evaluate(() => (document.getElementById('formError') || {}).textContent || '')));
    await S.tap('.sheet [data-action="crn-c"][data-v="conter"]'); await S.tap('.sheet [data-action="crn-t"][data-v="transp"]');
    check(`${n}: escolhas marcadas`, await pg.evaluate(() => document.querySelector('.sheet [data-v="conter"]').classList.contains('on') && document.querySelector('.sheet [data-v="transp"]').classList.contains('on')));
    if (CAP && n === '360 escuro') await pg.screenshot({ path: path.join(PREV, 'relatar-360-escuro.png') });
    await S.tap('.sheet [data-action="crel-send"]'); await pg.waitForSelector('.sheet .stat', { timeout: 6000 }).catch(() => {});
    const gr = rows(`SELECT council, topic FROM council_reports WHERE user_id = '${U.id}'`);
    check(`${n}: enviar grava e mostra o resumo do conselho`, gr.length === 1 && gr[0].council === 'conter' && gr[0].topic === 'transp' && /Pessoas que relataram/.test(await pg.evaluate(() => document.querySelector('.sheet').textContent)), JSON.stringify(gr));
    await pg.goBack().catch(() => {}); await sleep(600);
    check(`${n}: voltar fecha e fica em Direitos`, !(await pg.$('.sheet')) && !!(await pg.$('main .crelbox')));
    await S.tap('main .crelbox [data-action="crel-open"][data-id="conter"]'); await pg.waitForSelector('.sheet .crelbars', { timeout: 6000 }).catch(() => {});
    const rs = await pg.evaluate(() => { const s = document.querySelector('.sheet'); return s ? { bars: s.querySelectorAll('.crb').length, fisc: /Fiscalização que não funciona/.test(s.textContent), share: !!s.querySelector('[data-action="crel-share"]'), aviso: /A UniRad não verifica cada relato e não envia denúncias ao conselho\./.test(s.textContent) } : null; });
    check(`${n}: resumo com barras de pessoas por assunto, compartilhar e aviso fixo`, !!(rs && rs.bars >= 1 && rs.fisc && rs.share && rs.aviso), JSON.stringify(rs));
    if (CAP && n === '390 escuro') { await sleep(4000); await pg.screenshot({ path: path.join(PREV, 'resumo-390-escuro.png') }); }
    await S.tap('.sheet [data-action="crel-share"]'); await pg.waitForSelector('.sheet img.soimg', { timeout: 10000 }).catch(() => {});
    const im = await pg.evaluate(() => new Promise((res) => { const i = document.querySelector('.sheet img.soimg'); if (!i) return res(null); const go = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.complete ? go() : (i.onload = go); }));
    check(`${n}: compartilhar gera a imagem 9:16`, !!(im && im.w === 1080 && im.h === 1920), JSON.stringify(im));
    await pg.goBack().catch(() => {}); await sleep(500);
    check(`${n}: voltar do compartilhar volta ao resumo`, !(await pg.$('.sheet img.soimg')) && !!(await pg.$('.sheet .crelbars')));
    await pg.goBack().catch(() => {}); await sleep(500);
    check(`${n}: voltar de novo fecha`, !(await pg.$('.sheet')));
    check(`${n}: sem erro de JS nem de CSP`, !S.av.length, S.av.join(' | '));
    await S.c.close();
    if (n === '390 claro') {
      const Es = await ctx(E), pe = Es.pg;
      await Es.tap('.nav [data-action="tab"][data-t="direitos"]'); await pe.waitForSelector('main .crelbox [data-action="crel-new"]', { timeout: 8000 }).catch(() => {});
      const tem = !!(await pe.$('main .crelbox [data-action="crel-new"]'));
      if (tem) await Es.tap('main .crelbox [data-action="crel-new"]');
      const st = await pe.evaluate(() => ({ sheet: !!document.querySelector('.sheet .crelopts'), toast: (document.getElementById('toast') || {}).textContent || '' }));
      check(`${n}: estudante vê o botão, mas não relata (aviso de CRTR)`, tem && !st.sheet && /CRTR/.test(st.toast), JSON.stringify(st));
      await Es.c.close();
    }
    if (n === '360 claro') {
      const Ad = await ctx(F), pa = Ad.pg;
      await pa.evaluate(() => document.querySelector('[data-action="open-admin"]').click()); await sleep(900);
      await Ad.tap('[data-action="adm-tab"][data-v="avi"]'); await sleep(2500);
      const pn = await pa.evaluate(() => { const c = [...document.querySelectorAll('.sheet .acard')].find((x) => /Relatos do conselho/.test(x.textContent)); return c ? { demora: /Demora no atendimento/.test(c.textContent), conter: /CONTER/.test(c.textContent), nomes: /Aldo|Bia/.test(c.textContent) } : null; });
      check(`${n}: Painel > Mais: "Relatos do conselho" com tudo e sem nomes`, !!(pn && pn.demora && pn.conter && !pn.nomes), JSON.stringify(pn));
      if (CAP && pn) { await pa.evaluate(() => [...document.querySelectorAll('.sheet .acard')].find((x) => /Relatos do conselho/.test(x.textContent)).scrollIntoView({ block: 'start' })); await sleep(300); await pa.screenshot({ path: path.join(PREV, 'painel-360-claro.png') }); }
      check(`${n}: sem erro de JS nem de CSP (Painel)`, !Ad.av.length, Ad.av.join(' | '));
      await Ad.c.close();
    }
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
