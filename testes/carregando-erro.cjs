/* Carregando, erro e "Tentar de novo" iguais em todas as telas (v397): sem internet, resposta que demora e erro do servidor.
   No código antigo falha; no novo passa. Só nomes inventados. Uso: node testes/carregando-erro.cjs (servidor local ligado)
   CAPTURA=pasta salva as telas; SO=390-claro roda só um tamanho/tema; PARTE=net, srv, lento ou resto, só uma parte */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '', SO = process.env.SO || '', PARTE = process.env.PARTE || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 1200) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), st = Date.now(), SL = `${st}p${process.pid}`;
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results;
const TIT = { net: 'Sem internet', lento: 'Demorou demais', srv: 'Algo deu errado do nosso lado' };

(async () => {
  const br = await chromium.launch(); let k = 0; if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const conta = async (nome) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `ce${st}x${k++}y${process.pid}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (r.status() === 201) break; await sleep(1500); }
    if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return d; };
    return { id: u.id, ck, q };
  };
  sql('DELETE FROM pw_log');
  const eu = await conta('Pessoa Teste'), outra = await conta('Colega Inventada');
  sql(`UPDATE users SET verified = 1, presenca_perguntada = 1 WHERE id IN ('${eu.id}', '${outra.id}'); UPDATE users SET is_admin = 1 WHERE id = '${eu.id}'; INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, link, estado, created_at, updated_at) VALUES ('${crypto.randomUUID()}', 'curso-exemplo-${SL}', '${outra.id}', 'Curso de Exemplo', 'Texto de exemplo do curso', 'online', 'https://exemplo.com/curso', 'aprovado', ${st}, ${st})`);
  const conv = await eu.q('POST', '/api/chats', { userId: outra.id }); const cid = conv.id || (conv.chat || {}).id;
  await outra.q('POST', '/api/posts', { cat: 'geral', scope: 'brasil', text: 'Publicação de exemplo para o teste' });

  const abre = async ([W, H, tema], extra = {}) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block', ...extra }); if (!extra.semConta) await c.addCookies([eu.ck]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_relatou: '1', unirad_ofc_sg: '1' })) localStorage.setItem(a, v); }, tema);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(String(e)));
    if (extra.semIr) return p;
    await p.goto(B + '/'); await p.waitForSelector('main.feed', { timeout: 20000 }); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(1500); await fecha(p); return p;
  };
  const acao = (p, a, d = {}) => p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, [a, d]);
  const aba = (p, t) => p.locator(`nav [data-t="${t}"]:visible`).first().tap();
  const ver = (p) => p.evaluate(() => {
    const R = document.querySelector('.chatfs') || document.querySelector('.overlay') || document.querySelector('main') || document.body, nr = R.querySelector('.nrmsg .naocar'), l = nr ? [nr] : [...R.querySelectorAll('.naocar')], e = l[0], b = e && e.querySelector('button');
    const c = e && getComputedStyle(e.querySelector('b')), r = e && e.getBoundingClientRect();
    return { n: l.length, tit: e ? e.querySelector('b').textContent : '', txt: e ? e.innerText.replace(/\s+/g, ' ') : '', b: b ? b.textContent.trim() : '', off: b ? b.disabled : null, gira: !!(b && b.querySelector('.bspin')), alt: b ? Math.round(b.getBoundingClientRect().height) : 0, icone: !!(e && e.querySelector('svg')),
      carrega: !!R.querySelector('.skel, .skhero, .cheskl, .cheskm, .nrsk, .plskel, .dese'), vaza: r ? Math.max(0, Math.round(r.right - innerWidth), document.documentElement.scrollWidth - innerWidth) : 0, tela: R.innerText.replace(/\s+/g, ' ').slice(0, 200), abas: [...R.querySelectorAll('.cstb button')].map((x) => x.textContent) };
  });
  const foto = async (p, n, T, ms = 300) => { if (CAP) { await sleep(ms); await p.screenshot({ path: path.join(CAP, `${n}-${T[0]}-${T[2]}.png`) }); } };
  const fecha = async (p) => { for (let i = 0; i < 5 && await p.$('.overlay, .chatfs'); i++) { await p.goBack(); await sleep(400); } };
  /* tela, como abrir, pedido que ela faz */
  const TELAS = [
    ['Direitos, Na sua região', (p) => aba(p, 'direitos'), /regioes\.json/, 1],
    ['Censo Votações', (p) => acao(p, 'cs-abrir', { v: 'vot' }), /\/api\/censo$/], ['Censo Mapa', (p) => acao(p, 'cs-abrir', { v: 'mapa' }), /\/api\/censo$|\/mapa\.js/], ['Censo Propostas', (p) => acao(p, 'cs-abrir', { v: 'prop' }), /\/api\/censo/], ['Censo Conselho', (p) => acao(p, 'cs-abrir', { v: 'con' }), /\/api\/censo/],
    ['Conversas', (p) => acao(p, 'open-inbox'), /\/api\/chats(\?|$)/], ['Loja', (p) => acao(p, 'lj-abrir'), /\/api\/loja/], ['Atrasos', (p) => aba(p, 'atrasos'), /\/api\/stats/, 1], ['Concursos', async (p) => { await acao(p, 'cat', { c: 'concursos' }); }, /\/api\/posts\?/, 1],
    ['Cursos', (p) => acao(p, 'cu-vitrine'), /\/api\/cursos/], ['Curso', (p) => acao(p, 'cu-abrir', { s: 'curso-exemplo-' + SL }), /\/api\/cursos?\//], ['Loja de quem vende', (p) => acao(p, 'cu-loja', { id: outra.id }), /\/api\/cursos?\//], ['Meus cursos', (p) => acao(p, 'cu-meus'), /\/api\/cursos/], ['Painel do anunciante', (p) => acao(p, 'pt-painel'), /\/api\/anuncios/],
    ['Painel do fundador', (p) => acao(p, 'open-admin'), /\/api\/admin\//], ['Painel, Cursos', async (p) => { await acao(p, 'open-admin'); await sleep(150); await acao(p, 'adm-tab', { v: 'cur' }); }, /\/api\/(admin|cursos|anuncios)/], ['Painel, Censo', async (p) => { await acao(p, 'open-admin'); await sleep(150); await acao(p, 'adm-tab', { v: 'censo' }); }, /\/api\/admin\//],
    ['Perfil de um colega', (p) => acao(p, 'view-user', { id: outra.id }), /\/api\/users\//], ['Notificações', (p) => acao(p, 'open-notifs'), /\/api\/notifications(\?|$)/], ['Plano Básico', (p) => acao(p, 'pg-basico'), /\/api\/selo/], ['Currículo', (p) => acao(p, 'cv-meu'), /\/api\/cv/], ['Posts salvos', (p) => acao(p, 'open-saved'), /\/api\/saved$/], ['Comunidades', (p) => acao(p, 'open-comms'), /\/api\/communities(\?|$)/],
    ['Uma conversa', (p) => acao(p, 'chat-open', { id: cid, uid: outra.id }), /\/api\/chats\/[0-9a-f-]+/],
  ];
  const certo = (j, t) => j.n === 1 && j.tit === t && j.b === 'Tentar de novo' && !j.off && j.icone && j.alt >= 44 && !j.vaza && !j.carrega;

  const modo = async (T, m, telas) => {
    const n = `${T[0]} ${T[2]}, ${TIT[m]}: `, p = await abre(T), c = p.context(), prende = [];
    if (m === 'lento') await p.clock.install();
    const anda = async (ms) => { if (m === 'lento') await p.clock.runFor(ms); };
    for (const [nome, abreT, re, main] of telas) {
      const trava = (rt) => (rt.request().method() !== 'GET' ? rt.continue() : m === 'srv' ? rt.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Algo deu errado. Tente de novo."}' }) : void prende.push(rt));
      try {
        if (main) { await aba(p, 'inicio'); await sleep(200); await anda(1000); }
        if (m === 'net') await c.setOffline(true); else await p.route(re, trava);
        await abreT(p); await sleep(m === 'net' ? 60 : 120);
        let j = await ver(p); if (m === 'lento') { await anda(900); await sleep(250); j = await ver(p); check(n + nome + ': ao abrir mostra carregando, nunca tela vazia', j.carrega && !j.n, j); if (nome === 'Censo Votações') { check(n + 'Censo carregando: as quatro abas já aparecem', j.abas.length === 4, j.abas); await foto(p, '1-carregando-censo', T); } await anda(21500); await sleep(200); await anda(300); }
        await p.waitForFunction(() => document.querySelector('.naocar'), null, { timeout: 4000, polling: 60 }).catch(() => {}); await anda(1500); await sleep(150); j = await ver(p);
        check(`${n}${nome}: o erro diz a causa, com "Tentar de novo"`, certo(j, TIT[m]), j);
        if (/^Censo/.test(nome)) check(`${n}${nome}: com erro, as quatro abas continuam`, j.abas.length === 4, j.abas);
        if (['Censo Votações', 'Conversas', 'Loja'].includes(nome)) await foto(p, `2-erro-${m}-${nome.split(' ')[0].toLowerCase()}`, T);
        if (j.b) {
          await p.locator(/^Direitos/.test(nome) ? '.nrmsg .naocar button' : '.naocar button').last().click({ noWaitAfter: true }); await sleep(40); let b = await ver(p);
          check(`${n}${nome}: ao tocar, "Carregando…" na hora e o botão desativado`, b.b === 'Carregando…' && b.off && b.gira, b); if (nome === 'Censo Votações') await foto(p, `3-tentando-${m}`, T, 0);
          for (let i = 0; i < 2; i++) { await anda(m === 'lento' ? 12000 : 0); await sleep(m === 'lento' ? 150 : 500); } await anda(1500); await sleep(150); j = await ver(p);
          check(`${n}${nome}: falhou de novo: o erro volta, pronto para tocar`, certo(j, TIT[m]), j);
          if (m === 'net') { await c.setOffline(false); await p.waitForFunction(() => !document.querySelector('.naocar'), null, { timeout: 7000 }).catch(() => {}); } /* ninguém toca: volta sozinho */
          else { await p.unroute(re, trava); await p.locator(/^Direitos/.test(nome) ? '.nrmsg .naocar button' : '.naocar button').last().click({ noWaitAfter: true }); for (let i = 0; i < 12 && (await ver(p)).n; i++) { await anda(400); await sleep(200); } }
          for (let i = 0; i < 20 && (await ver(p)).carrega; i++) { await anda(300); await sleep(150); }
          j = await ver(p); check(`${n}${nome}: ${m === 'net' ? 'a internet voltou e a tela abriu sozinha' : 'tentar de novo abre a tela'}`, !j.n && !j.carrega && j.tela.length > 15, j);
        }
      } catch (e) { check(`${n}${nome}: sem erro no teste`, false, String(e)); }
      await c.setOffline(false); await p.unroute(re, trava).catch(() => {}); prende.splice(0).forEach((x) => x.abort().catch(() => {})); await fecha(p); await anda(800);
    }
    check(n + 'nenhum erro no app', !p.erros.length, p.erros); await c.close();
  };

  /* volta sozinho UMA vez: se continua falhando, não fica repetindo */
  const umaVez = async (T) => {
    const p = await abre(T), re = /\/api\/saved$/; let q = 0; await p.route(re, (rt) => { q++; return rt.abort(); });
    await acao(p, 'open-saved'); await p.waitForSelector('.naocar').catch(() => {}); const a = q; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(2500);
    const j = await ver(p); check('a internet voltou, mas falhou de novo: tentou uma vez só e o erro ficou', q === a + 1 && certo(j, TIT.net), [a, q, j]);
    /* já havia conteúdo: ele fica, com a faixa que diz a causa */
    await p.unroute(re); await p.locator('.naocar button').last().click(); await p.waitForFunction(() => !document.querySelector('.naocar')); await fecha(p);
    for (const [r, tit] of [[(rt) => rt.abort(), TIT.net], [(rt) => rt.fulfill({ status: 500, json: { error: 'x' } }), TIT.srv]]) { await p.route(re, r); await acao(p, 'open-saved'); await p.waitForSelector('.overlay .semnet').catch(() => {}); const f = await p.evaluate(() => (document.querySelector('.overlay .semnet') || {}).textContent || ''); check(`já havia conteúdo: a faixa diz "${tit}"`, f === tit + '. Mostrando o que já estava salvo.', f); await fecha(p); await p.unroute(re); }
    await p.route(re, (rt) => rt.abort());
    /* "este curso não existe" não é falha de internet: diz o motivo, sem botão */
    await fecha(p); await p.unroute(re); await acao(p, 'cu-abrir', { s: 'nao-existe' }); await sleep(1200); const x = await ver(p); check('o que não existe diz o motivo, sem "Tentar de novo"', x.n === 1 && !x.b && !Object.values(TIT).includes(x.tit), x);
    await p.context().close();
    /* fim da lista do Início */
    const f = await abre(T); await f.evaluate(() => 0); await f.route(/\/api\/posts\?/, (rt) => (/before=/.test(rt.request().url()) ? rt.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : rt.continue())); await f.context().close();
    /* reduzir movimento */
    const r = await abre(T, { reducedMotion: 'reduce' }); await r.route(re, () => {}); await acao(r, 'open-saved'); await sleep(500); const an = await r.evaluate(() => { const e = document.querySelector('.overlay .sk i'); return e && getComputedStyle(e).animationName; });
    check('"reduzir movimento": o carregando fica parado', an === 'none', an); await r.context().close();
    /* abertura do app */
    for (const [m, fz] of [['net', (rt) => rt.abort()], ['srv', (rt) => rt.fulfill({ status: 500, body: 'x' })]]) {
      const s = await abre(T, { semIr: true }); await s.route(/\/api\/(health|me)$/, fz); await s.goto(B + '/'); await s.waitForSelector('[data-action="boot-retry"]').catch(() => {}); const t = await s.evaluate(() => document.body.innerText); check(`abertura do app, ${TIT[m]}: diz a causa`, t.includes(TIT[m]), t.slice(0, 200)); await foto(s, `4-abertura-${m}`, T, 2500);
      if (m === 'net') { await s.unroute(/\/api\/(health|me)$/); await s.evaluate(() => window.dispatchEvent(new Event('online'))); check('abertura: a internet voltou e o app abre sozinho', await s.waitForSelector('main.feed', { timeout: 9000 }).then(() => true, () => false)); }
      await s.context().close();
    }
    /* páginas públicas, sem conta */
    const u = await abre(T, { semConta: true, semIr: true }); let cai = true; await u.route(/\/api\/pub\/curso\//, (rt) => (cai ? rt.abort() : rt.continue())); await u.goto(`${B}/curso/curso-exemplo-${SL}`); await u.waitForSelector('.pubcard .naocar').catch(() => {}); const y = await ver(u); cai = false; await u.evaluate(() => window.dispatchEvent(new Event('online')));
    check('página do curso sem conta: diz a causa e volta sozinha', y.tit === TIT.net && await u.waitForSelector('.cupub', { timeout: 6000 }).then(() => true, () => false), y); await u.context().close();
  };
  /* regra da casa: nada de on…= escrito no HTML do componente */
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), i0 = src.indexOf('const naoCarregou'); check('o componente não usa on…= no HTML', !/\son[a-z]+=/.test(src.slice(i0, src.indexOf('\n', i0))));

  const T0 = [[390, 844, 'claro'], [390, 844, 'escuro'], [360, 780, 'claro'], [360, 780, 'escuro']], curtas = TELAS.filter(([n]) => ['Censo Votações', 'Censo Conselho', 'Conversas', 'Loja', 'Atrasos', 'Direitos, Na sua região', 'Uma conversa'].includes(n));
  const fila = []; T0.forEach((T, i) => { if (SO && SO !== `${T[0]}-${T[2]}`) return; for (const m of ['net', 'srv', 'lento']) if (!PARTE || PARTE === m) fila.push(() => modo(T, m, i === 0 ? TELAS : curtas)); if (!i && (!PARTE || PARTE === 'resto')) fila.push(() => umaVez(T)); });
  await Promise.all([0, 1, 2].map(async () => { let x; while ((x = fila.shift())) await x().catch((e) => check('sem erro no teste', false, String(e))); }));
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
