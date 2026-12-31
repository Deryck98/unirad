/* Mural de atrasos compartilhável e convite para relatar (dez/2026).
   1) "Compartilhar mural" no topo do mural: cartão 9:16 só com números da região (relatos, atraso médio, profissionais
      unidos), a chamada "Seu pagamento atrasou? Relate sem se expor", UniRad e o emblema; nunca local nem quem relatou.
      Opções: WhatsApp, publicar como status e copiar o link (?go=mural).
   2) Link sem conta abre o cadastro; com conta, cai no mural.
   3) Convite no Início para técnico/tecnólogo que ainda não relatou; fechar esconde por 7 dias (só no aparelho);
      nunca para estudante nem para quem já relatou.
   4) Depois do relato: "Obrigado! Seu relato conta para a categoria" com "Compartilhar mural".
   Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/mural-compartilhar.cjs (servidor local ligado; CAPTURA=1 salva em previas/mural-compartilhar) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = !!process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'mural-compartilhar');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const REG = 12;

(async () => {
  const sw = Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]);
  check('sw.js v267 ou mais nova', sw >= 267, String(sw));
  try { sql('DELETE FROM pw_log'); } catch {}
  try { sql(`DELETE FROM delays WHERE hospital LIKE 'Hospital Sereno %'`); sql(`DELETE FROM places WHERE name LIKE 'Hospital Sereno %'`); } catch {}
  if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const sfx = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `mc${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d; if (!me || !me.user) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const A = await conta('Aldo Sereno'), Bb = await conta('Bela Sereno', { role: 'Tecnólogo em Radiologia', crtr: num() + 'N' }), N = await conta('Nina Sereno');
  const E = await conta('Enzo Estudante', { kind: 'estudante', mat: `MC${stamp % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  const NP = `Hospital Sereno ${sfx}`;
  const P = (await api(A.pg, 'POST', '/api/places', { name: NP, kind: 'hospital' })).d.id;
  const mes = new Date().toISOString().slice(0, 7);
  const rel = (who) => api(who.pg, 'POST', '/api/delays', { placeId: P, type: 'Salário atrasado', items: [{ month: mes, days: 15 }] });

  /* ---------- servidor ---------- */
  let r = await api(A.pg, 'GET', '/api/mural/relatei');
  check('quem nunca relatou: "relatei" = não', r.s === 200 && r.d.sim === false, r.tx);
  await rel(A); await rel(Bb);
  r = await api(A.pg, 'GET', '/api/mural/relatei');
  check('depois de relatar: "relatei" = sim', r.s === 200 && r.d.sim === true, r.tx);
  r = await rel(E);
  check('estudante continua sem relatar (403)', r.s === 403, r.s + ' ' + r.tx.slice(0, 80));
  const stats = (await api(A.pg, 'GET', `/api/stats?scope=${REG}`)).d;
  /* nota do CRTR da região: 3 pessoas avaliam 2 assuntos (o assunto aparece com 3 respostas) */
  for (const [w, v] of [[A, 2], [Bb, 3], [N, 2]]) for (const t of ['cresp', 'cfisc']) await api(w.pg, 'PUT', `/api/councils/crtr-${REG}/rate`, { topic: t, value: v });
  const cons = (await api(A.pg, 'GET', '/api/councils')).d.councils.find((c) => c.id === `crtr-${REG}`);
  check('nota do CRTR da região pronta (3 avaliações)', !!cons && cons.geral != null && cons.raters >= 3, JSON.stringify(cons && { g: cons.geral, r: cons.raters }));

  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const ctx = async (who, W, H, tema, ls = {}, rota = '/') => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    if (who) await c.addCookies(await who.c.cookies());
    await c.addInitScript(({ t, ls }) => { try { if (sessionStorage.getItem('__ini')) return; sessionStorage.setItem('__ini', '1'); localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, v); } catch {} }, { t: tema, ls });
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + rota); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    const atr = async () => { if (who && await pg.$('.nav [data-t="atrasos"]')) { await pg.evaluate(() => document.querySelector('.nav [data-t="atrasos"]').click()); await sleep(1200); } }; /* desde a v373 o convite mora na aba Atrasos */
    const tap = async (sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await sleep(150); const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(500); };
    return { c, pg, av, tap, atr };
  };

  for (const [n, W, H, tema] of TELAS) {
    /* 3) convite no Início: Nina (técnica, nunca relatou) */
    sql(`DELETE FROM delays WHERE user_id = '${N.id}'`);
    const X = await ctx(N, W, H, tema), pg = X.pg;
    await sleep(800); check(`${n}: Início sem o convite`, !(await pg.$('main.feed .mconv:not(.cemail)'))); await X.atr();
    let cv = await pg.evaluate(() => { const e = document.querySelector('main .mconv'); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.textContent, rel: !!e.querySelector('[data-action="mconv-relatar"]'), x: !!e.querySelector('[data-action="mconv-x"]'), dentro: r.left >= 0 && r.right <= innerWidth, larg: document.documentElement.scrollWidth - innerWidth }; });
    check(`${n}: a aba Atrasos mostra o convite "Pagamento atrasou? Relate anônimo" (cartão fino do lote 2) com "Relatar" e fechar`, !!cv && /Pagamento atrasou\? Relate anônimo/.test(cv.t) && cv.rel && cv.x && cv.dentro && cv.larg <= 0, JSON.stringify(cv));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `convite-inicio-${n.replace(' ', '-')}.png`) });
    /* "Relatar atraso" do convite abre o formulário */
    if (cv) { await X.tap('main .mconv [data-action="mconv-relatar"]'); await pg.waitForSelector('.sheet form[data-form="delay"]', { timeout: 6000 }).catch(() => {}); }
    check(`${n}: "Relatar atraso" do convite abre o formulário de relato`, !!(await pg.$('.sheet form[data-form="delay"]')));
    await pg.goBack(); await sleep(600);
    /* fechar esconde por 7 dias; depois de 8 dias volta */
    if (await pg.$('main .mconv')) await X.tap('main .mconv [data-action="mconv-x"]');
    const some = !(await pg.$('main .mconv'));
    await pg.reload(); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500); await X.atr();
    const continua = !(await pg.$('main .mconv'));
    check(`${n}: fechar esconde o convite e ele não volta ao abrir de novo`, some && continua, JSON.stringify({ some, continua }));
    await pg.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('unirad_mconv_x')).forEach((k) => localStorage.setItem(k, String(Date.now() - 8 * 86400000))));
    await pg.reload(); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500); await X.atr();
    check(`${n}: o X vale de vez: uma semana depois continua fechado`, !(await pg.$('main .mconv')));
    await pg.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('unirad_mconv_x')).forEach((k) => localStorage.removeItem(k))); await pg.reload(); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500); await X.atr();
    /* 4) relata pelo app e vê o agradecimento com "Compartilhar mural" */
    await X.tap('main .mconv [data-action="mconv-relatar"]'); await pg.waitForSelector('.sheet #moQ', { timeout: 6000 }).catch(() => {});
    await X.tap('.sheet .mcell:not([disabled])'); await pg.fill('.sheet #drows input', '10');
    await pg.fill('.sheet #moQ', sfx); await sleep(300);
    await X.tap(`.sheet #moPl [data-action="mo-pick"][data-id="${P}"]`);
    await X.tap('.sheet form[data-form="delay"] button[type="submit"]'); await sleep(1500);
    const ob = await pg.evaluate(() => { const s = document.querySelector('.sheet'); return s ? { t: s.textContent.replace(/\s+/g, ' '), btn: !!s.querySelector('[data-action="mural-geral-share"]') } : null; });
    const gravou = rows(`SELECT COUNT(*) AS n FROM delays WHERE user_id = '${N.id}'`)[0].n > 0;
    check(`${n}: depois do relato: "Obrigado! Seu relato conta para a categoria" com "Compartilhar mural"`, gravou && !!ob && /Obrigado! Seu relato conta para a categoria/.test(ob.t) && ob.btn, JSON.stringify(ob));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pg.screenshot({ path: path.join(PREV, `obrigado-${n.replace(' ', '-')}.png`) });
    /* voltar fecha o agradecimento */
    await pg.goBack(); await sleep(600);
    check(`${n}: voltar fecha o agradecimento`, !(await pg.$('.sheet')));
    check(`${n}: depois de relatar, o convite some`, !(await pg.$('main .mconv')));
    check(`${n}: sem erro nem bloqueio (convite)`, !X.av.length, X.av.join(' | '));
    await X.c.close();

    /* estudante nunca vê; quem já relatou (em outro aparelho) também não */
    const ES = await ctx(E, W, H, tema); await sleep(800); await ES.atr();
    check(`${n}: estudante não vê o convite`, !(await ES.pg.$('main .mconv')));
    await ES.c.close();
    const JA = await ctx(A, W, H, tema); await sleep(1200); await JA.atr();
    check(`${n}: quem já relatou (outro aparelho) não vê o convite`, !(await JA.pg.$('main .mconv')));
    await JA.c.close();

    /* 1) Compartilhar mural */
    const M = await ctx(Bb, W, H, tema), pm = M.pg;
    await pm.evaluate(() => {
      window.__tx = []; const o = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { window.__tx.push(String(s)); window.__wh = [this.canvas.width, this.canvas.height]; return o.call(this, s, ...a); };
    });
    await M.tap('nav [data-action="tab"][data-t="atrasos"]'); await pm.waitForSelector('main [data-action="mural-geral-share"]', { timeout: 8000 }).catch(() => {});
    const pos = await pm.evaluate(() => { const b = document.querySelector('main [data-action="mural-geral-share"]'), r = document.querySelector('main [data-action="new-delay"]'); if (!b || !r) return null; const a = b.getBoundingClientRect(), c = r.getBoundingClientRect(); return { txt: b.textContent.trim(), acima: a.bottom <= c.top + 1, perto: c.top - a.bottom < 220, dentro: a.right <= innerWidth && a.left >= 0, h: a.height }; });
    check(`${n}: "Compartilhar mural" no topo do mural, logo acima de "Relatar atraso"`, !!pos && /Compartilhar mural/.test(pos.txt) && pos.acima && pos.perto && pos.dentro && pos.h >= 40, JSON.stringify(pos));
    if (pos) { await M.tap('main [data-action="mural-geral-share"]'); await pm.waitForSelector('.sheet .soimg', { timeout: 10000 }).catch(() => {}); await sleep(500); }
    const so = await pm.evaluate(() => { const s = document.querySelector('.sheet'); if (!s) return null; const wa = s.querySelector('a.wa'); return { img: !!s.querySelector('.soimg'), wa: wa ? decodeURIComponent(wa.href) : '', st: !!s.querySelector('[data-action="so-status"]'), copiar: !!s.querySelector('[data-action="copy-link"]'), tx: window.__tx || [], wh: window.__wh, larg: s.scrollWidth - s.clientWidth }; });
    const tx = so ? so.tx.join(' | ') : '';
    check(`${n}: abre o compartilhamento com a imagem 9:16`, !!so && so.img && so.wh && so.wh[0] === 1080 && so.wh[1] === 1920, JSON.stringify(so && so.wh));
    check(`${n}: opções: WhatsApp (com a chamada e o link do mural), publicar como status e copiar o link`, !!so && /Seu pagamento atrasou\? Relate sem se expor/.test(so.wa) && /\/\?go=mural$/.test(so.wa) && so.st && so.copiar && so.larg === 0, JSON.stringify(so && { wa: so.wa, st: so.st, c: so.copiar }));
    check(`${n}: cartão com relatos, atraso médio, profissionais unidos, região, chamada e UniRad`, /UniRad/.test(tx) && /Seu pagamento atrasou\?/.test(tx) && tx.includes(String(stats.delays.total)) && /relatos? de atraso/.test(tx) && /atraso médio/.test(tx) && /profissionais unidos/.test(tx) && /MURAL DE ATRASOS · /.test(tx) && /unirad\.app\.br/.test(tx), tx.slice(0, 400));
    check(`${n}: cartão sem nome de local nem de quem relatou`, !tx.includes(NP) && !/Sereno/.test(tx), tx.slice(0, 300));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pm.screenshot({ path: path.join(PREV, `compartilhar-mural-${n.replace(' ', '-')}.png`) });
    if (CAP && n === '390 claro') await pm.locator('.sheet .soimg').screenshot({ path: path.join(PREV, 'cartao-mural-claro.png') }).catch(() => {});
    /* publicar como status: abre o editor com o cartão */
    if (so && so.st) { await M.tap('.sheet [data-action="so-status"]'); await pm.waitForSelector('#sed', { timeout: 10000 }).catch(() => {}); await sleep(600); }
    const ed = await pm.evaluate(() => { const s = document.getElementById('sed'); if (!s) return null; const im = [...s.querySelectorAll('img')].find((i) => /\/api\/img\//.test(i.src)); return { img: !!im }; });
    check(`${n}: "Publicar como status" abre o editor de status com o cartão`, !!ed && ed.img, JSON.stringify(ed));
    check(`${n}: sem erro nem bloqueio (compartilhar)`, !M.av.length, M.av.join(' | '));
    await M.c.close();

    /* nota do CRTR e do CONTER: compartilhar */
    const Q = await ctx(Bb, W, H, tema), pq = Q.pg;
    await pq.evaluate(() => { window.__tx = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { window.__tx.push(String(s)); window.__wh = [this.canvas.width, this.canvas.height]; return o.call(this, s, ...a); }; });
    await Q.tap('nav [data-action="tab"][data-t="direitos"]'); await pq.waitForSelector(`[data-action="open-council"][data-id="crtr-${REG}"]`, { timeout: 8000 }).catch(() => {});
    await Q.tap(`[data-action="open-council"][data-id="crtr-${REG}"]`); await pq.waitForSelector('[data-action="council-share"]', { timeout: 6000 }).catch(() => {});
    const cb = await pq.evaluate(() => { const b = document.querySelector('[data-action="council-share"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), dentro: r.left >= 0 && r.right <= innerWidth, h: r.height }; });
    check(`${n}: nota do CRTR tem "Compartilhar nota"`, !!cb && /Compartilhar nota/.test(cb.t) && cb.dentro && cb.h >= 40, JSON.stringify(cb));
    if (cb) { await Q.tap('[data-action="council-share"]'); await pq.waitForSelector('.sheet .soimg', { timeout: 10000 }).catch(() => {}); await sleep(500); }
    const cs = await pq.evaluate(() => { const s = document.querySelector('.sheet'); if (!s) return null; const wa = s.querySelector('a.wa'); return { img: !!s.querySelector('.soimg'), wa: wa ? decodeURIComponent(wa.href) : '', st: !!s.querySelector('[data-action="so-status"]'), copiar: !!s.querySelector('[data-action="copy-link"]'), tx: (window.__tx || []).join(' | '), wh: window.__wh }; });
    check(`${n}: nota: imagem 9:16 com o conselho, a nota, as avaliações, os assuntos e a chamada; sem nomes`, !!cs && cs.img && cs.wh && cs.wh[1] === 1920 && /Como a categoria avalia o/.test(cs.tx) && /CRTR/.test(cs.tx) && /de 5/.test(cs.tx) && /avaliaç/.test(cs.tx) && /Responde quando você procura/.test(cs.tx) && /Avalie o seu conselho/.test(cs.tx) && !/Sereno|Aldo|Bela|Nina/.test(cs.tx), cs && cs.tx.slice(0, 300));
    check(`${n}: nota: WhatsApp com a nota e o link, publicar como status e copiar o link`, !!cs && /nota \d/.test(cs.wa) && /\?go=nota:crtr-\d+$/.test(cs.wa) && cs.st && cs.copiar, JSON.stringify(cs && { wa: cs.wa, st: cs.st }));
    if (CAP && (n === '390 claro' || n === '360 escuro')) await pq.screenshot({ path: path.join(PREV, `compartilhar-nota-${n.replace(' ', '-')}.png`) });
    await pq.goBack(); await sleep(500);
    check(`${n}: voltar do compartilhar volta para a nota`, !!(await pq.$('[data-action="council-share"]')) && !(await pq.$('.sheet .soimg')));
    check(`${n}: sem erro nem bloqueio (nota)`, !Q.av.length, Q.av.join(' | '));
    await Q.c.close();
    const L1 = await ctx(A, W, H, tema, {}, `/?go=nota:crtr-${REG}`); await sleep(1500);
    check(`${n}: link da nota com conta abre a nota do CRTR`, !!(await L1.pg.$(`[data-action="council-share"][data-id="crtr-${REG}"]`)));
    await L1.c.close();
    const L0 = await ctx(null, W, H, tema, {}, `/?go=nota:crtr-${REG}`);
    check(`${n}: link da nota sem conta abre o cadastro`, !!(await L0.pg.$('form[data-form^="signup"]')));
    await L0.c.close();

    /* 2) link sem conta: cadastro; com conta: mural */
    const S0 = await ctx(null, W, H, tema, {}, '/?go=mural');
    check(`${n}: link do mural sem conta abre o cadastro`, !!(await S0.pg.$('form[data-form^="signup"]')));
    await S0.c.close();
    const S1 = await ctx(A, W, H, tema, {}, '/?go=mural'); await sleep(1500);
    const mu = await S1.pg.evaluate(() => ({ tab: !!document.querySelector('nav [data-t="atrasos"].on, nav [data-t="atrasos"][aria-current]'), mural: !!document.querySelector('main [data-action="new-delay"]') && /Mural de atrasos/.test(document.querySelector('main').textContent) }));
    check(`${n}: link do mural com conta cai direto no mural`, mu.mural, JSON.stringify(mu));
    await S1.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
