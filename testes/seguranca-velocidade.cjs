/* Ajustes de segurança e velocidade (pedido de 22/12/2026):
   1) Idade mínima: caixinha obrigatória "Tenho 16 anos ou mais e li a Política de Privacidade e os Termos" (links para as
      páginas atuais); sem marcar não cadastra (no app e no servidor); 16 em um lugar só (limites.js).
   2) Cópia salva primeiro: com rede lenta o app abre na hora pela cópia guardada; a troca de versão continua avisando
      "Nova versão do UniRad pronta" e "Atualizar" passa para a versão nova.
   3) Trocar senha com a conta aberta (Perfil › Configurações, celular): senha atual errada recusa, limite igual ao do login,
      ao trocar as OUTRAS sessões saem e esta continua; computador sem o item (computador igual).
   Telas 390x844 e 360x780, claro e escuro. Contas inventadas. Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 e depois node testes/seguranca-velocidade.cjs (CAPTURA=1 salva as capturas).
   Durante o teste o sw.js é trocado por um instante (versão de mentira) e volta ao original no fim. */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), FIM = path.join(ROOT, 'previas', 'seguranca-velocidade'), CAP = !!process.env.CAPTURA;
/* capturas vão primeiro para uma pasta temporária: gravar na pasta do projeto reinicia o servidor local no meio do teste */
const DIR = path.join(require('os').tmpdir(), 'sv-capturas-' + process.pid);
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SWF = path.join(ROOT, 'sw.js'), SW0 = fs.readFileSync(SWF, 'utf8');
const restaura = () => { try { if (fs.readFileSync(SWF, 'utf8') !== SW0) fs.writeFileSync(SWF, SW0); } catch { /* ok */ } };
process.on('exit', restaura); process.on('SIGINT', () => { restaura(); process.exit(1); });

