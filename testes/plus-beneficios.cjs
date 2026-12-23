/* Plano Plus (continua fechado para compra): currículo com resumo, "Disponível para o mercado" (começa desligado),
   selo "Técnico verificado" sem CRTR/e-mail/telefone, "Tenho interesse" com e sem conta (limite contra spam),
   o dono decide (liberar contato só para quem tem conta), plano vencido pausa o link e volta ao renovar;
   turbinar 1 post por mês ("Em destaque", 3ª posição na 1ª página, nunca anônimo); vaga em primeira mão (Plus avisado);
   10 figurinhas extras só do Plus. Usa a migração 0057 (só acrescenta).
   Antes: falha; depois: passa. Precisa do wrangler dev em :8787 e da 0057 no banco local.
   Uso: node testes/plus-beneficios.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  check('sw.js v311 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 311);
  const migF = path.join(ROOT, 'migrations/0057_plus_beneficios.sql');
  const mig = fs.existsSync(migF) ? fs.readFileSync(migF, 'utf8').replace(/--.*$/gm, '') : '';
  check('migração 0057 só acrescenta', !!mig && !/\b(DROP|UPDATE|DELETE|RENAME|INSERT)\b/i.test(mig) && (mig.match(/ALTER TABLE/g) || []).every(() => true) && !/ALTER TABLE \w+ (DROP|RENAME|ALTER)/i.test(mig));
  check('Plus continua fechado para compra', /plus:\s*\{[^}]*fechado:\s*true/.test(fs.readFileSync(path.join(ROOT, 'worker/selo.js'), 'utf8')));
  check('10 figurinhas extras desenhadas', ['chassi', 'kvmas', 'rosa', 'avental', 'fratura', 'repete', 'noturno', 'colega', 'marcador', 'nota10'].every((k) => fs.existsSync(path.join(ROOT, 'fig/rad', k + '.svg'))));
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const email = `pl${k++}x${stamp}@exemplo.com`, crtr = String(100000 + Math.floor(Math.random() * 800000)) + 'T';
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email, crtr, role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id, email, crtr };
  };
  const P = await conta('Plus Teste'), BA = await conta('Basico Teste'), R = await conta('Recrutadora Teste'), N = await conta('Sem Plano Teste');
  const fut = stamp + 20 * 86400000;
  sql(`UPDATE users SET verified = 1, job_alert = 1 WHERE id IN ('${P.id}', '${BA.id}', '${R.id}', '${N.id}')`);
  sql(`UPDATE users SET selo_plano = 'plus', selo_ate = ${fut}, trainings = 'Tomografia', experience = 'Clinica exemplo (2020 a 2023)' WHERE id = '${P.id}'`);
  sql(`UPDATE users SET selo_plano = 'basico', selo_ate = ${fut} WHERE id = '${BA.id}'`);

  /* ===== currículo ===== */
  const g0 = await api(P.pg, 'GET', '/api/cv/meu');
  check('meu currículo: "Disponível" começa desligado e já vem preenchido', g0.s === 200 && g0.d.v2 && g0.d.disponivel === false && g0.d.mostrar.r === true && g0.d.mostrar.f.includes('Tomografia'), JSON.stringify(g0.d && { v2: g0.d.v2, d: g0.d.disponivel, m: g0.d.mostrar }));
  const sv = await api(P.pg, 'PUT', '/api/cv/meu', { mostrar: g0.d.mostrar, resumo: 'Seis anos em tomografia e raio-X.', disponivel: true });
  const slug = sv.d && sv.d.slug;
  check('salva resumo e "Disponível"', sv.s === 200 && sv.d.resumo && sv.d.disponivel === true, sv.s);
  const ctx0 = await br.newContext({ serviceWorkers: 'block' }); const anon = await ctx0.newPage(); await anon.goto(B + '/api/health');
  const pub = await api(anon, 'GET', `/api/pub/cv/${slug}`);
  const txt = JSON.stringify(pub.d || {});
  check('página pública: resumo, disponível e selo "Técnico verificado"', pub.s === 200 && pub.d.cv.resumo && pub.d.cv.disponivel && pub.d.cv.verificado === 'Técnico verificado', txt.slice(0, 200));
  check('página pública: sem e-mail, CRTR nem telefone', !txt.includes(P.email) && !txt.includes(P.crtr) && !/whats|telefone|"email"|"crtr"/i.test(txt));

  /* ===== Tenho interesse ===== */
  const i1 = await api(R.pg, 'POST', `/api/cv/s/${slug}/interesse`, { msg: 'Temos uma vaga de tomografia. Podemos conversar?' });
  check('com conta: vira pedido de contato', i1.s === 201, i1.s + ' ' + (i1.d && i1.d.error));
  try { sql("DELETE FROM pw_log WHERE k LIKE 'cvi:%'"); } catch { /* ok */ }
  const semConta = (b) => api(anon, 'POST', `/api/pub/cv/${slug}/interesse`, b);
  check('sem conta: nome e contato obrigatórios', (await semConta({ msg: 'Olá, tudo bem?' })).s === 400);
  const i2 = await semConta({ nome: 'Recrutador Exemplo', contato: 'contato@exemplo.com', msg: 'Vaga aberta, podemos falar?' });
  check('sem conta: nome + contato + mensagem aceitos', i2.s === 201, i2.s + ' ' + (i2.d && i2.d.error));
  await semConta({ nome: 'Recrutador Exemplo', contato: 'contato@exemplo.com', msg: 'Segunda mensagem aqui.' });
  await semConta({ nome: 'Recrutador Exemplo', contato: 'contato@exemplo.com', msg: 'Terceira mensagem aqui.' });
  const i4 = await semConta({ nome: 'Recrutador Exemplo', contato: 'contato@exemplo.com', msg: 'Quarta mensagem aqui.' });
  check('sem conta: limite contra spam (3 por hora)', i4.s === 429, String(i4.s));
  const nt = rows(`SELECT type, actor_id FROM notifications WHERE user_id = '${P.id}' AND type = 'cvint'`);
  check('o dono recebe aviso no sino', nt.length >= 2, nt.length);
  const ls = await api(P.pg, 'GET', '/api/cv/pedidos');
  const pc = (ls.d && ls.d.pedidos) || [], comC = pc.find((x) => x.comConta), semC = pc.find((x) => !x.comConta);
  check('pedidos: só o dono vê; sem conta mostra o contato deixado, com conta não', !!comC && !!semC && comC.contato === null && semC.contato === 'contato@exemplo.com');
  check('outra pessoa não vê os pedidos', (await api(R.pg, 'GET', `/api/cv/pedidos/${comC.id}`)).s === 404);
  check('liberar contato para quem não tem conta: recusado', (await api(P.pg, 'POST', `/api/cv/pedidos/${semC.id}`, { acao: 'liberar', contato: 'meu@exemplo.com' })).s === 400);
  const lb = await api(P.pg, 'POST', `/api/cv/pedidos/${comC.id}`, { acao: 'liberar', contato: 'meu.contato@exemplo.com' });
  const nr = rows(`SELECT snippet FROM notifications WHERE user_id = '${R.id}' AND type = 'cvlib'`);
  check('liberar: quem pediu recebe só o contato que o dono digitou', lb.s === 200 && nr.length === 1 && nr[0].snippet === 'meu.contato@exemplo.com', JSON.stringify(nr));
  await api(P.pg, 'PUT', '/api/cv/meu', { mostrar: g0.d.mostrar, resumo: 'x', disponivel: false });
  try { sql("DELETE FROM pw_log WHERE k LIKE 'cvi:%'"); } catch { /* ok */ }
  check('"Disponível" desligado: ninguém manda pedido', (await api(R.pg, 'POST', `/api/cv/s/${slug}/interesse`, { msg: 'Olá de novo, tudo bem?' })).s === 404);
  sql(`UPDATE users SET selo_ate = ${stamp - 1000} WHERE id = '${P.id}'`);
  check('plano vencido: link pausado ("indisponível")', (await api(anon, 'GET', `/api/pub/cv/${slug}`)).s === 404);
  sql(`UPDATE users SET selo_ate = ${fut} WHERE id = '${P.id}'`);
  const volta = await api(anon, 'GET', `/api/pub/cv/${slug}`);
  check('renovou: volta com os mesmos dados', volta.s === 200 && volta.d.cv.formacao.includes('Tomografia'));

  /* ===== turbinar ===== */
  try { sql(`UPDATE posts SET turbo_ate = ${stamp - 1000} WHERE turbo_ate > ${stamp}`); } catch { /* banco local: tira destaques de rodadas anteriores */ }
  const novo = async (Q, text, anonP = false) => (await api(Q.pg, 'POST', '/api/posts', { cat: 'geral', text, anon: anonP, scope: 'brasil' })).d;
  const pA = await novo(P, `Post anonimo ${tag}`, true), pT = await novo(P, `Post para turbinar ${tag}`), pX = await novo(P, `Outro post ${tag}`), pB = await novo(BA, `Post do basico ${tag}`);
  const id = (x) => x && (x.id || (x.post && x.post.id));
  check('Básico não turbina', (await api(BA.pg, 'POST', `/api/posts/${id(pB)}/turbo`)).s === 403);
  check('post anônimo não turbina', (await api(P.pg, 'POST', `/api/posts/${id(pA)}/turbo`)).s === 400);
  const tb = await api(P.pg, 'POST', `/api/posts/${id(pT)}/turbo`);
  check('Plus turbina o próprio post por 24 horas', tb.s === 200 && Math.abs(tb.d.ate - Date.now() - 86400000) < 120000, tb.s + ' ' + (tb.d && tb.d.error));
  check('só 1 por mês', (await api(P.pg, 'POST', `/api/posts/${id(pX)}/turbo`)).s === 400);
  sql(`UPDATE posts SET created_at = ${stamp - 3 * 86400000} WHERE id = '${id(pT)}'`);
  for (let i = 0; i < 4; i++) await novo(N, `Post comum numero ${i} ${tag}`);
  const f1 = await api(N.pg, 'GET', '/api/posts?scope=brasil');
  const ps = (f1.d && f1.d.posts) || [], ix = ps.findIndex((p) => p.id === id(pT));
  check('Início de quem não paga: o turbinado aparece na 3ª posição, "Em destaque"', ix === 2 && ps[ix].turbo === true, `${ix}`);
  const ate0 = rows(`SELECT turbo_ate AS t FROM posts WHERE id = '${id(pT)}'`)[0].t;
  sql(`UPDATE posts SET turbo_ate = ${stamp - 1000} WHERE id = '${id(pT)}'`);
  const semDest = ((await api(N.pg, 'GET', '/api/posts?scope=brasil')).d.posts || []).map((p) => p.id);
  sql(`UPDATE posts SET turbo_ate = ${ate0} WHERE id = '${id(pT)}'`);
  const comDest = ps.filter((p) => p.id !== id(pT)).map((p) => p.id);
  check('a ordem dos outros posts não muda (igual ao Início sem destaque)', comDest.join() === semDest.filter((x) => x !== id(pT)).slice(0, comDest.length).join() && ps.filter((p) => p.id === id(pT)).length === 1);
  const f2 = await api(N.pg, 'GET', '/api/posts?scope=seguindo');
  check('aba Seguindo não recebe destaque', !((f2.d && f2.d.posts) || []).some((p) => p.turbo && p.id === id(pT)));

  /* ===== vaga em primeira mão ===== */
  const vg = await api(N.pg, 'POST', '/api/posts', { cat: 'vagas', text: `Vaga de técnico em raio-X ${tag}`, place: 'Clínica Exemplo', anon: false, scope: 'regiao' });
  await sleep(2500);
  const vP = rows(`SELECT 1 AS x FROM notifications WHERE user_id = '${P.id}' AND type = 'vaga' AND ref = '${id(vg.d)}'`).length, vB = rows(`SELECT 1 AS x FROM notifications WHERE user_id = '${BA.id}' AND type = 'vaga' AND ref = '${id(vg.d)}'`).length;
  check('vaga nova: Plus é avisado (e quem não tem Plus continua avisado como antes)', vg.s === 201 && vP === 1 && vB === 1, `${vg.s} ${vP} ${vB}`);

  /* ===== figurinhas ===== */
  const st = (e) => ({ text: `Status ${tag}`, stickers: { w: 390, h: 693, items: [{ k: 'emo', x: 0.1, y: 0.1, s: 1, r: 0, e }] } });
  check('figurinha do Plus: Básico não publica', (await api(BA.pg, 'POST', '/api/stories', st('rad:chassi'))).s === 403);
  check('figurinha do Plus: Plus publica', (await api(P.pg, 'POST', '/api/stories', st('rad:nota10'))).s === 201);
  check('figurinhas do Básico continuam para o Básico', (await api(BA.pg, 'POST', '/api/stories', st('rad:plantao'))).s === 201);
  check('5 figurinhas liberadas para quem não tem plano', (await api(N.pg, 'POST', '/api/stories', st('rad:plantao'))).s === 201);
  check('as outras continuam com selo', (await api(N.pg, 'POST', '/api/stories', st('rad:piso'))).s === 403);
  /* ===== Plus para quem vende curso ===== */
  sql("INSERT INTO config (k, v) VALUES ('cursos:destaque_preco', '2990') ON CONFLICT (k) DO UPDATE SET v = excluded.v");
  sql(`INSERT INTO vendedores (user_id, gratis_usado) VALUES ('${P.id}', 1), ('${BA.id}', 1) ON CONFLICT (user_id) DO UPDATE SET gratis_usado = 1`);
  sql("DELETE FROM pedidos WHERE situacao = 'aguardando' AND user_id IN ('" + P.id + "', '" + BA.id + "')");
  const cpP = await api(P.pg, 'GET', '/api/selo/compra'), cpB = await api(BA.pg, 'GET', '/api/selo/compra');
  const dP = (cpP.d && cpP.d.destaque) || {}, dB = (cpB.d && cpB.d.destaque) || {};
  check('Destaque: Plus vê metade do preço do Painel (R$ 14,95) e o cheio riscado', dP.centavos === 1495 && dP.cheio === 2990 && dP.descontoPlus === true, JSON.stringify(dP));
  check('Destaque: sem Plus vê o preço cheio e o convite', dB.centavos === 2990 && !dB.descontoPlus && dB.convitePlus === 1495, JSON.stringify(dB));
  const chv = rows("SELECT v FROM config WHERE k = 'selo:pix'")[0];
  if (!chv) sql("INSERT INTO config (k, v) VALUES ('selo:pix', '12345678-1234-1234-1234-123456789abc')");
  const pdP = await api(P.pg, 'POST', '/api/selo/pedido', { plano: 'destaque' });
  check('pedido do Destaque com Plus: cobra a metade e guarda o preço cheio', pdP.s === 201 && pdP.d.pedido.centavos === 1495 && pdP.d.pedido.cheio === 2990, pdP.s + ' ' + JSON.stringify(pdP.d));
  const adm = rows(`SELECT centavos, cheio FROM pedidos WHERE id = '${pdP.d && pdP.d.pedido && pdP.d.pedido.id}'`)[0] || {};
  check('Painel: o pedido mostra o valor cobrado e o desconto', adm.centavos === 1495 && adm.cheio === 2990);
  sql("DELETE FROM pedidos WHERE situacao = 'aguardando' AND user_id = '" + P.id + "'");
  if (!chv) sql("DELETE FROM config WHERE k = 'selo:pix'");
  const novoC = async (Q, t) => { const r = await api(Q.pg, 'POST', '/api/cursos', { titulo: t, descricao: 'Curso de exemplo para o teste.', modalidade: 'online', link: 'https://exemplo.com/curso', preco: '99,90' }); return r.d && (r.d.id || (r.d.curso && r.d.curso.id)); };
  const c1 = await novoC(P, `Curso Plus ${tag}`);
  check('curso ainda não aprovado não turbina', (await api(P.pg, 'POST', `/api/cursos/${c1}/turbo`)).s === 400);
  sql(`UPDATE cursos SET estado = 'aprovado' WHERE id = '${c1}'`);
  check('cota compartilhada: já turbinou um post, o curso espera', (await api(P.pg, 'POST', `/api/cursos/${c1}/turbo`)).s === 400);
  sql(`UPDATE posts SET turbo_ate = ${stamp - 40 * 86400000} WHERE user_id = '${P.id}' AND turbo_ate IS NOT NULL`);
  sql(`UPDATE cursos SET turbo_ate = ${stamp - 1000} WHERE turbo_ate > ${stamp}`);
  const tc = await api(P.pg, 'POST', `/api/cursos/${c1}/turbo`);
  check('Plus turbina o curso', tc.s === 200, tc.s + ' ' + (tc.d && tc.d.error));
  check('depois disso, post também espera (mesma cota)', (await api(P.pg, 'POST', `/api/posts/${id(pX)}/turbo`)).s === 400);
  const cB = await novoC(BA, `Curso Basico ${tag}`); sql(`UPDATE cursos SET estado = 'aprovado' WHERE id = '${cB}'`);
  check('Básico não turbina curso', (await api(BA.pg, 'POST', `/api/cursos/${cB}/turbo`)).s === 403);
  sql(`UPDATE vendedores SET destaque_ate = ${fut} WHERE user_id = '${BA.id}'`); /* um curso com Destaque, para provar a ordem */
  const vit = ((await api(N.pg, 'GET', '/api/cursos')).d || {}).cursos || [];
  const kD = vit.findIndex((x) => !x.destaque || x.turbo);
  check('aba Cursos: turbinado logo depois dos cursos com Destaque, "Em destaque", sem repetir', kD >= 1 && vit[kD].id === c1 && vit[kD].turbo === true && vit.slice(0, kD).every((x) => x.destaque) && vit.filter((x) => x.id === c1).length === 1, `${kD}`);
  sql(`UPDATE cursos SET turbo_ate = ${stamp - 1000} WHERE id = '${c1}'`);
  const sem = (((await api(N.pg, 'GET', '/api/cursos')).d || {}).cursos || []).map((x) => x.id).filter((x) => x !== c1);
  check('os outros cursos ficam na mesma ordem (quem tem Destaque continua antes)', vit.map((x) => x.id).filter((x) => x !== c1).join() === sem.slice(0, vit.length - 1).join());
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
