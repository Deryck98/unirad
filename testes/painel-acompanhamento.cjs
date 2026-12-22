/* Painel do fundador: acompanhamento completo (dez/2026). Somente leitura.
   Na Visão, 4 quadros que abrem ao tocar e só então carregam: "Precisa de você" (no alto), "Cadastros novos"
   (hoje/7/30 dias, por tipo e por região), "Alertas de risco" (pico, e-mails parecidos, matrícula/CRTR repetidos,
   conta nova postando link, suspensas) e "Atividade" (posts, comentários e relatos por dia; ativos; semanas).
   Abrir o Painel não carrega os quadros; tocar num quadro carrega só ele; nada é gravado.
   Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/painel-acompanhamento.cjs (servidor local ligado; CAPTURA=1 salva em previas/painel-acompanhamento) */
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
  check('sw.js v263 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 263);
  try { sql('DELETE FROM pw_log'); } catch {}
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const num = () => String(100000 + Math.floor(Math.random() * 800000));
  const conta = async (nome, email, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email, crtr: num() + 'T', role: 'Técnico em Radiologia', region: 11, password: 'senha12345', fill: 5000, anon: false, ...extra });
    if (r.s !== 201) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 160)); try { sql('DELETE FROM pw_log'); } catch {}
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null; return { c, pg, id: me && me.id, nome };
  };
  const F = await conta('Fundador Painel Teste', `fp${stamp}@exemplo.com`); rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  const q = async (k) => api(F.pg, 'GET', '/api/admin/painel/' + k);
  const antesCad = (await q('cadastros')).d;
  const antesAt = (await q('atividade')).d;
  /* dados inventados */
  const A1 = await conta('Bento Rocha', `bento.rocha${tag}1@exemplo.com`), A2 = await conta('Bento Rochas', `bentorocha${tag}22@exemplo.com`);
  const TN = await conta('Tina Lemos', `tl${stamp}@exemplo.com`, { crtr: num() + 'N', role: 'Tecnólogo em Radiologia', region: 12 });
  const ES = await conta('Edu Inventado', `ei${stamp}@exemplo.com`, { kind: 'estudante', mat: `PA${tag.toUpperCase()}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  rows(`UPDATE users SET est_mat = '0000000' WHERE id = '${ES.id}'`);
  const LK = await conta('Lino Link', `ll${stamp}@exemplo.com`);
  await api(LK.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Ganhe dinheiro em http://exemplo.com/oferta ${tag}` });
  const SU = await conta('Saulo Suspenso', `ss${stamp}@exemplo.com`);
  await api(F.pg, 'POST', `/api/admin/users/${SU.id}/suspend`, { on: true });
  await api(F.pg, 'POST', `/api/admin/users/${ES.id}/notice`, { text: 'Confira seus dados de estudante. Toque em Perfil e depois em "Corrigir dados de estudante" para arrumar.' });

  /* ---- servidor ---- */
  check('só administrador vê os quadros', (await api(A1.pg, 'GET', '/api/admin/painel/acao')).s === 403);
  const contagem = () => rows('SELECT (SELECT COUNT(*) FROM users) AS u, (SELECT COUNT(*) FROM notifications) AS n, (SELECT COUNT(*) FROM posts) AS p, (SELECT COUNT(*) FROM pw_log) AS l')[0];
  const c0 = contagem();
  const [ac, ca, al, at] = [(await q('acao')).d, (await q('cadastros')).d, (await q('alertas')).d, (await q('atividade')).d];
  check('somente leitura: abrir os 4 quadros não grava nada', JSON.stringify(c0) === JSON.stringify(contagem()), JSON.stringify([c0, contagem()]));
  check('Precisa de você: CRTR para conferir, estudantes, suspeitos, denúncias, senha', ['crtr', 'est', 'sus', 'posts', 'msgs', 'pw'].every((k) => Number.isInteger(ac[k])) && ac.crtr >= 5 && ac.sus >= 1, JSON.stringify(ac).slice(0, 200));
  check('Precisa de você: pedidos de correção enviados (30 dias) com o nome', ac.fix.some((x) => x.id === ES.id), JSON.stringify(ac.fix).slice(0, 200));
  check('Cadastros: hoje, 7 e 30 dias por tipo', ca.hoje.por.tecnico - antesCad.hoje.por.tecnico >= 4 && ca.hoje.por.tecnologo - antesCad.hoje.por.tecnologo === 1 && ca.hoje.por.est - antesCad.hoje.por.est === 1 && ca.d7.n >= ca.hoje.n && ca.d30.n >= ca.d7.n, JSON.stringify(ca.hoje.por));
  check('Cadastros: por região', ca.hoje.reg.some((r) => r.r === 12) && ca.hoje.reg.some((r) => r.r === 11), JSON.stringify(ca.hoje.reg).slice(0, 160));
  check('Alertas: e-mails parecidos agrupados', al.emails.some((g) => g.some((x) => x.id === A1.id) && g.some((x) => x.id === A2.id)), JSON.stringify(al.emails).slice(0, 200));
  check('Alertas: conta nova postando link no primeiro dia', al.links.some((x) => x.id === LK.id), JSON.stringify(al.links));
  check('Alertas: contas suspensas', al.susp.some((x) => x.id === SU.id));
  check('Alertas: matrícula repetida e CRTR repetido (listas)', Array.isArray(al.mats) && Array.isArray(al.crtrs) && 'pico' in al);
  check('Atividade: posts, comentários e relatos por dia (14 dias); ativos; 8 semanas', at.posts.length === 14 && at.comments.length === 14 && at.delays.length === 14 && at.sem.length === 8 && at.posts[13] > antesAt.posts[13] && at.hoje >= 1, JSON.stringify({ p: at.posts[13], a: antesAt.posts[13] }));

  /* ---- telas ---- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'painel-acompanhamento'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro', 'acao'], ['390 escuro', 390, 844, 'escuro', 'alertas'], ['360 claro', 360, 780, 'claro', 'cadastros'], ['360 escuro', 360, 780, 'escuro', 'atividade']];
  for (const [n, W, H, tema, cap] of TELAS) {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await F.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const av = [], reqs = []; pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    pg.on('request', (r) => { const m = r.url().match(/\/api\/admin\/painel\/(\w+)/); if (m) reqs.push(m[1]); });
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(900);
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(350); };
    await pg.evaluate(() => document.querySelector('[data-action="open-admin"]').click()); await pg.waitForSelector('.aqs', { timeout: 6000 }).catch(() => {}); await sleep(800);
    const hs = await pg.evaluate(() => [...document.querySelectorAll('.aqs .aqh b')].map((b) => b.textContent));
    check(`${n}: Visão mostra os 4 quadros, "Precisa de você" no alto`, JSON.stringify(hs) === JSON.stringify(['Precisa de você', 'Cadastros novos', 'Alertas de risco', 'Atividade']), JSON.stringify(hs));
    check(`${n}: abrir o Painel não carrega nenhum quadro`, reqs.length === 0, reqs.join(','));
    await tap(`[data-action="adm-q"][data-v="${cap}"]`); await pg.waitForFunction((k) => { const b = document.querySelector(`#aq-${k} .aqb`); return b && !/Carregando/.test(b.textContent); }, cap, { timeout: 8000 }).catch(() => {}); await sleep(300);
    check(`${n}: tocar em um quadro carrega só ele`, reqs.length === 1 && reqs[0] === cap, reqs.join(','));
    const larg = await pg.evaluate(() => { const s = document.querySelector('.sheet'); return s.scrollWidth - s.clientWidth; });
    check(`${n}: cabe na largura (sem rolar para o lado)`, larg === 0, String(larg));
    const txt = await pg.evaluate((k) => document.querySelector(`#aq-${k} .aqb`).innerText, cap);
    const esp = { acao: /CRTR para conferir[\s\S]*Suspeitos[\s\S]*Pedidos de correção enviados/, alertas: /E-mails parecidos[\s\S]*Conta nova postando link[\s\S]*Contas suspensas/, cadastros: /cadastros[\s\S]*Técnicos[\s\S]*Tecnólogos[\s\S]*Estudantes[\s\S]*Por região/, atividade: /Ativos hoje[\s\S]*Posts por dia[\s\S]*Comentários por dia[\s\S]*Relatos de atraso por dia[\s\S]*Cadastros por semana/ }[cap];
    check(`${n}: quadro "${cap}" mostra o que deve`, esp.test(txt), txt.slice(0, 200));
    if (CAP) await pg.screenshot({ path: path.join(PREV, `${cap}-${n.replace(' ', '-')}.png`) });
    if (cap === 'acao') {
      await tap('[data-action="adm-go"][data-f="suspeitos"]'); await sleep(900);
      check(`${n}: tocar em "Suspeitos" leva a Usuários > Suspeitos`, await pg.evaluate(() => !!document.querySelector('[data-action="adm-f"][data-v="suspeitos"].on')));
    }
    if (cap === 'alertas') {
      await tap('.aqal [data-action="adm-find"][data-q="Lino Link"]'); await sleep(1200);
      check(`${n}: tocar num nome abre a busca em Usuários`, await pg.evaluate(() => document.getElementById('admq') && document.getElementById('admq').value === 'Lino Link'));
    }
    if (cap === 'cadastros') { await tap('[data-action="adm-qper"][data-v="d30"]'); check(`${n}: trocar para 30 dias`, await pg.evaluate(() => !!document.querySelector('[data-action="adm-qper"][data-v="d30"].on'))); }
    check(`${n}: sem erro de JS nem de CSP`, !av.length, av.join(' | '));
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
