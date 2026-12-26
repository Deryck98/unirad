/* Agendar posts (benefício de plano): quem tem plano (Básico, Plus, Cortesia ou o Fundador, pela regra temPlano) liga
   "Agendar" no + (Nova publicação), escolhe dia e hora (horário de Manaus, de 5 minutos a 30 dias) e o post sai sozinho,
   igual a um post comum (foto, anônimo, enquete, região). Básico (e Cortesia): no máximo 5 de cada vez; Plus: sem limite. Lista em Perfil > Posts agendados,
   com editar (texto e horário) e cancelar. Plano venceu depois de agendar: o post sai, mas não dá para marcar novos.
   Estudante e quem não tem plano não veem nada novo. Usa a tabela nova "agendados" (migração 0039, só acrescenta).
   Antes: falha (rota e opção não existem); depois: passa.
   Precisa do wrangler dev em :8787 com --test-scheduled e da migração 0039 aplicada no banco local.
   Uso: node testes/agendar-posts.cjs */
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
const cron = async () => { await fetch(B + '/__scheduled?cron=*/10+*+*+*+*').catch(() => {}); await sleep(3500); };

(async () => {
  check('sw.js v218 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 218);
  const mig = fs.readFileSync(path.join(ROOT, 'migrations/0039_agendados.sql'), 'utf8').replace(/--.*$/gm, '');
  check('migração 0039 só acrescenta (sem ALTER, DROP, UPDATE, DELETE)', /CREATE TABLE IF NOT EXISTS agendados/.test(mig) && !/\b(ALTER|DROP|UPDATE|DELETE|INSERT)\b/i.test(mig));
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const plano = rows("EXPLAIN QUERY PLAN SELECT id, user_id, dados FROM agendados WHERE quando <= 1 ORDER BY quando LIMIT 25").map((r) => r.detail).join(' | ');
  check('a procura a cada 10 minutos usa o índice (não lê a tabela toda)', /idx_agendados_quando/.test(plano), plano);
  const plano2 = rows("EXPLAIN QUERY PLAN SELECT COUNT(*) AS n FROM agendados WHERE user_id = 'x'").map((r) => r.detail).join(' | ');
  check('o limite por pessoa usa o índice', /idx_agendados_user/.test(plano2), plano2);

  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const errs = [];
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `ag${k++}x${stamp}@ex.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null;
    return { c, pg, r, id: me && me.id };
  };
  const C = await conta('Carla Cortesia'), Pl = await conta('Paulo Plus'), N = await conta('Nina Semplano'), V = await conta('Vitor Vencido'), W = await conta('Wagner Vencera');
  const E = await conta('Elisa Estudante', { kind: 'estudante', mat: `AG${stamp % 100000}`, school: 'Escola Técnica Teste', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  check('dados prontos', [C, Pl, N, V, W, E].every((x) => x.r.s === 201), [C, Pl, N, V, W, E].map((x) => x.r.s).join(' '));
  rows(`UPDATE users SET verified = 1, cortesia = 2 WHERE id = '${C.id}'`);
  rows(`UPDATE users SET verified = 1, selo_plano = 'plus', selo_ate = ${stamp + 30 * 86400000} WHERE id IN ('${Pl.id}', '${W.id}')`);
  rows(`UPDATE users SET verified = 1 WHERE id = '${N.id}'`);
  rows(`UPDATE users SET verified = 1, selo_plano = 'basico', selo_ate = ${stamp - 86400000} WHERE id = '${V.id}'`);
  rows(`UPDATE users SET verified = 1, cortesia = 2 WHERE id = '${E.id}'`); /* mesmo com cortesia, estudante não agenda */
  const H = 3600000, em = (ms) => Date.now() + ms;

  /* ===== servidor: quem pode ===== */
  const a1 = await api(C.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', scope: 'brasil', anon: false, text: `Post agendado com nome ${tag}` });
  check('Cortesia (Básico) agenda um post', a1.s === 201 && !!a1.d.id, a1.s + ' ' + JSON.stringify(a1.d));
  const a2 = await api(Pl.pg, 'POST', '/api/agendados', { quando: em(2 * H), cat: 'enquete', poll: ['Sim', 'Não'], scope: 'regiao', anon: true, text: `Enquete agendada ${tag}?` });
  check('Plus agenda uma enquete anônima', a2.s === 201, a2.s);
  for (const [n, x] of [['sem plano', N], ['plano vencido', V], ['estudante', E]]) {
    const r = await api(x.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', scope: 'regiao', text: `Não pode ${tag}` });
    check(`${n}: o servidor recusa agendar`, r.s === 403, r.s);
  }
  check('nada foi guardado para quem não pode', rows(`SELECT COUNT(*) AS n FROM agendados WHERE user_id IN ('${N.id}', '${V.id}', '${E.id}')`)[0].n === 0);
  /* ===== horários ===== */
  check('menos de 5 minutos: recusa', (await api(C.pg, 'POST', '/api/agendados', { quando: em(3 * 60000), cat: 'geral', text: `Cedo demais ${tag}` })).s === 400);
  check('mais de 30 dias: recusa', (await api(C.pg, 'POST', '/api/agendados', { quando: em(31 * 24 * H), cat: 'geral', text: `Longe demais ${tag}` })).s === 400);
  check('horário no passado: recusa', (await api(C.pg, 'POST', '/api/agendados', { quando: em(-H), cat: 'geral', text: `Passado ${tag}` })).s === 400);
  check('30 dias certinhos: aceita', (await api(C.pg, 'POST', '/api/agendados', { quando: em(30 * 24 * H - 60000), cat: 'geral', text: `Daqui a um mês ${tag}` })).s === 201);
  /* ===== mesmas regras de conteúdo ===== */
  check('texto curto demais: recusa (igual post comum)', (await api(C.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', text: 'oi' })).s === 400);
  check('enquete com 1 opção: recusa (igual post comum)', (await api(C.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'enquete', poll: ['Só'], text: `Enquete ruim ${tag}` })).s === 400);
  check('foto de outra pessoa: recusa (igual post comum)', (await api(C.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', image: '00000000-0000-0000-0000-000000000000.jpg', text: `Foto alheia ${tag}` })).s === 400);
  check('como UniRad: recusa (o fundador usa a agenda do Painel)', (await api(C.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', official: true, text: `Oficial ${tag}` })).s === 400);
  /* ===== limite do Básico: 5 ===== */
  const ja = rows(`SELECT COUNT(*) AS n FROM agendados WHERE user_id = '${C.id}'`)[0].n;
  for (let i = ja; i < 5; i++) await api(C.pg, 'POST', '/api/agendados', { quando: em(3 * H + i * 60000), cat: 'geral', text: `Lote ${i} ${tag}` });
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const onze = await api(C.pg, 'POST', '/api/agendados', { quando: em(5 * H), cat: 'geral', text: `Décimo primeiro ${tag}` });
  check('Básico: no máximo 5 agendados de cada vez', onze.s === 400 && rows(`SELECT COUNT(*) AS n FROM agendados WHERE user_id = '${C.id}'`)[0].n === 5, onze.s + ' ' + (onze.d && onze.d.error));
  /* ===== lista, editar, cancelar ===== */
  const lista = await api(C.pg, 'GET', '/api/agendados');
  check('lista própria em ordem de horário', lista.s === 200 && lista.d.itens.length === 5 && lista.d.max === 5 && lista.d.itens.every((x, i, l) => !i || l[i - 1].quando <= x.quando) && lista.d.pode === true);
  check('Plus: sem limite de 5 (máximo de segurança 100)', (await api(Pl.pg, 'GET', '/api/agendados')).d.max === 100);
  check('ninguém vê a lista dos outros', (await api(Pl.pg, 'GET', '/api/agendados')).d.itens.every((x) => x.id !== a1.d.id));
  const novoQ = em(90 * 60000);
  const ed = await api(C.pg, 'PATCH', `/api/agendados/${a1.d.id}`, { text: `Texto editado ${tag}`, quando: novoQ });
  check('editar texto e horário', ed.s === 200 && ed.d.item.text === `Texto editado ${tag}` && ed.d.item.quando === novoQ, ed.s);
  check('editar para menos de 5 minutos: recusa', (await api(C.pg, 'PATCH', `/api/agendados/${a1.d.id}`, { text: `x ${tag}`, quando: em(60000) })).s === 400);
  check('outra pessoa não edita', (await api(Pl.pg, 'PATCH', `/api/agendados/${a1.d.id}`, { text: `Invasão ${tag}`, quando: novoQ })).s === 404);
  check('outra pessoa não cancela', (await api(Pl.pg, 'DELETE', `/api/agendados/${a1.d.id}`)).s === 404);
  const ult = lista.d.itens[lista.d.itens.length - 1];
  check('cancelar apaga o agendado', (await api(C.pg, 'DELETE', `/api/agendados/${ult.id}`)).s === 200 && !rows(`SELECT id FROM agendados WHERE id = '${ult.id}'`).length);
  /* foto: sai junto; cancelado, a foto é apagada */
  const up = async (pg) => pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#3366cc'; x.fillRect(0, 0, 64, 64); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch('/api/upload?w=64&h=64', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; });
  const fotoA = await up(Pl.pg), fotoB = await up(Pl.pg);
  const af = await api(Pl.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', scope: 'brasil', anon: false, image: fotoA, text: `Com foto ${tag}` });
  const ac = await api(Pl.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', image: fotoB, text: `Com foto cancelada ${tag}` });
  check('agendar com foto', af.s === 201 && ac.s === 201, af.s + ' ' + ac.s);
  await api(Pl.pg, 'DELETE', `/api/agendados/${ac.d.id}`);
  check('cancelado com foto: a foto que não foi usada é apagada', !rows(`SELECT key FROM uploads WHERE key = '${fotoB}'`).length);

  /* ===== o post sai sozinho ===== */
  const aw = await api(W.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', scope: 'regiao', anon: false, text: `Plano vence antes ${tag}` });
  rows(`UPDATE users SET selo_ate = ${Date.now() - 1000} WHERE id = '${W.id}'`); /* o plano venceu antes da hora */
  check('plano vencido: não agenda novos', (await api(W.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', text: `Novo depois de vencer ${tag}` })).s === 403);
  const lw = await api(W.pg, 'GET', '/api/agendados');
  check('plano vencido: ainda vê, edita e pode cancelar o que já marcou', lw.d.itens.length === 1 && lw.d.pode === false && (await api(W.pg, 'PATCH', `/api/agendados/${aw.d.id}`, { text: `Plano venceu antes ${tag}`, quando: lw.d.itens[0].quando })).s === 200);
  const devidos = [a1.d.id, a2.d.id, af.d.id, aw.d.id];
  rows(`UPDATE agendados SET quando = ${Date.now() - 1000} WHERE id IN (${devidos.map((x) => `'${x}'`).join(', ')})`);
  const antes = rows(`SELECT COUNT(*) AS n FROM agendados`)[0].n;
  await cron();
  const p1 = rows(`SELECT user_id, cat, scope, anon, author_name, text, region FROM posts WHERE id = '${a1.d.id}'`)[0];
  check('na hora, o post sai sozinho (com o texto editado e o nome)', p1 && p1.user_id === C.id && p1.text === `Texto editado ${tag}` && p1.anon === 0 && /Carla Cortesia/.test(p1.author_name) && p1.scope === 'brasil' && p1.region === 7, JSON.stringify(p1));
  const p2 = rows(`SELECT anon, author_name, cat, poll, scope FROM posts WHERE id = '${a2.d.id}'`)[0];
  check('enquete anônima sai anônima e com as opções', p2 && p2.anon === 1 && p2.author_name === null && p2.cat === 'enquete' && p2.poll === '["Sim","Não"]' && p2.scope === 'regiao', JSON.stringify(p2));
  const p3 = rows(`SELECT image FROM posts WHERE id = '${af.d.id}'`)[0];
  check('post com foto sai com a foto', p3 && p3.image === fotoA, JSON.stringify(p3));
  check('plano venceu antes da hora: o post sai mesmo assim', !!rows(`SELECT id FROM posts WHERE id = '${aw.d.id}'`).length);
  check('o que saiu some da lista (e o resto continua)', rows(`SELECT COUNT(*) AS n FROM agendados WHERE id IN (${devidos.map((x) => `'${x}'`).join(', ')})`)[0].n === 0 && rows(`SELECT COUNT(*) AS n FROM agendados`)[0].n === antes - 4);
  await cron();
  check('rodar de novo não publica duas vezes', rows(`SELECT COUNT(*) AS n FROM posts WHERE text = 'Texto editado ${tag}'`)[0].n === 1);
  const feed = await api(N.pg, 'GET', '/api/posts?scope=brasil&cat=tudo');
  check('o post agendado aparece no feed como um post comum', (feed.d.posts || []).some((x) => x.id === a1.d.id && !x.official));
  /* post comum continua igual */
  const cid = crypto.randomUUID();
  const pc = await api(N.pg, 'POST', '/api/posts', { cid, cat: 'geral', scope: 'regiao', anon: false, text: `Post comum ${tag}` });
  const pc2 = await api(N.pg, 'POST', '/api/posts', { cid, cat: 'geral', scope: 'regiao', anon: false, text: `Post comum ${tag}` });
  check('post comum (sem plano) continua publicando na hora, sem duplicar', pc.s === 201 && pc2.s === 200 && pc2.d.dup === true);

  /* ===== tela ===== */
  const abre = async (x, extra) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', storageState: await x.c.storageState() });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    if (extra) await c.addInitScript(extra);
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('dialog', (d) => d.accept());
    await pg.goto(B + '/'); await sleep(2500);
    for (let i = 0; i < 4; i++) { const b = await pg.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await sleep(300); }
    await pg.evaluate(() => document.querySelector('.overlay [data-action="close-modal"]')?.click()); await sleep(300);
    return { c, pg };
  };
  const mais = async (pg) => { await pg.evaluate(() => document.querySelector('.nav [data-action="new-post"]').click()); await sleep(700); };
  const perfil = async (pg) => { await pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="perfil"]').click()); await sleep(1500); };
  const P = await abre(Pl); await mais(P.pg);
  const t0 = await P.pg.evaluate(() => ({ box: (document.getElementById('agdBox') || {}).innerText || '', extra: document.getElementById('agdExtra') && document.getElementById('agdExtra').hidden, go: document.getElementById('postGo').textContent }));
  check('+ de quem tem plano: opção "Agendar" desligada, botão "Publicar"', /Agendar/.test(t0.box) && t0.extra === true && t0.go === 'Publicar', JSON.stringify(t0));
  await P.pg.click('#agdChk + *, #agdChk', { force: true }).catch(() => P.pg.evaluate(() => { const c = document.getElementById('agdChk'); c.checked = true; c.dispatchEvent(new Event('change')); }));
  await sleep(300);
  const t1 = await P.pg.evaluate(() => ({ extra: document.getElementById('agdExtra').hidden, go: document.getElementById('postGo').textContent, txt: document.getElementById('agdExtra').innerText, dia: document.querySelector('[name=agdDia]').value, hora: document.querySelector('[name=agdHora]').value, min: document.querySelector('[name=agdDia]').min, max: document.querySelector('[name=agdDia]').max }));
  check('ligado: aparecem dia e hora (horário de Manaus) e o botão vira "Agendar"', t1.extra === false && t1.go === 'Agendar' && /Horário de Manaus/.test(t1.txt) && /5 minutos a 30 dias/.test(t1.txt) && !!t1.dia && !!t1.hora && !!t1.min && !!t1.max, JSON.stringify(t1));
  /* horário em Manaus: 2 horas para a frente, montado à mão */
  const alvo = Date.now() + 2 * H, m = new Date(alvo - 4 * H).toISOString();
  await P.pg.fill('[name=agdDia]', m.slice(0, 10)); await P.pg.fill('[name=agdHora]', m.slice(11, 16));
  await P.pg.fill('textarea[name=text]', `Agendado pela tela ${tag}`);
  await P.pg.evaluate(() => document.getElementById('postGo').click()); await sleep(1800);
  const viaTela = rows(`SELECT quando, dados FROM agendados WHERE user_id = '${Pl.id}' AND dados LIKE '%Agendado pela tela ${tag}%'`)[0];
  check('pela tela: agenda no horário de Manaus escolhido', viaTela && Math.abs(viaTela.quando - alvo) < 60000, viaTela ? new Date(viaTela.quando).toISOString() : 'nada');
  check('pela tela: nada foi publicado agora', !rows(`SELECT id FROM posts WHERE text = 'Agendado pela tela ${tag}'`).length);
  const toast1 = await P.pg.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
  check('aviso de confirmação com dia e hora', /Post agendado para \d\d\/\d\d às \d\d:\d\d/.test(toast1), toast1);
  /* horário fora do limite pela tela */
  await mais(P.pg); await P.pg.evaluate(() => { const c = document.getElementById('agdChk'); c.checked = true; c.dispatchEvent(new Event('change')); });
  const m2 = new Date(Date.now() + 60000 - 4 * H).toISOString();
  await P.pg.fill('[name=agdDia]', m2.slice(0, 10)); await P.pg.fill('[name=agdHora]', m2.slice(11, 16)); await P.pg.fill('textarea[name=text]', `Cedo ${tag}`);
  await P.pg.evaluate(() => document.getElementById('postGo').click()); await sleep(700);
  check('pela tela: menos de 5 minutos mostra o erro', /5 minutos/.test(await P.pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '))));
  await P.pg.evaluate(() => document.querySelector('[data-action="close-modal"]').click()); await sleep(400);
  /* Perfil > Posts agendados */
  await perfil(P.pg);
  await P.pg.evaluate(() => document.querySelector('.phero .pmenu')?.click()); await sleep(700); /* celular: Configurações no ☰ */
  check('Perfil: linha "Posts agendados"', await P.pg.evaluate(() => /Posts agendados/.test((document.querySelector('[data-action="open-agd"]') || {}).innerText || '')));
  await P.pg.evaluate(() => document.querySelector('[data-action="open-agd"]').click()); await sleep(1500);
  const l1 = await P.pg.evaluate(() => [...document.querySelectorAll('.agdrow')].map((r) => r.innerText));
  check('lista com dia, hora, texto, Editar e Cancelar', l1.some((x) => /Agendado pela tela/.test(x) && /\d\d\/\d\d às \d\d:\d\d/.test(x) && /Editar/.test(x) && /Cancelar/.test(x)), JSON.stringify(l1).slice(0, 200));
  await P.pg.evaluate((t) => [...document.querySelectorAll('.agdrow')].find((r) => r.innerText.includes(t)).querySelector('[data-action="agd-edit"]').click(), `Agendado pela tela ${tag}`); await sleep(600);
  await P.pg.fill('form[data-form="agdedit"] textarea', `Editado pela tela ${tag}`);
  await P.pg.evaluate(() => document.querySelector('form[data-form="agdedit"] button[type=submit]').click()); await sleep(1500);
  const vEd = rows(`SELECT quando, dados FROM agendados WHERE user_id = '${Pl.id}' AND dados LIKE '%Editado pela tela ${tag}%'`)[0];
  check('editar pela tela muda o texto e mantém o horário', vEd && Math.abs(vEd.quando - alvo) < 60000);
  check('depois de salvar, volta para a lista', await P.pg.evaluate(() => !!document.querySelector('.agdlist')));
  await P.pg.evaluate((t) => [...document.querySelectorAll('.agdrow')].find((r) => r.innerText.includes(t)).querySelector('[data-action="agd-cancel"]').click(), `Editado pela tela ${tag}`); /* a pergunta agora é a janela do app */ await P.pg.waitForSelector('#motivo [data-why="ok"]'); await sleep(300); await P.pg.click('#motivo [data-why="ok"]'); await sleep(1200);
  check('cancelar pela tela', !rows(`SELECT id FROM agendados WHERE dados LIKE '%Editado pela tela ${tag}%'`).length && await P.pg.evaluate((t) => ![...document.querySelectorAll('.agdrow')].some((r) => r.innerText.includes(t)), `Editado pela tela ${tag}`));
  await P.c.close();
  /* quem não pode não vê nada novo */
  for (const [n, x] of [['sem plano', N], ['estudante', E], ['plano vencido', V]]) {
    const Q = await abre(x); await mais(Q.pg);
    const q1 = await Q.pg.evaluate(() => ({ box: !!document.getElementById('agdBox'), go: (document.getElementById('postGo') || {}).textContent }));
    await Q.pg.evaluate(() => document.querySelector('[data-action="close-modal"]').click()); await sleep(300); await perfil(Q.pg);
    await Q.pg.evaluate(() => document.querySelector('.phero .pmenu')?.click()); await sleep(700); /* olha também dentro do ☰ */
    const q2 = await Q.pg.evaluate(() => !!document.querySelector('[data-action="open-agd"]'));
    check(`${n}: sem "Agendar" no + e sem "Posts agendados" no Perfil`, !q1.box && q1.go === 'Publicar' && !q2, JSON.stringify({ q1, q2 }));
    await Q.c.close();
  }
  /* plano venceu com post marcado: a lista continua no Perfil (para editar ou cancelar), sem o "Agendar" no + */
  const aw2 = await api(Pl.pg, 'POST', '/api/agendados', { quando: em(H), cat: 'geral', text: `Venceu com marcado ${tag}` });
  rows(`UPDATE users SET selo_ate = ${Date.now() - 1000} WHERE id = '${Pl.id}'`);
  const Z = await abre(Pl, () => localStorage.setItem('unirad-agd', '1')); await mais(Z.pg);
  const z1 = await Z.pg.evaluate(() => !!document.getElementById('agdBox'));
  await Z.pg.evaluate(() => document.querySelector('[data-action="close-modal"]').click()); await sleep(300); await perfil(Z.pg);
  await Z.pg.evaluate(() => document.querySelector('.phero .pmenu')?.click()); await sleep(700);
  await Z.pg.evaluate(() => document.querySelector('[data-action="open-agd"]').click()); await sleep(1500);
  const z2 = await Z.pg.evaluate(() => document.querySelector('.agdlist') ? document.querySelector('.sheet, .modal, .overlay').innerText : '');
  check('plano vencido com post marcado: sem "Agendar", mas a lista continua com o aviso', aw2.s === 201 && !z1 && /Venceu com marcado/.test(z2) && /não dá para agendar novos/.test(z2), z2.slice(0, 160));
  await Z.c.close();

  check('sem erros de JavaScript', !errs.length, errs.join(' | ').slice(0, 300));
  rows(`DELETE FROM agendados WHERE user_id IN ('${C.id}', '${Pl.id}', '${W.id}')`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
