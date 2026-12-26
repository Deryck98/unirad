/* Perfil como no Instagram: bio rica, links (até 3), conta oficial como conta normal e status da conta oficial.
   - Bio: 160 caracteres, até 5 linhas, emojis e @menções clicáveis (só quem existe e eu posso ver; @UniRad abre a oficial).
   - Links: até 3; só http/https; normaliza ("site.com" vira "https://site.com/"); recusa javascript:, ftp:, usuário/senha e domínio sem ponto.
     No perfil: ícone + título do 1º link (sem título, o domínio) e "e outros N", que abre a lista. Tocar abre o aviso "Você vai sair do UniRad" com rel="noopener noreferrer".
     Perfil privado não mostra links a quem não segue; bloqueio esconde tudo.
   - Editar perfil: linha "Links" com a quantidade; tela "Adicionar link" com URL, Título e ✓; editar e remover.
   - Conta oficial: posts, seguidores e seguindo; bio e links (só o fundador edita); aparece na busca; "Fale com o UniRad"; sem bloquear e sem mensagem.
   - Status oficial: só o fundador publica (chave "nome | UniRad"); nunca anônimo; aparece para todos; anel colorido que fica cinza;
     visualizações do fundador não contam; o fundador vê "quem viu" e apaga; ninguém mais apaga.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/perfil-links.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  /* banco local: aplica a migração 0034 se ela existir e ainda não rodou */
  const mig = path.join(ROOT, 'migrations', '0034_perfil_links.sql');
  if (fs.existsSync(mig)) { try { sql('SELECT links FROM users LIMIT 1'); } catch { execSync(`npx wrangler d1 execute unirad-db --local --file "${mig}"`, { cwd: ROOT, stdio: 'pipe' }); } await sleep(61000 * 0); }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, dev) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `pl${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me };
  };
  const btn = (pg, action, data = {}) => pg.evaluate(({ action, data }) => { const b = document.createElement('button'); b.dataset.action = action; Object.assign(b.dataset, data); document.body.appendChild(b); b.click(); b.remove(); }, { action, data });
  const fecha = async (pg) => { for (let k = 0; k < 4; k++) { await pg.evaluate(() => { const b = document.querySelector('[data-action="close-modal"]'); if (b) b.click(); }); await sleep(350); } };

  const F = await conta('Fundadora Links'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const A = await conta('Ana Links', devices['iPhone 13']);
  const Bm = await conta('Bruno Marcado');
  const K = await conta('Kleber Bloqueado');
  const P = await conta('Paula Privada');
  await api(K.pg, 'POST', `/api/users/${A.me.id}/block`);

  /* ---------- links: validação ---------- */
  const me0 = (await api(A.pg, 'GET', '/api/me')).d.user;
  check('servidor avisa que os links estão disponíveis (migração aplicada)', me0.linksReady === true, String(me0.linksReady));
  const bad = async (url) => (await api(A.pg, 'PATCH', '/api/me', { links: [{ url, title: 'x' }] })).s;
  check('recusa javascript:', (await bad('javascript:alert(1)')) === 400);
  check('recusa ftp:', (await bad('ftp://site.com.br/a')) === 400);
  check('recusa endereço com usuário e senha', (await bad('https://ana:senha@site.com.br')) === 400);
  check('recusa domínio sem ponto', (await bad('https://localhost/x')) === 400);
  check('recusa data:', (await bad('data:text/html,oi')) === 400);
  const four = await api(A.pg, 'PATCH', '/api/me', { links: [1, 2, 3, 4].map((i) => ({ url: `https://s${i}.com.br`, title: '' })) });
  check('no máximo 3 links', four.s === 400, String(four.s));
  const ok3 = await api(A.pg, 'PATCH', '/api/me', { links: [{ url: 'linkedin.com/in/ana', title: '  Meu   LinkedIn  ' }, { url: 'https://www.instagram.com/ana.rx', title: '' }, { url: 'https://cursos.exemplo.com.br/tc', title: 'Curso de TC' }] });
  check('aceita 3 links e completa https://', ok3.s === 200 && ok3.d.links[0].url === 'https://linkedin.com/in/ana' && ok3.d.links[0].title === 'Meu LinkedIn', JSON.stringify(ok3.d && ok3.d.links && ok3.d.links[0]));

  /* ---------- bio ---------- */
  await api(A.pg, 'PATCH', '/api/me', { bio: `Linha 1 🩻\nTrabalho com @Bruno Marcado ${tag}\nOi @Kleber Bloqueado ${tag}\nsiga @UniRad\nl5\nl6\nl7`, trainings: '', experience: '' });
  const vB = (await api(Bm.pg, 'GET', `/api/users/${A.me.id}`)).d.user;
  check('bio guarda quebras de linha e emoji', vB.bio.split('\n').length === 5 && vB.bio.startsWith('Linha 1 🩻'), JSON.stringify(vB.bio));
  check('bio: no máximo 5 linhas', !vB.bio.includes('l6'), JSON.stringify(vB.bio));
  const long = await api(A.pg, 'PATCH', '/api/me', { bio: 'x'.repeat(300), trainings: '', experience: '' });
  check('bio: no máximo 160 caracteres', long.s === 200 && (await api(A.pg, 'GET', '/api/me')).d.user.bio.length === 160);
  await api(A.pg, 'PATCH', '/api/me', { bio: `Técnica 🩻\nTrabalho com @Bruno Marcado ${tag}\nOi @Kleber Bloqueado ${tag}\nsiga @UniRad`, trainings: '', experience: '' });
  const vF = (await api(F.pg, 'GET', `/api/users/${A.me.id}`)).d.user;
  const ids = (vF.bioMents || []).map((x) => x.id);
  check('@menção de quem existe vira link', ids.includes(Bm.me.id), JSON.stringify(vF.bioMents));
  check('@UniRad abre a conta oficial', ids.includes('unirad'));
  const vA = (await api(A.pg, 'GET', `/api/users/${A.me.id}`)).d.user;
  check('menção a quem me bloqueou não vira link', !(vA.bioMents || []).some((x) => x.id === K.me.id), JSON.stringify(vA.bioMents));

  /* ---------- privacidade ---------- */
  check('outro vê os links', (vF.links || []).length === 3);
  await api(P.pg, 'PATCH', '/api/me', { links: [{ url: 'https://privado.com.br', title: 'Segredo' }] });
  await api(P.pg, 'PATCH', '/api/me', { private: true });
  const vp = (await api(A.pg, 'GET', `/api/users/${P.me.id}`)).d.user;
  check('perfil privado não mostra links a quem não segue', vp.restricted && !(vp.links && vp.links.length), JSON.stringify(vp.links));
  check('bloqueio: quem foi bloqueado não vê o perfil (nem links)', (await api(A.pg, 'GET', `/api/users/${K.me.id}`)).s === 404);

  /* ---------- conta oficial ---------- */
  check('só o fundador edita a conta oficial', (await api(A.pg, 'PUT', '/api/admin/ofc-perfil', { bio: 'x', links: [] })).s === 403);
  const sv = await api(F.pg, 'PUT', '/api/admin/ofc-perfil', { bio: `Conta oficial 🩻\nNovidades ${tag}`, links: [{ url: 'unirad.app.br', title: 'Site' }, { url: 'https://unirad.app.br/regras', title: '' }] });
  check('fundador salva bio e links da conta oficial', sv.s === 200 && sv.d.links.length === 2 && sv.d.links[0].url === 'https://unirad.app.br/');
  const of = (await api(A.pg, 'GET', '/api/users/unirad')).d.user;
  check('conta oficial: posts, seguidores e seguindo', typeof of.posts === 'number' && typeof of.followers === 'number' && of.following === 0);
  check('conta oficial: bio e links para todos', of.bio.includes(tag) && of.links.length === 2);
  check('conta oficial: só o fundador vê "Editar"', of.canEdit === false && (await api(F.pg, 'GET', '/api/users/unirad')).d.user.canEdit === true);
  const sr = (await api(A.pg, 'GET', '/api/search?q=unirad')).d.people || [];
  check('busca por "unirad" acha a conta oficial', sr[0] && sr[0].id === 'unirad' && sr[0].official === true, JSON.stringify(sr.slice(0, 1)));
  check('busca por "oficial" também', ((await api(A.pg, 'GET', '/api/search?q=oficial')).d.people || []).some((x) => x.id === 'unirad'));
  check('não dá para bloquear a conta oficial', (await api(A.pg, 'POST', '/api/users/unirad/block')).s >= 400);

  /* ---------- status oficial ---------- */
  check('quem não é fundador não publica como UniRad', (await api(A.pg, 'POST', '/api/stories', { text: 'falso oficial', bg: 1, asOfc: true })).s === 403);
  const so = await api(F.pg, 'POST', '/api/stories', { text: `Status oficial ${tag}`, bg: 2, asOfc: true, anon: true });
  check('fundador publica status como UniRad', so.s === 201, String(so.s));
  const row = JSON.stringify(String(sql(`SELECT user_id, anon FROM stories WHERE id = '${so.d.id}'`)));
  check('status oficial fica na conta oficial e nunca anônimo', row.includes('unirad') && row.includes('\\"anon\\": 0'), row.slice(0, 200));
  const stA = (await api(A.pg, 'GET', '/api/stories')).d;
  const gA = (stA.groups || []).find((g) => g.official);
  check('status oficial aparece para todos na barra', !!gA && gA.name === 'UniRad' && gA.stories.some((x) => x.id === so.d.id));
  check('outra pessoa não vê "quem viu" nem apaga o status oficial', gA && !gA.stories[0].views && (await api(A.pg, 'DELETE', `/api/stories/${so.d.id}`)).s === 403);
  check('anel do perfil oficial: colorido antes de ver', (await api(A.pg, 'GET', '/api/users/unirad')).d.user.ring === 'new');
  for (const x of gA.stories) await api(A.pg, 'POST', `/api/stories/${x.id}/view`);
  check('anel do perfil oficial: cinza depois de ver', (await api(A.pg, 'GET', '/api/users/unirad')).d.user.ring === 'seen');
  await api(F.pg, 'POST', `/api/stories/${so.d.id}/view`);
  const gF = ((await api(F.pg, 'GET', '/api/stories')).d.groups || []).find((g) => g.official);
  const stF = gF && gF.stories.find((x) => x.id === so.d.id);
  check('visualização do fundador não conta (só a Ana)', !!stF && stF.views === 1, stF ? String(stF.views) : 'sem grupo');
  const vw = (await api(F.pg, 'GET', `/api/stories/${so.d.id}/views`)).d.views || [];
  check('fundador vê quem viu (sem ele mesmo)', vw.length === 1 && vw[0].id === A.me.id, JSON.stringify(vw.map((x) => x.name)));
  const ug = (await api(A.pg, 'GET', '/api/stories/user/unirad')).d.group;
  check('abrir o status pelo perfil oficial funciona', !!ug && ug.official && ug.stories.length >= 1);

  /* ---------- tela ---------- */
  const pg = A.pg; await pg.goto(B + '/'); await sleep(3500);
  const bar = await pg.evaluate(() => { const b = [...document.querySelectorAll('.stitem .stav')].find((x) => /UniRad/.test(x.getAttribute('aria-label') || '')); return b ? { logo: !!b.querySelector('.avofc svg'), cls: b.className } : null; });
  check('barra: status oficial com o emblema', !!bar && bar.logo, JSON.stringify(bar));
  await btn(pg, 'view-user', { id: Bm.me.id }); await sleep(300); await fecha(pg);
  /* perfil da Ana visto pelo Bruno */
  const pb = Bm.pg; await pb.goto(B + '/'); await sleep(3500);
  await btn(pb, 'view-user', { id: A.me.id }); await sleep(2000);
  const ph = await pb.evaluate(() => { const b = document.querySelector('.uhero .ubio'); const l = document.querySelector('.uhero .plinks'); return { br: b ? b.querySelectorAll('br').length : -1, men: b ? [...b.querySelectorAll('button.mention')].map((x) => x.dataset.id) : [], first: l ? l.querySelector('.plink').textContent : '', mais: l ? (l.querySelector('[data-action="links-list"]') || {}).textContent : '' }; });
  check('tela: bio com quebras de linha', ph.br === 3, String(ph.br));
  check('tela: @menções clicáveis', ph.men.includes(Bm.me.id) && ph.men.includes('unirad'), JSON.stringify(ph.men));
  check('tela: título do 1º link e "outros 2"', ph.first === 'Meu LinkedIn' && ph.mais === 'outros 2', `${ph.first} | ${ph.mais}`);
  await pb.locator('.uhero .plinks [data-action="links-list"]').click(); await sleep(800);
  const lst = await pb.evaluate(() => [...document.querySelectorAll('.lkitem b')].map((x) => x.textContent));
  check('tela: "outros 2" abre a lista com os 3 (sem título mostra o domínio)', lst.length === 3 && lst[1] === 'instagram.com', JSON.stringify(lst));
  await pb.locator('.lkitem').first().click(); await sleep(800);
  const sair = await pb.evaluate(() => { const a = document.querySelector('a[data-action="link-opened"]'); return a ? { href: a.getAttribute('href'), rel: a.getAttribute('rel'), t: document.querySelector('.sheet h3').textContent } : null; });
  check('tela: confirma antes de sair, com rel="noopener noreferrer"', !!sair && sair.t === 'Você vai sair do UniRad' && /noopener/.test(sair.rel) && /noreferrer/.test(sair.rel) && sair.href === 'https://linkedin.com/in/ana', JSON.stringify(sair));
  await fecha(pb);
  /* perfil oficial na tela */
  await btn(pb, 'view-user', { id: 'unirad' }); await sleep(2000);
  const oh = await pb.evaluate(() => ({ stats: document.querySelectorAll('.ofcp .ustats > *').length, fale: !!document.querySelector('.ofcp [data-action="open-fb"]'), msg: !!document.querySelector('.ofcp [data-action="dm-user"], .ofcp [data-action="chat-with"]'), blk: !!document.querySelector('[data-action="block-user"]'), zoom: !!document.querySelector('.ofcp .pig [data-action="zoom"], .ofcp .pig [data-action="ring-open"][data-src]'), links: !!document.querySelector('.ofcp .plinks') }));
  check('tela oficial: 3 contadores (posts, seguidores, seguindo)', oh.stats === 3, String(oh.stats));
  check('tela oficial: "Fale com o UniRad", sem mensagem e sem bloquear', oh.fale && !oh.msg && !oh.blk, JSON.stringify(oh));
  check('tela oficial: foto ampliável e links', oh.zoom && oh.links, JSON.stringify(oh));
  await fecha(pb);
  /* Editar perfil: linha Links, adicionar, editar e remover */
  await pb.evaluate(() => document.querySelector('[data-action="tab"][data-t="perfil"]').click()); await sleep(1200);
  await btn(pb, 'edit-profile'); await sleep(1000);
  const row0 = await pb.evaluate(() => { const r = document.querySelector('.lkrow'); return r ? r.querySelector('span').textContent + ' ' + r.querySelector('.lkn').textContent : null; });
  check('Editar perfil: linha "Links" com a quantidade', row0 === 'Links 0', String(row0));
  await pb.fill('textarea[name="bio"]', 'Oi 🩻'); await sleep(200);
  check('Editar perfil: contador da bio', (await pb.textContent('#bioN')) === '4', await pb.textContent('#bioN'));
  await pb.locator('.lkrow').click(); await sleep(700);
  await pb.locator('[data-action="link-open-edit"][data-i="-1"]').click(); await sleep(700);
  const scr = await pb.evaluate(() => ({ t: (document.querySelector('.lkhead h3') || {}).textContent, ok: (() => { const b = document.querySelector('.lkhead .lkok'); if (!b) return false; const r = b.getBoundingClientRect(); return r.right > innerWidth - 70 && r.top < 80; })(), url: !!document.getElementById('lkurl'), title: !!document.getElementById('lktitle') }));
  check('tela "Adicionar link": URL, Título e ✓ no canto superior direito', scr.t === 'Adicionar link' && scr.ok && scr.url && scr.title, JSON.stringify(scr));
  await pb.fill('#lkurl', 'javascript:alert(1)'); await pb.locator('.lkok').click(); await sleep(500);
  check('tela: endereço inválido mostra erro e não salva', /inválido/.test(await pb.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '))));
  await pb.fill('#lkurl', 'meusite.com.br/bruno'); await pb.fill('#lktitle', 'Meu site'); await pb.locator('.lkok').click(); await sleep(1200);
  const s1 = (await api(pb, 'GET', '/api/me')).d.user.links;
  check('✓ salva o link (normalizado)', s1.length === 1 && s1[0].url === 'https://meusite.com.br/bruno' && s1[0].title === 'Meu site', JSON.stringify(s1));
  await pb.locator('[data-action="link-open-edit"][data-i="0"]').click(); await sleep(700);
  await pb.fill('#lktitle', 'Site novo'); await pb.locator('.lkok').click(); await sleep(1200);
  check('editar link', (await api(pb, 'GET', '/api/me')).d.user.links[0].title === 'Site novo');
  await pb.locator('[data-action="link-open-edit"][data-i="0"]').click(); await sleep(700);
  await pb.locator('.lkdel').click(); await sleep(1200);
  check('remover link', (await api(pb, 'GET', '/api/me')).d.user.links.length === 0);
  await pb.evaluate(() => document.querySelector('[data-action="close-modal"]').click()); await sleep(600);
  const bioVolta = await pb.evaluate(() => { const t = document.querySelector('form[data-form="profile"] textarea[name="bio"]'); return t ? t.value : null; });
  check('voltar dos links mantém o que foi digitado na bio', bioVolta === 'Oi 🩻', String(bioVolta));
  await fecha(pb); await sleep(300);
  /* compositor: chave "nome | UniRad" só para o fundador */
  await btn(pb, 'new-story'); await sleep(1200);
  check('compositor: quem não é fundador não vê a chave UniRad', !(await pb.$('.sn-who')));
  await fecha(pb);
  const fp = F.pg; await fp.goto(B + '/'); await sleep(3500);
  await btn(fp, 'new-story'); await sleep(1200); await btn(fp, 'sn-mode', { v: 'texto' }); await sleep(400);
  const who = await fp.evaluate(() => [...document.querySelectorAll('.sn-who button')].map((b) => b.textContent));
  check('compositor do fundador: chave "nome | UniRad"', who.length === 2 && who[1] === 'UniRad', JSON.stringify(who));
  await btn(fp, 'sn-who', { v: 'ofc' }); await sleep(400);
  check('como UniRad, a opção Anônimo some', !(await fp.$('[data-action="sn-anon"]')) && !!(await fp.$('.sn-asofc')));
  await fp.fill('#sntext', `Pela tela ${tag}`); await btn(fp, 'sn-pub'); await sleep(2500);
  const last = String(sql(`SELECT user_id FROM stories WHERE text = 'Pela tela ${tag}'`));
  check('publicar pela tela como UniRad grava na conta oficial', last.includes('unirad'));

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
