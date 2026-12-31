/* Desafio por link no quiz + lista "Desafiar um colega" + cartão do quiz no status + cartão do Início que recolhe.
   Perguntas e contas de teste só no banco local (as perguntas são apagadas no fim). Precisa do wrangler dev em :8787
   e da migração 0061 local. Antes: falha (não existe desafio, nem cartão, nem selinho). Depois: passa.
   Uso: node testes/desafio-quiz.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const limpaLimites = () => { try { sql('DELETE FROM pw_log'); } catch { /* ok */ } };

(async () => {
  limpaLimites();
  const agora = Date.now();
  /* 10 perguntas de texto (a certa é sempre a B) */
  sql(`DELETE FROM quiz_perguntas WHERE id LIKE 'qdteste-%'; DELETE FROM config WHERE k = 'quiz:dia'`);
  for (let i = 1; i <= 10; i++) sql(`INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, tipo, tema, enunciado) VALUES ('qdteste-${i}', '', '[\\"Um ${i}\\",\\"Dois ${i}\\",\\"Tres ${i}\\",\\"Quatro ${i}\\"]', 1, 'Explicacao ${i}', '', '', '', 1, ${agora + i}, 'texto', 'Proteção radiológica', 'Pergunta de teste ${i}?')`);
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const api = (pg, mt, u, b) => pg.evaluate(async ({ mt, u, b }) => { const r = await fetch(u, { method: mt, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { mt, u, b });
  const conta = async (nome) => {
    limpaLimites();
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `qd${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d.user.id, nome };
  };
  const A = await conta('Marina Exemplo'), Bb = await conta('Júlio Exemplo'), C = await conta('Carla Exemplo'), D = await conta('Davi Exemplo');
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${A.id}','${Bb.id}','${C.id}','${D.id}')`);

  /* ---------- 1 contra 1 ---------- */
  let r = await api(A.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' });
  const id1 = r.d && r.d.id;
  check('cria 1 contra 1 com código de 20 letras/números e link /desafio/CÓDIGO', r.s === 201 && /^[A-Za-z0-9]{20}$/.test(id1 || '') && r.d.url.endsWith('/desafio/' + id1), JSON.stringify(r));
  const pubAntes = sql(`SELECT COUNT(*) AS n FROM quiz_desafio_jog WHERE desafio_id = '${id1}'`)[0].n;
  const anon = await br.newContext({ serviceWorkers: 'block' }); const pga = await anon.newPage(); await pga.goto(B + '/api/health');
  r = await api(pga, 'GET', '/api/pub/desafio/' + id1);
  check('sem conta: convite mostra quem desafiou, 5 perguntas, prazo', r.s === 200 && r.d.desafio.dono === 'Marina Exemplo' && r.d.desafio.n === 5 && r.d.desafio.falta > 23 * 3600000, JSON.stringify(r.d));
  check('abrir o link não grava nada', sql(`SELECT COUNT(*) AS n FROM quiz_desafio_jog WHERE desafio_id = '${id1}'`)[0].n === pubAntes);
  r = await api(pga, 'GET', '/api/pub/desafio/ABCDEFGHIJKLMNOPQRST');
  check('código que não existe: mensagem clara', r.s === 404 && /não existe/.test(r.d.error), JSON.stringify(r));
  r = await api(Bb.pg, 'GET', '/api/quiz/desafio/' + id1);
  check('com conta, antes de aceitar: vê o convite e nenhuma pergunta nem resposta', r.s === 200 && r.d.dono.nome === 'Marina Exemplo' && !r.d.entrou && !r.d.perguntas && !JSON.stringify(r.d).includes('certa'), JSON.stringify(r.d).slice(0, 200));
  r = await api(Bb.pg, 'POST', `/api/quiz/desafio/${id1}/aceitar`);
  check('aceitar', r.s === 200 && r.d.ok);
  r = await api(Bb.pg, 'GET', '/api/quiz/desafio/' + id1);
  check('as 5 perguntas chegam sem a resposta certa', r.d.perguntas.length === 5 && r.d.perguntas.every((p) => p && !p.resp) && !JSON.stringify(r.d.perguntas).includes('"certa"'), JSON.stringify(r.d.perguntas[0]));
  const idsB = r.d.perguntas.map((p) => p.enunciado);
  const rA = await api(A.pg, 'GET', '/api/quiz/desafio/' + id1);
  check('as MESMAS 5 perguntas para os dois', JSON.stringify(rA.d.perguntas.map((p) => p.enunciado)) === JSON.stringify(idsB));
  r = await api(Bb.pg, 'POST', `/api/quiz/desafio/${id1}/aceitar`);
  check('não entra duas vezes', r.s === 200 && r.d.ja);
  r = await api(A.pg, 'POST', `/api/quiz/desafio/${id1}/aceitar`);
  check('quem criou não se desafia (já está dentro)', r.s === 200 && r.d.ja);
  r = await api(C.pg, 'POST', `/api/quiz/desafio/${id1}/aceitar`);
  check('1 contra 1 cheio: terceira pessoa não entra', r.s === 409 && /cheio/.test(r.d.error), JSON.stringify(r));
  const plB0 = sql(`SELECT pts_semana FROM quiz_placar WHERE user_id = '${Bb.id}'`);
  r = await api(Bb.pg, 'POST', `/api/quiz/desafio/${id1}/responder`, { ordem: 1, escolha: 1 });
  check('responder: a certa e a explicação só depois de responder', r.s === 200 && r.d.resp.certo && r.d.resp.certa === 1 && /Explicacao/.test(r.d.resp.explica), JSON.stringify(r.d));
  r = await api(Bb.pg, 'POST', `/api/quiz/desafio/${id1}/responder`, { ordem: 1, escolha: 0 });
  check('responder de novo a mesma: vale a primeira', r.d.resp.certo && r.d.resp.escolha === 1, JSON.stringify(r.d.resp));
  for (let o = 2; o <= 5; o++) r = await api(Bb.pg, 'POST', `/api/quiz/desafio/${id1}/responder`, { ordem: o, escolha: o === 5 ? 0 : 1 });
  check('5ª resposta termina a parte da pessoa', r.d.fim === true);
  r = await api(Bb.pg, 'GET', '/api/quiz/desafio/' + id1);
  check('esperando o outro: sem placar ainda', r.d.terminou && !r.d.resultado && !r.d.placar && r.d.espera === 1, JSON.stringify(r.d).slice(0, 200));
  for (let o = 1; o <= 5; o++) await api(A.pg, 'POST', `/api/quiz/desafio/${id1}/responder`, { ordem: o, escolha: o <= 2 ? 1 : 2 });
  r = await api(Bb.pg, 'GET', '/api/quiz/desafio/' + id1);
  const pB = r.d.placar || [];
  check('todos jogaram: placar com vencedor (Júlio 4 x 2 Marina)', r.d.resultado && pB[0].eu && pB[0].acertos === 4 && pB[0].pontos === 40 && pB[1].nome === 'Marina Exemplo' && pB[1].acertos === 2, JSON.stringify(pB));
  check('"Ver as respostas": a certa de cada pergunta depois do resultado', r.d.perguntas.every((p) => p.resp && p.resp.certa === 1));
  await sleep(800);
  const nres = sql(`SELECT user_id FROM notifications WHERE type = 'qdres' AND ref = '${id1}'`).map((x) => x.user_id).sort();
  check('sino: "saiu o resultado" para os dois', JSON.stringify(nres) === JSON.stringify([A.id, Bb.id].sort()), JSON.stringify(nres));
  limpaLimites();
  r = await api(Bb.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1', revanche: id1 });
  const novas = sql(`SELECT perguntas FROM quiz_desafios WHERE id = '${r.d.id}'`)[0].perguntas, velhas = sql(`SELECT perguntas FROM quiz_desafios WHERE id = '${id1}'`)[0].perguntas;
  check('revanche: 5 perguntas DIFERENTES das do desafio anterior', r.s === 201 && JSON.parse(novas).length === 5 && JSON.parse(novas).every((q) => !JSON.parse(velhas).includes(q)), JSON.stringify([novas, velhas]));
  sql(`DELETE FROM quiz_desafios WHERE id = '${r.d.id}'; DELETE FROM quiz_desafio_jog WHERE desafio_id = '${r.d.id}'`);
  const plB1 = sql(`SELECT pts_semana FROM quiz_placar WHERE user_id = '${Bb.id}'`);
  check('pontos do desafio NÃO somam no ranking da semana', JSON.stringify(plB0) === JSON.stringify(plB1), JSON.stringify([plB0, plB1]));

  /* ---------- convite pelo chat / lista de colegas / "Não aceitar desafios" ---------- */
  limpaLimites();
  r = await api(A.pg, 'POST', '/api/quiz/desafio', { tipo: 'grupo', max: 3 });
  const id2 = r.d.id;
  check('cria grupo de 3 (contando com quem cria)', r.s === 201 && r.d.max === 3);
  r = await api(D.pg, 'POST', '/api/quiz/desafio/config', { sem: true });
  check('"Não aceitar desafios" ligado', r.s === 200 && r.d.semDesafio === true);
  r = await api(A.pg, 'GET', '/api/quiz/desafio/colegas');
  const nomes = (r.d.people || []).map((x) => x.id);
  const rD = await api(A.pg, 'GET', '/api/quiz/desafio/colegas?q=davi exemplo'), rC = await api(A.pg, 'GET', '/api/quiz/desafio/colegas?q=carla exemplo');
  check('lista de colegas: não mostra quem marcou "Não aceitar desafios" nem eu', !nomes.includes(D.id) && !nomes.includes(A.id) && !rD.d.people.some((x) => x.id === D.id) && rC.d.people.some((x) => x.id === C.id), String(nomes.length));
  check('lista de colegas: quem já conversou/segue vem primeiro', (r.d.people || []).findIndex((x) => !x.perto) === -1 || (r.d.people || []).slice(0, (r.d.people || []).findIndex((x) => !x.perto)).every((x) => x.perto));
  r = await api(A.pg, 'GET', '/api/quiz/desafio/colegas?q=carla');
  check('busca na lista de colegas', r.d.people.length >= 1 && r.d.people.every((x) => /carla/i.test(x.name)), JSON.stringify(r.d.people.slice(0, 3)));
  r = await api(A.pg, 'POST', `/api/quiz/desafio/${id2}/convidar`, { userId: D.id });
  check('não dá para desafiar quem marcou "Não aceitar desafios"', r.s === 403, JSON.stringify(r));
  r = await api(D.pg, 'POST', `/api/quiz/desafio/${id2}/aceitar`);
  check('pelo link, quem marcou "Não aceitar" não participa', r.s === 403 && /Não aceitar desafios/.test(r.d.error));
  r = await api(D.pg, 'GET', '/api/quiz/desafio/' + id2);
  check('o link mostra que a pessoa não participa', r.d.semDesafio === true);
  r = await api(A.pg, 'POST', `/api/quiz/desafio/${id2}/convidar`, { userId: C.id });
  await sleep(600);
  const ndes = sql(`SELECT actor_name, snippet FROM notifications WHERE type = 'qdesafio' AND ref = '${id2}' AND user_id = '${C.id}'`);
  check('sino: "te desafiou" com o tempo que falta', r.s === 200 && ndes.length === 1 && ndes[0].actor_name === 'Marina Exemplo' && /falta 2[34] h/.test(ndes[0].snippet), JSON.stringify(ndes));
  /* um aviso por desafio: mandar de novo não cria outro (há pouco: "já enviou"; depois: só atualiza a hora) */
  r = await api(A.pg, 'POST', `/api/quiz/desafio/${id2}/convidar`, { userId: C.id });
  let nC = sql(`SELECT actor_id, created_at FROM notifications WHERE type = 'qdesafio' AND ref = '${id2}' AND user_id = '${C.id}'`);
  check('mandar o mesmo desafio de novo logo depois: "já enviou", sem aviso repetido', r.s === 200 && r.d.repetido === true && nC.length === 1, JSON.stringify([r, nC.length]));
  check('o aviso leva a foto de quem desafiou (perfil público)', nC[0].actor_id === A.id, JSON.stringify(nC));
  sql(`UPDATE notifications SET created_at = created_at - 3600000, read = 1 WHERE type = 'qdesafio' AND ref = '${id2}' AND user_id = '${C.id}'`);
  r = await api(A.pg, 'POST', `/api/quiz/desafio/${id2}/convidar`, { userId: C.id });
  const nC2 = sql(`SELECT created_at, read FROM notifications WHERE type = 'qdesafio' AND ref = '${id2}' AND user_id = '${C.id}'`);
  check('mandar de novo mais tarde atualiza a hora do mesmo aviso (continua 1 só)', r.s === 200 && !r.d.repetido && nC2.length === 1 && nC2[0].created_at > nC[0].created_at && nC2[0].read === 0, JSON.stringify(nC2));
  /* perfil privado e quem recebe não segue: "Um colega", sem id de quem desafiou */
  sql(`UPDATE users SET is_private = 1 WHERE id = '${A.id}'`);
  r = await api(A.pg, 'POST', `/api/quiz/desafio/${id2}/convidar`, { userId: Bb.id });
  const nB = sql(`SELECT actor_id, actor_name FROM notifications WHERE type = 'qdesafio' AND ref = '${id2}' AND user_id = '${Bb.id}'`);
  check('perfil privado (e quem recebe não segue): "Um colega", sem revelar quem', nB.length === 1 && nB[0].actor_id === null && nB[0].actor_name === 'Um colega', JSON.stringify(nB));
  sql(`UPDATE users SET is_private = 0 WHERE id = '${A.id}'`);
  /* grupo: C esconde o nome; B e C entram; C joga primeiro e B recebe "sua vez" */
  await api(C.pg, 'POST', '/api/quiz/esconder', { v: true });
  await api(Bb.pg, 'POST', `/api/quiz/desafio/${id2}/aceitar`); await api(C.pg, 'POST', `/api/quiz/desafio/${id2}/aceitar`);
  for (let o = 1; o <= 5; o++) await api(C.pg, 'POST', `/api/quiz/desafio/${id2}/responder`, { ordem: o, escolha: 1 });
  await sleep(600);
  const nvez = sql(`SELECT user_id, actor_name FROM notifications WHERE type = 'qdvez' AND ref = '${id2}'`);
  check('grupo: "jogou o desafio do grupo, sua vez" para quem ainda não jogou (com nome escondido)', nvez.length === 2 && nvez.every((x) => x.actor_name === 'Um colega') && nvez.some((x) => x.user_id === Bb.id) && nvez.some((x) => x.user_id === A.id), JSON.stringify(nvez));
  /* prazo acaba: a rotina fecha e o placar mostra quem não jogou a tempo */
  sql(`UPDATE quiz_desafios SET expira_em = ${Date.now() - 1000} WHERE id = '${id2}'`);
  await fetch(B + '/__scheduled?cron=*/10+*+*+*+*').catch(() => {}); await sleep(2500);
  check('prazo acabou: a rotina de 10 min fecha o desafio', sql(`SELECT fechado FROM quiz_desafios WHERE id = '${id2}'`)[0].fechado === 1);
  r = await api(Bb.pg, 'GET', '/api/quiz/desafio/' + id2);
  const P2 = r.d.placar || [];
  check('placar do grupo: "Colega anônimo" para quem escondeu o nome; quem não jogou fica sem posição', r.d.resultado && P2[0].nome === 'Colega anônimo' && !P2[0].id && P2.filter((x) => !x.jogou).length === 2 && P2.find((x) => x.eu).pos === null, JSON.stringify(P2));
  r = await api(Bb.pg, 'POST', `/api/quiz/desafio/${id2}/responder`, { ordem: 1, escolha: 1 });
  check('link expirado: não dá mais para jogar', r.s === 410, JSON.stringify(r));
  r = await api(D.pg, 'GET', '/api/quiz/desafio/' + id2);
  check('link expirado: mostra que acabou', r.d.vencido === true);
  /* limite de 5 por dia */
  let s429 = null;
  for (let i = 0; i < 6; i++) { limpaLimites(); const x = await api(A.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' }); if (x.s === 429) { s429 = x; break; } }
  const criados = sql(`SELECT COUNT(*) AS n FROM quiz_desafios WHERE dono_id = '${A.id}'`)[0].n;
  check('limite de 5 desafios criados por dia', s429 && /5 desafios hoje/.test(s429.d.error) && criados === 5, JSON.stringify([criados, s429 && s429.d]));
  limpaLimites();
  r = await api(C.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' }); await api(C.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' }); await api(C.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' });
  r = await api(C.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' });
  check('limite por hora para criar', r.s === 429, JSON.stringify(r));
  /* limpeza: desafio vencido há mais de 7 dias é apagado com tudo */
  sql(`UPDATE quiz_desafios SET expira_em = ${Date.now() - 8 * 86400000} WHERE id = '${id1}'`);
  await fetch(B + '/__scheduled?cron=*/10+*+*+*+*').catch(() => {}); await sleep(2500);
  check('limpeza automática dos vencidos (com jogadas e respostas)', sql(`SELECT (SELECT COUNT(*) FROM quiz_desafios WHERE id = '${id1}') + (SELECT COUNT(*) FROM quiz_desafio_jog WHERE desafio_id = '${id1}') + (SELECT COUNT(*) FROM quiz_desafio_resp WHERE desafio_id = '${id1}') AS n`)[0].n === 0);

  /* ---------- telas (iPhone 13) ---------- */
  limpaLimites();
  r = await api(A.pg, 'POST', '/api/quiz/desafio/config', { sem: false });
  sql(`DELETE FROM quiz_desafios WHERE dono_id = '${A.id}' AND id NOT IN ('${id2}')`);
  const id3 = (await api(A.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' })).d.id;
  const tela = async (P, url = '/', pc = false) => {
    const cx = await br.newContext(pc ? { viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' } : { ...devices['iPhone 13'], serviceWorkers: 'block' }); if (P) await cx.addCookies(await P.c.cookies());
    await cx.addInitScript(() => { try { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch { /* ok */ } });
    const pg = await cx.newPage(); await pg.goto(B + url); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1500);
    return { cx, pg };
  };
  let t = await tela(null, '/desafio/' + id3);
  const txt0 = await t.pg.evaluate(() => document.body.innerText);
  check('sem conta: tela do convite com "Criar conta e jogar" e "Já tenho conta: entrar"', /Marina Exemplo te desafiou/.test(txt0) && /Criar conta e jogar/.test(txt0) && /Já tenho conta: entrar/.test(txt0), txt0.slice(0, 200));
  await t.pg.click('[data-action="go-login"]'); await sleep(500);
  await t.pg.fill('input[type=email]', `qd1x${stamp}@exemplo.com`); await t.pg.fill('input[type=password]', 'senha12345');
  await t.pg.evaluate(() => { const f = document.querySelector('form'); if (f) f.requestSubmit(); }); await sleep(3500);
  const txt1 = await t.pg.evaluate(() => (document.querySelector('.qdsheet') || {}).innerText || '');
  check('depois de entrar, volta direto para o desafio', /te desafiou/.test(txt1) && /Aceitar e jogar/.test(txt1), txt1.slice(0, 200));
  await t.pg.click('[data-action="qd-aceitar"]'); await sleep(1500);
  const jogo = await t.pg.evaluate(() => ({ t: (document.querySelector('.qdsheet') || {}).innerText || '', ops: document.querySelectorAll('[data-action="qd-op"]').length, prog: document.querySelectorAll('.qdprog i').length, cor: (document.querySelector('.qdsheet') || {}).className || '' }));
  check('aceitar e jogar: pergunta no visual colorido, 4 opções, 5 passos', jogo.ops === 4 && jogo.prog === 5 && /1 de 5/.test(jogo.t) && /qzt-/.test(jogo.cor), JSON.stringify(jogo).slice(0, 200));
  await t.cx.close();
  /* A: espera -> link -> compartilhar com logos -> Chat UniRad (lista com busca e "Mandar por link") */
  limpaLimites();
  const id4 = (await api(A.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' })).d.id;
  for (let o = 1; o <= 5; o++) await api(A.pg, 'POST', `/api/quiz/desafio/${id4}/responder`, { ordem: o, escolha: 1 });
  t = await tela(A, '/desafio/' + id4);
  const dono = await t.pg.evaluate(() => (document.querySelector('.qdsheet') || {}).innerText || '');
  check('o dono abre o próprio link: tela "Seu desafio" com quem jogou, tempo e compartilhar', /Seu desafio/.test(dono) && /falta/.test(dono) && /1 de 2 já jogaram/.test(dono) && /Compartilhar o link/.test(dono) && /lugar livre/.test(dono), dono.slice(0, 300));
  await t.pg.click('[data-action="qd-link"]'); await sleep(500);
  const lk = await t.pg.evaluate(() => ({ t: document.querySelector('.qdsheet').innerText, wa: !!document.querySelector('.qdshi.wa svg'), ig: !!document.querySelector('.qdshi.ig svg') }));
  check('tela do link: WhatsApp e Instagram com o ícone de cada um, Chat UniRad, Mais e Copiar', lk.wa && lk.ig && /Chat UniRad/.test(lk.t) && /Mais/.test(lk.t) && /Copiar/.test(lk.t) && lk.t.includes('/desafio/' + id4), JSON.stringify(lk).slice(0, 200));
  /* desde os pedidos de mensagem, o convite vai pelo chat para quem se segue (para quem não segue, só pelo sino) */
  sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${A.id}','${C.id}',${Date.now()},'ok'), ('${C.id}','${A.id}',${Date.now()},'ok')`);
  await t.pg.click('[data-action="qd-chat"]'); await sleep(1500);
  const ls = await t.pg.evaluate(() => ({ busca: !!document.getElementById('qdBusca'), link: !!document.querySelector('[data-action="qd-porlink"]'), n: document.querySelectorAll('#sharelist [data-action="shareto-send"]').length, t: document.getElementById('sharelist').innerText }));
  check('lista "Desafiar um colega": busca no topo e "Mandar por link"', ls.busca && ls.link && ls.n > 0, JSON.stringify(ls).slice(0, 160));
  await t.pg.fill('#qdBusca', 'carl'); await sleep(1500);
  const fl = await t.pg.evaluate(() => [...document.querySelectorAll('#sharelist [data-action="shareto-send"]')].map((b) => b.innerText));
  check('a busca filtra enquanto digita', fl.length >= 1 && fl.every((x) => /carl/i.test(x)), JSON.stringify(fl));
  await t.pg.click('#sharelist [data-action="shareto-send"]'); await sleep(1500);
  const msg = sql(`SELECT m.text FROM messages m JOIN convs c ON c.id = m.conv_id WHERE (c.user_a = '${A.id}' OR c.user_b = '${A.id}') ORDER BY m.created_at DESC LIMIT 1`);
  check('enviar pelo chat manda o link do desafio', msg.length && msg[0].text.includes('/desafio/' + id4), JSON.stringify(msg));
  await t.cx.close();
  /* quem recebe vê um cartão no chat (sem o link comprido) e "Aceitar e jogar" abre a tela do desafio */
  const cvr = await api(A.pg, 'POST', '/api/chats', { userId: C.id }), cv = cvr.d.id;
  await api(A.pg, 'POST', `/api/chats/${cv}/messages`, { text: msg[0].text });
  t = await tela(C, '/?go=chat:' + cv); await sleep(1000);
  const bol = await t.pg.evaluate(() => { const b = document.querySelector('.qdbolha'); return b ? { t: b.innerText, link: b.closest('.bub').innerText.includes('/desafio/') } : null; });
  check('chat: convite vira cartão "⚔️ Desafio no Que exame é esse?" sem o link comprido', bol && /Desafio no Que exame é esse\?/.test(bol.t) && /5 perguntas · vale por 24 horas/.test(bol.t) && /Aceitar e jogar/.test(bol.t) && !bol.link, JSON.stringify(bol));
  await t.pg.click('.qdbolha [data-action="qd-abrir"]'); await sleep(1800);
  const ab = await t.pg.evaluate(() => ({ m: !!document.querySelector('.qdsheet'), t: (document.querySelector('.qdsheet') || {}).innerText || '' }));
  check('tocar em "Aceitar e jogar" no chat abre o desafio dentro do app', ab.m && /te desafiou/.test(ab.t), JSON.stringify(ab).slice(0, 200));
  await t.pg.evaluate(() => document.querySelector('[data-action="close-modal"]').click()); await sleep(600);
  /* link de desafio num comentário ou publicação: abre dentro do app (não a tela "Você vai sair do UniRad") */
  const pidL = (await api(C.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Quem topa? https://unirad.app.br/desafio/' + id4 })).d.id;
  await t.pg.goto(B + '/?post=' + pidL); await t.pg.waitForFunction(() => document.querySelector('main')); await sleep(2500);
  await t.pg.locator(`[data-action="open-link"][data-url*="${id4}"]`).last().click(); await sleep(1800);
  const ab2 = await t.pg.evaluate(() => ({ qd: !!document.querySelector('.qdsheet'), sair: /Você vai sair do UniRad/.test(document.body.innerText) }));
  check('link unirad.app.br/desafio/… num post ou comentário abre dentro do app', ab2.qd && !ab2.sair, JSON.stringify(ab2));
  await t.cx.close();
  sql(`DELETE FROM posts WHERE id = '${pidL}'`);
  const swTxt = require('fs').readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('o app instalado não serve a cópia da página em /desafio/… (abria sem estilo)', /startsWith\('\/desafio\/'\)\) return;/.test(swTxt));

  /* ---------- cartão do Início que recolhe + cartão no status ---------- */
  t = await tela(Bb); check('celular: sem o cartão grande no Início (v373)', !(await t.pg.$('#qzCard, .qzselo'))); await t.cx.close();
  /* no computador o cartão continua no lugar */
  t = await tela(Bb, '/', true);
  let h = await t.pg.evaluate(() => ({ card: !!document.getElementById('qzCard'), selo: !!document.querySelector('.qzselo') }));
  check('ainda não jogou: cartão do quiz aberto por padrão', h.card && !h.selo, JSON.stringify(h));
  const alt0 = await t.pg.evaluate(() => document.querySelector('main').scrollHeight);
  await t.pg.click('[data-action="qz-recolher"]'); await sleep(700);
  h = await t.pg.evaluate(() => { const s = document.querySelector('.qzselo'); return { card: !!document.getElementById('qzCard'), selo: !!s, dot: !!(s && s.querySelector('.qzdot')), txt: s ? s.innerText : '', pos: s ? getComputedStyle(s).position : '', salvo: localStorage.getItem('unirad-quiz-recolhe') }; });
  check('recolher: vira faixa pequena com 🔥 e bolinha vermelha (ainda não jogou), escolha salva no aparelho', !h.card && h.selo && h.dot && /🔥/.test(h.txt) && /"rec":true/.test(h.salvo || ''), JSON.stringify(h));
  const fx = await t.pg.evaluate(async () => {
    const s = document.querySelector('.qzselo'), f = s.closest('.qzfaixa'); let el = s, fixo = false;
    while (el && el !== document.body) { if (['fixed', 'sticky'].includes(getComputedStyle(el).position)) fixo = true; el = el.parentElement; }
    const r0 = s.getBoundingClientRect(); const st = document.scrollingElement; st.scrollTop = 120; await new Promise((ok) => setTimeout(ok, 300)); const r1 = s.getBoundingClientRect(); st.scrollTop = 0;
    const tabs = document.querySelector('.feedtabs, .tabs, [role="tablist"]');
    return { faixa: !!f, fixo, rola: Math.round(r0.top - r1.top), direita: Math.round(document.querySelector('main').getBoundingClientRect().right - r0.right), acimaDasAbas: tabs ? r0.bottom <= tabs.getBoundingClientRect().top + 1 : null };
  });
  check('a faixa fica no lugar do cartão (à direita, acima das abas), sem nada fixo, e rola junto com a página', fx.faixa && !fx.fixo && fx.rola > 50 && fx.direita < 30 && fx.acimaDasAbas !== false, JSON.stringify(fx));
  await t.pg.reload(); await t.pg.waitForFunction(() => document.querySelector('main')); await sleep(1500);
  check('a escolha continua depois de abrir o app de novo', await t.pg.evaluate(() => !!document.querySelector('.qzselo') && !document.getElementById('qzCard')));
  await t.pg.click('.qzselo'); await sleep(500);
  const alt1 = await t.pg.evaluate(() => document.querySelector('main').scrollHeight);
  check('tocar no selinho abre o cartão de novo (mesma altura de antes)', await t.pg.evaluate(() => !!document.getElementById('qzCard') && !document.querySelector('.qzselo')) && Math.abs(alt1 - alt0) < 4, JSON.stringify([alt0, alt1]));
  await t.cx.close();
  /* B joga as 3 do dia */
  for (let o = 1; o <= 3; o++) await api(Bb.pg, 'POST', '/api/quiz/responder', { ordem: o, escolha: 1 });
  await Bb.pg.evaluate(() => localStorage.removeItem('unirad-quiz-recolhe'));
  t = await tela(Bb, '/', true);
  h = await t.pg.evaluate(() => { const s = document.querySelector('.qzselo'); return { card: !!document.getElementById('qzCard'), selo: !!s, dot: !!(s && s.querySelector('.qzdot')) }; });
  check('depois de jogar ("Volte amanhã"): já aparece recolhido, sem bolinha', !h.card && h.selo && !h.dot, JSON.stringify(h));
  await t.pg.evaluate(() => { const d = new Date(Date.now() - 86400000 - 3 * 3600000).toISOString().slice(0, 10); localStorage.setItem('unirad-quiz-recolhe', JSON.stringify({ dia: d, rec: true })); });
  await t.pg.reload(); await t.pg.waitForFunction(() => document.querySelector('main')); await sleep(1500);
  check('escolha de outro dia não vale: segue o padrão do dia', await t.pg.evaluate(() => !!document.querySelector('.qzselo')));
  /* cartão no status */
  await t.cx.close(); t = await tela(Bb);
  await t.pg.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'qz-abrir'; document.body.appendChild(b); b.click(); b.remove(); }); await sleep(1200);
  await t.pg.click('[data-action="qz-status"]'); await sleep(2500);
  let cs = await t.pg.evaluate(() => ({ sw: [...document.querySelectorAll('[data-action="qzc-chave"] .qzctx b')].map((b) => b.innerText), on: [...document.querySelectorAll('[data-action="qzc-chave"]')].map((b) => b.getAttribute('aria-checked')), img: (document.getElementById('qzcImg') || {}).src || '' }));
  check('tela do cartão: miniatura e 4 chaves (sequência, pontos, ranking, acertos)', cs.sw.join('|') === 'Sequência de dias|Pontos da semana|Minha posição no ranking|Total de acertos' && cs.img.startsWith('data:image/jpeg'), JSON.stringify(cs).slice(0, 200));
  const img0 = cs.img;
  await t.pg.click('[data-action="qzc-chave"][data-k="ac"]'); await sleep(1200);
  const img1 = await t.pg.evaluate(() => document.getElementById('qzcImg').src);
  check('ligar uma chave muda o cartão na hora', img1 !== img0 && img1.startsWith('data:image/jpeg'));
  check('lembra a última escolha das chaves', /"ac":true/.test(await t.pg.evaluate(() => localStorage.getItem('unirad-quiz-cartao')) || ''));
  const dim = await t.pg.evaluate(() => new Promise((res) => { const im = new Image(); im.onload = () => res([im.width, im.height]); im.src = document.getElementById('qzcImg').src; }));
  check('cartão em 9:16 (1080 × 1920)', dim[0] === 1080 && dim[1] === 1920, JSON.stringify(dim));
  for (const k2 of ['seq', 'pts', 'ac']) { const on = await t.pg.getAttribute(`[data-action="qzc-chave"][data-k="${k2}"]`, 'aria-checked'); if (on === 'true') { await t.pg.click(`[data-action="qzc-chave"][data-k="${k2}"]`); await sleep(500); } }
  const vazio = await t.pg.evaluate(() => { const b = document.querySelector('[data-action="qzc-postar"]'); return [b.disabled, b.innerText]; });
  check('sem nenhuma chave: não deixa postar', vazio[0] && /pelo menos um/.test(vazio[1]), JSON.stringify(vazio));
  await t.pg.click('[data-action="qzc-chave"][data-k="seq"]'); await sleep(1000);
  const st0 = sql(`SELECT COUNT(*) AS n FROM stories WHERE user_id = '${Bb.id}'`)[0].n;
  await t.pg.click('[data-action="qzc-postar"]'); await sleep(3000);
  const st = sql(`SELECT image, text FROM stories WHERE user_id = '${Bb.id}' ORDER BY created_at DESC LIMIT 1`);
  check('"Postar no status": o cartão vira foto 9:16 no status, sem texto com nome', sql(`SELECT COUNT(*) AS n FROM stories WHERE user_id = '${Bb.id}'`)[0].n === st0 + 1 && /_1080x1920\.jpg$/.test(st[0].image || '') && !st[0].text, JSON.stringify(st));
  await t.cx.close();

  await br.close();
  sql(`DELETE FROM quiz_perguntas WHERE id LIKE 'qdteste-%'; DELETE FROM config WHERE k = 'quiz:dia'`);
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