(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const logado = async (pg) => { const r = await api(pg, 'GET', '/api/me'); return !!(r.d && r.d.user); };
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  if (CAP) fs.mkdirSync(DIR, { recursive: true });
  let n = 0;
  const corpo = (extra = {}) => ({ name: 'Pessoa Senha Inventada', email: `sv${n++}x${stamp}@exemplo.com`, crtr: String(100000 + ((stamp % 800000) + (n * 104729)) % 899999) + 'T', role: 'Técnico em Radiologia', region: 4, password: 'senha12345', fill: 5000, anon: false, ...extra });
  const nova = async (extra) => { const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health'); limpa(); const b = corpo(extra); const r = await api(pg, 'POST', '/api/signup', b); return { c, pg, r, b }; };
  const entra = async (email, password) => { const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health'); limpa(); const r = await api(pg, 'POST', '/api/login', { email, password }); return { c, pg, s: r.s }; };

  /* ===== 1) idade mínima no servidor ===== */
  let lim = ''; try { lim = fs.readFileSync(path.join(ROOT, 'limites.js'), 'utf8'); } catch {}
  check('16 num lugar só: IDADE_MIN = 16 em limites.js, usado pelo app e pelo servidor', /export const IDADE_MIN = 16;/.test(lim) && /IDADE_MIN/.test(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8')) && /IDADE_MIN/.test(fs.readFileSync(path.join(ROOT, 'worker/index.js'), 'utf8')));
  for (const [nome, ex] of [['sem o campo', {}], ['com idade: false', { idade: false }]]) {
    const t = await nova(ex);
    check(`servidor: cadastro ${nome} é recusado com aviso simples`, t.r.s === 400 && /16 anos ou mais/.test((t.r.d && t.r.d.error) || ''), JSON.stringify(t.r));
    await t.c.close();
  }
  { const t = await nova({ idade: true }); check('servidor: cadastro com idade: true entra', t.r.s === 201 || t.r.s === 200, JSON.stringify(t.r.s)); await t.c.close(); }

  /* ===== 3) trocar senha no servidor ===== */
  {
    const A = await nova({ idade: true });
    const S2 = await entra(A.b.email, 'senha12345'), S3 = await entra(A.b.email, 'senha12345');
    limpa();
    let r = await api(A.pg, 'POST', '/api/me/senha', { atual: 'errada123', nova: 'novasenha99' });
    check('trocar senha: senha atual errada é recusada', r.s === 401 && /senha atual está errada/.test(r.d && r.d.error), JSON.stringify(r));
    r = await api(A.pg, 'POST', '/api/me/senha', { atual: 'senha12345', nova: 'curta' });
    check('trocar senha: nova com menos de 8 é recusada (regra do cadastro)', r.s === 400, JSON.stringify(r));
    r = await api(A.pg, 'POST', '/api/me/senha', { atual: 'senha12345', nova: 'novasenha99' });
    check('trocar senha: certa troca', r.s === 200 && r.d.ok, JSON.stringify(r));
    check('esta sessão continua entrada', await logado(A.pg));
    const o2 = await logado(S2.pg), o3 = await logado(S3.pg);
    check('as outras sessões saíram', !o2 && !o3, `${o2} ${o3}`);
    const ve = await entra(A.b.email, 'senha12345'), no = await entra(A.b.email, 'novasenha99');
    check('senha antiga não entra mais; a nova entra', ve.s === 401 && no.s === 200, `${ve.s} ${no.s}`);
    for (const x of [A, S2, S3, ve, no]) await x.c.close();
    /* limite igual ao do login: 5 erros em 15 min, a 6ª tentativa espera */
    const L = await nova({ idade: true }); limpa();
    const ss = []; for (let i = 0; i < 6; i++) ss.push((await api(L.pg, 'POST', '/api/me/senha', { atual: 'errada' + i + 'xx', nova: 'novasenha99' })).s);
    const r7 = await api(L.pg, 'POST', '/api/me/senha', { atual: 'senha12345', nova: 'novasenha99' });
    check('limite de tentativas: 5 erros e depois espera 15 min (mesmo com a senha certa)', ss.slice(0, 5).every((x) => x === 401) && ss[5] === 429 && r7.s === 429, JSON.stringify([ss, r7.s]));
    await L.c.close(); limpa();
  }

  /* ===== telas: cadastro sem a caixinha e troca de senha pelo app ===== */
  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (const [W, H, tema] of TELAS) {
    const tag = `${W} ${tema}`;
    const ctx = async (cookies) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' });
      if (cookies) await c.addCookies(cookies);
      await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
      const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e))); return { c, pg, err };
    };
    /* cadastro */
    {
      const { c, pg, err } = await ctx(); limpa();
      try {
        const em = `svui${n++}x${stamp}@exemplo.com`;
        await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.click('[data-action="go-signup"]', { timeout: 25000 });
        await pg.fill('[name=name]', 'Pessoa Cadastro Inventada'); await pg.fill('[name=email]', em);
        await pg.fill('[name=password]', 'senha12345'); await pg.fill('[name=password2]', 'senha12345');
        await pg.locator('form button[type=submit]').click(); await pg.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); /* confere o e-mail */ await pg.waitForSelector('#crtrIn');
        await pg.fill('#crtrIn', String(100000 + ((stamp % 800000) + (n++) * 7919) % 899999)); await pg.selectOption('#roleSel', { index: 1 });
        await pg.click('#reglist [data-action]'); await sleep(3000);
        const cx = await pg.evaluate(() => { const i = document.querySelector('form [name=terms]'); const l = i && i.closest('label'); return l ? { t: l.textContent.replace(/\s+/g, ' ').replace('*', '').trim(), links: [...l.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href'), a.target]), req: i.required } : null; });
        check(`${tag}: caixinha "Tenho 16 anos ou mais e li a Política de Privacidade e os Termos", links para as páginas atuais`, !!cx && cx.t === 'Tenho 16 anos ou mais e li a Política de Privacidade e os Termos' && JSON.stringify(cx.links) === JSON.stringify([['Política de Privacidade', 'privacidade.html', '_blank'], ['Termos', 'termos.html', '_blank']]), JSON.stringify(cx));
        await pg.locator('form button[type=submit]').click(); await sleep(1500);
        const e1 = await pg.evaluate(() => { return [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '); });
        const dentro = await pg.evaluate(() => !!document.querySelector('#crtrIn') && !document.querySelector('nav.nav'));
        check(`${tag}: sem marcar não cadastra e mostra aviso simples`, dentro && /16 anos ou mais/.test(e1), e1);
        if (CAP && W === 390) { await pg.locator('form [name=terms]').scrollIntoViewIfNeeded(); await sleep(300); await pg.screenshot({ path: path.join(DIR, `1-cadastro-sem-marcar-${tema}.png`) }); }
        await pg.check('form [name=terms]'); await pg.locator('form button[type=submit]').click();
        const entrou = await pg.waitForFunction(() => !!document.querySelector('nav.nav'), null, { timeout: 15000 }).then(() => true, () => false);
        check(`${tag}: marcando, cadastra`, entrou, entrou ? '' : await pg.evaluate(() => ([...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' ')) + ' | ' + document.body.innerText.slice(0, 120)));
      } catch (e) { check(`${tag}: cadastro`, false, e.message.split('\n')[0]); }
      check(`${tag}: cadastro sem erro na página`, !err.length, err.join(' | ')); await c.close();
    }
    /* trocar senha pelo app */
    {
      const P = await nova({ idade: true }); const O = await entra(P.b.email, 'senha12345');
      const { c, pg, err } = await ctx(await P.c.cookies());
      try {
        await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('nav.nav'), null, { timeout: 25000 }); await sleep(1000);
        await pg.locator('nav.nav [data-t="perfil"]').tap(); await sleep(1200);
        if (await pg.locator('.phero .pmenu').count()) { await pg.locator('.phero .pmenu').tap(); await sleep(800); } /* celular: Configurações no ☰ */
        const row = pg.locator('[data-action="senha-open"]');
        check(`${tag}: Perfil › ☰ Configurações tem "Trocar senha"`, (await row.count()) === 1);
        await row.scrollIntoViewIfNeeded(); await row.tap(); await sleep(900);
        const campos = await pg.evaluate(() => [...document.querySelectorAll('form[data-form="senha"] input')].map((i) => [i.name, i.type]));
        check(`${tag}: janela com senha atual, nova e confirmação`, JSON.stringify(campos) === JSON.stringify([['atual', 'password'], ['nova', 'password'], ['nova2', 'password']]), JSON.stringify(campos));
        const envia = async (a, b, c2) => { await pg.fill('[name=atual]', a); await pg.fill('[name=nova]', b); await pg.fill('[name=nova2]', c2); await pg.locator('form[data-form="senha"] button[type=submit]').tap(); await sleep(1300); return pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' ')); };
        let e = await envia('senha12345', 'novasenha99', 'outrasenha99');
        check(`${tag}: confirmação diferente: aviso simples`, /não são iguais/.test(e), e);
        limpa(); e = await envia('errada123', 'novasenha99', 'novasenha99');
        check(`${tag}: senha atual errada: aviso simples`, /senha atual está errada/.test(e), e);
        if (CAP && W === 390) await pg.screenshot({ path: path.join(DIR, `3-trocar-senha-erro-${tema}.png`) });
        limpa(); await envia('senha12345', 'novasenha99', 'novasenha99');
        const fim = await pg.evaluate(() => ({ fechou: !document.querySelector('form[data-form="senha"]'), toast: (document.getElementById('toast') || {}).textContent || '' }));
        check(`${tag}: senha certa: troca, fecha a janela e avisa`, fim.fechou && /Senha trocada/.test(fim.toast), JSON.stringify(fim));
        check(`${tag}: este aparelho continua entrado; o outro saiu`, (await logado(pg)) && !(await logado(O.pg)));
      } catch (e) { check(`${tag}: trocar senha`, false, e.message.split('\n')[0]); }
      check(`${tag}: trocar senha sem erro na página`, !err.length, err.join(' | ')); await c.close(); await P.c.close(); await O.c.close();
    }
  }
  /* computador igual: Configurações sem o item novo */
  {
    const P = await nova({ idade: true });
    const c = await br.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }); await c.addCookies(await P.c.cookies());
    const pg = await c.newPage(); await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('nav.nav'), null, { timeout: 25000 }); await sleep(800);
    await pg.evaluate(() => { const b = [...document.querySelectorAll('[data-t="perfil"]')].find((x) => x.getClientRects().length); b && b.click(); }); await sleep(1200);
    check('computador 1280: Configurações sem "Trocar senha" (computador igual)', await pg.evaluate(() => !!document.querySelector('[data-action="ask-delete"]') && !document.querySelector('[data-action="senha-open"]')));
    await c.close(); await P.c.close();
  }

  /* ===== 2) cópia salva primeiro + troca de versão ===== */
  {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'allow' }); const pg = await c.newPage();
    const pronto = (t = 30000) => pg.waitForSelector('[data-action="go-signup"]', { timeout: t });
    await pg.goto(B + '/'); await pronto(); await pg.evaluate(async () => { await navigator.serviceWorker.ready; });
    await pg.reload(); await pronto();
    check('o service worker cuida da página', await pg.evaluate(() => !!navigator.serviceWorker.controller));
    let lento = true;
    const RX = /\/(app\.js|styles\.css|store\.js|data\.js|index\.html)?(\?.*)?$/;
    await c.route(RX, async (route) => { if (!lento || route.request().url().includes('/api/')) return route.continue(); await sleep(6000); return route.continue().catch(() => {}); });
    const t0 = Date.now(); let abriu = true;
    await pg.goto(B + '/', { timeout: 60000 }).catch(() => { abriu = false; }); await pronto(30000).catch(() => { abriu = false; });
    const ms = Date.now() - t0;
    check('rede lenta (6 s): o app abre na hora pela cópia salva (menos de 1,5 s)', abriu && ms < 1500, `${(ms / 1000).toFixed(1)} s`);
    lento = false; await c.unroute(RX); await sleep(7000);
    /* troca de versão: sw.js novo => faixa "Nova versão do UniRad pronta" => Atualizar => versão nova */
    const vAtual = (SW0.match(/unirad-v(\d+)/) || [])[1], vNova = String(Number(vAtual) + 1000);
    fs.writeFileSync(SWF, SW0.replace(`'unirad-v${vAtual}'`, `'unirad-v${vNova}'`));
    try {
      const P = await nova({ idade: true }); await c.addCookies(await P.c.cookies()); await P.c.close();
      await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('nav.nav'), null, { timeout: 30000 });
      await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
      const faixa = await pg.waitForFunction(() => { const b = document.getElementById('verbar'); return b && !b.hidden && /Nova versão do UniRad pronta/.test(b.textContent); }, null, { timeout: 30000 }).then(() => true, () => false);
      check('versão nova: aparece "Nova versão do UniRad pronta"', faixa);
      if (CAP) await pg.screenshot({ path: path.join(DIR, '2-nova-versao-pronta-claro.png') });
      await pg.click('#verbar [data-action="ver-atualizar"]').catch(() => {});
      await pg.waitForEvent('load', { timeout: 15000 }).catch(() => {}); await pg.waitForFunction(() => document.querySelector('nav.nav'), null, { timeout: 30000 }).catch(() => {}); await sleep(1500);
      const v = await pg.evaluate(() => new Promise((ok) => { const w = navigator.serviceWorker.controller; if (!w) return ok(''); const ch = new MessageChannel(); ch.port1.onmessage = (e) => ok(e.data && e.data.versao); w.postMessage({ tipo: 'versao' }, [ch.port2]); setTimeout(() => ok('sem resposta'), 3000); }));
      const ks = await pg.evaluate(() => caches.keys());
      check('"Atualizar": a versão nova assume e a antiga sai (nada fica preso)', v === `unirad-v${vNova}` && ks.length === 1 && ks[0] === `unirad-v${vNova}`, `${v} ${JSON.stringify(ks)}`);
    } finally { restaura(); }
    await c.close();
  }
  if (CAP) { fs.mkdirSync(FIM, { recursive: true }); for (const f of fs.readdirSync(DIR)) fs.copyFileSync(path.join(DIR, f), path.join(FIM, f)); }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); restaura(); process.exit(1); });
