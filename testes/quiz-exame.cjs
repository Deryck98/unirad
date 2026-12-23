/* Quiz "Que exame é esse?" (diversão B3).
   - sem perguntas cadastradas: nada aparece (cartão escondido);
   - Painel do fundador cadastra a pergunta com imagem enviada pelo caminho de fotos, 4 opções, a certa, explicação,
     fonte (https), licença livre (domínio público, CC0 ou CC-BY) e crédito obrigatórios; quem não é fundador não cadastra;
   - a resposta certa NUNCA vai para o celular antes de responder; uma resposta por pergunta por dia; pontos uma vez;
   - sequência de dias, medalhas, ranking da semana (Brasil e região), "Esconder meu nome" vira "Colega anônimo";
   - lembrete às 17h (Brasília) só para quem tem sequência de 2+ dias e não jogou hoje, uma vez por dia;
   - tela: cartão no Início, tela cheia com crédito e licença, explicação depois de responder, atalho no Perfil.
   As 3 perguntas de teste ficam só no banco local (imagens geradas aqui, marcadas "IMAGEM DE TESTE").
   Antes: falha (não existe). Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/quiz-exame.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const diaBr = (t = Date.now()) => new Date(t - 3 * 3600000).toISOString().slice(0, 10);

(async () => {
  try { sql("DELETE FROM pw_log; DELETE FROM quiz_respostas; DELETE FROM quiz_placar; DELETE FROM quiz_perguntas; DELETE FROM config WHERE k LIKE 'quiz:%'"); } catch (e) { check('tabelas do quiz existem no banco local (migração 0058)', false, String(e.message).slice(0, 120)); }
  const br = await chromium.launch();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome, mobile, theme) => {
    const c = await br.newContext({ serviceWorkers: 'block', ...(mobile ? devices['iPhone 13'] : {}), ...(theme ? { colorScheme: theme } : {}) }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `qz${Math.random().toString(36).slice(2, 9)}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const F = await conta('Fundador Exemplo Quiz'), X = await conta('Jogadora Exemplo Quiz', true), Y = await conta('Jogador Exemplo Dois');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  /* imagem de teste gerada aqui (não é radiografia; só para o banco local) */
  const sobe = (pg, n) => pg.evaluate(async (n) => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 360; const g = c.getContext('2d');
    g.fillStyle = '#111'; g.fillRect(0, 0, 400, 360); g.fillStyle = '#ddd'; g.font = 'bold 28px sans-serif'; g.fillText('IMAGEM DE TESTE ' + n, 40, 190);
    const b = await new Promise((r) => c.toBlob(r, 'image/png'));
    const r = await fetch('/api/upload', { method: 'POST', body: b }); return (await r.json()).key;
  }, n);

  check('sem perguntas: o quiz fica desligado', (await api(X.pg, 'GET', '/api/quiz')).d.on === false);
  await X.pg.goto(B + '/'); await X.pg.waitForSelector('.stbar', { timeout: 20000 }); await X.pg.waitForTimeout(1500);
  check('sem perguntas: nenhum cartão do quiz no Início', await X.pg.locator('.qzcard').count() === 0);

  const k1 = await sobe(F.pg, 1), k2 = await sobe(F.pg, 2), k3 = await sobe(F.pg, 3), kY = await sobe(Y.pg, 9);
  const base = (img, n) => ({ img, ops: [`Opção A ${n}`, `Opção B ${n}`, `Opção C ${n}`, `Opção D ${n}`], certa: 2, explica: 'Explicação de teste: como reconhecer a incidência.', fonte: 'https://exemplo.org/imagem', licenca: 'CC0', credito: 'Autor de teste' });
  check('quem não é fundador não cadastra pergunta (403)', (await api(Y.pg, 'POST', '/api/admin/quiz', base(kY, 0))).s === 403);
  check('licença obrigatória (sem licença: 400)', (await api(F.pg, 'POST', '/api/admin/quiz', { ...base(k1, 1), licenca: '' })).s === 400);
  check('só licença livre (CC-BY-SA recusada)', (await api(F.pg, 'POST', '/api/admin/quiz', { ...base(k1, 1), licenca: 'CC-BY-SA' })).s === 400);
  check('fonte obrigatória com https', (await api(F.pg, 'POST', '/api/admin/quiz', { ...base(k1, 1), fonte: 'http://exemplo.org/x' })).s === 400);
  check('crédito obrigatório', (await api(F.pg, 'POST', '/api/admin/quiz', { ...base(k1, 1), credito: '' })).s === 400);
  check('imagem tem de vir do caminho de fotos de quem cadastra', (await api(F.pg, 'POST', '/api/admin/quiz', base(kY, 1))).s === 400);
  check('4 opções diferentes', (await api(F.pg, 'POST', '/api/admin/quiz', { ...base(k1, 1), ops: ['a', 'a', 'b', 'c'] })).s === 400);
  check('fundador cadastra 1ª pergunta', (await api(F.pg, 'POST', '/api/admin/quiz', base(k1, 1))).s === 201);
  check('com menos de 3 perguntas o quiz continua desligado', (await api(X.pg, 'GET', '/api/quiz')).d.on === false);
  await api(F.pg, 'POST', '/api/admin/quiz', base(k2, 2)); await api(F.pg, 'POST', '/api/admin/quiz', base(k3, 3));
  sql("DELETE FROM config WHERE k = 'quiz:dia'"); /* o servidor de teste guarda o dia; recomeça com as 3 */
  const lista = (await api(F.pg, 'GET', '/api/admin/quiz')).d;
  check('Painel lista as perguntas com fonte, licença e crédito', lista.itens.length === 3 && lista.itens.every((q) => q.fonte && q.licenca && q.credito));

  /* o servidor guarda as 3 do dia por 10 minutos na memória: espera a troca pelo config */
  let g = (await api(X.pg, 'GET', '/api/quiz')).d;
  for (let i = 0; i < 3 && !g.on; i++) { await new Promise((r) => setTimeout(r, 1000)); g = (await api(X.pg, 'GET', '/api/quiz')).d; }
  check('com 3 perguntas: o quiz liga, 3 perguntas com 4 opções', g.on === true && g.perguntas.length === 3 && g.perguntas.every((p) => p.ops.length === 4), JSON.stringify(g).slice(0, 160));
  check('a resposta certa e a explicação NÃO vão para o celular antes de responder', g.on && !/"certa"|"explica"|Explicação de teste/.test(JSON.stringify(g)));
  check('crédito, licença e fonte vêm com cada pergunta', g.on && g.perguntas.every((p) => p.credito && p.licenca && p.fonte));
  const r1 = (await api(X.pg, 'POST', '/api/quiz/responder', { ordem: 1, escolha: 2 })).d;
  check('acertou: +10, certa e explicação chegam só agora', r1.resp && r1.resp.certo === true && r1.resp.certa === 2 && /Explicação/.test(r1.resp.explica) && r1.ganhou === 10 && r1.placar.pontosSemana === 10, JSON.stringify(r1).slice(0, 200));
  const r1b = (await api(X.pg, 'POST', '/api/quiz/responder', { ordem: 1, escolha: 0 })).d;
  check('uma resposta por pergunta: responder de novo não muda nada nem dá ponto', r1b.repetida === true && r1b.resp.escolha === 2 && r1b.placar.pontosSemana === 10);
  check('pergunta fora do dia (ordem 4): 400', (await api(X.pg, 'POST', '/api/quiz/responder', { ordem: 4, escolha: 0 })).s === 400);
  check('opção inválida: 400', (await api(X.pg, 'POST', '/api/quiz/responder', { ordem: 2, escolha: 7 })).s === 400);
  const r2 = (await api(X.pg, 'POST', '/api/quiz/responder', { ordem: 2, escolha: 0 })).d;
  check('errou: sem ponto, mostra qual era a certa', r2.resp.certo === false && r2.resp.certa === 2 && r2.placar.pontosSemana === 10);
  check('sequência começa em 1 no primeiro dia', r2.placar.seq === 1, String(r2.placar.seq));

  /* sequência e medalha: jogou ontem com 6 dias */
  const ontem = diaBr(Date.now() - 86400000);
  sql(`INSERT INTO quiz_placar (user_id, seq, recorde, ultimo_dia, semana, pts_semana, acertos, pontos, region, esconder) VALUES ('${Y.id}', 6, 6, '${ontem}', '2000-01-03', 99, 49, 400, 7, 0)`);
  const y1 = (await api(Y.pg, 'POST', '/api/quiz/responder', { ordem: 1, escolha: 2 })).d;
  check('sequência: jogou ontem, hoje vira 7 dias', y1.placar.seq === 7, String(y1.placar.seq));
  const md = Object.fromEntries(y1.placar.medalhas.map((m) => [m.k, m.ok]));
  check('medalhas: 7 dias e 50 acertos ganhas; 30 e 100 ainda não', md.seq7 && md.ac50 && !md.seq30 && !md.seq100, JSON.stringify(md));
  check('ranking da semana recomeça: pontos da semana passada não contam', y1.placar.pontosSemana === 10, String(y1.placar.pontosSemana));

  /* ranking */
  const rk = (await api(X.pg, 'GET', '/api/quiz/ranking')).d;
  check('ranking Brasil: as duas pessoas, com posição e pontos', rk.lista.length >= 2 && rk.lista.some((x) => x.eu && x.pts === 10));
  const rr = (await api(X.pg, 'GET', '/api/quiz/ranking?r=reg')).d;
  check('ranking da região funciona', Array.isArray(rr.lista) && rr.lista.some((x) => x.eu));
  await api(Y.pg, 'POST', '/api/quiz/esconder', { v: true });
  const rk2 = (await api(X.pg, 'GET', '/api/quiz/ranking')).d, yy = rk2.lista.find((x) => !x.eu);
  check('"Esconder meu nome": aparece "Colega anônimo", sem id nem foto', yy && yy.nome === 'Colega anônimo' && !yy.id && !yy.avatar, JSON.stringify(yy));
  const rk3 = (await api(Y.pg, 'GET', '/api/quiz/ranking')).d;
  check('quem escondeu ainda se vê com o próprio nome', rk3.lista.some((x) => x.eu && x.nome === 'Jogador Exemplo Dois'));

  /* lembrete das 17h (Brasília): roda no agendador de 10 em 10 minutos; testado aqui com um banco de mentira */
  const { quizLembrete } = await import(path.join(ROOT, 'worker', 'quiz.js'));
  const avisos = [], cfg = {}; let buscouDia = null;
  const DB = { prepare: (q) => { let a = []; const o = { bind: (...x) => { a = x; return o; },
    all: async () => { if (/FROM quiz_perguntas WHERE ativo/.test(q)) return { results: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }; if (/FROM quiz_placar q JOIN users/.test(q)) { buscouDia = a[0]; return { results: [{ user_id: 'u1', seq: 3 }, { user_id: 'u2', seq: 2 }] }; } return { results: [] }; },
    first: async () => { if (/k = 'quiz:lembrete'/.test(q)) return cfg.l ? { v: cfg.l } : null; return null; },
    run: async () => { if (/INTO config/.test(q) && /quiz:lembrete/.test(q)) cfg.l = a[0]; if (/INSERT INTO notifications/.test(q)) avisos.push({ to: a[1], type: a[2] }); return { meta: { changes: 1 } }; } }; return o; } };
  const env = { DB, ctx: null };
  const hora = (h, mi) => Date.parse(diaBr() + `T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:00Z`) + 3 * 3600000;
  check('lembrete: às 16h59 (Brasília) não avisa', (await quizLembrete(env, hora(16, 59))) === 0 && avisos.length === 0);
  const n17 = await quizLembrete(env, hora(17, 3));
  check('lembrete: às 17h avisa no sino quem tem sequência e jogou ontem (não hoje)', n17 === 2 && avisos.length === 2 && avisos.every((x) => x.type === 'quiz') && buscouDia === diaBr(hora(17, 3) - 86400000), `${n17} ${JSON.stringify(avisos)} ${buscouDia}`);
  check('lembrete: uma vez por dia (17h10 do mesmo dia não repete)', (await quizLembrete(env, hora(17, 5))) === 0 && avisos.length === 2);
  const srcq = require('fs').readFileSync(path.join(ROOT, 'worker', 'quiz.js'), 'utf8');
  check('lembrete: só sequência de 2 dias ou mais', /q\.seq >= 2/.test(srcq));

  /* tela (iPhone 13) */
  await X.pg.goto(B + '/'); await X.pg.waitForSelector('.qzcard', { timeout: 20000 }).catch(() => {});
  const card = await X.pg.evaluate(() => { const c = document.querySelector('.qzcard'), s = document.querySelector('.stbar'); return c ? { txt: c.innerText, logo: !!(s && s.nextElementSibling === c) } : null; });
  check('Início: cartão "Que exame é esse?" logo abaixo dos status', card && card.logo && /Que exame é esse\?/.test(card.txt) && /Jogar agora/.test(card.txt), JSON.stringify(card));
  await X.pg.click('.qzcard [data-action="qz-abrir"]'); await X.pg.waitForSelector('.sheet.qzfull', { timeout: 8000 }).catch(() => {});
  const tela = await X.pg.evaluate(() => { const s = document.querySelector('.sheet.qzfull'); if (!s) return null; const r = s.getBoundingClientRect(); return { h: r.height, vh: innerHeight, img: !!s.querySelector('.qzimg img'), cred: (s.querySelector('.qzcred') || {}).innerText || '', ops: s.querySelectorAll('.qzop').length, prog: s.querySelectorAll('.qzprog i.on, .qzprog i.cur').length }; });
  check('tela cheia com a 3ª pergunta (as outras já respondidas), 4 opções', tela && tela.h >= tela.vh - 2 && tela.ops === 4 && tela.prog === 3, JSON.stringify(tela));
  check('crédito e licença na tela, com link da fonte', tela && /Autor de teste/.test(tela.cred) && /CC0/.test(tela.cred) && /ver fonte/.test(tela.cred));
  await X.pg.click('.qzop[data-i="2"]'); await X.pg.waitForSelector('.qzex', { timeout: 8000 }).catch(() => {});
  const ex = await X.pg.evaluate(() => ({ ex: ((document.querySelector('.qzbanner') || {}).innerText || '') + ' ' + ((document.querySelector('.qzex') || {}).innerText || ''), prox: (document.querySelector('[data-action="qz-prox"]') || {}).innerText || '' }));
  check('depois de responder: explicação e "Ver resultado"', /Acertou/.test(ex.ex) && /Explicação/.test(ex.ex) && /Ver resultado/.test(ex.prox), JSON.stringify(ex));
  await X.pg.click('[data-action="qz-prox"]'); await X.pg.waitForTimeout(400);
  const fim = await X.pg.evaluate(() => (document.querySelector('.qzfull') || {}).innerText || '');
  check('resultado: "Compartilhar no status" e "Desafiar"', /Compartilhar no status/.test(fim) && /Desafiar/.test(fim) && /2 de 3/.test(fim), fim.slice(0, 120));
  check('cartão de compartilhar sem nome, foto nem região', !/Jogadora|Exemplo/.test(await X.pg.evaluate(() => (document.querySelector('.qzshare') || {}).innerText || '')));
  await X.pg.click('[data-action="qz-rank"]'); await X.pg.waitForSelector('.qzrk', { timeout: 8000 }).catch(() => {});
  check('ranking abre e mostra "Colega anônimo"', /Colega anônimo/.test(await X.pg.evaluate(() => (document.querySelector('.qzfull') || {}).innerText || '')));
  await X.pg.goBack(); await X.pg.waitForTimeout(500);
  check('voltar do ranking volta um passo (resultado)', /Compartilhar no status/.test(await X.pg.evaluate(() => (document.querySelector('.qzfull') || {}).innerText || '')));
  await X.pg.goBack(); await X.pg.waitForTimeout(500);
  check('voltar de novo fecha o quiz', await X.pg.locator('.qzfull').count() === 0);
  /* deslizar para baixo fecha (igual às outras janelas que sobem de baixo) */
  if (!(await X.pg.locator('.qzcard').count())) { await X.pg.click('.qzselo'); await X.pg.waitForTimeout(300); } /* depois de jogar, o cartão começa recolhido */
  await X.pg.click('.qzcard [data-action="qz-abrir"]'); await X.pg.waitForSelector('.sheet.qzfull');
  await X.pg.evaluate(() => { const s = document.getElementById('gsheet'), t = (y) => new Touch({ identifier: 1, target: s, clientX: 200, clientY: y }); s.dispatchEvent(new TouchEvent('touchstart', { touches: [t(120)], bubbles: true })); for (let y = 140; y <= 520; y += 40) s.dispatchEvent(new TouchEvent('touchmove', { touches: [t(y)], bubbles: true, cancelable: true })); s.dispatchEvent(new TouchEvent('touchend', { changedTouches: [t(520)], bubbles: true })); });
  await X.pg.waitForTimeout(700);
  check('deslizar para baixo fecha o quiz', await X.pg.locator('.qzfull').count() === 0);
  if (!(await X.pg.locator('.qzcard').count())) { await X.pg.click('.qzselo'); await X.pg.waitForTimeout(300); }
  check('Início depois de jogar: "Volte amanhã"', /Volte amanhã/.test(await X.pg.evaluate(() => (document.querySelector('.qzcard') || {}).innerText || '')));
  await X.pg.click('.nav [data-action="tab"][data-t="perfil"]').catch(() => {});
  await X.pg.waitForSelector('.qzperfil', { timeout: 8000 }).catch(() => {});
  const pf = await X.pg.evaluate(() => { const p = document.querySelector('.qzperfil'); return p ? { n: p.querySelectorAll('.qzmed span').length, t: p.innerText } : null; });
  check('Perfil: atalho do quiz com 4 medalhas (7, 30, 100 dias e 50 acertos)', pf && pf.n === 4 && /Que exame é esse\?/.test(pf.t), JSON.stringify(pf));
  const tabs = await X.pg.evaluate(() => [...document.querySelectorAll('.nav [data-action="tab"]')].map((b) => b.dataset.t));
  check('sem lugar novo na barra de baixo', tabs.length > 0 && !tabs.some((t) => /quiz/i.test(t)) && !/qz-abrir/.test(await X.pg.evaluate(() => (document.querySelector('.nav') || {}).innerHTML || '')), tabs.join(','));

  await br.close();
  try { sql("DELETE FROM quiz_respostas; DELETE FROM quiz_placar; DELETE FROM quiz_perguntas; DELETE FROM config WHERE k LIKE 'quiz:%'"); } catch { /* ok */ }
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
