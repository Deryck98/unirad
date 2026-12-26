/* Não perder o que a pessoa escreveu.
   1) Nova publicação: o rascunho volta depois de fechar (X, deslizar, voltar e recarregar), some ao publicar, ao descartar e ao sair
      da conta, e nunca aparece em outra conta (outra pessoa no mesmo celular, ou UniRad x pessoal). Anônimo continua anônimo.
   2) "Descartar o que você escreveu?" em cada formulário: só quando algo mudou, uma vez só, pelos três jeitos de sair.
   Antes: falha. Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/nao-perder-texto.cjs
   Com CAP=pasta, guarda as capturas (iPhone 13, 390 e 360, claro e escuro). */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: process.env.DBROOT || ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = [...Array(5)].map(() => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
const TXT = 'Alguém já trabalhou com o aparelho novo de raio X móvel?', POST = 'form[data-form="post"]', TA = POST + ' [name=text]';

(async () => {
  sql('DELETE FROM pw_log');
  const br = await chromium.launch();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, d: await r.json().catch(() => null) }; }, { m, u, b });
  const conta = async (nome, w = 390, tema = 'claro') => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: w === 360 ? 640 : 664 }, serviceWorkers: 'block', colorScheme: tema === 'escuro' ? 'dark' : 'light' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_mconv_x', '1'); }, tema);
    const pg = await c.newPage(); pg.erros = []; pg.on('pageerror', (e) => pg.erros.push(e.message)); pg.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) pg.erros.push(m.text()); });
    await pg.goto(B + '/api/health');
    const email = `np${Math.random().toString(36).slice(2, 10)}@exemplo.com`;
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (r.s !== 201) throw new Error('cadastro ' + r.s + JSON.stringify(r.d));
    await inicio(pg); return { c, pg, email, id: r.d.user.id };
  };
  const inicio = async (pg) => { await pg.goto(B + '/'); await pg.waitForSelector('.nav', { timeout: 20000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(700); };
  /* toca numa ação do app sem depender de onde o botão está (o toque é o mesmo caminho) */
  const act = (pg, a, d = {}) => pg.evaluate(({ a, d }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, { a, d });
  const desliza = async (pg) => { await pg.evaluate(async () => {
    const s = document.querySelector('#gsheet'); s.scrollTop = 0; /* formulário comprido: só fecha a partir do topo, como em toda janela */ const el = s.querySelector('h3') || s, t = (y) => new Touch({ identifier: 1, target: el, clientX: 150, clientY: y }), ev = (n, y) => el.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: n === 'touchend' ? [] : [t(y)], changedTouches: [t(y)] }));
    ev('touchstart', 100); for (const y of [120, 170, 240, 300]) { ev('touchmove', y); await new Promise((r) => setTimeout(r, 16)); } ev('touchend', 300); }); await sleep(450); };
  const SAIDAS = { X: async (pg) => { await pg.click('#gsheet .shh [data-action="close-modal"]'); await sleep(350); }, deslizar: desliza, voltar: async (pg) => { await pg.evaluate(() => history.back()); await sleep(450); } };
  const aberta = (pg, s = '#gsheet') => pg.locator(s).count().then((n) => n > 0);
  const perg = (pg) => pg.locator('.sairov').count();
  const sim = async (pg) => { if (await perg(pg)) await pg.click('.sairov [data-sair="1"]'); await sleep(450); };
  const nao = async (pg) => { if (await perg(pg)) await pg.click('.sairov [data-sair=""]'); await sleep(450); };
  const val = (pg, s) => pg.locator(s).inputValue({ timeout: 1500 }).catch(() => null);
  const foto = async (pg, nome) => { if (CAP) { fs.mkdirSync(CAP, { recursive: true }); await pg.evaluate(() => document.querySelectorAll('.toast, #toast').forEach((t) => { t.style.visibility = 'hidden'; })); await sleep(250); await pg.screenshot({ path: path.join(CAP, nome + '.png') }); } };
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGNkYPjPgA0wYRUdtBIAO/8BD4Kk3xAAAAAASUVORK5CYII=', 'base64');

  const parte1 = async () => {
  const A = await conta('Autora Exemplo'), pg = A.pg;
  console.log('— rascunho da nova publicação');
  for (const [nome, sai] of Object.entries(SAIDAS)) {
    await act(pg, 'new-post'); await pg.waitForSelector(TA);
    if (await pg.locator('[data-action="rasc-descartar"]').count()) { await pg.click('[data-action="rasc-descartar"]'); await sleep(250); await sim(pg); }
    await pg.fill(TA, TXT + ' ' + nome); await sai(pg);
    check(`${nome}: fecha direto, sem perguntar (o texto está guardado)`, !(await aberta(pg)) && !(await perg(pg)));
    await act(pg, 'new-post'); await pg.waitForSelector(TA);
    check(`${nome}: o texto volta preenchido`, (await val(pg, TA)) === TXT + ' ' + nome, await val(pg, TA));
    check(`${nome}: mostra "Rascunho recuperado"`, await pg.getByText('Rascunho recuperado').count() === 1);
    await pg.locator('#gsheet .shh [data-action="close-modal"]').click(); await sleep(350);
  }
  await inicio(pg); await act(pg, 'new-post'); await pg.waitForSelector(TA);
  check('recarregou o app: o texto volta', /deslizar|voltar|X/.test((await val(pg, TA)) || ''));
  await pg.click(POST + ' [data-for="catSel"][data-v="enquete"]'); await pg.fill(TA, 'Qual turno você prefere?'); await pg.fill('[name=poll1]', 'Manhã'); await pg.fill('[name=poll2]', 'Noite');
  await pg.check('#anonChk'); await pg.click(POST + ' [data-for="scopeSel"][data-v="brasil"]'); await SAIDAS.voltar(pg);
  await act(pg, 'new-post'); await pg.waitForSelector(TA);
  check('enquete: tipo, opções, onde aparece e anônimo voltam', await pg.evaluate(() => { const f = document.querySelector('form[data-form="post"]').elements; return f.cat.value === 'enquete' && f.poll1.value === 'Manhã' && f.poll2.value === 'Noite' && f.anon.checked && f.scope.value === 'brasil' && !document.getElementById('pollExtra').hidden && document.querySelector('[data-for="catSel"].on').dataset.v === 'enquete' && document.querySelector('[data-for="scopeSel"].on').dataset.v === 'brasil' && /anônimo/.test(document.getElementById('anonHint').textContent); }));
  check('anônimo: o rascunho guardado não leva o nome de quem escreveu', await pg.evaluate((n) => { const k = Object.keys(localStorage).filter((x) => x.startsWith('unirad_post_rasc')); return k.length === 1 && !JSON.stringify(k.map((x) => localStorage.getItem(x))).includes(n); }, 'Autora Exemplo'));
  /* algo novo chega por trás e o app redesenha */
  await pg.fill(TA, 'Qual turno você prefere mesmo?'); await act(pg, 'inst-hide'); await sleep(150); /* qualquer ação que redesenha a tela inteira */
  check('o app redesenha com a janela aberta: o texto continua', (await val(pg, TA)) === 'Qual turno você prefere mesmo?', await val(pg, TA));
  /* descartar rascunho */
  if (await pg.locator('[data-action="rasc-descartar"]').count()) await pg.click('[data-action="rasc-descartar"]'); await sleep(300);
  check('Descartar rascunho: pergunta', (await perg(pg)) === 1); await nao(pg);
  check('Continuar editando: o texto continua', (await val(pg, TA)) === 'Qual turno você prefere mesmo?');
  if (await pg.locator('[data-action="rasc-descartar"]').count()) await pg.click('[data-action="rasc-descartar"]'); await sleep(300); await sim(pg);
  check('Descartar: formulário limpo e ainda aberto', (await val(pg, TA)) === '' && !(await pg.getByText('Rascunho recuperado').count()));
  await SAIDAS.voltar(pg); check('depois de descartar, um voltar fecha', !(await aberta(pg)));
  await act(pg, 'new-post'); await pg.waitForSelector(TA); check('depois de descartar, abre vazio', (await val(pg, TA)) === '');
  /* foto */
  await pg.fill(TA, TXT); await pg.setInputFiles('#photoIn', { name: 'f.png', mimeType: 'image/png', buffer: PNG }); await pg.waitForSelector('.fth', { timeout: 8000 }); await sleep(500);
  if (await pg.locator('.reasonov').count()) { await pg.evaluate(() => history.back()); await sleep(400); }
  await SAIDAS.X(pg);
  check('com foto: pergunta e avisa que a foto se perde', (await perg(pg)) === 1 && /foto escolhida se perde/i.test(await pg.locator('.sairov').innerText())); await foto(pg, 'foto-390-claro');
  await nao(pg); check('com foto, continuar: texto e foto continuam', (await val(pg, TA)) === TXT && (await pg.locator('.fth').count()) === 1);
  await SAIDAS.voltar(pg); await sim(pg); check('com foto, descartar: fecha', !(await aberta(pg)) && !(await perg(pg)));
  await act(pg, 'new-post'); await pg.waitForSelector(TA); check('com foto, descartar: o texto volta sem a foto', (await val(pg, TA)) === TXT && !(await pg.locator('.fth').count()));
  /* falhou ao publicar, e depois publicou */
  await pg.route('**/api/posts', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue())); await pg.click('#postGo'); await sleep(900);
  await inicio(pg); await pg.unroute('**/api/posts'); await act(pg, 'new-post'); await pg.waitForSelector(TA); check('publicar falhou: o rascunho continua', (await val(pg, TA)) === TXT);
  await pg.click('#postGo'); await pg.waitForSelector('#gsheet', { state: 'detached', timeout: 15000 }).catch(() => {}); await sleep(900);
  check('publicou: o post saiu', (await api(pg, 'GET', '/api/posts?author=' + A.id)).d.posts.some((p) => p.text === TXT));
  await act(pg, 'new-post'); await pg.waitForSelector(TA); check('publicou: o rascunho some', (await val(pg, TA)) === '' && !(await pg.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('unirad_post_rasc')))));
  /* contas */
  console.log('— contas diferentes no mesmo celular');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${A.id}'`);
  await inicio(pg); await act(pg, 'new-post'); await pg.waitForSelector(TA); await pg.fill(TA, 'Texto da conta pessoal'); await SAIDAS.X(pg);
  await api(pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  await pg.evaluate(() => sessionStorage.setItem('unirad-atuar', '1')); await inicio(pg); await act(pg, 'new-post'); await pg.waitForSelector(TA);
  check('UniRad: não vê o rascunho da conta pessoal', (await pg.locator('.atubar').count()) > 0 && (await val(pg, TA)) === ''); await pg.fill(TA, 'Texto do UniRad'); await SAIDAS.X(pg);
  await pg.evaluate(() => sessionStorage.removeItem('unirad-atuar')); await inicio(pg); await act(pg, 'new-post'); await pg.waitForSelector(TA);
  check('pessoal: vê só o seu', (await val(pg, TA)) === 'Texto da conta pessoal', await val(pg, TA)); await SAIDAS.X(pg);
  const Z = await conta('Colega Exemplo');
  await pg.evaluate(() => localStorage.setItem('unirad_post_rasc', 'rascunho antigo sem dono'));
  const guard = await pg.evaluate(() => JSON.stringify(localStorage)), entra = async (email) => { await pg.fill('[name=email]', email); await pg.fill('[name=password]', 'senha12345'); await pg.click('form[data-form="login"] [type=submit]'); await pg.waitForSelector('.nav', { timeout: 15000 }); await sleep(800); };
  await act(pg, 'logout'); await pg.waitForSelector('[data-action="go-login"]');
  check('saiu da conta: todo rascunho some do celular', !(await pg.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('unirad_post_rasc')))));
  await pg.evaluate((g) => { const o = JSON.parse(g); for (const k in o) if (k.startsWith('unirad_post_rasc')) localStorage.setItem(k, o[k]); }, guard); /* pior caso: o rascunho ficou no aparelho (sessão que venceu) */
  await pg.click('[data-action="go-login"]'); await entra(Z.email); await act(pg, 'new-post'); await pg.waitForSelector(TA);
  check('outra pessoa entra: abre vazio, nunca com o texto da outra', (await val(pg, TA)) === '' && !(await pg.getByText('Rascunho recuperado').count()), await val(pg, TA)); await SAIDAS.X(pg);
  await A.c.close(); await Z.c.close();
  };

  /* 2) formulários */
  console.log('— perguntar antes de descartar');
  const forms = async (E, w, tema, todas) => {
    const saidas = Object.entries(SAIDAS).filter(([k]) => todas || k !== 'deslizar');
    const p = E.pg; const pid = (await api(p, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post para editar ' + tag })).d.id; await inicio(p);
    const F = {
      'relato de atraso': [async () => { await act(p, 'new-delay'); await sleep(700); }, () => p.click('#mgrid .mcell:not([disabled])')],
      'editar perfil': [async () => { await act(p, 'edit-profile'); }, () => p.fill('[name=bio]', 'Gosto de plantão calmo.')],
      evento: [async () => { await act(p, 'open-agenda'); await sleep(500); await act(p, 'ev-new'); }, () => p.fill('[name=title]', 'Encontro de radiologia')],
      comunidade: [async () => { await act(p, 'open-comms'); await sleep(500); await act(p, 'comm-new'); }, () => p.fill('[name=name]', 'Plantão da noite')],
      cobrança: [async () => { await act(p, 'open-demands'); await sleep(400); await act(p, 'new-demand'); }, () => p.fill('#dtext', 'Fiscalizar a carga horária')],
      sugestão: [async () => { await act(p, 'open-fb'); }, () => p.fill('[data-form=fb] [name=text]', 'Um modo de letra maior')],
      'editar post': [async () => { await act(p, 'menu-post', { id: pid }); await sleep(250); await act(p, 'menu-edit'); }, () => p.fill('[data-form=edit] [name=text]', 'Post editado ' + tag)]
    };
    for (const [nome, [abre, mexe]] of Object.entries(F)) {
      const rot = `${w} ${tema} · ${nome}`;
      const tit = () => p.locator('#gsheet').getAttribute('aria-label', { timeout: 1500 }).catch(() => ''), limpa = async () => { for (let i = 0; i < 5 && ((await aberta(p)) || (await perg(p))); i++) { if (await perg(p)) await sim(p); else await SAIDAS.X(p); } };
      let bem = true, det = '';
      for (const [s, sai] of saidas) { await abre(); await sleep(300); const t = await tit(); await sai(p); if ((await perg(p)) || (await tit()) === t) { bem = false; det += s + ' '; } await limpa(); }
      check(`${rot}: sem mexer, fecha direto`, bem, det);
      bem = true; det = '';
      for (const [s, sai] of saidas) {
        await abre(); await sleep(300); const t = await tit(); await mexe(); const v = await p.evaluate(() => [...document.querySelectorAll('#gsheet input, #gsheet textarea')].map((e) => e.value).join('|'));
        await sai(p); const n1 = await perg(p), t1 = await p.locator('.sairov b').innerText({ timeout: 800 }).catch(() => ''); if (s === 'X' && nome !== 'comunidade') await foto(p, `pergunta-${nome.replace(/\s/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '')}-${w}-${tema}`);
        await nao(p); const v2 = await p.evaluate(() => [...document.querySelectorAll('#gsheet input, #gsheet textarea')].map((e) => e.value).join('|')), pos = await p.evaluate(() => { const g = document.querySelector('#gsheet'); return g ? g.style.transform : 'fechou'; });
        const n2 = await perg(p); await sai(p); const n3 = await perg(p); await SAIDAS.voltar(p); const n4 = await perg(p), t4 = await tit(); await sai(p); await sim(p); const t5 = await tit(), n5 = await perg(p);
        if (n1 !== 1 || t1 !== 'Descartar o que você escreveu?' || v2 !== v || pos !== '' || n2 || n3 !== 1 || n4 || t4 !== t || t5 === t || n5) { bem = false; det += `${s}:${JSON.stringify([n1, t1, v2 === v, pos, n2, n3, n4, t4 === t, t5 !== t, n5])} `; }
        await limpa();
      }
      check(`${rot}: mexeu, pergunta uma vez; continuar mantém tudo; o voltar continua; descartar fecha só esta janela`, bem, det);
    }
    /* toque duplo no X, e apagar o que digitou */
    await act(p, 'open-fb'); await sleep(300); await p.fill('[data-form=fb] [name=text]', 'abc'); await p.evaluate(() => { const b = document.querySelector('#gsheet .shh [data-action="close-modal"]'); b.click(); b.click(); }); await sleep(400);
    check(`${w} ${tema}: dois toques no X abrem uma pergunta só`, (await perg(p)) === 1, String(await perg(p))); await nao(p);
    await p.fill('[data-form=fb] [name=text]', ''); await SAIDAS.X(p); check(`${w} ${tema}: apagou o que digitou, fecha direto`, !(await perg(p)) && !(await aberta(p, '[data-form=fb]')));
    await act(p, 'open-fb'); await sleep(300); await p.fill('[data-form=fb] [name=text]', 'Sugestão enviada de verdade'); await p.click('[data-form=fb] [type=submit]'); await sleep(900);
    check(`${w} ${tema}: enviar fecha sem perguntar`, !(await perg(p)) && !(await aberta(p, '[data-form=fb]')));
    await act(p, 'new-post'); await p.waitForSelector(TA); await p.fill(TA, TXT); await SAIDAS.X(p); await act(p, 'new-post'); await p.waitForSelector(TA); await foto(p, `rascunho-recuperado-${w}-${tema}`);
    if (await p.locator('.rascl').count()) { const g = await p.evaluate(() => { const l = document.querySelector('.rascl').getBoundingClientRect(), b = document.querySelector('.rascl button').getBoundingClientRect(); return l.right <= innerWidth && b.height >= 44 && document.querySelector('#gsheet').scrollWidth <= document.querySelector('#gsheet').clientWidth; }); check(`${w} ${tema}: a linha do rascunho cabe na tela e o botão tem 44 px`, g); }
    check(`${w} ${tema}: nenhum erro na página`, !p.erros.length, p.erros.join(' | '));
  };
  await Promise.all([parte1(), ...[[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']].map(async ([w, t]) => { const E = await conta('Pessoa Exemplo', w, t); await forms(E, w, t, (w === 390) === (t === 'claro')); await E.c.close(); })]);
  await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
