/* Capturas REAIS das partes 1 e 2: botão "Atualizar" do Painel (Atualizando..., Atualizado com check, linha fixa
   "Atualizado às") e o Início com um post Aviso ao lado de um post Geral. iPhone 13 e tela de 360 px, claro e escuro.
   Contas INVENTADAS, só no banco LOCAL. Precisa do servidor local (npx wrangler dev --port 8787).
   Parte 3 (😂): menu do post, post com 😂, lista de quem reagiu, comentário, status, chat e sino.
   Uso: node previas/botao-aviso-haha/capturar.cjs <pasta-png> [partes: 12, 3 ou 123] */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'bah-png'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
const TELAS = [['iphone13', { ...devices['iPhone 13'] }], ['360px', { ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 } }]];

(async () => {
  for (const q of ["UPDATE users SET suspended = 1 WHERE email LIKE '%@exemplo.com'", 'DELETE FROM pw_log', "UPDATE users SET is_admin = 0 WHERE email LIKE '%@exemplo.com'"]) { try { sql(q); } catch (e) { console.log('aviso:', String(e).slice(0, 120)); } }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { name: nome, email: `cp${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 9, password: 'senha12345', fill: 5000, anon: false });
    const id = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user.id : null; if (!id) console.log('cadastro falhou', nome, r.s, JSON.stringify(r.d));
    return { c, pg, id };
  };
  /* nomes inventados */
  const EU = await conta('Lívia Damasceno'), OUTRO = await conta('Otávio Brandão');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${EU.id}'`); sql(`UPDATE users SET verified = 1 WHERE id = '${OUTRO.id}'`);
  await api(EU.pg, 'POST', `/api/users/${OUTRO.id}/follow`); await api(OUTRO.pg, 'POST', `/api/users/${EU.id}/follow`);
  await api(OUTRO.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Alguém tem dica de curso de tomografia para começar no ano que vem?' });
  await api(OUTRO.pg, 'POST', '/api/posts', { cat: 'aviso', scope: 'regiao', anon: false, text: 'Atenção, turma: o setor de raio X vai ficar fechado amanhã de manhã para manutenção do aparelho. Os exames foram remarcados para a tarde.' });

  const fotos = [];
  const PARTES = process.argv[3] || '123';
  const foto = async (pg, nome) => { const f = path.join(OUT, `${nome}.png`); await pg.screenshot({ path: f }); fotos.push(f); };
  if (PARTES.includes('1')) for (const [tela, opt] of TELAS) for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...opt, reducedMotion: 'reduce' });
    await c.addCookies(await EU.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tela, tema, String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(2000);
    const suf = `${tela}-${tema}`;

    /* Início: Aviso (em cima, mais novo) e Geral logo abaixo */
    await pg.evaluate(() => { const a = document.querySelector('article.post .avbox'); if (a) a.closest('article.post').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
    await sleep(500); await foto(pg, `04-inicio-aviso-e-geral-${suf}`);

    /* Painel › Visão */
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
    await pg.click('main.prof [data-action="open-admin"]'); await pg.waitForSelector('#aonl', { timeout: 15000 }); await sleep(600);
    await pg.evaluate(() => { const s = [...document.querySelectorAll('#gsheet')].pop(); if (s) s.scrollTop = 0; });
    const btn = '#aonl [data-action="adm-onl"]';
    await pg.route("**/api/admin/online", async (r) => { await sleep(1500); await r.continue().catch(() => {}); });
    await pg.click(btn); await sleep(300);
    await foto(pg, `01-painel-atualizando-${suf}`);
    await sleep(1400); await pg.unroute("**/api/admin/online");
    await pg.waitForFunction(() => /Atualizado$/.test((document.querySelector('#aonl [data-action="adm-onl"]') || {}).textContent || ''), null, { timeout: 8000 });
    await sleep(250); await foto(pg, `02-painel-atualizado-check-${suf}`);
    await pg.waitForFunction(() => /^Atualizar$/.test((document.querySelector('#aonl [data-action="adm-onl"]') || {}).textContent || ''), null, { timeout: 8000 });
    await sleep(250); await foto(pg, `03-painel-linha-atualizado-as-${suf}`);
    await c.close();
  }
  if (PARTES.includes('3')) {
    const TERC = await conta('Sílvia Moura');
    sql(`UPDATE users SET verified = 1 WHERE id = '${TERC.id}'`);
    for (const x of [EU, OUTRO]) { await api(TERC.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${TERC.id}/follow`); }
    const P = (await api(OUTRO.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Hoje o paciente perguntou se o raio X mostrava o que ele tinha almoçado. Ri a tarde toda.' })).d.id;
    const C = (await api(TERC.pg, 'POST', `/api/posts/${P}/comments`, { text: 'Essa é clássica! Comigo perguntaram se dava para ver os pensamentos.', anon: false })).d.id;
    await api(TERC.pg, 'POST', `/api/posts/${P}/like`, { reaction: 'haha' });
    await api(OUTRO.pg, 'POST', `/api/comments/${C}/like`, { reaction: 'haha' });
    const S = (await api(OUTRO.pg, 'POST', '/api/stories', { text: 'Plantão de domingo com café e boas risadas', bg: 5, anon: false })).d;
    const SID = S && (S.id || (S.story && S.story.id));
    const CV = (await api(OUTRO.pg, 'POST', '/api/chats', { userId: EU.id })).d.id;
    const M = (await api(OUTRO.pg, 'POST', `/api/chats/${CV}/messages`, { text: 'Você viu o post do almoço no raio X? 😄' })).d.id;
    const limpa = () => { sql(`DELETE FROM likes WHERE post_id = '${P}' AND user_id = '${EU.id}'`); sql(`DELETE FROM comment_likes WHERE comment_id = '${C}' AND user_id = '${EU.id}'`); sql(`UPDATE story_views SET zap = 0 WHERE story_id = '${SID}' AND user_id = '${EU.id}'`); sql(`DELETE FROM msg_reactions WHERE message_id = '${M}' AND user_id = '${EU.id}'`); };
    sql(`UPDATE posts SET created_at = ${Date.now() - 3600000} WHERE id = '${P}'`);
    for (const [tela, opt] of TELAS) for (const tema of ['claro', 'escuro']) {
      limpa();
      const suf = `${tela}-${tema}`;
      const ctx = async (quem) => { const c = await br.newContext({ ...opt, reducedMotion: 'reduce' }); await c.addCookies(await quem.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.removeItem('unirad_rxhist'); } catch {} }, tema); const pg = await c.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE JS', tela, tema, String(e))); return { c, pg }; };
      const abre = async (pg, url = '/') => { await pg.goto(B + url); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1800); };
      const { c, pg } = await ctx(EU); await abre(pg);
      /* post: segurar o raio */
      const bsel = `main article.post[data-pid="${P}"] .act[data-action="like"]`;
      await pg.waitForSelector(bsel, { timeout: 15000 });
      await pg.evaluate((q) => { const a = document.querySelector(q).closest('article.post'); a.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }, bsel); await sleep(400);
      await pg.$eval(bsel, (b) => b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))); await sleep(400);
      await foto(pg, `05-post-segurar-raio-menu-${suf}`);
      await sleep(400); await pg.click('#rxpick [data-r="haha"]'); await sleep(1000);
      await foto(pg, `06-post-com-haha-${suf}`);
      /* lista de quem reagiu */
      await pg.$eval(`main article.post[data-pid="${P}"] .qrn`, (e) => e.click()); await pg.waitForSelector('#qrlist .qrrow', { timeout: 10000 }); await sleep(700);
      await foto(pg, `07-lista-quem-reagiu-${suf}`);
      await pg.goBack(); await sleep(700);
      /* comentário */
      await pg.$eval(`article.post[data-pid="${P}"] [data-action="open-comments"]`, (e) => e.click());
      const cb = `.clike[data-id="${C}"]`; await pg.waitForSelector(cb, { timeout: 10000 }); await sleep(900);
      await pg.$eval(cb, (b) => b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))); await sleep(400);
      await foto(pg, `08-comentario-segurar-raio-menu-${suf}`);
      await sleep(400); await pg.click('#rxpick [data-r="haha"]'); await sleep(1000);
      await foto(pg, `09-comentario-com-haha-${suf}`);
      await pg.goBack(); await sleep(700);
      /* status */
      await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      const g = await pg.evaluate(() => { const b = [...document.querySelectorAll('[data-action="st-open"]')].find((x) => (x.getAttribute('aria-label') || '').includes('Otávio')); return b ? b.dataset.g : null; });
      await pg.click(`[data-action="st-open"][data-g="${g}"]`); await pg.waitForSelector('.stfoot [data-r="haha"]', { timeout: 10000 }); await sleep(500);
      await pg.click('.stfoot [data-r="haha"]'); await sleep(700);
      await foto(pg, `10-status-com-haha-${suf}`);
      await c.close();
      /* chat */
      const ch = await ctx(EU); await abre(ch.pg, '/?go=' + encodeURIComponent('chat:' + CV));
      await ch.pg.waitForSelector(`[data-action="chat-bub"][data-id="${M}"]`, { timeout: 15000 }); await sleep(600);
      await ch.pg.click(`[data-action="chat-bub"][data-id="${M}"]`); await ch.pg.waitForSelector('.rbar', { timeout: 5000 }); await sleep(500);
      await foto(ch.pg, `11-chat-menu-reacoes-${suf}`);
      await ch.pg.click('.rbar [data-e="😂"]'); await sleep(1200);
      await foto(ch.pg, `12-chat-com-haha-${suf}`);
      await ch.c.close();
      /* sino de quem recebeu */
      const sn = await ctx(OUTRO); await abre(sn.pg);
      await sn.pg.click('.top [data-action="open-notifs"]'); await sn.pg.waitForSelector('#gsheet .nrow', { timeout: 10000 }); await sleep(900);
      await foto(sn.pg, `13-sino-haha-${suf}`);
      await sn.c.close();
    }
  }
  fs.writeFileSync(path.join(OUT, 'lista.txt'), fotos.join('\n'));
  console.log('capturas:', fotos.length);
  sql(`UPDATE users SET is_admin = 0 WHERE id = '${EU.id}'`);
  await br.close();
})().catch((e) => { console.log('ERRO', String(e && e.stack || e).slice(0, 500)); process.exit(1); });
