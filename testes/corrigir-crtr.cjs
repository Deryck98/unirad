/* Técnico/tecnólogo corrige o próprio CRTR (dez/2026).
   - Perfil > Configurações (no celular, pelo ☰ do canto): "Corrigir meu CRTR" (só quem tem CRTR; estudante e administrador não veem).
   - Mesmas travas do cadastro: letra T/N automática pela função, região, CRTR repetido recusado sem revelar de quem é.
   - No máximo 3 correções por dia. Ao corrigir: volta para "a conferir" (sem selo azul) e o fundador recebe
     "CRTR corrigido para conferir" no sino.
   - Painel: "Pedir correção" também para técnico/tecnólogo (só o Aviso do UniRad, sem marcar nem suspender).
   Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/corrigir-crtr.cjs (servidor local ligado; CAPTURA=1 salva em previas/corrigir-crtr) */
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
  check('sw.js v262 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 262);
  try { sql('DELETE FROM pw_log'); } catch {}
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `cc${k++}x${stamp}@exemplo.com`, crtr: num() + 'T', role: 'Técnico em Radiologia', region: 8, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.id, nome };
  };
  const F = await conta('Fundador Teste Crtr'); rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  const T = await conta('Tales Inventado'), O = await conta('Olga Inventada');
  const E = await conta('Ema Estudante', { kind: 'estudante', mat: `CC${stamp % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, region: 8, crtr: undefined, role: undefined });
  rows(`UPDATE users SET verified = 1 WHERE id = '${T.id}'`);
  const crtrO = rows(`SELECT crtr FROM users WHERE id = '${O.id}'`)[0].crtr;

  /* ---- servidor ---- */
  let r = await api(T.pg, 'GET', '/api/me/crtrfix');
  check('lê o próprio CRTR (sem a letra) e a região', r.s === 200 && /^\d{3,6}$/.test(r.d.crtr) && r.d.region === 8, r.tx);
  r = await api(E.pg, 'POST', '/api/me/crtrfix', { crtr: num() + 'T', region: 8 });
  check('estudante não usa (tem a tela de estudante)', r.s === 403, r.tx);
  r = await api(F.pg, 'GET', '/api/me/crtrfix');
  check('administrador não usa', r.s === 403, r.tx);
  const recus = [await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: '12T', region: 8 }), await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: num() + 'A', region: 8 }), await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: num() + 'T', region: 40 })];
  check('mesmas travas do cadastro (número curto, letra errada, região inválida)', recus.every((x) => x.s === 400), recus.map((x) => x.s).join(' '));
  r = await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: crtrO, region: 8 });
  check('CRTR repetido recusado sem revelar de quem é', r.s === 409 && !r.tx.includes('Olga') && !r.tx.includes(O.id), r.tx);
  try { sql('DELETE FROM pw_log'); } catch {}
  const n1 = num();
  r = await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: n1 + 'N', region: 9 });
  const db = rows(`SELECT crtr, role, region, verified, suspended FROM users WHERE id = '${T.id}'`)[0] || {};
  check('corrige: número, letra N (tecnólogo) e região novos', r.s === 200 && db.crtr === n1.padStart(5, '0') + 'N' && db.role === 'Tecnólogo em Radiologia' && db.region === 9, JSON.stringify(db));
  check('volta para "a conferir": selo azul sai, conta não é suspensa', db.verified === 0 && db.suspended === 0, JSON.stringify(db));
  const av = rows(`SELECT type, actor_id FROM notifications WHERE user_id = '${F.id}' AND type = 'crtrfix' AND actor_id = '${T.id}'`);
  const txt = (await api(F.pg, 'GET', '/api/notifications')).tx;
  check('fundador recebe "CRTR corrigido para conferir" no sino', av.length === 1 && txt.includes('CRTR corrigido para conferir'), JSON.stringify(av));
  const pend = (await api(F.pg, 'GET', '/api/admin/users?f=pending&q=Tales')).d || {};
  check('aparece em "A conferir" no Painel', (pend.users || []).some((u) => u.id === T.id));
  await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: num() + 'T', region: 9 }); await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: num() + 'T', region: 9 });
  r = await api(T.pg, 'POST', '/api/me/crtrfix', { crtr: num() + 'T', region: 9 });
  check('no máximo 3 correções por dia', r.s === 429 && /3 vezes/.test(r.tx), r.tx);

  /* ---- telas ---- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'corrigir-crtr'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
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
    await S.tap('.nav [data-action="tab"][data-t="perfil"]'); await sleep(700);
    if (await pg.$('.phero .pmenu')) { await S.tap('.phero .pmenu'); await sleep(700); } /* celular: Configurações ficam no ☰ do canto do perfil */
    const bt = await pg.$('.sheet [data-action="crtrfix-open"], main.prof [data-action="crtrfix-open"]');
    check(`${n}: Perfil > Configurações tem "Corrigir meu CRTR"`, !!bt);
    if (!bt) { await S.c.close(); continue; }
    await S.tap('.sheet [data-action="crtrfix-open"], main.prof [data-action="crtrfix-open"]'); await pg.waitForSelector('.sheet form[data-form="crtrfix"]', { timeout: 6000 }).catch(() => {});
    const fo = await pg.evaluate(() => { const s = document.querySelector('.sheet'); const f = s && s.querySelector('form[data-form="crtrfix"]'); return f ? { n: f.crtr.value, role: f.role.value, letra: document.getElementById('crtrLetter').textContent, reg: !!s.querySelector('#regionSearch'), grab: !!s.querySelector('.grab'), larg: s.scrollWidth - s.clientWidth, aviso: /selo azul sai/.test(s.textContent) } : null; });
    check(`${n}: folha já vem com o CRTR atual, função, letra T e região; avisa que o selo sai`, !!(fo && /^\d{3,6}$/.test(fo.n) && fo.role === 'Técnico em Radiologia' && fo.letra === 'T' && fo.reg && fo.grab && fo.larg === 0 && fo.aviso), JSON.stringify(fo));
    await pg.selectOption('.sheet select[name="role"]', 'Tecnólogo em Radiologia'); await sleep(200);
    check(`${n}: letra N aparece sozinha para tecnólogo`, (await pg.evaluate(() => document.getElementById('crtrLetter').textContent)) === 'N');
    await pg.fill('.sheet #crtrIn', '12'); await S.tap('.sheet form[data-form="crtrfix"] button[type="submit"]');
    const e1 = await pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '));
    check(`${n}: número curto recusado na hora`, /número do CRTR/.test(e1), e1);
    if (CAP && (n === '390 claro' || n === '360 escuro')) { await pg.fill('.sheet #crtrIn', '54321'); await sleep(150); await pg.screenshot({ path: path.join(PREV, `folha-${n.replace(' ', '-')}.png`) }); }
    const nn = num(); await pg.fill('.sheet #crtrIn', nn); await S.tap('.sheet form[data-form="crtrfix"] button[type="submit"]'); await sleep(1200);
    const d2 = rows(`SELECT crtr, role, verified FROM users WHERE id = '${U.id}'`)[0] || {};
    check(`${n}: salvar corrige, fecha a folha e mostra aviso`, d2.crtr === nn.padStart(5, '0') + 'N' && d2.role === 'Tecnólogo em Radiologia' && d2.verified === 0 && (await pg.evaluate(() => !document.querySelector('.sheet form[data-form="crtrfix"]'))), JSON.stringify(d2));
    await S.tap('.sheet [data-action="crtrfix-open"], main.prof [data-action="crtrfix-open"]'); await pg.waitForSelector('.sheet form[data-form="crtrfix"]', { timeout: 6000 }).catch(() => {});
    await pg.goBack().catch(() => {}); await sleep(600);
    check(`${n}: voltar fecha a folha e fica no Perfil`, await pg.evaluate(() => !document.querySelector('.sheet form[data-form="crtrfix"]') && !!document.querySelector('main.prof')));
    check(`${n}: sem erro de JS nem de CSP`, !S.av.length, S.av.join(' | '));
    await S.c.close();
    /* Painel: Pedir correção para técnico */
    const A = await ctx(F), pa = A.pg;
    await pa.evaluate(() => document.querySelector('[data-action="open-admin"]').click()); await sleep(900);
    await A.tap('[data-action="adm-tab"][data-v="usr"]'); await sleep(500);
    await A.tap('[data-action="adm-f"][data-v="all"]'); await sleep(800);
    await pa.waitForSelector(`[data-action="adm-sel"][data-id="${O.id}"]`, { timeout: 6000 }).catch(() => {});
    if (!(await pa.$(`[data-action="adm-sel"][data-id="${O.id}"]`))) { await pa.fill('#admq', 'Olga Inventada'); await sleep(1200); }
    await A.tap(`[data-action="adm-sel"][data-id="${O.id}"]`); await sleep(400);
    const tem = await pa.$('.aact [data-action="adm-fix"]');
    check(`${n}: Painel: técnico tem "Pedir correção"`, !!tem);
    if (tem) {
      const antes = rows(`SELECT crtr, role, region, verified, suspended FROM users WHERE id = '${O.id}'`)[0];
      const n0 = rows(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${O.id}' AND type = 'corr'`)[0].n;
      await A.tap('.aact [data-action="adm-fix"]'); await sleep(600); await A.tap('.aact [data-action="adm-corr-env"]'); await sleep(1200); /* agora escolhe o motivo antes de enviar */
      const ult = rows(`SELECT snippet FROM notifications WHERE user_id = '${O.id}' AND type = 'corr' ORDER BY created_at DESC LIMIT 1`)[0] || {};
      const depois = rows(`SELECT crtr, role, region, verified, suspended FROM users WHERE id = '${O.id}'`)[0];
      check(`${n}: "Pedir correção" manda o aviso com o motivo e "Corrigir agora"`, rows(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${O.id}' AND type = 'corr'`)[0].n === n0 + 1 && /CRTR errado/.test(ult.snippet || '') && /Corrigir agora/.test(ult.snippet || ''), ult.snippet);
      check(`${n}: e não mexe na conta (sem marcar, sem suspender)`, JSON.stringify(antes) === JSON.stringify(depois), JSON.stringify(depois));
      if (CAP && n === '390 escuro') { await pa.evaluate(() => document.querySelector('.aact .estfixok')?.scrollIntoView({ block: 'center' })); await pa.screenshot({ path: path.join(PREV, 'painel-pedido-390-escuro.png') }); }
    }
    check(`${n}: sem erro de JS nem de CSP (Painel)`, !A.av.length, A.av.join(' | '));
    await A.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
