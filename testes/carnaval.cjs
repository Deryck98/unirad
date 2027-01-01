/* Carnaval: a temporada liga e desliga sozinha, pelo relógio do celular. Sem banco.
   1) datas calculadas pela Páscoa: 2027 liga 3/2 à meia-noite, dias 6 a 9/2, desliga 10/2 ao meio-dia. O Ano Novo continua igual.
   2) Início: enfeite em volta do logo (o logo não muda) e cartão no feed; Atrasos, Direitos e Perfil sem enfeite; sem tela cheia.
   3) cartão no status e no feed, 4 frases; 8 figurinhas grátis, só na temporada, e as já publicadas continuam.
   4) enfeite no Desafio e no Plantão; "Efeitos de datas" desliga tudo; "reduzir movimento" sem animação; computador igual.
   5) nenhum pedido a mais ao servidor. 6) /?festa=AAAA-MM-DD simula a data só para quem administra, sem guardar nada.
   Contas e textos inventados. Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/carnaval.cjs
   (SO=parte roda só uma parte; BASE=endereço; CAPTURA=pasta salva as telas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), M = (d, h = '10:00:00') => new Date(`${d}T${h}-04:00`);
const KS = ['cvchapa', 'cvbloco', 'cvpula', 'cvavental', 'cvconfete', 'cvplantao', 'cvfolga', 'cvquarta'];
const FR = ['Neste bloco, quem puxa é o raio-X.', 'O bloco passa, o plantão continua.', 'Minha fantasia de hoje: avental de chumbo.', 'Um Carnaval de alegria e bom descanso para todos.'];

(async () => {
  /* 1) datas: o relógio do aparelho, em dois fusos */
  for (const fuso of ['America/Manaus', 'America/Sao_Paulo']) {
    process.env.TZ = fuso; new Date().getTimezoneOffset();
    try {
      const T = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(path.join(ROOT, 'temporadas.js'), 'utf8') + `\n/*${fuso}*/`));
      const f = (q) => { const t = T.temporadaDe(new Date(q).getTime()); return t ? `${t.id} ${t.fase} ${t.ano}` : null; };
      for (const [q, r] of [['2027-02-02T23:59:59', null], ['2027-02-03T00:00:00', 'carnaval 1 2027'], ['2027-02-05T23:59:59', 'carnaval 1 2027'], ['2027-02-06T00:00:00', 'carnaval 3 2027'], ['2027-02-09T23:59:59', 'carnaval 3 2027'], ['2027-02-10T00:00:00', 'carnaval 4 2027'], ['2027-02-10T11:59:59', 'carnaval 4 2027'], ['2027-02-10T12:00:00', null], ['2027-02-11T09:00:00', null], ['2028-02-26T09:00:00', 'carnaval 3 2028'], ['2028-02-06T09:00:00', null], ['2030-03-05T09:00:00', 'carnaval 3 2030']]) check(`${fuso}: ${q} = ${r || 'nada'}`, f(q) === r, String(f(q)));
      const A = (q) => { const t = T.temporadaDe(M(...q).getTime()); return t ? `${t.id} ${t.fase}` : null; };
      check(`${fuso}: Ano Novo continua e desliga em 3/1 (Manaus)`, A(['2027-01-01']) === 'ano-novo 3' && A(['2027-01-02', '23:59:59']) === 'ano-novo 4' && A(['2027-01-03', '00:00:00']) === null);
      check(`${fuso}: "desligada: true" desliga o Carnaval`, T.temporadaDe(new Date('2027-02-06T10:00:00').getTime(), T.TEMPORADAS.map((t) => ({ ...t, desligada: true }))) === null);
    } catch (e) { check(`${fuso}: datas`, false, String(e).slice(0, 120)); }
  }
  process.env.TZ = 'America/Manaus';

  const br = await chromium.launch(), st = Date.now(), REG = 2 + (Math.floor(st / 1000) % 18); let n = 0;
  sql('DELETE FROM pw_log; DELETE FROM anuncios; DELETE FROM anuncio_pessoas; UPDATE posts SET region = 99');
  const conta = async (nome) => {
    const c = await br.newContext();
    for (let i = 0; i < 6; i++) {
      const r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `cv${n++}x${st}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 8e4)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false } });
      if (r.status() !== 201) continue; const ck = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); await c.addCookies([{ name: 'unirad_session', value: ck, url: B }]);
      return { id: (await r.json()).user.id, ck, req: async (m, u, d) => { const q = await c.request[m](B + '/api' + u, d ? { data: d } : undefined); return { s: q.status(), d: await q.json().catch(() => ({})) }; } };
    }
    throw Error('conta');
  };
  const Z = await conta('Celeste Moringa'), O = await conta('Nadir Cupuaçu'), ADM = await conta('Bento Graviola');
  sql(`DELETE FROM pw_log; UPDATE users SET verified = 1, email_ok_at = 1; UPDATE users SET is_admin = 1 WHERE id = '${ADM.id}'; INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${O.id}','${Z.id}',1,'ok')`);
  for (let i = 0; i < 16; i++) await O.req('post', '/posts', { text: ['Avental pendurado, nunca dobrado.', 'Passagem de plantão com café é outro nível.', 'Hoje revisei o protocolo de tórax com a equipe.', 'Bom descanso para quem folga. Bom plantão para quem fica!'][i % 4] + (i < 12 ? ' ' + (i + 1) : ''), cat: 'geral', scope: 'regiao', anon: false });

  const abre = async (X, quando, { W = 390, tema = 'claro', off = false, mov = 'no-preference', url = '/', real = false } = {}) => {
    const desk = W > 1000, tam = { width: W, height: desk ? 900 : 780 }, c = await br.newContext({ ...(desk ? {} : devices['iPhone 13']), viewport: tam, ...(desk ? {} : { screen: tam }), deviceScaleFactor: 2, timezoneId: 'America/Manaus', serviceWorkers: 'block', reducedMotion: mov }); c.setDefaultTimeout(12000);
    await c.addCookies([{ name: 'unirad_session', value: X.ck, url: B }]); if (!real) await c.clock.install({ time: quando }); const dif = real ? 0 : quando.getTime() - st - 9e5;
    await c.addInitScript(([t, off]) => { const o = { 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), 'unirad-onb': '1', unirad_inst_hide: '9999999999999', unirad_chtip: '1', unirad_feliz_visto: '2027', unirad_retro2026_x: '1' }; for (const k in o) localStorage.setItem(k, o[k]); if (off) localStorage.setItem('unirad_efeitos_off', '1'); }, [tema, off]);
    const ped = []; c.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) ped.push(r.method() + ' ' + u.pathname.replace(/[0-9a-f-]{36}/g, 'ID')); });
    /* as horas que vêm do servidor acompanham o relógio simulado */
    await c.route(/\/api\//, async (r) => { if (r.request().method() !== 'GET' || /\/api\/(img|status-video)/.test(r.request().url())) return r.continue(); try { const x = await r.fetch(); if (!/json/.test(x.headers()['content-type'] || '')) return r.fulfill({ response: x }); return r.fulfill({ response: x, body: (await x.text()).replace(/(?<=[:[,])1[789]\d{11}(?=[,}\]])/g, (k) => (Math.abs(k - st) < 4e9 ? String(+k + dif) : k)) }); } catch { /* tela fechada */ } });
    await c.route(/\/api\/quiz/, (r) => r.fulfill({ json: { on: false } }));
    const p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => { if (/Content Security/i.test(m.text())) err.push(m.text()); });
    await p.goto(B + url); await p.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main article.post'), null, { timeout: 20000 }); await sleep(900);
    const ac = async (a, d = {}) => { await p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.append(b); b.click(); b.remove(); }, [a, d]); await sleep(800); };
    const foto = async (k, viva) => { if (!CAP) return; fs.mkdirSync(CAP, { recursive: true }); await p.evaluate(() => document.querySelectorAll('.toast,#toast').forEach((e) => { e.style.visibility = 'hidden'; })); await p.screenshot({ path: path.join(CAP, `${k}-${W}-${tema}.jpg`), type: 'jpeg', quality: 84, animations: viva ? 'allow' : 'disabled' }); };
    const v = () => p.evaluate(() => ({ topo: (document.querySelector('.homebtn .tmpnome') || {}).textContent || '', logo: (document.querySelector('.homebtn .emblem') || {}).outerHTML ? document.querySelector('.homebtn .emblem').getBoundingClientRect().width + 'x' + document.querySelector('.homebtn .emblem').getBoundingClientRect().height : '', marca: (document.querySelector('.homebtn .brand') || {}).textContent, masc: !!document.querySelector('.homebtn .cnm'), card: (document.querySelector('.cnf .atvt b') || {}).textContent || '', cheia: !!document.querySelector('.tmpfz'), larg: document.documentElement.scrollWidth <= innerWidth }));
    const aba = async (t) => { await p.evaluate((t) => document.querySelector(`nav [data-t=${t}]`).click(), t); await sleep(1100); };
    return { c, p, err, ped, ac, foto, v, aba };
  };
  const J = JSON.stringify, D = M('2027-02-06'), limpo = (v) => !v.topo && !v.card && !v.masc;
  const PARTES = [], parte = (nome, f) => { if (!process.env.SO || nome.startsWith(process.env.SO)) PARTES.push([nome, f]); };

  for (const [W, tema] of [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']]) {
    const t = `${W} ${tema}`, o = { W, tema };
    parte(`telas ${t}`, async () => {
      let q = await abre(Z, M('2027-02-01'), o), v = await q.v(); const base = v; check(`${t}: 1/2 nada aparece`, limpo(v), J(v)); await q.foto('0-antes-da-temporada'); await q.c.close();
      q = await abre(Z, M('2027-02-03', '00:00:30'), o); v = await q.v(); check(`${t}: 3/2 "Vem aí o Carnaval"`, v.topo === 'Carnaval 2027' && v.card === 'Vem aí o Carnaval' && v.larg, J(v)); await q.foto('1-inicio-vem-ai'); await q.c.close();
      q = await abre(Z, D, o); v = await q.v(); check(`${t}: 6/2 "É Carnaval!", sem tela cheia`, v.card === 'É Carnaval!' && v.masc && !v.cheia && v.larg, J(v)); check(`${t}: o logo não muda (tamanho e nome)`, !!v.logo && v.logo === base.logo && v.marca === base.marca, J([v.logo, base.logo])); await q.foto('2-inicio');
      for (const [a, nome] of [['atrasos', 'Atrasos'], ['direitos', 'Direitos'], ['perfil', 'Perfil']]) { await q.aba(a); v = await q.v(); check(`${t}: ${nome} sem enfeite`, limpo(v) && !(await q.p.$('main .cne, main .cnf')), J(v)); await q.foto(`3-${a}-sem-enfeite`); }
      await q.aba('inicio'); check(`${t}: voltou ao Início, voltou o enfeite`, (await q.v()).masc);
      await q.p.evaluate(() => scrollTo(0, 0)); await q.p.touchscreen.tap(W / 2 + 10, 30); await sleep(700); check(`${t}: tocar no logo solta confete, sem segurar o toque`, await q.p.evaluate(() => { const c = document.querySelector('.tmpfogos'); return !!c && getComputedStyle(c).pointerEvents === 'none'; })); await q.foto('4-toque-no-logo', true); await sleep(3200); check(`${t}: o confete some sozinho`, !(await q.p.$('.tmpfogos')));
      await q.ac('cfg-open'); await q.p.waitForSelector('.tmpls'); const l = await q.p.locator('.tmpls').innerText(); check(`${t}: Configurações: Carnaval na lista, "Agora"`, /Carnaval\s*3 fev a 10 fev\s*Agora/.test(l) && /Ano Novo/.test(l), l); const rola = () => q.p.evaluate(() => { const e = document.querySelector('[data-action=toggle-efeitos]').closest('.lrow'); document.getElementById('gsheet').scrollTop += e.getBoundingClientRect().top - 260; }); await rola(); await q.foto('5-configuracoes');
      await q.p.locator('[data-action=toggle-efeitos]').tap(); await sleep(500); check(`${t}: desligou: sem "Agora" e sem o cartão`, !/Agora/.test(await q.p.locator('.tmpls').innerText()) && !(await q.p.$('#gsheet [data-action=tmp-cartao]'))); await q.p.goBack(); await sleep(600); v = await q.v(); check(`${t}: desligou: nada aparece`, limpo(v), J(v)); check(`${t}: sem erro na tela`, !q.err.length, q.err.join()); await q.c.close();
      q = await abre(Z, M('2027-02-10', '11:58:30'), o); v = await q.v(); check(`${t}: 10/2 11h58 ainda enfeitado`, v.masc && v.card === 'Último dia de confete', J(v)); await q.foto('6-quarta-11h58'); await q.p.clock.fastForward(95000); await sleep(1300); v = await q.v(); check(`${t}: 10/2 ao meio-dia some sozinho, com o app aberto`, limpo(v), J(v)); await q.foto('7-quarta-meio-dia'); await q.c.close();
    });
    parte(`cartao ${t}`, async () => {
      const q = await abre(Z, D, o), P = q.p, img = () => P.evaluate(async () => { const i = document.querySelector('.tmpcv img'); await i.decode(); return { r: i.naturalWidth + 'x' + i.naturalHeight, alt: i.alt }; });
      await P.locator('.cnf .atvg').tap(); await P.waitForSelector('.tmpcv img'); await sleep(900); let i = await img(); check(`${t}: cartão 9:16 com a frase padrão`, i.r === '1080x1920' && i.alt === `Carnaval 2027! ${FR[0]}`, J(i)); check(`${t}: cartão sem nome da pessoa`, !/Celeste|Moringa/.test(await P.locator('#gsheet').innerHTML())); await q.foto('8-cartao-status', true);
      await P.locator('[data-action=tmp-frase]').tap(); await sleep(600); check(`${t}: as 4 frases aprovadas`, J(await P.$$eval('.cnfs button', (b) => b.map((x) => x.textContent))) === J(FR)); await q.foto('9-trocar-a-frase'); await P.locator('.cnfs button').nth(1).tap(); check(`${t}: tocar na frase preenche o campo`, (await P.inputValue('#tmpfr')) === FR[1]); await P.locator('[data-action=tmp-usar]').tap(); await P.waitForSelector('.tmpcv img'); check(`${t}: usa a frase escolhida`, (await img()).alt.endsWith(FR[1]));
      await P.locator('[data-action=tmp-fmt][data-k=feed]').tap(); await P.waitForSelector('.tmpcv.fd img'); await sleep(500); check(`${t}: cartão do feed 4:5`, (await img()).r === '1080x1350'); await q.foto('10-cartao-feed', true);
      await P.locator('[data-action=tmp-fmt][data-k=status]').tap(); await P.waitForSelector('.tmpcv:not(.fd) img'); await P.locator('[data-action=so-status]').tap(); await P.waitForSelector('[data-action=stedit-send]'); await sleep(800); await q.ac('sx-fig'); await P.evaluate(() => document.querySelector('.sxradh').scrollIntoView({ block: 'start' })); await sleep(500);
      const b = await P.evaluate(() => ({ h: document.querySelector('.sxradh').innerText, k: [...document.querySelectorAll('[data-action=sx-rad]')].slice(0, 8).map((x) => [x.dataset.r, x.classList.contains('lock')]) })); check(`${t}: bandeja: as 8 do Carnaval primeiro, sem cadeado`, /^Carnaval/.test(b.h) && J(b.k) === J(KS.map((k) => [k, false])), J(b)); await q.foto('11-figurinhas'); check(`${t}: cartão sem erro na tela`, !q.err.length, q.err.join()); await q.c.close();
    });
    parte(`atividade ${t}`, async () => {
      for (const k of ['desafio', 'termo']) { let achou = false; for (const d of ['2027-02-06', '2027-02-07', '2027-02-08']) { const q = await abre(Z, M(d), o), e = q.p.locator(`main .atv[data-k=${k}]`).first(); if (await e.count()) { achou = true; const r = await e.evaluate((x) => { scrollTo(0, x.getBoundingClientRect().top + scrollY - 330); const s = x.querySelector('.cne'); return { s: !!s && getComputedStyle(s).pointerEvents, a: x.querySelector('.atvg').dataset.action }; }); check(`${t}: ${k === 'termo' ? 'Plantão' : 'Desafio'} com enfeite e a mesma função`, r.s === 'none' && r.a === (k === 'termo' ? 'atv-termo' : 'des-abre'), J(r)); await q.foto(`12-${k === 'termo' ? 'plantao' : 'desafio'}`); } await q.c.close(); if (achou) break; } if (!achou) check(`${t}: cartão ${k} no feed`, false); }
    });
  }
  parte('servidor', async () => {
    const S = await conta('Rosa Pitomba'); sql('DELETE FROM pw_log');
    const F = await import('file://' + path.join(ROOT, 'worker', 'figs.js')).catch(() => null); check('as 8 figurinhas existem, pequenas e sem código', KS.every((k) => { try { const s = fs.readFileSync(path.join(ROOT, 'fig', 'rad', k + '.svg'), 'utf8'); return s.length < 12000 && !/<script|href=|on\w+=/.test(s); } catch { return false; } })); if (F) check('figurinhas grátis no servidor', KS.every((k) => F.FIG_GRATIS.includes(k)));
    for (const k of KS) { sql('DELETE FROM pw_log'); const r = await S.req('post', '/stories', { text: 'Bom plantão!', bg: 2, anon: false, stickers: { w: 390, h: 693, items: [{ k: 'emo', e: 'rad:' + k, x: 0, y: 0.1, s: 1, r: 0 }] } }); check(`status com ${k}: vai sem plano`, r.s === 201, r.s + J(r.d)); }
    let q = await abre(O, M('2027-02-20')); await q.ac('new-story'); check('depois da temporada: nada no Início', limpo(await q.v()));
    const x = await q.p.evaluate(async () => (await (await fetch('/api/stories')).json()).groups.flatMap((g) => g.stories).map((s) => JSON.stringify(s.stickers || '')).join()); check('figurinha publicada continua no status depois do fim', KS.every((k) => x.includes('rad:' + k))); await q.c.close();
    sql(`DELETE FROM stories WHERE user_id = '${S.id}'`);
  });
  parte('publicar', async () => {
    let q = await abre(Z, D), P = q.p; await P.locator('.cnf .atvg').tap(); await P.waitForSelector('.tmpcv img'); await P.locator('[data-action=so-status]').tap(); await P.waitForSelector('[data-action=stedit-send]'); await sleep(700); await P.locator('[data-action=stedit-send]').tap(); await sleep(3000);
    const s = sql(`SELECT anon AS n, stickers FROM stories WHERE user_id = '${Z.id}' ORDER BY created_at DESC LIMIT 1`); check('status publicado com a marca do confete', /"n": 0/.test(s) && /fx[^a-z]+confete/.test(s), s.slice(-250)); await q.c.close();
    const ve = async (o = {}, d = D) => { const w = await abre(O, d, o); await w.p.evaluate(() => document.querySelector('.stbar [aria-label^="Status de Celeste"]').click()); await w.p.waitForSelector('#stv .stad-img, #stv .stimg'); await sleep(1500); const pinta = () => w.p.evaluate(() => { const c = document.querySelector('#stv canvas.tmpst'); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 3; k < d.length; k += 40) n += d[k]; return n; }); return { w, pinta }; };
    let { w, pinta } = await ve(); check('status aberto: confete caindo', (await pinta()) > 0); await w.foto('13-status-aberto', true); await w.p.evaluate(() => document.getElementById('stv').classList.add('paused')); await sleep(200); const a = await pinta(); await sleep(400); check('status pausado: o confete também para', a === (await pinta())); check('status aberto: sem erro na tela', !w.err.length, w.err.join()); await w.c.close();
    for (const [nome, o] of [['"reduzir movimento"', { mov: 'reduce' }], ['efeitos desligados', { off: true }]]) { const r = await ve(o); check(`status com ${nome}: só a foto`, (await r.pinta()) === -1); await r.w.c.close(); }
    q = await abre(Z, D); P = q.p; await P.locator('.cnf .atvg').tap(); await P.waitForSelector('.tmpcv img'); await P.locator('[data-action=tmp-fmt][data-k=feed]').tap(); await P.waitForSelector('.tmpcv.fd img'); await P.locator('[data-action=so-feed]').tap(); await sleep(900); check('Publicar no feed: texto e foto prontos', /^Carnaval 2027! Neste bloco/.test(await P.inputValue('form[data-form=post] textarea'))); await q.c.close();
  });
  parte('anonimo', async () => {
    const N = await conta('Otto Bacaba'); sql(`DELETE FROM pw_log; UPDATE users SET anon_default = 1 WHERE id = '${N.id}'`); const q = await abre(N, D), P = q.p; await P.locator('.cnf .atvg').tap(); await P.waitForSelector('.tmpcv img'); await P.locator('[data-action=so-status]').tap(); await P.waitForSelector('[data-action=stedit-send]'); await sleep(700); await P.locator('[data-action=stedit-send]').tap(); await sleep(3000);
    check('modo anônimo: o status sai anônimo', /"n": 1/.test(sql(`SELECT anon AS n FROM stories WHERE user_id = '${N.id}' ORDER BY created_at DESC LIMIT 1`))); const d = J((await O.req('get', '/stories')).d); check('e ninguém vê de quem é', !d.includes(N.id) && !d.includes('Otto')); await q.c.close();
  });
  parte('sem pedidos', async () => {
    const A = await abre(Z, D), C = await abre(Z, D, { off: true }); await sleep(1500); const a = A.ped.slice().sort().join(), b = C.ped.slice().sort().join(); check('abrir o Início: os mesmos pedidos com e sem a temporada', a === b, a + ' / ' + b);
    const n0 = A.ped.length; await A.p.touchscreen.tap(205, 30); await sleep(300); const n1 = A.ped.length; await A.p.locator('.cnf .atvg').tap(); await A.p.waitForSelector('.tmpcv img'); await sleep(900); await A.p.locator('[data-action=tmp-frase]').tap(); await sleep(400); check('abrir o cartão e trocar a frase: nenhum pedido ao servidor', A.ped.length === n1, A.ped.slice(n0).join()); await A.c.close(); await C.c.close();
  });
  parte('outros', async () => {
    let q = await abre(Z, D, { mov: 'reduce' }), v = await q.v(); await q.p.touchscreen.tap(205, 30); await sleep(300); check('"reduzir movimento": cores sim, animação não', v.masc && v.card === 'É Carnaval!' && !(await q.p.$('.tmpfogos')) && (await q.p.evaluate(() => getComputedStyle(document.querySelector('.cnm')).animationName)) === 'none', J(v)); await q.foto('14-sem-animacao'); await q.p.locator('.cnf .atvx').tap(); await sleep(500); check('X do cartão: some', !(await q.v()).card); await q.c.close();
    q = await abre(Z, D, { W: 1280 }); v = await q.v(); check('computador: nada muda', limpo(v), J(v)); await q.c.close();
    q = await abre(ADM, null, { real: true, url: '/?festa=2027-02-06' }); v = await q.v(); check('simular: quem administra vê o Carnaval hoje', v.card === 'É Carnaval!' && v.masc, J(v)); check('simular: o endereço fica limpo e nada é guardado', (await q.p.evaluate(() => location.search + Object.keys(localStorage).filter((k) => /festa/.test(k)).join())) === ''); await q.p.reload(); await q.p.waitForSelector('main article.post'); await sleep(900); check('simular: recarregar desliga', !(await q.v()).masc); await q.c.close();
    q = await abre(ADM, null, { real: true, url: '/?festa=2027-02-10T12:00' }); check('simular: depois do meio-dia da quarta, nada', limpo(await q.v())); await q.c.close();
    q = await abre(Z, null, { real: true, url: '/?festa=2027-02-06' }); check('simular: conta comum não vê', !(await q.v()).masc); await q.c.close();
  });
  let i = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (i < PARTES.length) { const [nome, f] = PARTES[i++]; try { await f(); } catch (e) { check(nome, false, String(e).split('\n')[0].slice(0, 160) + (/carnaval\.cjs:\d+:\d+/.exec(e.stack) || '')); } } }));
  await br.close(); console.log(`\n${ok} OK, ${fail} FALHA(S)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERRO', e); process.exit(1); });
