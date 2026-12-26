/* Lote 5 (experiência): completar o perfil e primeiro dia.
   - Perfil: cartão fino "Complete seu perfil" com 3 passos (foto, hobbies, capacitação) e barrinha; some quando completo.
   - Passo a passo do cadastro: "Seguir todos da minha região" (no máximo 10, um toque só; mesmas gravações de seguir normal).
   - Primeira publicação sugerida: "Me apresento…" (texto de partida; a pessoa edita e publica se quiser).
   Cadastro e toques de verdade, 390 e 360 px, claro e escuro. Uso: node testes/ux-lote5.cjs (CAPTURA=1 salva em previas/ux-lote5) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'ux-lote5');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v288 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 288);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join(''); let k = 0;

  const cadastra = async (W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); localStorage.setItem('unirad-abriu', '1'); }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(400);
    await pg.evaluate(() => document.querySelector('[data-action="go-signup"]')?.click()); await sleep(500);
    await pg.fill('input[name="name"]', `Rosa Tecnica ${tag}${'abcdefghij'[k]}`); await pg.fill('input[name="email"]', `ux5${k++}x${stamp}@exemplo.com`); /* nome inventado */
    await pg.fill('input[name="password"]', 'senha12345'); await pg.fill('input[name="password2"]', 'senha12345');
    await pg.evaluate(() => document.querySelector('form[data-form="signup1"]').requestSubmit()); await sleep(800); await pg.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); await sleep(400); /* confere o e-mail */
    await pg.selectOption('select[name="role"]', 'Técnico em Radiologia'); await pg.fill('input[name="crtr"]', String(10000 + Math.floor(Math.random() * 80000)));
    await pg.evaluate(() => document.querySelector('#reglist [data-action="pick-region"]')?.click()); await sleep(300);
    await pg.evaluate(() => { for (const n of ['decl', 'terms']) { const x = document.querySelector(`input[name="${n}"]`); if (x) x.checked = true; } });
    await sleep(3000); /* proteção contra robôs: cadastro em menos de 2,5 s é recusado */
    await pg.evaluate(() => document.querySelector('form[data-form="signup"]').requestSubmit());
    await pg.waitForSelector('.sheet.onb', { timeout: 12000 }).catch(() => {}); await sleep(800);
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(700); };
    return { c, pg, av, tap };
  };

  for (const [W, H] of [[390, 844], [360, 780]]) for (const tema of ['claro', 'escuro']) {
    const t = `${W} ${tema}`;
    const T = await cadastra(W, H, tema);
    const me = (await api(T.pg, 'GET', '/api/me')).d.user;
    check(`${t}: cadastro abre o passo a passo`, !!(await T.pg.$('.sheet.onb')));
    await T.tap('.sheet.onb [data-action="onb-next"]'); await T.pg.waitForSelector('.sheet.onb .frow, .sheet.onb .onbtodos', { timeout: 8000 }).catch(() => {}); await sleep(500);
    const b = await T.pg.evaluate(() => { const e = document.querySelector('.onbtodos'); return e ? e.textContent : ''; });
    const n = Number((b.match(/\((\d+)\)/) || [])[1] || 0);
    check(`${t}: "Seguir todos da minha região" no passo a passo (até 10)`, /Seguir todos da minha região/.test(b) && n >= 2 && n <= 10, b);
    if (CAP && W === 390) { fs.mkdirSync(DIR, { recursive: true }); await T.pg.screenshot({ path: path.join(DIR, `depois-seguir-todos-${W}-${tema}.png`) }); }
    if (n) {
      await T.tap('.onbtodos'); await sleep(2500);
      const f = (sql(`SELECT COUNT(*) AS n FROM follows WHERE follower_id = '${me.id}' AND followee_id != 'unirad'`)[0] || {}).n;
      check(`${t}: seguiu os ${n} da região (mesmas gravações de seguir normal)`, f === n, `${f} de ${n}`);
      check(`${t}: o botão some depois do toque (um toque só)`, !(await T.pg.$('.onbtodos')));
    }
    /* avança até o fim e usa a sugestão "Me apresento…" */
    for (let i = 0; i < 4 && !(await T.pg.$('.sheet.onb [data-action="post-apresento"]')); i++) { await T.tap('.sheet.onb [data-action="onb-next"]'); await sleep(300); }
    check(`${t}: no fim do passo a passo, a sugestão "Me apresento…"`, !!(await T.pg.$('.sheet.onb [data-action="post-apresento"]')));
    if (await T.pg.$('.sheet.onb [data-action="post-apresento"]')) await T.tap('.sheet.onb [data-action="post-apresento"]');
    await T.pg.waitForSelector('form[data-form="post"] textarea', { timeout: 6000 }).catch(() => {});
    const tx = await T.pg.$eval('form[data-form="post"] textarea', (e) => e.value).catch(() => '');
    check(`${t}: abre a nova publicação com o texto "Me apresento…" para editar`, /^Me apresento: sou técnico\(a\) em radiologia/.test(tx), tx.slice(0, 80));
    const posts0 = (sql(`SELECT COUNT(*) AS n FROM posts WHERE user_id = '${me.id}'`)[0] || {}).n;
    check(`${t}: nada é publicado sozinho`, posts0 === 0, String(posts0));
    if (CAP && W === 390) await T.pg.screenshot({ path: path.join(DIR, `depois-me-apresento-${W}-${tema}.png`) });
    await T.pg.goBack(); await sleep(700);
    check(`${t}: voltar fecha a nova publicação`, !(await T.pg.$('form[data-form="post"]')));
    /* perfil: cartão "Complete seu perfil" */
    await T.tap('.nav [data-action="tab"][data-t="perfil"]'); await T.pg.waitForSelector('.pcomp', { timeout: 6000 }).catch(() => {});
    const pc = async () => T.pg.evaluate(() => { const e = document.querySelector('.pcomp'); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.textContent, now: Number(e.querySelector('.pcbar').getAttribute('aria-valuenow')), max: Number(e.querySelector('.pcbar').getAttribute('aria-valuemax')), passos: [...e.querySelectorAll('.pcst')].map((x) => x.textContent.trim()), cortado: [...e.querySelectorAll('.pcst')].some((x) => x.scrollWidth > x.clientWidth + 0.5), h: Math.round(r.height), dentro: r.left >= 0 && r.right <= innerWidth }; });
    let c1 = await pc();
    check(`${t}: perfil novo mostra "Complete seu perfil" com Foto, Hobbies e Capacitação`, !!c1 && c1.now === 0 && c1.max === 3 && c1.passos.join('|') === 'Foto|Hobbies|Capacitação' && c1.dentro && !c1.cortado && c1.h <= 130, JSON.stringify(c1));
    if (CAP && W === 390) { await T.pg.$eval('.pcomp', (e) => e.scrollIntoView({ block: 'center' })); await sleep(300); await T.pg.screenshot({ path: path.join(DIR, `depois-complete-perfil-${W}-${tema}.png`) }); }
    await T.tap('.pcomp [data-k="cap"]'); await sleep(600);
    check(`${t}: tocar em Capacitação abre o Editar perfil`, !!(await T.pg.$('textarea[name="trainings"]')));
    await T.pg.goBack(); await sleep(600);
    /* completa os passos e confere a barrinha e o sumiço */
    await api(T.pg, 'PATCH', '/api/me', { trainings: 'Radioproteção' });
    await api(T.pg, 'PUT', '/api/gostos', { itens: ['futebol'], mostrar: true, sugerir: true });
    await T.pg.reload(); await T.pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(500);
    await T.tap('.nav [data-action="tab"][data-t="perfil"]'); await sleep(800);
    c1 = await pc();
    check(`${t}: com hobbies e capacitação: "2 de 3"`, !!c1 && c1.now === 2, JSON.stringify(c1));
    sql(`UPDATE users SET avatar = 'av/teste-ux5.webp' WHERE id = '${me.id}'`);
    await T.pg.reload(); await T.pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(500);
    await T.tap('.nav [data-action="tab"][data-t="perfil"]'); await sleep(800);
    check(`${t}: perfil completo: o cartão some`, !(await pc()));
    check(`${t}: sem erros nem bloqueio de segurança`, !T.av.length, T.av.join(' | '));
    await T.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
