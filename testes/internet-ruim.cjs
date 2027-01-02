/* Internet ruim (dez/2026): "Não carregou" + "Tentar de novo" em toda lista, limite de 20 segundos, nada de "vazio" falso nem
   números zerados, e a faixa "Sem internet. Mostrando o que já estava salvo.". No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/internet-ruim.cjs (servidor local, migrações no banco local; CAPTURA=pasta salva as telas;
   PARTE=demora, 0, 1, 2 ou 3 roda só o limite de espera ou só uma das telas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 300) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), st = Date.now();
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results;
const VAZIO = /Nada por aqui|seja o primeiro|Nenhum evento|Nenhuma comunidade|Nenhum aviso|Você não bloqueou|Nenhum post agendado|Nada salvo|Ninguém deu|Ninguém por|Nenhum relato|Ainda não há/i;

(async () => {
  const br = await chromium.launch(); let k = 0; if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const conta = async (nome) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `ir${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (r.status() === 201) break; }
    if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };
    return { id: u.id, ck, q };
  };
  sql('DELETE FROM pw_log');
  const eu = await conta('Pessoa Teste'), outra = await conta('Colega Inventada');
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${eu.id}', '${outra.id}')`);
  const lugar = (await eu.q('POST', '/api/places', { name: 'Local de Exemplo', kind: 'clinica', employer: 'company' })).d, emp = (await eu.q('POST', '/api/companies', { name: 'Empresa de Exemplo' })).d;
  const com = (await eu.q('POST', '/api/communities', { name: 'Comunidade de Exemplo ' + st % 10000, description: 'Teste' })).d;
  const post = (await outra.q('POST', '/api/posts', { cat: 'geral', scope: 'brasil', text: 'Publicação de exemplo para o teste' })).d;
  await eu.q('POST', `/api/posts/${post.id}/save`); await eu.q('POST', `/api/users/${outra.id}/follow`);
  await outra.q('POST', '/api/demands', { council: 'conter', text: 'Cobrança de exemplo para o teste' });
  if (!lugar.id || !emp.id || !com.id || !post.id) throw new Error('preparo: ' + JSON.stringify([lugar, emp, com, post]));

  const abre = async ([W, H, tema]) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies([eu.ck]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_relatou: '1', unirad_ofc_sg: '1', unirad_feliz_visto: '2027' })) localStorage.setItem(a, v); }, tema);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(String(e)));
    await p.goto(B + '/'); await p.waitForSelector('main.feed'); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(700); return p;
  };
  /* aperta um botão que existe no app em algum lugar (o caminho até ele não é o assunto deste teste) */
  const acao = (p, a, d = {}) => p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, [a, d]);
  const bloco = (p, sel = '.overlay') => p.evaluate((s) => { const e = document.querySelector(s + ' .naocar'), b = e && e.querySelector('button'), c = b && getComputedStyle(b); return { tem: !!e, t: e ? e.innerText.replace(/\s+/g, ' ') : '', b: b ? b.textContent.trim() : '', cor: c && c.backgroundColor, alt: b && b.getBoundingClientRect().height, skel: !!document.querySelector(s + ' .skel'), larg: document.documentElement.scrollWidth - innerWidth, tela: (document.querySelector(s) || {}).innerText || '' }; }, sel);
  const foto = async (p, n, [W, , tm]) => { if (CAP) { await sleep(350); await p.screenshot({ path: path.join(CAP, `${n}-${W}-${tm}.png`) }); } };
  const fecha = async (p) => { for (let i = 0; i < 4 && await p.$('.overlay'); i++) { await p.goBack(); await sleep(450); } };
  const bom = (j, tit = 'Sem internet', tx = 'Confira sua conexão') => j.tem && new RegExp(tit + '.*' + tx).test(j.t) && j.b === 'Tentar de novo' && j.cor === 'rgb(10, 108, 255)' && !j.skel && j.larg <= 0;

  const LISTAS = [
    ['Avisos', 'open-notifs', {}, /\/api\/notifications(\?|$)/], ['Local', 'open-place', { id: lugar.id }, /\/api\/places\/[^/]+$/], ['Empresa', 'open-company', { id: emp.id }, /\/api\/companies\/[^/]+$/],
    ['Posts salvos', 'open-saved', {}, /\/api\/saved$/], ['Seguidores', 'open-followers', {}, /\/api\/follow-requests/], ['Seguindo', 'open-following', {}, /\/api\/follow-requests/], ['Seguindo de um perfil', 'u-list', { id: outra.id, t: 'following' }, /\/api\/users\/[^/]+\/(following|followers)/],
    ['Cobranças', 'open-demands', {}, /\/api\/demands$/], ['Pessoas', 'open-people', {}, /\/api\/people/], ['Comunidades', 'open-comms', {}, /\/api\/communities(\?|$)/], ['Comunidade', 'comm-open', { id: com.id }, /\/api\/communities\/[^/]+$/],
    ['Agenda', 'open-agenda', {}, /\/api\/events/], ['Bloqueados', 'open-blocked', {}, /\/api\/blocks$/], ['Agendados', 'open-agd', {}, /\/api\/agendados$/], ['Quem deu raio', 'likers', { id: post.id }, /\/api\/posts\/[^/]+\/(likers|likes|raios)/], ['Perfil de outra pessoa', 'view-user', { id: outra.id }, /\/api\/users\/[^/]+(\/posts.*)?$/]];
  const CAPT = new Set(['Avisos', 'Posts salvos', 'Agenda', 'Cobranças']);

  const roda = async (T) => {
    const n = `${T[0]} ${T[2]}: `; let p = await abre(T);
    for (const [nome, a, d, re] of LISTAS) {
      try {
        let n1 = 0; const cai = (rt) => (rt.request().method() === 'GET' ? (n1++, rt.abort()) : rt.continue()); await p.route(re, cai);
        await acao(p, a, d); await p.waitForSelector('.overlay .naocar', { timeout: 5000 }).catch(() => {}); let j = await bloco(p);
        check(`${n}${nome}: caiu a internet: "Sem internet" com "Tentar de novo"`, bom(j) && n1 > 0, { ...j, n1 }); check(`${n}${nome}: não mostra "vazio"`, !VAZIO.test(j.tela), j.tela);
        if (CAPT.has(nome)) await foto(p, `nao-carregou-${nome.toLowerCase().replace(/ /g, '-').normalize('NFD').replace(/[̀-ͯ]/g, '')}`, T);
        if (j.tem) {
          /* ainda sem internet: "Carregando…" e o bloco volta */
          await p.tap('.overlay .naocar button'); await sleep(120); const c = await bloco(p); await p.waitForFunction(() => { const b = document.querySelector('.overlay .naocar button'); return b && b.textContent.trim() === 'Tentar de novo'; }, null, { timeout: 4000 }).catch(() => {}); j = await bloco(p);
          check(`${n}${nome}: tentar de novo mostra "Carregando…" e, sem internet, o bloco volta`, c.b === 'Carregando…' && bom(j), [c.b, j]);
          await p.unroute(re, cai); await p.tap('.overlay .naocar button'); await p.waitForFunction(() => !document.querySelector('.overlay .naocar') && !document.querySelector('.overlay .skel, .overlay .skhero'), null, { timeout: 6000 }).catch(() => {}); j = await bloco(p);
          check(`${n}${nome}: a internet voltou: a lista aparece`, !j.tem && !j.skel && j.tela.length > 20, j);
        } else { check(`${n}${nome}: tentar de novo`, false, 'sem o bloco'); await p.unroute(re, cai); }
        await fecha(p);
      } catch (e) { check(`${n}${nome}: sem erro no teste`, false, String(e)); await p.context().close(); p = await abre(T); }
    }
    check(n + 'nenhum erro no app', !p.erros.length, p.erros); await p.context().close();

    /* INÍCIO e ATRASOS */
    p = await abre(T);
    const tab = (t) => p.locator(`nav [data-t="${t}"]:visible`).first().tap();
    const FEED = /\/api\/posts\?/, MURAL = /\/api\/stats/; const cai = (rt) => rt.abort();
    await p.route(FEED, cai); await acao(p, 'cat', { c: 'vagas' }); await p.waitForSelector('main .naocar', { timeout: 5000 }).catch(() => {}); let j = await bloco(p, 'main');
    check(n + 'Início, outra etiqueta sem internet: "Não carregou", nunca "nada por aqui"', bom(j) && !VAZIO.test(j.tela), j); await foto(p, 'nao-carregou-inicio', T);
    if (j.tem) { await p.unroute(FEED, cai); await p.tap('main .naocar button'); await sleep(1500); j = await bloco(p, 'main'); check(n + 'Início: tentar de novo volta ao normal', !j.tem && !j.skel, j); } else check(n + 'Início: tentar de novo volta ao normal', false);
    await p.unroute(FEED, cai).catch(() => {}); await acao(p, 'cat', { c: 'tudo' }); await sleep(600); await p.waitForSelector('.post'); const antes = await p.$$eval('.post', (l) => l.length);
    await p.route(FEED, cai); await acao(p, 'cat', { c: 'tudo' }); await sleep(1200);
    let f = await p.evaluate(() => ({ p: document.querySelectorAll('.post').length, f: (document.querySelector('.semnet') || {}).textContent || '', b: !!document.querySelector('main .naocar') }));
    check(n + 'Início com conteúdo: as publicações ficam e aparece a faixa', f.p === antes && f.f === 'Sem internet. Mostrando o que já estava salvo.' && !f.b, [antes, f]); await foto(p, 'faixa-inicio', T);
    await p.unroute(FEED, cai); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(1500);
    check(n + 'Início: a internet voltou: a faixa some sozinha', !(await p.$('.semnet')) && (await p.$$('.post')).length > 0);
    await p.route(FEED, cai); await acao(p, 'cat', { c: 'vagas' }); await p.waitForSelector('main .naocar', { timeout: 4000 }).catch(() => {}); const tinha = !!(await p.$('main .naocar')); await p.unroute(FEED, cai); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(1600); check(n + 'a internet voltou: "Não carregou" também se atualiza sozinho', tinha && !(await p.$('main .naocar')));
    await p.route(MURAL, cai); await tab('atrasos'); await p.waitForSelector('main .naocar', { timeout: 5000 }).catch(() => {}); j = await bloco(p, 'main');
    check(n + 'Atrasos sem internet: "Não carregou", sem números zerados', bom(j) && !/\b0\b/.test(j.tela.replace(/20\d\d/g, '')), j); await foto(p, 'nao-carregou-atrasos', T);
    if (j.tem) { await p.unroute(MURAL, cai); await p.tap('main .naocar button'); await p.waitForFunction(() => !document.querySelector('main .naocar, main .skel'), null, { timeout: 5000 }).catch(() => {}); j = await bloco(p, 'main'); check(n + 'Atrasos: tentar de novo mostra o mural', !j.tem && !j.skel, j); } else check(n + 'Atrasos: tentar de novo mostra o mural', false);
    await p.unroute(MURAL, cai).catch(() => {});

    /* lista já vista: reabrir sem internet mantém o conteúdo, com a faixa */
    for (const [nome, a, re] of [['Comunidades', 'open-comms', /\/api\/communities(\?|$)/], ['Posts salvos', 'open-saved', /\/api\/saved$/]]) {
      await acao(p, a); await p.waitForFunction(() => !document.querySelector('.overlay .skel')); await sleep(300); const t1 = await p.$eval('.overlay', (e) => e.innerText); await fecha(p);
      await p.route(re, cai); await acao(p, a); await sleep(900); f = await p.evaluate(() => ({ t: document.querySelector('.overlay').innerText, f: (document.querySelector('.overlay .semnet') || {}).textContent || '' }));
      check(`${n}${nome}: já vista antes: continua na tela com a faixa "Sem internet…"`, f.f === 'Sem internet. Mostrando o que já estava salvo.' && f.t.replace(f.f, '').replace(/\s+/g, '') === t1.replace(/\s+/g, ''), f); if (nome === 'Comunidades') await foto(p, 'faixa-comunidades', T);
      await p.unroute(re, cai); await fecha(p);
    }
    check(n + 'Início e Atrasos: nenhum erro no app', !p.erros.length, p.erros); await p.context().close();
  };

  /* LIMITE DE 20 SEGUNDOS (o relógio do teste anda na frente) */
  const demora = async () => {
    const p = await abre([390, 844, 'claro']); await p.clock.install(); const re = /\/api\/saved$/, presos = []; await p.route(re, (rt) => { presos.push(rt); });
    await acao(p, 'open-saved'); await sleep(300); await p.clock.runFor(15000); let j = await bloco(p); check('demora: com 15 segundos ainda espera', !j.tem && j.skel, j);
    await p.clock.runFor(6500); await sleep(400); await p.clock.runFor(500); j = await bloco(p); check('demora: passou de 20 segundos sem resposta: "Demorou demais" com "Tentar de novo"', bom(j, 'Demorou demais', 'não chegou a tempo'), j);
    /* botão que grava: "Demorou demais. Tentar de novo", e tentar de novo não cria duas vezes */
    await p.goto(B + '/'); await p.waitForSelector('main.feed'); await sleep(500); await p.clock.runFor(2000);
    const tit = 'Evento de exemplo ' + st; let mandou = 0; const ev = /\/api\/events$/; await p.route(ev, async (rt) => { if (rt.request().method() !== 'POST') return rt.continue(); mandou++; if (mandou === 1) { await rt.fetch(); return; /* o servidor gravou, mas a resposta nunca chega */ } return rt.continue(); });
    await acao(p, 'open-agenda'); await p.clock.runFor(800); await sleep(500); await p.locator('.overlay [data-action="ev-new"], .overlay [data-action="agenda-new"], .overlay [data-action="open-evnew"]').first().click(); await p.waitForSelector('form[data-form="evnew"]');
    await p.fill('form[data-form="evnew"] [name="title"]', tit); await p.fill('form[data-form="evnew"] [name="date"]', new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10)); await p.click('form[data-form="evnew"] button[type=submit]');
    await sleep(900); await p.clock.runFor(20500); await sleep(500); const bt = () => p.$eval('form[data-form="evnew"] button[type=submit]', (b) => [b.textContent.trim(), b.disabled]).catch(() => null); const b1 = await bt();
    check('demora ao gravar: o botão libera e diz "Demorou demais. Tentar de novo"', b1 && b1[0] === 'Demorou demais. Tentar de novo' && !b1[1], b1);
    for (let i = 0; i < 2 && await p.$('form[data-form="evnew"]'); i++) { await p.click('form[data-form="evnew"] button[type=submit]'); await sleep(500); await p.clock.runFor(20500); await sleep(700); }
    const q = sql(`SELECT COUNT(*) AS n FROM events WHERE title = '${tit}'`)[0].n; check('tentar de novo depois da demora cria uma vez só', q === 1 && !(await p.$('form[data-form="evnew"]')), [q, mandou]);
    await p.context().close();
  };
  /* o servidor também protege: o mesmo pedido duas vezes grava uma */
  const cid = crypto.randomUUID(), quando = Date.now() + 864e5;
  const dois = async (u, d) => { const a = await eu.q('POST', u, d), b = await eu.q('POST', u, d); return [a, b]; };
  await dois('/api/events', { cid, title: 'Evento repetido ' + st, kind: 'Curso', date: new Date(quando).toISOString().slice(0, 10), scope: 'brasil' });
  await dois('/api/communities', { cid: crypto.randomUUID(), name: 'Repetida ' + st % 1e6, description: 'x' });
  check('servidor: o mesmo evento duas vezes grava um', sql(`SELECT COUNT(*) AS n FROM events WHERE title = 'Evento repetido ${st}'`)[0].n === 1);
  check('servidor: a mesma comunidade duas vezes grava uma', sql(`SELECT COUNT(*) AS n FROM communities WHERE name = 'Repetida ${st % 1e6}'`)[0].n === 1);

  const TELAS = [[390, 844, 'claro'], [390, 844, 'escuro'], [360, 780, 'claro'], [360, 780, 'escuro']];
  const P = process.env.PARTE || '', fila = [...TELAS.map((t, i) => [String(i), () => roda(t)]), ['demora', demora]].filter(([n]) => !P || P === n);
  await Promise.all([0, 1].map(async () => { let x; while ((x = fila.shift())) await x[1]().catch((e) => check(x[0] + ': sem erro no teste', false, String(e))); }));
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
