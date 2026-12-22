/* PR do domínio: endereço antigo (workers.dev) → unirad.app.br. Roda igual antes e depois da correção.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/dominio.cjs
   O "endereço antigo", a "prévia de versão" e o "domínio novo" são simulados mandando outro nome de site ao servidor local. */
const http = require('http');
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const PORT = 8787, NEW = 'https://unirad.app.br';
const OLD = 'unirad.conta-teste.workers.dev', PREV = 'a1b2c3d4-unirad.conta-teste.workers.dev', NEWH = 'unirad.app.br';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
/* cadastro de teste: o CRTR é sorteado; se por acaso já existir no banco local (409), sorteia de novo. Qualquer outro erro para o teste com aviso claro. */
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || r.body || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
const req = (host, path, { method = 'GET', headers = {}, body } = {}) => new Promise((res, rej) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, path, method, headers: { host, ...headers } }, (s) => { let d = ''; s.on('data', (c) => (d += c)); s.on('end', () => res({ s: s.statusCode, h: s.headers, body: d })); });
  r.on('error', rej); if (body) r.write(body); r.end();
});
const NAV = { 'sec-fetch-mode': 'navigate', accept: 'text/html' };
(async () => {
  const stamp = Date.now();
  console.log('--- 1) endereço antigo: páginas redirecionam para o mesmo caminho no domínio novo');
  let r = await req(OLD, '/?post=123', { headers: NAV });
  check('abrir o endereço antigo leva ao domínio novo (permanente), com o mesmo caminho', r.s === 301 && r.h.location === NEW + '/?post=123', `${r.s} ${r.h.location || ''}`);
  r = await req(OLD, '/index.html', { headers: NAV }); check('/index.html também', r.s === 301 && r.h.location === NEW + '/index.html', `${r.s} ${r.h.location || ''}`);
  r = await req(OLD, '/p/00000000-0000-0000-0000-000000000000', { headers: NAV }); check('link de perfil antigo (/p/...) também', r.s === 301 && r.h.location === NEW + '/p/00000000-0000-0000-0000-000000000000', `${r.s}`);
  r = await req(OLD, '/', { headers: { accept: 'text/html' } }); check('navegador antigo sem "sec-fetch-mode" também', r.s === 301, r.s);
  console.log('--- 1) endereço antigo: o app instalado antigo não quebra');
  r = await req(OLD, '/api/health'); check('API no endereço antigo continua respondendo', r.s === 200, r.s);
  const email = `velho${stamp}@ex.com`;
  r = await su(() => req(OLD, '/api/signup', { method: 'POST', headers: { origin: 'https://' + OLD, 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name: 'Otavio Endereco Velho', email, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }) }));
  check('cadastro/login pela API no endereço antigo funciona', r.s === 201 && /unirad_session=/.test(String(r.h['set-cookie'])), r.s);
  const ck = String(r.h['set-cookie']).split(';')[0];
  r = await req(OLD, '/api/me', { headers: { cookie: ck } }); check('sessão no endereço antigo continua valendo', r.s === 200 && r.body.includes('Otavio'), r.s);
  for (const f of ['/app.js', '/sw.js', '/manifest.webmanifest', '/styles.css']) { r = await req(OLD, f); check(`arquivo do app ${f} não é redirecionado`, r.s === 200, r.s); }
  r = await req(OLD, '/', { headers: { accept: '*/*', 'sec-fetch-mode': 'same-origin' } }); check('service worker antigo ainda baixa "/" para o cache (não é página)', r.s === 200, r.s);
  console.log('--- regras: não redireciona no domínio novo, no localhost nem em prévia de versão');
  r = await req(NEWH, '/?post=1', { headers: NAV }); check('domínio novo abre normal', r.s === 200 && r.body.includes('<html'), r.s);
  r = await req('127.0.0.1:' + PORT, '/', { headers: NAV }); check('localhost abre normal', r.s === 200, r.s);
  r = await req(PREV, '/', { headers: NAV }); check('prévia de versão (xxxx-unirad...workers.dev) abre normal', r.s === 200, r.s);
  console.log('--- 2) APP_URL: prévia de perfil e link de senha com o domínio novo');
  const uid = JSON.parse((await req(NEWH, '/api/me', { headers: { cookie: ck } })).body).user.id;
  r = await req(PREV, '/p/' + uid, { headers: { accept: 'text/html' } });
  const ogu = (r.body.match(/property="og:url" content="([^"]+)"/) || [])[1] || '', ogi = (r.body.match(/property="og:image" content="([^"]+)"/) || [])[1] || '';
  check('prévia do perfil (WhatsApp) aponta para unirad.app.br', ogu === `${NEW}/p/${uid}` && ogi.startsWith(NEW + '/'), `${ogu} | ${ogi}`);
  r = await req('127.0.0.1:' + PORT, '/p/' + uid, { headers: { accept: 'text/html' } });
  check('no localhost a prévia usa o endereço local (para testar)', ((r.body.match(/property="og:url" content="([^"]+)"/) || [])[1] || '').startsWith('http://127.0.0.1'));
  /* link de senha gerado pelo painel: precisa de um administrador (feito só no banco LOCAL) */
  execSync(`npx wrangler d1 execute unirad-db --local --command "UPDATE users SET is_admin = 1 WHERE email = '${email}'"`, { cwd: __dirname + '/..', stdio: 'ignore' });
  const tgt = JSON.parse((await su(() => req(NEWH, '/api/signup', { method: 'POST', headers: { origin: 'https://' + NEWH, 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name: 'Alvo Senha Teste', email: `alvo${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }) }))).body).user.id;
  r = await req(OLD, `/api/admin/users/${tgt}/reset-link`, { method: 'POST', headers: { origin: 'https://' + OLD, cookie: ck, 'content-type': 'application/json' }, body: '{}' });
  const link = (JSON.parse(r.body || '{}').link) || '';
  check('link de troca de senha pedido no endereço antigo usa unirad.app.br', link.startsWith(NEW + '/?reset='), `${r.s} ${link.slice(0, 40)}`);
  execSync(`npx wrangler d1 execute unirad-db --local --command "UPDATE users SET is_admin = 0 WHERE email = '${email}'"`, { cwd: __dirname + '/..', stdio: 'ignore' });

  console.log('--- 3) links de compartilhamento no app (fora do localhost)');
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true });
  /* o navegador acha que está em https://<prévia>; por baixo, tudo vai para o servidor local */
  await ctx.route(`https://${PREV}/**`, async (route) => {
    const u = new URL(route.request().url()); const h = { ...route.request().headers(), host: PREV };
    const res = await route.fetch({ url: `http://127.0.0.1:${PORT}${u.pathname}${u.search}`, headers: h, maxRedirects: 0 });
    await route.fulfill({ response: res });
  });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
  await pg.goto(`https://${PREV}/api/health`);
  const api = (m, u, b) => pg.evaluate(async ({ m, u, b }) => { const x = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await x.json(); } catch {} return { s: x.status, d }; }, { m, u, b });
  const su1 = await su(() => api('POST', '/api/signup', { idade: true, name: 'Lia Links Teste', email: `lia${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }));
  const pid = (await api('POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `post para compartilhar ${stamp}` })).d.id;
  await pg.goto(`https://${PREV}/`); await pg.waitForSelector('main.feed', { timeout: 20000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
  check('login e app funcionando nesse endereço', su1.s === 201 && !!(await pg.$('main.feed')));
  await pg.waitForSelector(`[data-action="share-post"][data-id="${pid}"]`, { timeout: 10000 }).catch(() => {});
  await pg.evaluate((id) => document.querySelector(`[data-action="share-post"][data-id="${id}"]`).click(), pid); await pg.waitForTimeout(500);
  const cl = await pg.$eval('.overlay [data-action="copy-link"]', (e) => e.dataset.url).catch(() => '');
  const wa = await pg.$eval('.overlay a.shrow[href^="https://wa.me"]', (e) => decodeURIComponent(e.href)).catch(() => '');
  check('compartilhar post: "copiar link" usa unirad.app.br', cl === `${NEW}/s/${pid}`, cl);
  check('compartilhar post: WhatsApp usa unirad.app.br', wa.includes(`${NEW}/s/${pid}`) && !wa.includes(PREV), wa.slice(-60));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  check('código do app: nenhum link montado com o endereço aberto', (require('fs').readFileSync(__dirname + '/../app.js', 'utf8').match(/location\.origin/g) || []).length <= 1);
  check('sem erros de script', errs.length === 0, errs.join(' | '));
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
})().catch((e) => { console.error(e); process.exit(1); });
