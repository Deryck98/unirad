/* Estudantes entram pelo número da matrícula (dez/2026): regras do fundador.
   1) Cadastro, passo 2: chave "Tenho CRTR | Sou estudante". Começa em "Tenho CRTR" (o cadastro com CRTR fica igual).
      Estudante: "Número da matrícula", escola/faculdade, região, curso (opcional) e a declaração. Sem foto e sem "carteira".
   2) Estudante ganha o selo amarelo na hora (nunca o azul). Post anônimo: "Estudante anônimo", sem selo.
   3) Matrícula em sigilo: não aparece para ninguém (nem para o próprio estudante); só no Painel do fundador.
   4) Estudante NÃO: publica vaga/salário, relata atraso, avalia local/empresa/conselho, cria/apoia cobrança,
      vota em enquete de salário e de escala. PODE: publicar, comentar, reagir, conversar, votar nas outras enquetes.
   5) Painel: quadro "Estudantes novos", filtro "Estudantes", alerta de matrícula repetida e de e-mail .edu.br,
      "Ok, pode ficar" e "Suspender".
   6) Na tela: Vaga apagada no Publicar, mural sem "Relatar atraso", enquete de salário sem botão de voto.
   7) sw.js v209 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/estudante.cjs */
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
  check('sw.js v209 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 209);
  try { sql('DELETE FROM pw_log'); } catch { /* sem limite para zerar */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const nova = async () => { const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health'); return { c, pg }; };
  const conta = async (nome) => {
    const { c, pg } = await nova();
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `es${k++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', fill: 5000, anon: false }); if (r.s === 201) break; }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const MAT = `MT${tag.toUpperCase()}77`;
  const estuda = async (nome, email, extra = {}) => {
    const { c, pg } = await nova();
    const r = await api(pg, 'POST', '/api/signup', { idade: true, kind: 'estudante', name: `${nome} ${tag}`, email, password: 'senha12345', mat: MAT, school: 'Escola Técnica de Manaus', course: 'Técnico em Radiologia', region: 1, decl: true, fill: 5000, anon: false, ...extra });
    return { c, pg, r, me: r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null };
  };

  /* ---- cadastro de estudante pelo servidor ---- */
  const { pg: P0 } = await nova();
  const sem = await api(P0, 'POST', '/api/signup', { idade: true, kind: 'estudante', name: `Sem Declarar ${tag}`, email: `sd${stamp}@ex.com`, password: 'senha12345', mat: MAT, school: 'Escola X', region: 1, fill: 5000 });
  check('sem a declaração, o cadastro de estudante é recusado', sem.s === 400, sem.s + ' ' + JSON.stringify(sem.d));
  const E = await estuda('Bruna Estudante', `bruna${stamp}@ex.com`);
  check('estudante se cadastra com matrícula, escola, curso e região (curso obrigatório desde dez/2026, sem foto)', E.r.s === 201, E.r.s + ' ' + JSON.stringify(E.r.d));
  check('estudante ganha o selo amarelo na hora', !!(E.me && E.me.student && !E.me.verified), JSON.stringify(E.me && { s: E.me.student, v: E.me.verified, role: E.me.role }));
  const E2 = await estuda('Caio Repetido', `caio${stamp}@escola.edu.br`, { course: 'Tecnólogo em Radiologia' });
  check('segundo estudante (mesma matrícula, e-mail .edu.br) também entra', E2.r.s === 201, E2.r.s);
  const C = await conta('Carlos Tecnico');
  check('quem tem CRTR continua sem selo de estudante', !!(C.me && !C.me.student), JSON.stringify(C.me && C.me.student));
  const banco = rows(`SELECT role, est_mat, est_school, est_course, crtr FROM users WHERE id = '${E.me && E.me.id}'`)[0] || {};
  check('no banco: role de estudante, matrícula, escola e curso guardados', banco.role === 'Estudante de Radiologia' && banco.est_mat === MAT && banco.est_school === 'Escola Técnica de Manaus' && banco.est_course === 'Técnico em Radiologia', JSON.stringify(banco));

  const st0 = (await api(C.pg, 'GET', '/api/stats?scope=1')).d || {};
  const E3 = await estuda('Davi Contagem', `davi${stamp}@ex.com`);
  const st1 = (await api(C.pg, 'GET', '/api/stats?scope=1')).d || {};
  check('"Profissionais unidos" conta só quem tem CRTR', E3.r.s === 201 && st1.members === st0.members && st1.national === st0.national, JSON.stringify({ antes: [st0.members, st0.national], depois: [st1.members, st1.national] }));

  /* ---- sigilo da matrícula ---- */
  const meTxt = JSON.stringify((await api(E.pg, 'GET', '/api/me')).d);
  const perfilTxt = JSON.stringify((await api(C.pg, 'GET', `/api/users/${E.me.id}`)).d);
  check('a matrícula não aparece para o próprio estudante nem para os colegas', !meTxt.includes(MAT) && !perfilTxt.includes(MAT) && !perfilTxt.includes('est_mat'), '');
  check('o perfil do estudante mostra que é estudante (selo amarelo)', /"student":true/.test(perfilTxt), perfilTxt.slice(0, 200));

  /* ---- o que o estudante não pode ---- */
  const veta = async (n, r) => check(n, r.s === 403 && /CRTR/.test((r.d && r.d.error) || ''), r.s + ' ' + JSON.stringify(r.d));
  await veta('estudante não publica vaga', await api(E.pg, 'POST', '/api/posts', { cat: 'vagas', scope: 'regiao', text: `Vaga de teste ${tag}`, place: 'Hospital X', salary: 'R$ 3.000' }));
  await veta('estudante não relata atraso', await api(E.pg, 'POST', '/api/delays', { hospital: 'Hospital X', type: 'Salário atrasado', months: ['2026-11'] }));
  const pl = (await api(C.pg, 'POST', '/api/places', { name: `Hospital Estudo ${tag}`, kind: 'hospital' })).d || {};
  await veta('estudante não avalia local', await api(E.pg, 'PUT', `/api/places/${pl.id || '00000000-0000-0000-0000-000000000000'}/rate`, { topic: 'estrutura', value: 4 }));
  await veta('estudante não avalia empresa', await api(E.pg, 'PUT', '/api/companies/00000000-0000-0000-0000-000000000000/rate', { topic: 'piso', value: 5, place: pl.id }));
  await veta('estudante não avalia conselho', await api(E.pg, 'PUT', '/api/councils/conter/rate', { topic: 'cresp', value: 3 }));
  await veta('estudante não cria cobrança', await api(E.pg, 'POST', '/api/demands', { body: 'conter', text: `Cobrança de teste ${tag}` }));
  const dm = (await api(C.pg, 'POST', '/api/demands', { body: 'conter', text: `Cobrança do técnico ${tag}` })).d || {};
  await veta('estudante não apoia cobrança', await api(E.pg, 'POST', `/api/demands/${dm.id || '00000000-0000-0000-0000-000000000000'}/support`));
  const sal = (await api(C.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', text: `Quanto você recebe por plantão? ${tag}`, poll: ['Pouco', 'Muito'] })).d;
  const esc = (await api(C.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', text: `Qual a sua escala hoje? ${tag}`, poll: ['12x36', '24x72'] })).d;
  const liv = (await api(C.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', text: `Qual exame você mais gosta de fazer? ${tag}`, poll: ['Raio-x', 'Tomografia'] })).d;
  await veta('estudante não vota em enquete de salário', await api(E.pg, 'POST', `/api/posts/${sal.id}/vote`, { opt: 0 }));
  await veta('estudante não vota em enquete de escala', await api(E.pg, 'POST', `/api/posts/${esc.id}/vote`, { opt: 0 }));
  const vl = await api(E.pg, 'POST', `/api/posts/${liv.id}/vote`, { opt: 1 });
  check('estudante vota nas outras enquetes', vl.s === 200, vl.s + ' ' + JSON.stringify(vl.d));
  const vc = await api(C.pg, 'POST', `/api/posts/${sal.id}/vote`, { opt: 1 });
  check('quem tem CRTR vota na enquete de salário', vc.s === 200, vc.s);

  /* ---- o que o estudante pode ---- */
  const pn = await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Primeiro post da estudante ${tag}` });
  const pa = await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Post anônimo da estudante ${tag}` });
  check('estudante publica (com nome e anônimo)', pn.s === 201 && pa.s === 201, pn.s + ' ' + pa.s);
  const cmt = await api(E.pg, 'POST', `/api/posts/${liv.id}/comments`, { text: `Comentário anônimo da estudante ${tag}`, anon: true });
  check('estudante comenta', cmt.s === 201 || cmt.s === 200, cmt.s);
  const rx = await api(E.pg, 'POST', `/api/posts/${liv.id}/like`, { reaction: 'apoio' });
  check('estudante reage', rx.s === 200, rx.s);
  const feed = (await api(C.pg, 'GET', '/api/posts?scope=brasil')).d.posts || [];
  const fn = feed.find((p) => p.id === pn.d.id), fa = feed.find((p) => p.id === pa.d.id), fl = feed.find((p) => p.id === liv.id);
  check('post com nome: selo amarelo, nunca o azul', !!(fn && fn.authorStudent && !fn.authorVerified), JSON.stringify(fn && { s: fn.authorStudent, v: fn.authorVerified }));
  check('post anônimo aparece como "Estudante anônimo", sem selo', !!(fa && fa.author === 'Estudante anônimo' && !fa.authorStudent && !fa.authorVerified && !fa.authorId), JSON.stringify(fa && { a: fa.author, s: fa.authorStudent, v: fa.authorVerified }));
  const fc = fl && fl.comments.find((x) => x.text.includes('Comentário anônimo da estudante'));
  check('comentário anônimo também aparece como "Estudante anônimo"', !!(fc && fc.author === 'Estudante anônimo' && !fc.authorId), JSON.stringify(fc && fc.author));
  const fs2 = feed.find((p) => p.id === sal.id);
  check('para quem tem CRTR a enquete de salário segue normal', !!(fs2 && fs2.poll && !fs2.poll.crtr), JSON.stringify(fs2 && fs2.poll));
  const ch = await api(E.pg, 'POST', '/api/chats', { userId: C.me.id });
  check('estudante abre conversa no chat', ch.s === 200 || ch.s === 201, ch.s + ' ' + JSON.stringify(ch.d).slice(0, 120));

  /* ---- Painel do fundador ---- */
  const F = await conta('Fundador Estudo'); rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const ov = (await api(F.pg, 'GET', '/api/admin/overview')).d || {};
  check('Painel: quadro "Estudantes novos" conta os estudantes', (ov.estNew | 0) >= 2, JSON.stringify({ estNew: ov.estNew, pending: ov.pending }));
  const lst = (await api(F.pg, 'GET', `/api/admin/users?f=est&q=${tag}`)).d || {};
  const ue = (lst.users || []).find((u) => u.id === E.me.id), ue2 = (lst.users || []).find((u) => u.id === E2.me.id);
  check('Painel: filtro "Estudantes" lista os dois, com a matrícula', !!(ue && ue2 && ue.est && ue.est.mat === MAT), JSON.stringify(lst).slice(0, 200));
  check('Painel: alerta de matrícula repetida', !!(ue && ue.est.dup >= 1 && ue2.est.dup >= 1), JSON.stringify(ue && ue.est));
  check('Painel: alerta de e-mail .edu.br só em quem tem', !!(ue2 && ue2.est.edu && !ue.est.edu), JSON.stringify(ue2 && ue2.est));
  const pend = (await api(F.pg, 'GET', `/api/admin/users?f=pending&q=${tag}`)).d || {};
  check('estudante fica fora da lista "A conferir" (CRTR)', !(pend.users || []).some((u) => u.id === E.me.id), '');
  const vz = await api(F.pg, 'POST', `/api/admin/users/${E.me.id}/verify`, { on: true });
  check('Painel: estudante não recebe o selo azul', vz.s === 400, vz.s);
  const rv = await api(F.pg, 'POST', `/api/admin/users/${E.me.id}/review`, { on: true });
  const lst2 = (await api(F.pg, 'GET', `/api/admin/users?f=est&q=${tag}`)).d || {};
  check('Painel: "Ok, pode ficar" tira o estudante da lista de novos', rv.s === 200 && !(lst2.users || []).some((u) => u.id === E.me.id), rv.s);
  const sp = await api(F.pg, 'POST', `/api/admin/users/${E2.me.id}/suspend`, { on: true });
  const fora = await api(E2.pg, 'GET', '/api/me');
  check('Painel: "Suspender" tira o estudante do app', sp.s === 200 && !(fora.d && fora.d.user), sp.s + ' ' + JSON.stringify(fora.d).slice(0, 80));
  await api(F.pg, 'POST', `/api/admin/users/${E2.me.id}/suspend`, { on: false });
  const naoAdm = await api(C.pg, 'GET', `/api/admin/users?f=est`);
  check('a lista com matrícula é só do fundador', naoAdm.s === 403 || naoAdm.s === 404, naoAdm.s);

  /* ---- na tela (iPhone 13) ---- */
  const st = await E.c.storageState();
  const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', storageState: st });
  await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); localStorage.setItem('unirad-onb', '1'); });
  const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
  await pg.evaluate(() => { const x = document.querySelector('.onb [data-action="onb-skip"], [data-action="onb-finish"]'); if (x) x.click(); }); await sleep(500);
  await pg.evaluate(() => { const b = document.querySelector('[data-action="tab"][data-t="inicio"]'); if (b) b.click(); }); await sleep(800);
  await pg.evaluate(() => { const b = document.querySelector('[data-action="new-post"]'); if (b) b.click(); }); await sleep(800);
  const comp = await pg.evaluate(() => { const v = [...document.querySelectorAll('.sheet .chip2')].find((b) => b.textContent.trim() === 'Vaga'); return { vaga: v ? v.disabled : null, nota: (document.querySelector('.sheet .estnote') || {}).textContent || '', opt: !!document.querySelector('#catSel option[value="vagas"]') }; });
  check('Publicar: "Vaga" aparece apagada, com a explicação', comp.vaga === true && /disponível para quem tem CRTR/.test(comp.nota) && !comp.opt, JSON.stringify(comp));
  await pg.evaluate(() => { const ac = document.getElementById('anonChk'); if (ac) { ac.checked = true; ac.dispatchEvent(new Event('change')); } }); await sleep(200);
  const hint = await pg.evaluate(() => (document.getElementById('anonHint') || {}).textContent || '');
  check('Publicar anônimo avisa "Estudante anônimo"', /Estudante anônimo/.test(hint), hint);
  await pg.evaluate(() => { const b = document.querySelector('.sheet [data-action="close-modal"]'); if (b) b.click(); }); await sleep(500);
  await pg.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"], [data-action="view-select"][data-v="brasil"]'); if (b) b.click(); }); await sleep(1200);
  const enq = await pg.evaluate((id) => { const a = document.querySelector(`article.post[data-pid="${id}"]`); return a ? { votos: a.querySelectorAll('[data-action="vote"]').length, txt: (a.querySelector('.poll') || {}).textContent || '' } : null; }, sal.id);
  check('enquete de salário: sem botão de voto, com a explicação', !!(enq && enq.votos === 0 && /disponível para quem tem CRTR/.test(enq.txt)), JSON.stringify(enq));
  await pg.evaluate(() => { const b = document.querySelector('[data-action="tab"][data-t="atrasos"]'); if (b) b.click(); }); await sleep(1200);
  const mural = await pg.evaluate(() => ({ relatar: !!document.querySelector('main [data-action="new-delay"]'), info: (document.querySelector('main .estinfo') || {}).textContent || '' }));
  check('mural: sem "Relatar atraso", com a explicação simpática', !mural.relatar && /disponível para quem tem CRTR/.test(mural.info), JSON.stringify(mural));
  check('sem erro de JS', errs.length === 0, errs.join(' | '));

  /* ---- cadastro na tela: começa em "Tenho CRTR" ---- */
  const c2 = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const p2 = await c2.newPage(); await p2.goto(B + '/'); await sleep(1500);
  await p2.evaluate(() => { const b = document.querySelector('[data-action="go-signup"]'); if (b) b.click(); }); await sleep(500);
  await p2.fill('input[name="name"]', `Teste Cadastro ${tag}`).catch(() => {}); await p2.fill('input[name="email"]', `tc${stamp}@ex.com`).catch(() => {}); await p2.fill('input[name="password"]', 'senha12345').catch(() => {}); await p2.fill('input[name="password2"]', 'senha12345').catch(() => {});
  await p2.evaluate(() => { const f = document.querySelector('form[data-form]'); if (f) f.requestSubmit(); }); await sleep(800); await p2.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); /* confere o e-mail */ await sleep(400);
  const s2 = await p2.evaluate(() => ({ seg: [...document.querySelectorAll('.estseg button')].map((b) => b.textContent.trim() + (b.classList.contains('on') ? '*' : '')), crtr: !!document.querySelector('input[name="crtr"]') }));
  check('passo 2: chave "Tenho CRTR | Sou estudante", começando em "Tenho CRTR"', s2.seg.length === 2 && s2.seg[0] === 'Tenho CRTR*' && /Sou estudante$/.test(s2.seg[1]) && s2.crtr, JSON.stringify(s2));
  await p2.evaluate(() => { const b = [...document.querySelectorAll('.estseg button')][1]; if (b) b.click(); }); await sleep(400);
  const s3 = await p2.evaluate(() => { const t = document.querySelector('main').textContent; return { mat: /Número da matrícula/.test(t), carteira: /carteira/i.test(t), escola: !!document.querySelector('input[name="school"]'), curso: document.querySelector('select[name="course"]')?.required, decl: !!document.querySelector('input[name="decl"]'), foto: !!document.querySelector('main input[type="file"]'), ano: /formatura/i.test(t), crtr: !!document.querySelector('input[name="crtr"]') }; });
  check('"Sou estudante": matrícula, escola, curso obrigatório e declaração; sem foto, sem formatura, sem "carteira"', s3.mat && !s3.carteira && s3.escola && s3.curso === true && s3.decl && !s3.foto && !s3.ano && !s3.crtr, JSON.stringify(s3));

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
