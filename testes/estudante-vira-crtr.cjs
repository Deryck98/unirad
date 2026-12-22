/* Estudante que já tem CRTR vira técnico ou tecnólogo na própria conta (dez/2026): decisões do fundador.
   1) Perfil: botão "Já tenho meu CRTR" só para estudante; quem tem CRTR não vê.
   2) Mesmas regras do cadastro: número, letra T (técnico) / N (tecnólogo), região, CRTR repetido recusado sem
      revelar de quem é, limite de tentativas. Só estudante usa.
   3) Vale na hora: vira técnico/tecnólogo, selo amarelo sai, funções de quem tem CRTR liberadas, entra "a conferir"
      (sem selo azul). Matrícula, escola e curso continuam guardados. Posts, comentários, seguidores e conversas ficam.
   4) Sem volta. Posts anônimos antigos passam a "Profissional anônimo" (sem mexer em dado antigo).
   5) Painel: aviso "CRTR novo para conferir … (veio de estudante)"; sai do filtro Estudantes e entra em "A conferir";
      alerta de matrícula repetida continua.
   6) Na tela: folha com função, número e região; depois da troca, o passo a passo do técnico uma vez.
   7) sw.js v211 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/estudante-vira-crtr.cjs */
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
  check('sw.js v211 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 211);
  try { sql('DELETE FROM pw_log'); } catch { /* sem limite para zerar */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const nova = async () => { const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health'); return { c, pg }; };
  const num = () => String(100000 + Math.floor(Math.random() * 800000)).slice(0, 6);
  const tecnico = async (nome, crtr, region) => {
    const { c, pg } = await nova();
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `vt${k++}x${stamp}@ex.com`, crtr: crtr + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, r, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const MAT = `VC${tag.toUpperCase()}9`;
  const estuda = async (nome, extra = {}) => {
    const { c, pg } = await nova();
    const r = await api(pg, 'POST', '/api/signup', { idade: true, kind: 'estudante', name: `${nome} ${tag}`, email: `ve${k++}x${stamp}@ex.com`, password: 'senha12345', mat: MAT, school: 'Escola Técnica Teste', course: 'Técnico em Radiologia', region: 4, decl: true, fill: 5000, anon: false, ...extra });
    return { c, pg, r, me: r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null };
  };

  const CT = num(); const T = await tecnico('Tiago Tecnico', CT, 4);
  const E = await estuda('Elisa Estudante'), E2 = await estuda('Nina Estudante'), E3 = await estuda('Otto Estudante');
  check('dados prontos', T.r.s === 201 && E.r.s === 201 && E2.r.s === 201 && E3.r.s === 201, [T.r.s, E.r.s, E2.r.s, E3.r.s].join(' '));
  const F = await tecnico('Fundador Vira', num(), 19); rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`); rows(`UPDATE notifications SET read = 1 WHERE user_id = '${F.me.id}'`);

  /* a vida da estudante antes da troca: post com nome, post anônimo, comentário, seguidor e conversa */
  const pNome = (await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post da estudante com nome ${tag}` })).d;
  const pAnon = (await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Post anônimo da estudante ${tag}` })).d;
  await api(E.pg, 'POST', `/api/posts/${pNome.id}/comments`, { text: `Comentário dela ${tag}`, anon: false });
  await api(T.pg, 'POST', `/api/users/${E.me.id}/follow`);
  const conv = (await api(T.pg, 'POST', '/api/chats', { userId: E.me.id })).d || {};
  if (conv.id) await api(T.pg, 'POST', `/api/chats/${conv.id}/messages`, { text: `Oi, parabéns ${tag}` });
  const antes = (await api(E.pg, 'GET', `/api/users/${E.me.id}`)).d.user || {};
  const sal = (await api(T.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', text: `Quanto você recebe por plantão? ${tag}`, poll: ['Pouco', 'Muito'] })).d;
  check('antes da troca: a estudante não vota na enquete de salário', (await api(E.pg, 'POST', `/api/posts/${sal.id}/vote`, { opt: 0 })).s === 403);

  /* ---- só estudante usa ---- */
  const naoEst = await api(T.pg, 'POST', '/api/me/crtr', { crtr: num() + 'T', region: 4 });
  check('quem já tem CRTR não usa a troca', naoEst.s === 403, naoEst.s + ' ' + JSON.stringify(naoEst.d));
  /* ---- regras do número ---- */
  const r1 = await api(E3.pg, 'POST', '/api/me/crtr', { crtr: '12', region: 4 });
  const r2 = await api(E3.pg, 'POST', '/api/me/crtr', { crtr: num() + 'A', region: 4 });
  const r3 = await api(E3.pg, 'POST', '/api/me/crtr', { crtr: num() + 'T', region: 25 });
  check('número curto, letra que não é T/N e região inválida são recusados', r1.s === 400 && r2.s === 400 && r3.s === 400, [r1.s, r2.s, r3.s].join(' '));
  /* ---- CRTR repetido na região: recusado, sem revelar de quem é ---- */
  const dup = await api(E3.pg, 'POST', '/api/me/crtr', { crtr: CT + 'T', region: 4 });
  const dtxt = JSON.stringify(dup.d);
  check('CRTR que já existe na região é recusado', dup.s === 409, dup.s + ' ' + dtxt);
  check('a recusa não revela de quem é o CRTR', !dtxt.includes('Tiago') && !dtxt.includes(CT) && !dtxt.includes('@'), dtxt);
  check('a estudante continua estudante depois da recusa', (await api(E3.pg, 'GET', '/api/me')).d.user.student === true);
  /* ---- limite de tentativas por pessoa ---- */
  let ult = null; for (let i = 0; i < 4; i++) ult = await api(E3.pg, 'POST', '/api/me/crtr', { crtr: 'x', region: 4 });
  check('limite de tentativas por pessoa (depois de 6 em 1 hora)', ult.s === 429, ult.s + ' ' + JSON.stringify(ult.d));

  /* ---- troca com T (técnico) ---- */
  const CE = num();
  const ok1 = await api(E.pg, 'POST', '/api/me/crtr', { crtr: CE + 'T', region: 7 });
  const me1 = (await api(E.pg, 'GET', '/api/me')).d.user || {};
  check('troca com T: vira Técnico em Radiologia na hora', ok1.s === 200 && me1.role === 'Técnico em Radiologia' && me1.region === 7, ok1.s + ' ' + JSON.stringify({ role: me1.role, region: me1.region }));
  check('selo amarelo sai e não ganha o azul', me1.student === false && me1.verified === false, JSON.stringify({ s: me1.student, v: me1.verified }));
  const db1 = rows(`SELECT crtr, est_mat, est_school, est_course, verified FROM users WHERE id = '${E.me.id}'`)[0] || {};
  check('CRTR guardado com a letra e matrícula, escola e curso mantidos', db1.crtr === CE.padStart(5, '0') + 'T' && db1.est_mat === MAT && db1.est_school === 'Escola Técnica Teste' && db1.est_course === 'Técnico em Radiologia' && db1.verified === 0, JSON.stringify(db1));
  /* ---- troca com N (tecnólogo) ---- */
  const ok2 = await api(E2.pg, 'POST', '/api/me/crtr', { crtr: num() + 'N', region: 4 });
  const me2 = (await api(E2.pg, 'GET', '/api/me')).d.user || {};
  check('troca com N: vira Tecnólogo em Radiologia', ok2.s === 200 && me2.role === 'Tecnólogo em Radiologia' && !me2.student, ok2.s + ' ' + me2.role);

  /* ---- funções liberadas na hora ---- */
  const v = await api(E.pg, 'POST', `/api/posts/${sal.id}/vote`, { opt: 1 });
  const vaga = await api(E.pg, 'POST', '/api/posts', { cat: 'vagas', scope: 'regiao', text: `Vaga divulgada por ex-estudante ${tag}`, place: 'Local de teste', salary: 'a combinar' });
  const dem = await api(E.pg, 'POST', '/api/demands', { body: 'conter', text: `Cobrança de ex-estudante ${tag}` });
  const cons = await api(E.pg, 'PUT', '/api/councils/conter/rate', { topic: 'cresp', value: 4 });
  check('funções de quem tem CRTR liberadas na hora (enquete de salário, vaga, cobrança, avaliar conselho)', v.s === 200 && vaga.s === 201 && (dem.s === 200 || dem.s === 201) && cons.s === 200, [v.s, vaga.s, dem.s, cons.s].join(' '));

  /* ---- nada se perde ---- */
  const depois = (await api(E.pg, 'GET', `/api/users/${E.me.id}`)).d.user || {};
  check('posts e seguidores continuam', depois.posts >= antes.posts && depois.followers === antes.followers && antes.followers >= 1, JSON.stringify({ antes: [antes.posts, antes.followers], depois: [depois.posts, depois.followers] }));
  const chats = (await api(E.pg, 'GET', '/api/chats')).d || {};
  check('a conversa continua', JSON.stringify(chats).includes(conv.id || 'sem-conversa'), (conv.id || '').slice(0, 8));
  const feed = (await api(T.pg, 'GET', '/api/posts?scope=brasil')).d.posts || [];
  const fn = feed.find((p) => p.id === pNome.id), fa = feed.find((p) => p.id === pAnon.id);
  check('posts antigos com nome: continuam dela, sem selo amarelo', !!(fn && fn.authorId === E.me.id && !fn.authorStudent && !fn.authorVerified && fn.comments.some((c) => c.text.includes('Comentário dela'))), JSON.stringify(fn && { s: fn.authorStudent, c: fn.comments.length }));
  check('post anônimo antigo passa a "Profissional anônimo" (sem mexer no dado antigo)', !!(fa && fa.author === 'Profissional anônimo' && !fa.authorId), JSON.stringify(fa && fa.author));

  /* ---- sem volta ---- */
  const volta = await api(E.pg, 'POST', '/api/me/crtr', { crtr: num() + 'T', region: 7 });
  await api(E.pg, 'PATCH', '/api/me', { role: 'Estudante de Radiologia', student: true });
  const me3 = (await api(E.pg, 'GET', '/api/me')).d.user || {};
  check('sem volta: não troca de novo nem vira estudante', volta.s === 403 && me3.role === 'Técnico em Radiologia' && !me3.student, volta.s + ' ' + me3.role);

  /* ---- Painel do fundador ---- */
  const nts = (await api(F.pg, 'GET', '/api/notifications')).d.items || [];
  const nt = nts.find((n) => n.type === 'newcrtr' && n.actorId === E.me.id);
  check('Painel: aviso "CRTR novo para conferir", marcando que veio de estudante', !!(nt && /CRTR novo para conferir/.test(nt.text) && /veio de estudante/.test(nt.text)), JSON.stringify(nt && nt.text));
  const pend = (await api(F.pg, 'GET', `/api/admin/users?f=pending&q=${tag}`)).d || {};
  const pe = (pend.users || []).find((u) => u.id === E.me.id);
  check('Painel: entra em "A conferir", marcado como vindo de estudante', !!(pe && pe.exEst && pe.exEst.mat === MAT && !pe.verified && !pe.est), JSON.stringify(pe && pe.exEst));
  check('Painel: alerta de matrícula repetida continua', !!(pe && pe.exEst.dup >= 1), JSON.stringify(pe && pe.exEst));
  const est = (await api(F.pg, 'GET', `/api/admin/users?f=est&q=${tag}`)).d || {};
  check('Painel: sai do filtro "Estudantes"', !(est.users || []).some((u) => u.id === E.me.id) && (est.users || []).some((u) => u.id === E3.me.id), (est.users || []).map((u) => u.name).join(', '));

  /* ---- na tela (iPhone 13) ---- */
  const abre = async (st) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', storageState: st });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); });
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    await pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="perfil"]')?.click()); await sleep(1300);
    return { c, pg, errs };
  };
  const botao = (pg) => pg.evaluate(() => { const b = document.querySelector('main.prof [data-action="crtr-open"]'); return b ? b.textContent.trim() : null; });
  const TT = await abre(await T.c.storageState());
  check('Perfil de quem tem CRTR: sem o botão', (await botao(TT.pg)) === null);
  const U = await estuda('Uma Estudante Tela'); try { sql('DELETE FROM pw_log'); } catch {}
  const S = await abre(await U.c.storageState());
  check('Perfil do estudante: botão "Já tenho meu CRTR"', (await botao(S.pg)) === 'Já tenho meu CRTR', String(await botao(S.pg)));
  await S.pg.evaluate(() => document.querySelector('main.prof [data-action="crtr-open"]')?.click()); await sleep(800);
  const folha = await S.pg.evaluate(() => { const s = document.querySelector('.sheet'); return s ? { t: s.innerText, role: !!s.querySelector('select[name="role"]'), crtr: !!s.querySelector('#crtrIn'), reg: !!s.querySelector('#regionSearch'), grab: !!s.querySelector('.grab') } : null; });
  check('folha com função, número e região (com busca), no padrão das outras', !!(folha && folha.role && folha.crtr && folha.reg && folha.grab && /Já tenho meu CRTR/.test(folha.t)), JSON.stringify(folha && { ...folha, t: folha.t.slice(0, 40) }));
  check('folha sem promessa de conferência automática', !!(folha && !/autom[aá]tic/i.test(folha.t.replace('A letra (T técnico, N tecnólogo) entra sozinha', ''))), '');
  await S.pg.selectOption('.sheet select[name="role"]', 'Tecnólogo em Radiologia'); await S.pg.fill('.sheet #crtrIn', num()); await sleep(200);
  const letra = await S.pg.evaluate(() => document.getElementById('crtrLetter')?.textContent);
  check('letra N aparece sozinha para tecnólogo', letra === 'N', letra);
  await S.pg.evaluate(() => document.querySelector('.sheet form[data-form="becomecrtr"]').requestSubmit()); await sleep(2500);
  const onb = await S.pg.evaluate(() => { const s = document.querySelector('.sheet.onb'); return s ? { t: s.innerText, dots: s.querySelectorAll('.onbdots i').length } : null; });
  check('depois da troca: boas-vindas ao novo papel e o passo a passo do técnico (4 telas)', !!(onb && /Agora você tem CRTR!/.test(onb.t) && /tecnólogo/.test(onb.t) && onb.dots === 4 && /Fale de salário, atraso e condições/.test(onb.t)), JSON.stringify(onb && { dots: onb.dots, t: onb.t.slice(0, 90) }));
  for (let i = 0; i < 5 && (await S.pg.evaluate(() => !!document.querySelector('.sheet.onb'))); i++) { await S.pg.evaluate(() => document.querySelector('.sheet.onb [data-action="onb-finish"], .sheet.onb [data-action="onb-next"]')?.click()); await sleep(700); }
  await S.pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="perfil"]')?.click()); await sleep(1200);
  const pf = await S.pg.evaluate(() => ({ papel: (document.querySelector('main.prof .pname + .muted') || {}).textContent || '', amarelo: !!document.querySelector('main.prof .pname .schk'), botao: !!document.querySelector('main.prof [data-action="crtr-open"]') }));
  check('Perfil depois da troca: tecnólogo, sem selo amarelo e sem o botão', /Tecnólogo em Radiologia/.test(pf.papel) && !pf.amarelo && !pf.botao, JSON.stringify(pf));
  check('sem erro de JS', S.errs.length === 0 && TT.errs.length === 0, [...S.errs, ...TT.errs].join(' | '));

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
