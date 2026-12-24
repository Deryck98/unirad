/* Hobbies e gostos + "Pessoas em comum" + novo layout do perfil (migração 0040, só acrescenta).
   Servidor: lista fechada, até 5 por grupo, até 10 salvamentos por dia; "Mostrar meus hobbies" desligado mostra só o que é
   em comum; sugestões com pontos (região +3, hobby +3, música/série +2, mesma função +2), guardadas por 12 h, sem: a própria
   pessoa, quem já sigo, bloqueio nos dois sentidos, suspenso, privado e quem desligou "Aparecer em Pessoas em comum";
   salvar os gostos apaga o guardado; as consultas usam os índices.
   Celular (iPhone 13): bolinhas logo depois da bio nos dois perfis, "+N" abre a folha, faixa "Vocês têm em comum",
   3 atalhos no lugar de "Ver capacitações e experiências" e das etiquetas (sem "Verificado"), "Seguir" azul-marinho,
   bio em 3 linhas com "ver mais", Editar perfil > Hobbies e gostos, cartão logo depois do 1º post do Início, convites,
   botão voltar fecha só a folha de cima. sw.js v223 ou mais nova. Sem erro de JS e sem estouro de largura.
   Antes: falha (rotas e telas não existem). Depois: passa.
   Precisa do wrangler dev em :8787 e da migração 0040 aplicada no banco LOCAL. Uso: node testes/gostos.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };

(async () => {
  check('sw.js v223 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 223);
  const migF = path.join(ROOT, 'migrations/0040_gostos.sql');
  const mig = fs.existsSync(migF) ? fs.readFileSync(migF, 'utf8').replace(/--.*$/gm, '') : '';
  check('migração 0040 só acrescenta (sem DROP, UPDATE, DELETE, INSERT)', /CREATE TABLE IF NOT EXISTS gostos\b/.test(mig) && /ADD COLUMN gostos_sugerir/.test(mig) && !/\b(DROP|UPDATE|DELETE|INSERT)\b/i.test(mig));
  const plano = (q) => rows('EXPLAIN QUERY PLAN ' + q).map((r) => r.detail).join(' | ');
  const p1 = plano("SELECT user_id FROM gostos WHERE item = 'rock' AND region = 7");
  check('a conta das sugestões usa o índice idx_gostos_item', /idx_gostos_item/.test(p1), p1);
  const p2 = plano("SELECT item FROM gostos WHERE user_id = 'x'");
  check('abrir um perfil lê só os gostos daquela pessoa (chave da tabela)', /(PRIMARY KEY|sqlite_autoindex_gostos_1) \(user_id=\?/.test(p2) && !/SCAN/.test(p2), p2);
  const p3 = plano("SELECT lista FROM gostos_sugestoes WHERE user_id = 'x'");
  check('o Início lê só 1 linha guardada (chave da tabela)', /(PRIMARY KEY|sqlite_autoindex_gostos_sugestoes_1) \(user_id=\?/.test(p3) && !/SCAN/.test(p3), p3);
  try { sql('DELETE FROM pw_log'); sql('DELETE FROM gostos'); sql('DELETE FROM gostos_sugestoes'); } catch { /* banco local */ }

  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const conta = async (nome, region = 7, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const tec = !extra.role || extra.role.startsWith('Técnico');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `gs${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + (tec ? 'T' : 'N'), role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null;
    return { c, pg, r, id };
  };
  const salva = (X, itens, o = {}) => api(X.pg, 'PUT', '/api/gostos', { itens, mostrar: o.mostrar !== false, sugerir: o.sugerir !== false });

  /* todos inventados */
  const A = await conta('Lara Gostos'), Bv = await conta('Breno Vizinho'), C = await conta('Celia Longe', 3, { role: 'Tecnólogo em Radiologia' });
  const D = await conta('Dario Privado'), E = await conta('Elza Suspensa'), F = await conta('Fabio Bloqueado'), G = await conta('Gil Bloqueou');
  const H = await conta('Hugo Escondido'), I = await conta('Iris Seguida'), J = await conta('Joao Diferente'), L = await conta('Lia Limite');
  const T = await conta('Tadeu Estudante', 7, { kind: 'estudante', mat: `GS${stamp % 100000}`, school: 'Escola Técnica Teste', decl: true, crtr: undefined, role: undefined });
  const todos = [A, Bv, C, D, E, F, G, H, I, J, L, T];
  check('dados prontos', todos.every((x) => x.r.s === 201), todos.map((x) => x.r.s).join(' '));
  rows(`UPDATE users SET verified = 1 WHERE id IN (${todos.filter((x) => x !== T).map((x) => `'${x.id}'`).join(',')})`);

  /* ===== salvar ===== */
  check('item fora da lista é recusado', (await salva(A, ['futebol', 'paraquedas'])).s === 400);
  check('6 hobbies é recusado (até 5 por grupo)', (await salva(A, ['futebol', 'academia', 'corrida', 'bike', 'guitarra', 'pesca'])).s === 400);
  const sA = await salva(A, ['futebol', 'guitarra', 'sertanejo', 'rock', 'suspense']);
  check('salvar funciona', sA.s === 200 && sA.d.gostos.itens.length === 5, sA.s + ' ' + JSON.stringify(sA.d));
  check('nenhuma linha duplicada', rows(`SELECT COUNT(*) AS n FROM gostos WHERE user_id = '${A.id}'`)[0].n === 5);
  check('a linha guarda a região da pessoa', rows(`SELECT DISTINCT region FROM gostos WHERE user_id = '${A.id}'`).map((r) => r.region).join() === '7');
  const meA = (await api(A.pg, 'GET', '/api/me')).d.user;
  check('/api/me traz os gostos e as chaves (ligadas por padrão)', meA.gostos && meA.gostos.itens.length === 5 && meA.gostos.mostrar === true && meA.gostos.sugerir === true, JSON.stringify(meA.gostos));
  await salva(Bv, ['futebol', 'sertanejo', 'pesca']);           /* mesma região e mesma função: +3 +2 +3 +2 = 10 */
  await salva(C, ['rock', 'suspense']);                          /* outra região, tecnólogo: 2 + 2 = 4 */
  for (const x of [D, E, F, G, H, I]) await salva(x, ['futebol', 'guitarra', 'sertanejo']);
  await salva(J, ['bateria', 'funk', 'terror']);                 /* nada em comum */
  await salva(T, ['guitarra']);                                   /* estudante, mesma região: 3 + 3 = 6 */
  rows(`UPDATE users SET is_private = 1 WHERE id = '${D.id}'`);
  rows(`UPDATE users SET suspended = 1 WHERE id = '${E.id}'`);
  await api(A.pg, 'POST', `/api/users/${F.id}/block`);
  await api(G.pg, 'POST', `/api/users/${A.id}/block`);
  await salva(H, ['futebol', 'guitarra', 'sertanejo'], { sugerir: false });
  await api(A.pg, 'POST', `/api/users/${I.id}/follow`);

  /* ===== limite por dia ===== */
  let st = [];
  for (let i = 0; i < 11; i++) st.push((await salva(L, i % 2 ? ['futebol'] : ['corrida'])).s);
  check('até 10 salvamentos por dia; o 11º é recusado', st.slice(0, 10).every((s) => s === 200) && st[10] === 429, st.join(' '));

  /* ===== sugestões ===== */
  const sg = await api(A.pg, 'GET', '/api/gostos/sugestoes');
  const ids = (sg.d.people || []).map((p) => p.id);
  check('sugestões respondem', sg.s === 200 && Array.isArray(sg.d.people), sg.s);
  check('entram: mesma região, outra região e estudante com gosto em comum', [Bv.id, C.id, T.id].every((x) => ids.includes(x)), JSON.stringify(sg.d.people.map((p) => p.name)));
  check('ficam de fora: eu, privado, suspenso, bloqueado (2 sentidos), escondido, já seguido e sem gosto em comum', ![A.id, D.id, E.id, F.id, G.id, H.id, I.id, J.id].some((x) => ids.includes(x)));
  check('maior pontuação primeiro (mesma região e função vem antes)', ids.indexOf(Bv.id) === 0 && ids.indexOf(T.id) < ids.indexOf(C.id), ids.map((x) => [A, Bv, C, T, L].find((y) => y.id === x) ? ['A', 'B', 'C', 'T', 'L'][[A, Bv, C, T, L].findIndex((y) => y.id === x)] : '?').join(''));
  const pb = sg.d.people.find((p) => p.id === Bv.id) || {};
  check('motivo: gostos em comum + "mesma região"', pb.regiao === true && pb.motivo.includes('futebol') && pb.motivo.includes('sertanejo'), JSON.stringify(pb));
  check('no máximo 10', sg.d.people.length <= 10);
  check('o resultado fica guardado (1 linha)', rows(`SELECT COUNT(*) AS n FROM gostos_sugestoes WHERE user_id = '${A.id}'`)[0].n === 1);
  await api(A.pg, 'POST', `/api/users/${Bv.id}/follow`);
  const sg2 = await api(A.pg, 'GET', '/api/gostos/sugestoes');
  check('depois de seguir, a pessoa some na hora (mesmo com o resultado guardado)', !(sg2.d.people || []).some((p) => p.id === Bv.id));
  await api(A.pg, 'POST', `/api/users/${Bv.id}/follow`); /* deixa de seguir */
  await salva(A, ['futebol', 'guitarra', 'sertanejo', 'rock', 'suspense', 'comedia']);
  check('salvar os gostos apaga o resultado guardado', rows(`SELECT COUNT(*) AS n FROM gostos_sugestoes WHERE user_id = '${A.id}'`)[0].n === 0);
  const sgJ = await api(J.pg, 'GET', '/api/gostos/sugestoes');
  check('sem ninguém parecido: lista vazia (o cartão não aparece)', sgJ.s === 200 && sgJ.d.people.length === 0, JSON.stringify(sgJ.d));
  const N0 = await conta('Nina Semgostos');
  const sgN = await api(N0.pg, 'GET', '/api/gostos/sugestoes');
  check('quem não escolheu: responde "sem" (o Início mostra o convite)', sgN.d.sem === true);

  /* ===== perfil ===== */
  const vb = (await api(Bv.pg, 'GET', `/api/users/${A.id}`)).d.user;
  check('perfil de outra pessoa: todos os gostos + o que é em comum', vb.gostos && vb.gostos.itens.length === 6 && vb.gostos.comum.join() === 'futebol,sertanejo', JSON.stringify(vb.gostos));
  await salva(A, ['futebol', 'guitarra', 'sertanejo', 'rock', 'suspense', 'comedia'], { mostrar: false });
  const vb2 = (await api(Bv.pg, 'GET', `/api/users/${A.id}`)).d.user;
  check('"Mostrar meus hobbies" desligado: o outro vê só o que é em comum', vb2.gostos.itens.join() === 'futebol,sertanejo' && vb2.gostos.mostrar === false, JSON.stringify(vb2.gostos));
  const vj = (await api(J.pg, 'GET', `/api/users/${A.id}`)).d.user;
  check('desligado e sem nada em comum: não aparece nada', vj.gostos.itens.length === 0);
  await salva(A, ['futebol', 'guitarra', 'sertanejo', 'rock', 'suspense', 'comedia']);
  const vd = (await api(J.pg, 'GET', `/api/users/${D.id}`)).d.user;
  check('perfil privado (sem seguir): não mostra gostos', vd.restricted && !vd.gostos);
  check('quem me bloqueou: o perfil nem abre', (await api(A.pg, 'GET', `/api/users/${G.id}`)).s === 404);
  const vg = (await api(G.pg, 'GET', `/api/users/${A.id}`)).d.user;
  check('quem eu bloqueei: só nome e foto, sem gostos', vg.blockedByMe && !vg.gostos);
  rows(`UPDATE users SET suspended = 0 WHERE id = '${E.id}'`);

  /* ===== celular (iPhone 13) ===== */
  rows(`UPDATE users SET bio = 'Técnica em radiologia há 6 anos.' || char(10) || 'Plantão de tomografia e muito café.' || char(10) || 'Nas folgas: futebol e guitarra.' || char(10) || 'Sempre aberta para trocar ideia.', trainings = 'Tomografia' || char(10) || 'Radioproteção', experience = 'Plantão noturno' WHERE id = '${A.id}'`);
  await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Post de teste ${tag}` });
  const errs = [];
  const tela = async (X) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' });
    await c.addCookies(await X.c.cookies());
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForSelector('main.feed', { timeout: 15000 }); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(800);
    return { c, pg };
  };
  const semEstouro = (pg) => pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const Vb = await tela(Bv);
  /* Início: cartão logo depois do 1º post */
  await Vb.pg.waitForSelector('.gppl', { timeout: 8000 }).catch(() => {});
  const ordem = await Vb.pg.evaluate(() => { const f = document.querySelector('.gppl'); if (!f) return 'sem cartão'; const ins = f.closest('.fins'); const prev = ins && ins.previousElementSibling; return prev && prev.matches('article.post') && !prev.previousElementSibling?.matches('article.post') ? 'depois do 1º post' : 'outro lugar'; });
  check('Início: cartão "Pessoas em comum" logo depois do 1º post', ordem === 'depois do 1º post', ordem);
  check('cartão: foto, nome, motivo, Conversar e Seguir', await Vb.pg.evaluate(() => { const c = document.querySelector('.gpc'); return !!c && !!c.querySelector('.av, img, .avatar, [class*=av]') && /Conversar/.test(c.textContent) && /Seguir/.test(c.textContent) && !!c.querySelector('.gwhy'); }));
  check('Início sem estouro de largura', await semEstouro(Vb.pg));
  /* perfil de outra pessoa */
  await Vb.pg.evaluate((id) => { const b = document.querySelector(`main.feed [data-action="view-user"][data-id="${id}"]`); b.scrollIntoView(); b.click(); }, A.id);
  await Vb.pg.waitForSelector('#gsheet .uhero', { timeout: 10000 }); await sleep(900);
  const pf = await Vb.pg.evaluate(() => {
    const s = document.querySelector('#gsheet'); const bio = s.querySelector('.ubio'), bub = s.querySelector('.gbubs');
    let n = bio; while (n && n !== bub && n.nextElementSibling) { n = n.nextElementSibling; if (n === bub) break; if (!n.classList.contains('bmore')) break; }
    return { depoisBio: n === bub, bolinhas: s.querySelectorAll('.gbub').length, mais: (s.querySelector('.gbub .gn') || {}).textContent || '', faixa: (s.querySelector('.gcom') || {}).textContent || '', atalhos: s.querySelectorAll('.gatl button').length, verCap: /Ver capacitações e experiências/.test(s.textContent), etiquetas: s.querySelectorAll('.bdgs').length, seguir: (() => { const b = s.querySelector('#ufollow'); return b ? getComputedStyle(b).backgroundColor : ''; })(), verMais: !!s.querySelector('.bmore:not([hidden])'), clamp: !!s.querySelector('.ubio.bclamp') };
  });
  check('perfil dos outros: bolinhas logo DEPOIS da bio', pf.depoisBio, JSON.stringify(pf));
  check('perfil dos outros: 3 bolinhas e selinho "+3"', pf.bolinhas === 3 && pf.mais === '+3', pf.bolinhas + ' ' + pf.mais);
  check('faixa "Vocês têm em comum" só com o que é igual', /Vocês têm em comum: Futebol • Sertanejo/.test(pf.faixa), pf.faixa);
  check('3 atalhos; sem "Ver capacitações e experiências"; sem etiquetas amarelas', pf.atalhos === 3 && !pf.verCap && pf.etiquetas === 0);
  check('"Seguir" azul-marinho antes de seguir', pf.seguir === 'rgb(11, 31, 58)', pf.seguir);
  check('bio cortada em 3 linhas com "ver mais"', pf.clamp && pf.verMais);
  await Vb.pg.click('#gsheet .bmore'); await sleep(300);
  check('"ver mais" abre a bio inteira', await Vb.pg.evaluate(() => !document.querySelector('#gsheet .ubio.bclamp')));
  await Vb.pg.click('#gsheet .gbub:last-child'); await sleep(700);
  const fo = await Vb.pg.evaluate(() => { const s = document.querySelector('#gsheet'); return { t: s.querySelector('h3').textContent, aviso: (s.querySelector('.gaviso') || {}).textContent || '', amarelos: [...s.querySelectorAll('.gchip.eq')].map((x) => x.textContent.trim()).join(','), grupos: [...s.querySelectorAll('.ggrp h4')].map((x) => x.textContent).join(',') }; });
  check('"+N" abre "Hobbies e gostos de [nome]"', /^Hobbies e gostos de Lara$/.test(fo.t), fo.t);
  check('folha: "Em comum com você: 2", 3 grupos e o comum em amarelo', /Em comum com você: 2/.test(fo.aviso) && fo.grupos === 'Hobbies,Música,Séries e filmes' && fo.amarelos === 'Futebol,Sertanejo', JSON.stringify(fo));
  await Vb.pg.goBack(); await sleep(700);
  check('botão voltar fecha só a folha (o perfil continua aberto)', await Vb.pg.evaluate(() => !!document.querySelector('#gsheet .uhero')));
  await Vb.pg.click('#gsheet .gatl button[data-t="cap"]'); await sleep(600);
  check('atalho Capacitações abre a lista numa folha', await Vb.pg.evaluate(() => /Capacitações de Lara/.test(document.querySelector('#gsheet h3').textContent) && document.querySelectorAll('#gsheet .glist li').length === 2));
  await Vb.pg.goBack(); await sleep(500);
  await Vb.pg.click('#gsheet .gatl button[data-t="conq"]'); await sleep(600);
  check('Conquistas: medalhas automáticas, sem "Verificado"', await Vb.pg.evaluate(() => { const t = document.querySelector('#gsheet').textContent; return /Primeira publicação/.test(t) && !/Verificado/.test(t); }));
  await Vb.pg.goBack(); await sleep(500);
  check('perfil dos outros sem estouro de largura', await semEstouro(Vb.pg));

  /* meu perfil */
  const Va = await tela(A);
  await Va.pg.click('[data-action="tab"][data-t="perfil"]'); await sleep(1200);
  const mp = await Va.pg.evaluate(() => { const h = document.querySelector('main.prof .phero'); const bio = h.querySelector('.pbio'); let n = bio.nextElementSibling; if (n && n.classList.contains('bmore')) n = n.nextElementSibling; return { depoisBio: !!n && n.classList.contains('gbubs'), etiquetas: h.querySelectorAll('.bdgs').length, atalhos: h.querySelectorAll('.gatl button').length }; });
  check('meu perfil: bolinhas logo DEPOIS da bio; 3 atalhos; sem etiquetas', mp.depoisBio && mp.atalhos === 3 && mp.etiquetas === 0, JSON.stringify(mp));
  /* Editar perfil > Hobbies e gostos */
  await Va.pg.click('[data-action="edit-profile"]'); await Va.pg.waitForSelector('form[data-form=profile]'); await sleep(500);
  await Va.pg.fill('form[data-form=profile] input[name=dname]', `Lara Gostos ${tag}`);
  await Va.pg.click('form[data-form=profile] [data-action="gostos-edit"]'); await sleep(700);
  const ed = await Va.pg.evaluate(() => { const s = document.querySelector('#gsheet'); return { t: s.querySelector('h3').textContent, txt: (s.querySelector('.gintro') || {}).textContent || '', on: s.querySelectorAll('.gchip.on').length, cnt: (document.getElementById('gcnt-hobby') || {}).textContent, sws: s.querySelectorAll('input.sw').length, priv: /Só aparece se você deixar/.test(s.textContent) }; });
  check('folha "Hobbies e gostos" com o texto aprovado (você)', ed.t === 'Hobbies e gostos' && ed.txt === 'Escolha até 5 em cada grupo. Exemplo: futebol, guitarra, academia. É assim que você encontra pessoas parecidas com você.' && ed.priv, ed.txt);
  check('o que já escolhi vem marcado, com contador e as 2 chaves', ed.on === 6 && ed.cnt === '2/5' && ed.sws === 2, JSON.stringify(ed));
  await Va.pg.evaluate(() => { document.querySelector('#gsheet').dataset.marca = '1'; });
  await Va.pg.click('#gsheet [data-action="ged-tog"][data-id="pesca"]'); await sleep(200);
  check('tocar marca em amarelo e o contador sobe, sem redesenhar a folha (a rolagem fica onde está)', await Va.pg.evaluate(() => document.querySelector('[data-id="pesca"]').classList.contains('on') && document.getElementById('gcnt-hobby').textContent === '3/5' && document.querySelector('#gsheet').dataset.marca === '1'));
  for (const id of ['academia', 'corrida']) await Va.pg.click(`#gsheet [data-action="ged-tog"][data-id="${id}"]`);
  await Va.pg.click('#gsheet [data-action="ged-tog"][data-id="bike"]'); await sleep(300);
  check('o 6º do mesmo grupo não marca', await Va.pg.evaluate(() => !document.querySelector('[data-id="bike"]').classList.contains('on') && document.getElementById('gcnt-hobby').textContent === '5/5'));
  await Va.pg.click('#gsheet [data-action="ged-save"]'); await sleep(1200);
  check('salvar volta para o Editar perfil, com o nome digitado guardado', await Va.pg.evaluate((t) => { const f = document.querySelector('form[data-form=profile]'); return !!f && f.querySelector('input[name=dname]').value === `Lara Gostos ${t}`; }, tag));
  check('o servidor guardou', rows(`SELECT COUNT(*) AS n FROM gostos WHERE user_id = '${A.id}'`)[0].n === 9);
  check('a linha do Editar perfil mostra o resumo', await Va.pg.evaluate(() => /5 hobbies · 2 músicas · 2 séries e filmes/.test(document.querySelector('form[data-form=profile]').textContent)));
  check('meu perfil sem estouro de largura', await semEstouro(Va.pg));
  /* convites */
  const Vn = await tela(N0);
  check('Início: convite para quem não escolheu', await Vn.pg.evaluate(() => /Ache colegas parecidos com você/.test((document.querySelector('.ginv') || {}).textContent || '')));
  await Vn.pg.click('[data-action="tab"][data-t="perfil"]'); await sleep(1000);
  check('meu perfil sem gostos: convite de hobbies (no celular, só no "Complete seu perfil") e convite da 1ª publicação', await Vn.pg.evaluate(() => (/Escolha seus hobbies e gostos/.test(document.querySelector('main.prof').textContent) || /Hobbies/.test((document.querySelector('main.prof .pcomp') || {}).textContent || '')) && /Faça sua primeira publicação/.test(document.querySelector('main.prof').textContent)));
  const vn = (await api(A.pg, 'GET', `/api/users/${N0.id}`)).d.user;
  check('perfil dos outros sem gostos: nada aparece', vn.gostos && vn.gostos.itens.length === 0);
  check('sem erro de JS', errs.length === 0, errs.join(' | '));

  for (const x of [...todos, N0, Va, Vb, Vn]) await x.c.close();
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
