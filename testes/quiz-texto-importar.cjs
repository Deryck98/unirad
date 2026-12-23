/* Quiz: perguntas só de texto, "Importar várias" (Conferir não grava; Importar grava; repetidas ignoradas; erro de
   uma pergunta não impede as outras), proteção do download das radiografias (só https://upload.wikimedia.org, sem
   redirecionar para outro host, só JPG/PNG/WEBP conferindo os bytes, limite de tamanho) e o botão "Termômetro" na
   bandeja de figurinhas do status.
   Perguntas de teste só no banco local (apagadas no fim). Precisa do wrangler dev em :8787 e da migração 0059 local.
   Antes: falha (não existe tipo texto, nem importação, nem o botão). Depois: passa.  Uso: node testes/quiz-texto-importar.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TXT = (n, extra = '') => `TEMA: Proteção radiológica\nPERGUNTA: Pergunta de teste número ${n} sobre proteção?\nA: Opção um ${n}\nB: Opção dois ${n}\nC: Opção três ${n}\nD: Opção quatro ${n}\nCERTA: B\nEXPLICA: Explicação de teste da pergunta ${n}.${extra}`;

(async () => {
  /* ---------- 1) leitura do texto e proteção do download (sem servidor) ---------- */
  let M = null;
  try { M = await import(path.join(ROOT, 'worker', 'quizimport.js')); } catch (e) { check('existe o leitor da importação (worker/quizimport.js)', false, String(e.message).slice(0, 100)); }
  if (M) {
    const lidas = M.leQuizTexto(`\n\n  tema:   física e técnica  \npergunta:  O que   aumenta o contraste?\n a: kV baixo\nB: kV alto\nc: mAs alto\nD: Distância maior\n  certa:  a \nexplica: Com kV baixo há mais absorção diferencial.\n\n---\n\nTEMA: Anatomia\nPERGUNTA: Curta\nA: x\nB: x\nCERTA: E\nCAMPO ESTRANHO: oi\n---\nPERGUNTA: Qual a incidência desta imagem?\nA: AP\nB: PA\nC: Perfil\nD: Oblíqua\nCERTA: C\nEXPLICA: No perfil as estruturas se sobrepõem.\nIMAGEM: https://upload.wikimedia.org/wikipedia/commons/a/ab/Teste.jpg\nFONTE: https://commons.wikimedia.org/wiki/File:Teste.jpg\nLICENCA: cc-by-sa\nCREDITO: Autor de teste\n`);
    check('lê 3 perguntas separadas por ---, aceitando minúsculas, espaços e linhas em branco', lidas.length === 3, JSON.stringify(lidas.map((q) => q.n)));
    const q1 = lidas[0];
    check('1ª: tema reconhecido, só texto, certa A, sem erros', q1.tema === 'Física e técnica' && q1.tipo === 'texto' && q1.certa === 0 && !q1.erros.length && q1.enunciado === 'O que aumenta o contraste?', JSON.stringify(q1));
    const e2 = lidas[1].erros.join(' | ');
    check('2ª: diz o que falta (pergunta curta, opções C e D, CERTA inválida, EXPLICA, campo desconhecido com a linha)', /PERGUNTA precisa/.test(e2) && /falta a opção C/.test(e2) && /falta a opção D/.test(e2) && /CERTA tem de ser/.test(e2) && /falta a EXPLICA/.test(e2) && /linha \d+: campo/.test(e2) && lidas[1].linha === 14, e2 + ' linha ' + lidas[1].linha);
    check('3ª: com radiografia e licença fora da lista (CC-BY-SA) é erro', lidas[2].tipo === 'img' && /LICENCA: só/.test(lidas[2].erros.join()), lidas[2].erros.join());
    const semFonte = M.leQuizTexto(TXT(1, '\nIMAGEM: https://upload.wikimedia.org/x/a.jpg\nLICENCA: CC0'))[0].erros.join();
    check('com radiografia sem FONTE nem CREDITO: erro daquela pergunta', /falta a FONTE/.test(semFonte) && /falta o CREDITO/.test(semFonte), semFonte);
    const host = M.leQuizTexto(TXT(1, '\nIMAGEM: https://upload.wikimedia.org.exemplo.com/a.jpg\nFONTE: https://exemplo.org\nLICENCA: CC0\nCREDITO: Autor'))[0].erros.join();
    check('IMAGEM de outro host é recusada já na conferência', /só endereços https:\/\/upload\.wikimedia\.org/.test(host), host);
    check('endereço: só https e o host exato', M.imgUrlOk('https://upload.wikimedia.org/a.jpg') && !M.imgUrlOk('http://upload.wikimedia.org/a.jpg') && !M.imgUrlOk('https://upload.wikimedia.org.mal.com/a.jpg')
      && !M.imgUrlOk('https://x@upload.wikimedia.org/a.jpg') && !M.imgUrlOk('https://upload.wikimedia.org:8443/a.jpg') && !M.imgUrlOk('https://commons.wikimedia.org/a.jpg'));
    check('pede ao Wikimedia a miniatura de 1080 px (o tamanho do app)', M.miniaturaDe('https://upload.wikimedia.org/wikipedia/commons/a/ab/Chest.jpg') === 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Chest.jpg/1080px-Chest.jpg');
    /* respostas falsas (sem internet) */
    const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1]);
    const resp = (status, body, h = {}) => new Response(body, { status, headers: h });
    const pedidos = [];
    const falso = (mapa) => async (u, o) => { pedidos.push([u, o && o.redirect]); const f = mapa(u); return typeof f === 'function' ? f() : f; };
    const erro = async (fn) => { try { await fn(); return ''; } catch (e) { return e.message; } };
    const U = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Chest.jpg';
    let r = await M.baixaImagem(U, falso(() => resp(200, JPG, { 'content-type': 'image/jpeg' })));
    check('baixa JPG de verdade (bytes conferidos), sem seguir redirecionamento sozinho', r.ext === 'jpg' && pedidos[0][0].includes('/thumb/') && pedidos[0][1] === 'manual', JSON.stringify(pedidos[0]));
    pedidos.length = 0;
    r = await M.baixaImagem(U, falso((u) => (u.includes('/thumb/') ? resp(404, 'x') : resp(200, JPG, { 'content-type': 'image/jpeg' }))));
    check('sem miniatura: usa o original', r.ext === 'jpg' && pedidos.length === 2 && pedidos[1][0] === U);
    let m = await erro(() => M.baixaImagem(U, falso(() => resp(302, null, { location: 'https://exemplo.com/a.jpg' }))));
    check('redirecionamento para outro host: recusado', /redirecionamento/.test(m), m);
    pedidos.length = 0;
    r = await M.baixaImagem(U, falso((u) => (u.includes('/thumb/') ? resp(302, null, { location: '/wikipedia/commons/a/ab/Chest.jpg' }) : resp(200, JPG, { 'content-type': 'image/jpeg' }))));
    check('redirecionamento no mesmo host: aceito', r.ext === 'jpg');
    m = await erro(() => M.baixaImagem(U, falso(() => resp(200, '<html>oi</html>', { 'content-type': 'text/html' }))));
    check('tipo que não é imagem: recusado', /não é JPG/.test(m), m);
    m = await erro(() => M.baixaImagem(U, falso(() => resp(200, '<html>disfarçado</html>', { 'content-type': 'image/jpeg' }))));
    check('diz que é JPG mas os bytes não são imagem: recusado', /conteúdo do arquivo não é/.test(m), m);
    m = await erro(() => M.baixaImagem(U, falso(() => resp(200, JPG, { 'content-type': 'image/jpeg', 'content-length': '9000000' }))));
    check('maior que o limite (pelo cabeçalho): recusado', /tamanho permitido/.test(m), m);
    const grande = new Uint8Array(1600000); grande.set(JPG);
    m = await erro(() => M.baixaImagem(U, falso(() => resp(200, new ReadableStream({ start(c) { for (let i = 0; i < 16; i++) c.enqueue(grande.subarray(i * 100000, (i + 1) * 100000)); c.close(); } }), { 'content-type': 'image/jpeg' }))));
    check('maior que o limite (sem cabeçalho, para no meio): recusado', /tamanho permitido/.test(m), m);
    m = await erro(() => M.baixaImagem('https://exemplo.com/a.jpg', falso(() => resp(200, JPG, { 'content-type': 'image/jpeg' }))));
    check('endereço de outro host: nem tenta baixar', /só endereços/.test(m), m);
  }

  /* ---------- 2) servidor ---------- */
  try { sql("DELETE FROM pw_log; DELETE FROM quiz_respostas; DELETE FROM quiz_placar; DELETE FROM quiz_perguntas; DELETE FROM config WHERE k LIKE 'quiz:%'"); } catch (e) { check('tabelas do quiz no banco local', false, String(e.message).slice(0, 100)); }
  const br = await chromium.launch();
  const api = (pg, mt, u, b) => pg.evaluate(async ({ mt, u, b }) => { const r = await fetch(u, { method: mt, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { mt, u, b });
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `qt${Math.random().toString(36).slice(2, 9)}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const F = await conta('Fundador Exemplo Importa'), X = await conta('Jogadora Exemplo Texto');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  const conta0 = () => sql('SELECT COUNT(*) AS n FROM quiz_perguntas')[0].n;

  check('quem não é fundador não importa (403)', (await api(X.pg, 'POST', '/api/admin/quiz/importar', { texto: TXT(1) })).s === 403);
  const colado = [TXT(1), TXT(2), TXT(3), TXT(4).replace('CERTA: B', 'CERTA: Z'), TXT(2).replace('Opção um 2', 'Outra um 2'),
    TXT(5, '\nIMAGEM: https://upload.wikimedia.org/wikipedia/commons/a/ab/Imagem_de_teste.jpg\nFONTE: https://commons.wikimedia.org/wiki/File:Imagem_de_teste.jpg\nLICENCA: CC0\nCREDITO: Autor de teste'), TXT(6)].join('\n---\n');
  let r = await api(F.pg, 'POST', '/api/admin/quiz/importar', { texto: colado });
  check('Conferir: lê 7, mostra certas, repetida e com erro', r.s === 200 && r.d.total === 7 && r.d.repetidas === 1 && r.d.comErro === 1 && r.d.certas === 5, JSON.stringify(r.d && { t: r.d.total, c: r.d.certas, r: r.d.repetidas, e: r.d.comErro }));
  check('Conferir: o erro diz a linha e o que está errado', r.d && r.d.itens[3].erros.some((e) => /CERTA/.test(e)) && r.d.itens[3].linha > 1 && /igual à pergunta 2/.test(r.d.itens[4].repetida), JSON.stringify(r.d && r.d.itens[3]));
  check('Conferir NÃO grava nada', conta0() === 0);
  check('texto colado grande demais: recusado', (await api(F.pg, 'POST', '/api/admin/quiz/importar', { texto: 'x'.repeat(200001) })).s === 413);
  check('mais de 100 perguntas: recusado', (await api(F.pg, 'POST', '/api/admin/quiz/importar', { texto: Array.from({ length: 101 }, (_, i) => TXT(i + 100)).join('\n---\n') })).s === 400);
  /* Importar de 5 em 5 (como o app faz) */
  const tot = { importadas: 0, repetidas: 0, comErro: 0, itens: [] };
  for (let de = 1; de <= 7; de += 5) { const g = await api(F.pg, 'POST', '/api/admin/quiz/importar', { texto: colado, gravar: true, de, ate: de + 4 }); if (g.s !== 200) console.log(g.s, JSON.stringify(g.d)); else { tot.importadas += g.d.importadas; tot.repetidas += g.d.repetidas; tot.comErro += g.d.comErro; tot.itens.push(...g.d.itens); } }
  /* a 6ª (com radiografia) não baixa aqui (sem internet no teste): vira erro só dela; as outras entram */
  check('Importar: 4 importadas, 1 repetida ignorada, erros não impedem as outras', tot.importadas === 4 && tot.repetidas === 1 && tot.comErro === 2 && conta0() === 4, JSON.stringify({ ...tot, itens: undefined }));
  check('a com radiografia que não baixou mostra o motivo', tot.itens.some((q) => q.n === 6 && q.erros.some((e) => /^IMAGEM:/.test(e))), JSON.stringify(tot.itens.find((q) => q.n === 6)));
  const gr = sql("SELECT tipo, tema, ativo, img FROM quiz_perguntas");
  check('importadas entram ativas, só texto, com tema e sem imagem', gr.every((q) => q.tipo === 'texto' && q.tema === 'Proteção radiológica' && q.ativo === 1 && q.img === ''), JSON.stringify(gr));
  r = await api(F.pg, 'POST', '/api/admin/quiz/importar', { texto: TXT(1) + '\n---\n' + TXT(3) });
  check('colar de novo: as que já existem aparecem como repetidas', r.d && r.d.repetidas === 2 && r.d.certas === 0, JSON.stringify(r.d && r.d.itens));
  /* cadastro manual só de texto */
  const base = { tipo: 'texto', tema: 'Anatomia', enunciado: 'Qual osso forma o calcanhar?', ops: ['Tálus', 'Calcâneo', 'Navicular', 'Cuboide'], certa: 1, explica: 'O calcâneo é o osso do calcanhar.' };
  check('manual "Só texto": cadastra sem imagem, fonte, licença nem crédito', (await api(F.pg, 'POST', '/api/admin/quiz', base)).s === 201);
  check('manual "Só texto" sem a pergunta: recusado', (await api(F.pg, 'POST', '/api/admin/quiz', { ...base, enunciado: '' })).s === 400);
  check('manual com tema fora da lista: recusado', (await api(F.pg, 'POST', '/api/admin/quiz', { ...base, enunciado: 'Outra pergunta de teste aqui?', tema: 'Futebol' })).s === 400);
  /* o jogo com perguntas de texto */
  r = await api(X.pg, 'GET', '/api/quiz');
  const p1 = r.d && r.d.perguntas && r.d.perguntas[0];
  check('o jogo entrega a pergunta de texto (tipo, tema e enunciado) sem a resposta certa', r.d && r.d.on && p1.tipo === 'texto' && !!p1.enunciado && p1.tema && !p1.resp && JSON.stringify(r.d).indexOf('"certa"') < 0, JSON.stringify(p1));
  r = await api(X.pg, 'POST', '/api/quiz/responder', { ordem: 1, escolha: 1 });
  check('responder uma de texto funciona igual (pontos e explicação)', r.s === 200 && r.d.tipo === 'texto' && !!r.d.enunciado && r.d.resp && typeof r.d.resp.certo === 'boolean' && !!r.d.resp.explica && r.d.ganhou >= 0, JSON.stringify(r.d));

  /* ---------- 3) telas (iPhone 13) ---------- */
  const tela = async (P) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript(() => { try { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); } catch { /* ok */ } });
    const pg = await c.newPage(); const av = []; pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (mm) => { if (/Content Security Policy|Refused to/i.test(mm.text())) av.push(mm.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1500);
    const act = (a, ex = {}) => pg.evaluate(({ a, ex }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, ex); b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }, { a, ex });
    return { c, pg, av, act };
  };
  const J = await tela(X);
  await J.pg.$eval('.qzcard button', (e) => e.click()).catch(() => {}); await sleep(1000);
  await J.pg.$eval('[data-action="qz-prox"]', (e) => e.click()).catch(() => {}); await sleep(700);
  const tx = await J.pg.evaluate(() => { const t = document.querySelector('.qzfull .qztxt'); return { tem: !!t, q: t && t.querySelector('.qzq') && t.querySelector('.qzq').textContent, img: !!document.querySelector('.qzfull .qzimg') }; });
  check('na tela do jogo, a pergunta de texto aparece grande no lugar da radiografia', tx.tem && /Pergunta de teste|calcanhar/.test(tx.q || '') && !tx.img, JSON.stringify(tx));
  check('sem erros na tela do jogo', J.av.length === 0, J.av.join(' | '));
  await J.c.close();

  const T = await tela(F), pg = T.pg;
  await T.act('qz-adm-abrir'); await sleep(1500);
  check('Painel: escolha "Com radiografia" / "Só texto"', await pg.locator('#gsheet [data-action="qz-adm-tipo"]').count() === 2);
  await pg.$eval('[data-action="qz-adm-tipo"][data-v="texto"]', (e) => e.click()); await sleep(400);
  check('"Só texto" não pede imagem, fonte, licença nem crédito', await pg.$('#qzaEn') && !(await pg.$('#qzaFile')) && !(await pg.$('#qzaFonte')) && !(await pg.$('#qzaLic')) && !(await pg.$('#qzaCred')) && !!(await pg.$('#qzaTema')));
  await pg.$eval('[data-action="qz-imp-abrir"]', (e) => e.click()); await sleep(500);
  check('"Importar várias": aviso fixo no topo', /Só radiografias de domínio público, CC0 ou CC-BY, sem nenhum dado de paciente\./.test(await pg.$eval('#gsheet .qzaviso', (e) => e.textContent).catch(() => '')));
  await pg.fill('#qzImpT', [TXT(7), TXT(8).replace('EXPLICA: ', 'EXPLICA: x'), TXT(9).replace(/D: .*\n/, '')].join('\n---\n'));
  await pg.$eval('[data-action="qz-imp-conferir"]', (e) => e.click()); await sleep(1500);
  const conf = await pg.evaluate(() => ({ res: (document.querySelector('.qzimres') || {}).textContent || '', erro: [...document.querySelectorAll('.qzimrow.erro li')].map((l) => l.textContent), botao: (document.querySelector('[data-action="qz-imp-gravar"]') || {}).textContent || '' }));
  check('Conferir mostra quantas certas, a com erro e o erro dela (e que nada foi gravado)', /3 perguntas lidas: 2 certas, 1 com erro/.test(conf.res) && /Nada foi gravado/.test(conf.res) && conf.erro.some((e) => /falta a opção D/.test(e)) && /Importar 2/.test(conf.botao), JSON.stringify(conf));
  check('ainda nada gravado no banco', conta0() === 5);
  await pg.$eval('[data-action="qz-imp-gravar"]', (e) => e.click()); await sleep(2500);
  const fim = await pg.$eval('.qzimres', (e) => e.textContent).catch(() => '');
  check('no fim: "Importadas X, ignoradas Y (repetidas), com erro Z"', /Importadas 2, ignoradas 0 \(repetidas\), com erro 1/.test(fim) && conta0() === 7, fim);
  await pg.goBack(); await sleep(600);
  check('voltar: da importação volta para a lista do quiz (um passo)', await pg.locator('#gsheet [data-action="qz-imp-abrir"]').count() === 1);
  check('sem erros no Painel', T.av.length === 0, T.av.join(' | '));
  await T.c.close();

  /* ---------- 4) status: botão "Termômetro" na bandeja ---------- */
  const S = await tela(F), sp = S.pg;
  const png = Buffer.from(await sp.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d'); x.fillStyle = '#2d6cdf'; x.fillRect(0, 0, 1080, 1920); const b = await new Promise((r) => c.toBlob(r, 'image/png')); return [...new Uint8Array(await b.arrayBuffer())]; }));
  await sp.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await sp.waitForSelector('#snew', { timeout: 8000 }); await sleep(500);
  await sp.setInputFiles('#snFile', { name: 'plantao.png', mimeType: 'image/png', buffer: png }); await sp.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
  await sp.$eval('#sed [data-action="sx-fig"]', (e) => e.click()); await sleep(600);
  const pil = await sp.$$eval('#sxFig .sxpil', (b) => b.map((x) => x.dataset.action));
  const iS = pil.indexOf('sx-sld'), iT = pil.indexOf('sx-termo'), iC = pil.indexOf('sx-cnt');
  check('bandeja de figurinhas: botão "Termômetro" entre Deslizante e Contagem', iT > 0 && iS === iT - 1 && iC === iT + 1, pil.join());
  await sp.$eval('#sxFig [data-action="sx-termo"]', (e) => e.click()).catch(() => {}); await sleep(600);
  const ed = await sp.evaluate(() => ({ q: (document.getElementById('sxSldQ') || {}).value, e: (document.querySelector('.sxsldemo .on') || {}).dataset }));
  check('tocar em "Termômetro" abre o deslizante com "Como está o plantão hoje?" e o 🔥', ed.q === 'Como está o plantão hoje?' && ed.e && ed.e.e === '🔥', JSON.stringify(ed));
  await S.c.close();

  try { sql("DELETE FROM quiz_respostas; DELETE FROM quiz_placar; DELETE FROM quiz_perguntas; DELETE FROM config WHERE k LIKE 'quiz:%'"); } catch { /* ok */ }
  await br.close();
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
