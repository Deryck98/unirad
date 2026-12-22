/* Três correções:
   1) Foto de perfil nas listas: Painel > Usuários mostra a foto (iniciais só sem foto); cartão de post no status leva a foto
      do autor (anônimo nunca).
   2) Mensagem como UniRad: atuando como UniRad, o fundador conversa em nome da conta oficial com qualquer pessoa; a pessoa
      recebe da UniRad (logo e selo oficial), pode responder, silenciar e apagar, mas não bloquear nem denunciar a conta oficial.
      Conversas pessoais do fundador não aparecem no modo UniRad; ninguém sem ser fundador com senha confirmada envia como UniRad.
   3a) Buscas recentes só no aparelho (por conta, no máximo 10), com apagar um e "Limpar tudo".
   3b) Tocar no nome/foto abre o perfil: cabeçalho do status, "Quem viu", listas de pessoas, seguidores, notificação.
       Anônimo nunca abre perfil.
   Precisa do wrangler dev em :8787. Uso: node testes/fotos-mensagem-unirad-busca.cjs */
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
  check('sw.js v214 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 214);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const errs = [];
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b, h });
  let k = 0;
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); const pg = await c.newPage();
    pg.on('pageerror', (e) => errs.push(nome + ': ' + e.message));
    await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `fm${k++}x${stamp}@ex.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null;
    return { c, pg, r, id: me && me.id };
  };
  const ATU = { 'x-atuar': 'unirad' };
  const F = await conta('Fundador Teste'); rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`);
  const P = await conta('Paula Foto'), N = await conta('Nuno Semfoto'), X = await conta('Xavier Conversa'), Z = await conta('Zilda Outra');
  const An = await conta('Ana Anonima', { anon: true });
  check('dados prontos', [F, P, N, X, Z, An].every((x) => x.r.s === 201), [F, P, N, X, Z, An].map((x) => x.r.s).join(' '));
  const foto = (rows("SELECT avatar FROM users WHERE avatar LIKE 'av-%' LIMIT 1")[0] || {}).avatar || 'av-teste.jpg';
  rows(`UPDATE users SET avatar = '${foto}' WHERE id IN ('${P.id}', '${An.id}')`);

  /* ===== 1) foto nas listas ===== */
  const au = await api(F.pg, 'GET', `/api/admin/users?f=all&q=${encodeURIComponent(tag)}`);
  const pRow = (au.d.users || []).find((u) => u.id === P.id), nRow = (au.d.users || []).find((u) => u.id === N.id);
  check('Painel > Usuários: quem tem foto vem com a foto', pRow && pRow.avatar === foto, JSON.stringify(pRow || {}).slice(0, 120));
  check('Painel > Usuários: quem não tem foto vem sem (iniciais)', nRow && !nRow.avatar);
  await F.pg.goto(B + '/'); await F.pg.waitForTimeout(2200);
  await F.pg.evaluate(() => document.querySelector('[data-action="open-admin"]').click()); await F.pg.waitForTimeout(800);
  await F.pg.evaluate(() => document.querySelector('[data-action="adm-tab"][data-v="usr"]').click()); await F.pg.waitForTimeout(600);
  await F.pg.evaluate(() => document.querySelector('[data-action="adm-f"][data-v="all"]').click()); await F.pg.waitForTimeout(400);
  await F.pg.fill('#admq', tag); await F.pg.waitForTimeout(1500);
  const admAv = await F.pg.evaluate(({ p, n }) => ({ p: document.querySelector(`[data-action="adm-sel"][data-id="${p}"] .avatar`)?.tagName, n: document.querySelector(`[data-action="adm-sel"][data-id="${n}"] .avatar`)?.className }), { p: P.id, n: N.id });
  check('Painel > Usuários na tela: foto (img) para quem tem', admAv.p === 'IMG', JSON.stringify(admAv));
  check('Painel > Usuários na tela: iniciais para quem não tem', /ini/.test(admAv.n || ''));
  /* status com post de quem tem foto: cartão leva a foto; post anônimo não */
  const pp = await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post com foto ${tag}` });
  const pa = await api(An.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Post anonimo ${tag}` });
  await api(P.pg, 'POST', '/api/stories', { fromPost: pp.d.id }); await api(An.pg, 'POST', '/api/stories', { fromPost: pa.d.id });
  await api(X.pg, 'POST', `/api/users/${P.id}/follow`); await api(X.pg, 'POST', `/api/users/${An.id}/follow`);
  const sts = await api(X.pg, 'GET', '/api/stories');
  const all = JSON.stringify(sts.d);
  const stP = (sts.d.groups || sts.d.stories || []).flatMap ? JSON.parse(all) : null;
  const posts = []; (function walk(o) { if (!o || typeof o !== 'object') return; if (o.post && o.post.author) posts.push(o.post); for (const v of Object.values(o)) walk(v); })(stP);
  const sp = posts.find((x) => x.author && x.author.startsWith('Paula')), sa = posts.find((x) => x.author === 'Profissional anônimo');
  check('status com post: o cartão leva a foto do autor', sp && sp.avatar === foto, JSON.stringify(sp || {}).slice(0, 100));
  check('status com post anônimo: sem foto', sa && !sa.avatar, JSON.stringify(sa || {}).slice(0, 100));

  /* ===== 2) mensagem como UniRad ===== */
  check('sem a senha confirmada, o fundador não envia como UniRad', (await api(F.pg, 'POST', '/api/chats', { userId: X.id }, ATU)).s === 401);
  check('quem não é fundador não atua como UniRad', (await api(Z.pg, 'POST', '/api/chats', { userId: X.id }, ATU)).s === 403);
  check('fundador confirma a senha', (await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' })).s === 200);
  /* uma conversa pessoal do fundador, para conferir que ela não aparece no modo UniRad */
  const pessoal = await api(F.pg, 'POST', '/api/chats', { userId: Z.id }); await api(F.pg, 'POST', `/api/chats/${pessoal.d.id}/messages`, { text: 'conversa pessoal' });
  const cv = await api(F.pg, 'POST', '/api/chats', { userId: X.id }, ATU);
  check('UniRad abre conversa com qualquer pessoa', cv.s === 200 && !!cv.d.id, cv.s);
  const sent = await api(F.pg, 'POST', `/api/chats/${cv.d.id}/messages`, { text: `Olá, aqui é a equipe do UniRad ${tag}` }, ATU);
  check('UniRad envia a mensagem', sent.s === 201, sent.s);
  const db = rows(`SELECT sender_id FROM messages WHERE id = '${sent.d && sent.d.id}'`)[0] || {};
  check('a mensagem sai em nome da UniRad (não do id pessoal)', db.sender_id === 'unirad', db.sender_id);
  const conv = rows(`SELECT user_a, user_b FROM convs WHERE id = '${cv.d.id}'`)[0] || {};
  check('a conversa é entre a UniRad e a pessoa', [conv.user_a, conv.user_b].sort().join() === ['unirad', X.id].sort().join());
  const xl = await api(X.pg, 'GET', '/api/chats');
  const xrow = (xl.d.chats || []).find((c) => c.id === cv.d.id);
  check('a pessoa recebe na lista dela, da conta oficial', xrow && xrow.other.official === true && xrow.other.name === 'UniRad' && xrow.unread === 1, JSON.stringify(xrow || {}).slice(0, 160));
  check('nada do fundador aparece para a pessoa', !JSON.stringify(xl.d).includes(F.id) && !JSON.stringify(xl.d).includes('Fundador'));
  const xo = await api(X.pg, 'GET', `/api/chats/${cv.d.id}`);
  check('a pessoa pode responder (canSend) e vê que é oficial', xo.d.canSend === true && xo.d.official === true && xo.d.other.official === true, JSON.stringify({ c: xo.d.canSend, o: xo.d.official }));
  const rp = await api(X.pg, 'POST', `/api/chats/${cv.d.id}/messages`, { text: 'Obrigado, UniRad!' });
  check('a pessoa responde', rp.s === 201, rp.s);
  check('a pessoa não bloqueia a conta oficial', (await api(X.pg, 'POST', `/api/chats/${cv.d.id}/block`)).s === 400);
  check('a pessoa não denuncia mensagem da conta oficial', (await api(X.pg, 'POST', `/api/chats/${cv.d.id}/messages/${sent.d.id}/report`, { reason: 'Outro' })).s === 400);
  check('a pessoa pode silenciar', (await api(X.pg, 'POST', `/api/chats/${cv.d.id}/mute`)).s === 200);
  const fl = await api(F.pg, 'GET', '/api/chats', null, ATU);
  check('no modo UniRad, o fundador vê a conversa e a resposta', (fl.d.chats || []).some((c) => c.id === cv.d.id && c.unread === 1 && c.other.id === X.id), JSON.stringify(fl.d).slice(0, 160));
  check('no modo UniRad, as conversas pessoais ficam escondidas', !(fl.d.chats || []).some((c) => c.id === pessoal.d.id));
  const fp = await api(F.pg, 'GET', '/api/chats');
  check('na conta pessoal, a conversa da UniRad não aparece', !(fp.d.chats || []).some((c) => c.id === cv.d.id) && (fp.d.chats || []).some((c) => c.id === pessoal.d.id));
  const nb = await api(F.pg, 'GET', '/api/notifications?box=unirad');
  check('a resposta chega na caixa do UniRad', JSON.stringify(nb.d).includes('ofcdm'));
  const me = await api(F.pg, 'GET', '/api/me');
  check('contador de mensagens do UniRad para o fundador', me.d.user.ofcDms >= 1, me.d.user.ofcDms);
  check('UniRad não bloqueia ninguém', (await api(F.pg, 'POST', `/api/chats/${cv.d.id}/block`, null, ATU)).s === 400);
  check('a pessoa pode apagar a conversa (só para ela)', (await api(X.pg, 'POST', `/api/chats/${cv.d.id}/clear`)).s === 200 && !((await api(X.pg, 'GET', '/api/chats')).d.chats || []).some((c) => c.id === cv.d.id));
  check('ninguém abre conversa com a conta oficial por conta própria', (await api(Z.pg, 'POST', '/api/chats', { userId: 'unirad' })).s === 400);

  /* tela: fundador atuando como UniRad */
  await F.pg.evaluate(() => sessionStorage.setItem('unirad-atuar', '1')); await F.pg.goto(B + '/'); await F.pg.waitForTimeout(2200);
  await F.pg.evaluate(() => document.querySelector('[data-action="open-inbox"]').click()); await F.pg.waitForTimeout(1500);
  const inbox = await F.pg.evaluate((cid) => ({ t: document.querySelector('.chatfs .chh b')?.textContent, fb: !!document.querySelector('[data-action="ofc-fb"]'), row: !!document.querySelector(`[data-action="chat-open"][data-id="${cid}"]`), toast: document.querySelector('.toast')?.textContent || '' }), cv.d.id);
  check('tela: "Mensagens do UniRad" com as conversas da conta oficial', inbox.t === 'Mensagens do UniRad' && inbox.row, JSON.stringify(inbox));
  check('tela: o "Fale com o UniRad" continua acessível', inbox.fb);
  await F.pg.evaluate(() => document.querySelector('[data-action="close-modal"]')?.click()); await F.pg.waitForTimeout(300);
  /* perfil da pessoa: botão Mensagem funciona como UniRad (antes: aviso de bloqueio) */
  await F.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, Z.id); await F.pg.waitForTimeout(1500);
  await F.pg.evaluate((id) => document.querySelector(`[data-action="chat-with"][data-id="${id}"]`).click(), Z.id); await F.pg.waitForTimeout(1500);
  const chZ = await F.pg.evaluate(() => ({ chat: !!document.querySelector('.chatfs.chat'), toast: document.querySelector('.toast')?.textContent || '', block: !!document.querySelector('[data-action="chat-block"]') }));
  check('tela: "Mensagem" no perfil abre a conversa como UniRad (sem aviso de bloqueio)', chZ.chat && !/atuando como UniRad/.test(chZ.toast), JSON.stringify(chZ));
  await F.pg.fill('#chin', `Mensagem pela tela ${tag}`); await F.pg.evaluate(() => document.querySelector('[data-action="chat-send"]').click()); await F.pg.waitForTimeout(1500);
  check('tela: mensagem enviada pela tela sai como UniRad', rows(`SELECT COUNT(*) AS n FROM messages WHERE sender_id = 'unirad' AND text = 'Mensagem pela tela ${tag}'`)[0]?.n === 1);
  await F.pg.evaluate(() => document.querySelector('[data-action="chat-conv-menu"]').click()); await F.pg.waitForTimeout(400);
  check('tela: menu da conversa da UniRad sem Bloquear/Denunciar', await F.pg.evaluate(() => !document.querySelector('[data-action="chat-block"],[data-action="chat-report"]') && !!document.querySelector('[data-action="chat-mute"]')));
  /* tela da pessoa que recebeu */
  await Z.pg.goto(B + '/'); await Z.pg.waitForTimeout(2200);
  await Z.pg.evaluate(() => document.querySelector('[data-action="open-inbox"]').click()); await Z.pg.waitForTimeout(1500);
  const zr = await Z.pg.evaluate(() => { const r = [...document.querySelectorAll('.chrow')].find((x) => x.textContent.includes('UniRad')); return r ? { logo: !!r.querySelector('.avofc svg'), selo: !!r.querySelector('.ochk'), ini: !!r.querySelector('.avatar.ini') } : null; });
  check('tela da pessoa: conversa da UniRad com a logo e o selo oficial', zr && zr.logo && zr.selo && !zr.ini, JSON.stringify(zr));
  await Z.pg.evaluate(() => [...document.querySelectorAll('.chrow')].find((x) => x.textContent.includes('UniRad')).click()); await Z.pg.waitForTimeout(1500);
  await Z.pg.evaluate(() => document.querySelector('[data-action="chat-conv-menu"]').click()); await Z.pg.waitForTimeout(400);
  const zm = await Z.pg.evaluate(() => ({ block: !!document.querySelector('[data-action="chat-block"]'), rep: !!document.querySelector('[data-action="chat-report"]'), mute: !!document.querySelector('[data-action="chat-mute"]'), clear: !!document.querySelector('[data-action="chat-clear"]'), canWrite: !!document.querySelector('#chin') }));
  check('tela da pessoa: pode responder, silenciar e apagar; sem bloquear nem denunciar', zm.canWrite && zm.mute && zm.clear && !zm.block && !zm.rep, JSON.stringify(zm));

  /* ===== 3a) buscas recentes (como no Instagram) ===== */
  const Y = await conta('Yara Busca');
  await Y.pg.goto(B + '/'); await Y.pg.waitForTimeout(2200);
  const reqs = []; Y.pg.on('request', (r) => reqs.push(r.url()));
  const openS = async () => { await Y.pg.evaluate(() => document.querySelector('[data-action="open-search"]').click()); await Y.pg.waitForTimeout(400); };
  const closeS = async () => { await Y.pg.evaluate(() => document.querySelector('[data-action="close-modal"]')?.click()); await Y.pg.waitForTimeout(400); };
  const linhas = (sel = '#srres') => Y.pg.evaluate((sel) => [...document.querySelectorAll(sel + ' .srhi')].map((x) => x.textContent.trim()), sel);
  await openS();
  check('busca vazia sem histórico: sem recentes (lote 4: mostra Em alta e atalhos)', await Y.pg.evaluate(() => !document.querySelector('.srhi') && (!!document.querySelector('#srres .sratal') || /Busque no UniRad/.test(document.getElementById('srres').textContent))));
  /* a Yara segue a Paula: o "Seguindo" vem do perfil aberto */
  await api(Y.pg, 'POST', `/api/users/${P.id}/follow`);
  await Y.pg.fill('#srq', `Paula Foto ${tag}`); await Y.pg.waitForTimeout(1500);
  await Y.pg.evaluate((id) => document.querySelector(`#srres .srp[data-id="${id}"]`).click(), P.id); await Y.pg.waitForTimeout(1500);
  check('tocar na pessoa da busca abre o perfil', await Y.pg.evaluate((id) => !!document.querySelector(`[data-action="chat-with"][data-id="${id}"]`), P.id));
  await closeS(); await closeS(); await openS();
  const h1 = await Y.pg.evaluate(() => { const r = document.querySelector('#srres .srhi'); return { t: document.querySelector('.srhh .srh')?.textContent, all: !!document.querySelector('[data-action="srh-all"]'), n: document.querySelectorAll('#srres .srhi').length, img: !!r?.querySelector('img.avatar'), clock: !!r?.querySelector('.srtic'), x: !!r?.querySelector('[data-action="srh-del"]'), sub: r?.querySelector('small')?.textContent }; });
  check('"Recentes" à esquerda; com 5 ou menos itens, sem "Ver tudo"', h1.t === 'Recentes' && !h1.all && h1.n === 1, JSON.stringify(h1));
  check('pessoa aberta: foto, nome, função · região, "Seguindo" e X (sem relógio)', h1.img && !h1.clock && h1.x && /Técnico em Radiologia · .*Seguindo/.test(h1.sub || ''), JSON.stringify(h1));
  /* anônimo nunca entra como pessoa */
  check('anônimo nunca entra como pessoa (regra no código)', /else if \(!it\.id \|\| isAnon\(it\.name\)\) return;/.test(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8')));
  await Y.pg.fill('#srq', `Paula Foto ${tag}`); await Y.pg.waitForTimeout(1500);
  await Y.pg.evaluate((id) => document.querySelector(`#srres .srp[data-id="${id}"]`).click(), P.id); await Y.pg.waitForTimeout(800);
  await closeS(); await closeS(); await openS();
  check('sem repetir: a mesma pessoa aparece uma vez só', (await linhas()).length === 1);
  for (let i = 0; i < 32; i++) { await Y.pg.fill('#srq', `termo${i} ${tag}`); await Y.pg.press('#srq', 'Enter'); }
  await Y.pg.fill('#srq', `termo31 ${tag}`); await Y.pg.press('#srq', 'Enter');
  await Y.pg.fill('#srq', ''); await Y.pg.waitForTimeout(500);
  const h2 = await linhas();
  check('busca vazia: só as 5 mais recentes, a mais nova no topo', h2.length === 5 && h2[0].startsWith('termo31') && h2[1].startsWith('termo30'), h2.join(' | '));
  check('termo digitado: relógio no círculo', await Y.pg.evaluate(() => [...document.querySelectorAll('#srres .srhi')].every((r) => r.querySelector('.srtic svg'))));
  check('mais de 5: aparece "Ver tudo" à direita', await Y.pg.evaluate(() => document.querySelector('.srhh [data-action="srh-all"]')?.textContent === 'Ver tudo'));
  await Y.pg.evaluate(() => document.querySelector('#srres [data-action="srh-del"][data-i="0"]').click()); await Y.pg.waitForTimeout(200);
  check('X apaga a linha na hora, sem perguntar', (await linhas())[0].startsWith('termo30') && !(await Y.pg.evaluate(() => !!document.querySelector('.srhask'))));
  await Y.pg.evaluate(() => document.querySelector('[data-action="srh-all"]').click()); await Y.pg.waitForTimeout(500);
  const fs1 = await Y.pg.evaluate(() => ({ back: !!document.querySelector('.srhfs .chh [data-action="close-modal"]'), title: document.querySelector('.srhfs .chh b')?.textContent, sub: document.querySelector('.srhfs .srhh .srh')?.textContent, clear: document.querySelector('.srhfs [data-action="srh-ask"]')?.textContent, n: document.querySelectorAll('.srhfs .srhi').length }));
  check('"Ver tudo": tela cheia com voltar, título, "Pesquisas recentes" e "Limpar tudo"', fs1.back && fs1.title && fs1.sub === 'Pesquisas recentes' && fs1.clear === 'Limpar tudo', JSON.stringify(fs1));
  check('no máximo 30 itens guardados, sem repetir', fs1.n === 29 && new Set(await linhas('.srhfs')).size === 29, fs1.n);
  await Y.pg.evaluate(() => document.querySelector('.srhfs [data-action="srh-del"][data-i="1"]').click()); await Y.pg.waitForTimeout(300);
  check('X na tela cheia apaga só aquela linha', (await linhas('.srhfs')).length === 28);
  await Y.pg.evaluate(() => document.querySelector('.srhfs [data-action="srh-ask"]').click()); await Y.pg.waitForTimeout(200);
  check('"Limpar tudo" pede confirmação curta (nada apagado ainda)', await Y.pg.evaluate(() => /Apagar todas as pesquisas recentes\?/.test(document.querySelector('.srhask')?.textContent || '') && document.querySelectorAll('.srhfs .srhi').length === 28));
  await Y.pg.evaluate(() => document.querySelector('[data-action="srh-no"]').click()); await Y.pg.waitForTimeout(200);
  check('Cancelar mantém tudo', (await linhas('.srhfs')).length === 28);
  await Y.pg.evaluate(() => document.querySelector('.srhfs [data-action="srh-q"][data-i="0"]').click()); await Y.pg.waitForTimeout(1000);
  check('tocar num termo repete a busca (volta para a busca)', await Y.pg.evaluate(() => !!document.getElementById('srq') && document.getElementById('srq').value.startsWith('termo30')));
  await Y.pg.fill('#srq', ''); await Y.pg.waitForTimeout(300);
  await Y.pg.evaluate(() => document.querySelector('[data-action="srh-all"]').click()); await Y.pg.waitForTimeout(400);
  await Y.pg.evaluate(() => document.querySelector('.srhfs [data-action="srh-ask"]').click()); await Y.pg.waitForTimeout(200);
  await Y.pg.evaluate(() => document.querySelector('[data-action="srh-clear"]').click()); await Y.pg.waitForTimeout(300);
  check('"Limpar" apaga tudo', await Y.pg.evaluate(() => !document.querySelector('.srhfs .srhi')));
  await Y.pg.evaluate(() => document.querySelector('.srhfs [data-action="close-modal"]').click()); await Y.pg.waitForTimeout(400);
  check('de volta à busca vazia: sem recentes (lote 4: mostra Em alta e atalhos)', await Y.pg.evaluate(() => !!document.getElementById('srres') && !document.querySelector('.srhi') && (!!document.querySelector('#srres .sratal') || /Busque no UniRad/.test(document.getElementById('srres').textContent))));
  const keys = await Y.pg.evaluate(() => Object.keys(localStorage).filter((x) => x.startsWith('unirad_srh')));
  check('guardado só no aparelho (nada vai para o servidor)', !reqs.some((u) => /srh|recent/i.test(u)), keys.join(','));
  check('separado por conta: outra conta no mesmo aparelho não vê', await Y.pg.evaluate((id) => !localStorage.getItem('unirad_srh:' + id), F.id));

  /* ===== 3b) tocar no nome/foto abre o perfil ===== */
  const prof = (pg, id) => pg.evaluate((id) => !!document.querySelector(`[data-action="chat-with"][data-id="${id}"]`) || !!document.querySelector(`#ufollow[data-id="${id}"]`), id);
  /* status: cabeçalho */
  await api(Z.pg, 'POST', `/api/users/${P.id}/follow`);
  const stx = await api(P.pg, 'POST', '/api/stories', { text: `Status da Paula ${tag}` });
  await api(Z.pg, 'POST', `/api/stories/${stx.d.id}/view`);
  await Z.pg.goto(B + '/'); await Z.pg.waitForTimeout(2500);
  const g = await Z.pg.evaluate((nm) => { const b = [...document.querySelectorAll('[data-action="st-open"]')].find((x) => (x.getAttribute('aria-label') || '').includes(nm)); if (!b) return false; b.click(); return true; }, 'Paula');
  await Z.pg.waitForTimeout(800);
  const head = await Z.pg.evaluate(() => { const h = document.querySelector('.sthead [data-action="view-user"]'); return h ? h.dataset.id : null; });
  check('status: nome/foto no topo levam ao perfil', g && head === P.id, String(head));
  await Z.pg.evaluate(() => document.querySelector('.sthead [data-action="view-user"]').click()); await Z.pg.waitForTimeout(1500);
  check('status: tocar no nome abre o perfil da pessoa', await prof(Z.pg, P.id));
  /* status anônimo: não abre */
  const sAn = await api(An.pg, 'POST', '/api/stories', { text: `Status anônimo ${tag}`, anon: true });
  await Z.pg.goto(B + '/'); await Z.pg.waitForTimeout(2500);
  const ga = await Z.pg.evaluate(() => { const b = [...document.querySelectorAll('[data-action="st-open"]')].find((x) => /Anônimo/i.test(x.getAttribute('aria-label') || '')); if (!b) return 'sem'; b.click(); return 'ok'; });
  await Z.pg.waitForTimeout(800);
  check('status anônimo: topo não abre perfil', ga === 'sem' || await Z.pg.evaluate(() => !document.querySelector('.sthead [data-action="view-user"]')), ga + (sAn.s));
  /* "Quem viu": a dona do status toca em quem viu */
  await P.pg.goto(B + '/'); await P.pg.waitForTimeout(2500);
  await P.pg.evaluate(() => { const b = document.querySelector('[data-action="st-open"][data-g="0"]'); b && b.click(); }); await P.pg.waitForTimeout(800);
  await P.pg.evaluate(() => document.querySelector('[data-action="st-views"]')?.click()); await P.pg.waitForTimeout(1500);
  const vw = await P.pg.evaluate((id) => !!document.querySelector(`.stv-row[data-action="view-user"][data-id="${id}"]`), Z.id);
  check('status: "Quem viu" com toque que abre o perfil', vw);
  if (vw) { await P.pg.evaluate((id) => document.querySelector(`.stv-row[data-id="${id}"]`).click(), Z.id); await P.pg.waitForTimeout(1500); check('status: tocar em quem viu abre o perfil', await prof(P.pg, Z.id)); }
  /* seguidores: foto abre perfil */
  await P.pg.goto(B + '/'); await P.pg.waitForTimeout(2000);
  const fol = await api(P.pg, 'GET', `/api/users/${P.id}/followers`);
  check('dados: Paula tem seguidores', (fol.d.users || fol.d.people || []).length >= 1);
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  for (const [nome, rx] of [['Pessoas no UniRad', /d\.list\.map\(\(p\) => `<div class="frow">\$\{ringSm\(avTap\(avatar/], ['seguidores e pedidos', /const row = \(r, btns\) => `<div class="frow">\$\{ringSm\(avTap\(avatar/], ['bloqueados', /d\.map\(\(r\) => `<div class="frow">\$\{avTap\(avatar/], ['membros da comunidade', /const row = \(x\) => `<div class="frow">\$\{avTap\(avatar/], ['boas-vindas (siga colegas)', /<span class="fname"\$\{tapU\(p\.id, p\.name\)\}>/], ['notificação: nome em negrito', /const nm = \(w\) => \(w \? `<b\$\{w\.id \? tapU/]])
    check(`foto/nome abre o perfil: ${nome}`, rx.test(src));
  check('anônimo nunca abre perfil (regra única)', /const tapU = \(uid, n\) => \(uid && !\(n && isAnon\(n\)\)/.test(src));
  /* notificação: tocar no nome abre o perfil */
  await api(Z.pg, 'POST', `/api/users/${N.id}/follow`);
  await N.pg.goto(B + '/'); await N.pg.waitForTimeout(2000);
  await N.pg.evaluate(() => document.querySelector('[data-action="open-notifs"]').click()); await N.pg.waitForTimeout(1500);
  const nn = await N.pg.evaluate((id) => { const b = document.querySelector(`.nbody b[data-action="view-user"][data-id="${id}"]`); if (!b) return false; b.click(); return true; }, Z.id); await N.pg.waitForTimeout(1500);
  check('notificação: tocar no nome abre o perfil', nn && await prof(N.pg, Z.id));

  check('sem erros de JavaScript', !errs.length, errs.slice(0, 3).join(' | '));
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
