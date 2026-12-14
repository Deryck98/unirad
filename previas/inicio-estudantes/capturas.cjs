/* capturas antes/depois: node capt.cjs <pasta> */
const { chromium, devices } = require('playwright');
const fs = require('fs'), { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787', OUT = process.argv[2] + '/', SC = '/tmp/claude-0/s/922864853919/scratchpad/cap/';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
(async () => {
  const br = await chromium.launch(); const errs = [];
  const conta = async (nome, body) => {
    const f = SC + nome + '.json'; if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f));
    try { execSync(`npx wrangler d1 execute unirad-db --local --command "DELETE FROM pw_log"`, { cwd: '/home/user/unirad', stdio: 'pipe' }); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `${nome.replace(/\W/g, '')}@ex.com`, password: 'senha12345', consent: true, fill: 5000, anon: false, region: 19, ...body });
    if (r.s !== 201) throw new Error(JSON.stringify(r)); const st = await c.storageState(); fs.writeFileSync(f, JSON.stringify(st)); await c.close(); return st;
  };
  const T = await conta('Rosana Batista', { crtr: '23456N', role: 'Tecnólogo em Radiologia' });
  const E = await conta('Lucas Ferreira', { kind: 'estudante', course: 'Técnico em Radiologia', school: 'Escola Técnica', mat: '2025RX0412', decl: true });
  const prep = (t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); for (const k of Object.keys(localStorage)) if (/onb/.test(k)) localStorage.setItem(k, '1'); };
  const abre = async (dev, st, tema) => {
    const app = dev && dev.app; dev = { ...dev }; delete dev.app;
    const c = await br.newContext({ ...dev, serviceWorkers: 'block', reducedMotion: 'reduce', ...(st ? { storageState: st } : {}) });
    await c.addInitScript(prep, tema); if (app) await c.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true })); const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    await pg.addStyleTag({ content: '*,*::before,*::after{caret-color:transparent!important;animation:none!important;transition:none!important}' });
    return { c, pg };
  };
  const snap = async (pg, nome) => { await sleep(400); await pg.screenshot({ path: OUT + nome + '.png' }); };
  const fit = (pg) => pg.evaluate(() => { const m = document.querySelector('main.welcome'); const h = (e) => Math.round(e.getBoundingClientRect().height); const li = document.querySelector('.wsteps li'); const bts = [...m.querySelectorAll('button')].map((b) => b.dataset.action + '@' + Math.round(b.getBoundingClientRect().top)); return { inner: innerHeight, scroll: document.scrollingElement.scrollHeight, cabe: document.scrollingElement.scrollHeight <= innerHeight, hLead: h(m.querySelector('p.muted.center')), hTitulo1: h(li.querySelector('b')), hSub1: h(li.querySelector('small')), botoes: bts.join(' '), lead: m.querySelector('p.muted.center').textContent, item1: li.querySelector('b').textContent + ' / ' + li.querySelector('small').textContent }; });
  const info = {};
  const telas = { iphone13: devices['iPhone 13'], iphoneSE: devices['iPhone SE'], iphone8: { ...devices['iPhone 8'] }, iphone13App: { ...devices['iPhone 13'], app: 1 } };
  for (const tema of ['claro', 'escuro']) {
    for (const [n, dev] of Object.entries(telas)) {
      const X = await abre(dev, null, tema); info[`${n}-${tema}`] = await fit(X.pg); await snap(X.pg, `inicio-${n}-${tema}`); await X.c.close();
    }
    const d = devices['iPhone 13'];
    let X = await abre(d, null, tema);
    await X.pg.click('[data-action="go-login"]'); await sleep(300); await snap(X.pg, `resto-entrar-${tema}`);
    await X.pg.click('[data-action="go-forgot"]'); await sleep(300); await snap(X.pg, `resto-esqueci-${tema}`);
    await X.c.close(); X = await abre(d, null, tema); await X.pg.click('[data-action="install"]'); await sleep(500); await snap(X.pg, `resto-instalar-${tema}`); await X.c.close();
    X = await abre(d, null, tema);
    await X.pg.click('[data-action="go-signup"]'); await sleep(300); await snap(X.pg, `resto-cadastro1-${tema}`);
    await X.pg.fill('input[name=name]', 'Maria Silva'); await X.pg.fill('input[name=email]', 'maria@email.com'); await X.pg.fill('input[name=password]', 'senha12345'); await X.pg.fill('input[name=password2]', 'senha12345');
    await X.pg.click('form[data-form=signup1] button[type=submit]'); await sleep(500); await X.pg.evaluate(() => document.activeElement && document.activeElement.blur()); await snap(X.pg, `resto-cadastro2-crtr-${tema}`);
    await X.pg.click('[data-action="su-kind"][data-v="est"]'); await sleep(400); await X.pg.evaluate(() => document.activeElement && document.activeElement.blur()); await snap(X.pg, `resto-cadastro2-estudante-${tema}`); await X.c.close();
    for (const [quem, st] of [['tecnico', T], ['estudante', E]]) {
      X = await abre(d, st, tema);
      for (const t of ['perfil', 'direitos']) { await X.pg.click(`[data-action="tab"][data-t="${t}"]`); await sleep(900); await snap(X.pg, `resto-${quem}-${t}-${tema}`); }
      await X.pg.click('[data-action="tab"][data-t="inicio"]'); await sleep(900); await X.pg.locator('[data-action="invite"]:visible').first().click(); await sleep(700); await snap(X.pg, `convidar-${quem}-${tema}`);
      await X.c.close();
    }
  }
  fs.writeFileSync(OUT + 'info.json', JSON.stringify({ info, errs }, null, 1));
  console.log(JSON.stringify(info, null, 1), 'erros', errs);
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
