/* Status oficial dos posts programados e ajustes do status (pedido de 08/12/2026).
   1) Post programado COM imagem também vira status oficial do UniRad (cartão do post, some em 24 h); sem imagem, não.
      No cartão, a foto do autor é o emblema do UniRad (antes aparecia a letra "U").
   2) Limpeza dos status vencidos (e apagar um status) só apaga a foto se nenhum post, status, mensagem ou foto de perfil
      ainda usa a mesma foto. Antes a foto do post sumia junto.
   3) Texto do post no cartão do status: no máximo 5 linhas, sem passar da borda do cartão.
   4) Cartaz "Convite" sem o enfeite "T R X + colegas esperando".
   5) Legenda em foto deitada fica inteira dentro da foto (antes a faixa escura ficava metade para fora).
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 --test-scheduled (em outro terminal) e depois: node testes/status-oficial.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); pg.setDefaultTimeout(5000); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `so${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  /* foto de teste feita no navegador (w x h), enviada como foto comum */
  const foto = (pg, w, h, cor) => pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(w / 4, h / 4, w / 2, h / 2); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h, cor });
  const imgOk = (pg, k) => pg.evaluate(async (k) => (await fetch(`/api/img/${encodeURIComponent(k)}`)).status, k);
  const dia = () => { const d = new Date(Date.now() - 4 * 3600e3 + 3 * 86400e3); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };

  const F = await conta('Fundadora Status'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const J = await conta('Juliana Status');
  sql("DELETE FROM story_views WHERE story_id IN (SELECT id FROM stories WHERE user_id = 'unirad')"); sql("DELETE FROM stories WHERE user_id = 'unirad'"); /* banco local do teste */

  /* ---------- 1, 3 e 4: post programado vira status ---------- */
  try {
    await F.pg.goto(B + '/'); await sleep(3000);
    const csv = `data,horario,tipo,titulo,texto,opcoes,fonte\n${dia()},07:00,dica,Proteção|radiológica|em 3 passos ${tag},"Tempo: quanto menos exposição, melhor. Distância: quanto mais longe da fonte, melhor. Blindagem: avental, protetor de tireoide e biombo. Qual desses você mais lembra aos colegas? Conte nos comentários como é no seu setor.",,ANVISA RDC 611/2022\n${dia()},08:00,texto,Só texto ${tag},Post sem imagem não vira status.,,`;
    const sv = await api(F.pg, 'POST', '/api/admin/agenda', { csv });
    const [comImg, semImg] = sv.d.itens;
    const conv = await F.pg.evaluate(async (tg) => { const t = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { t.push(String(s)); return o.call(this, s, ...a); }; try { const { cartaz } = await import('/cartaz.js'); await cartaz({ tipo: 'convite', titulo: 'Converse|com quem vive|a radiologia', texto: 'Chame um colega ' + tg, fonte: '' }); } finally { CanvasRenderingContext2D.prototype.fillText = o; } return t; }, tag);
    check('cartaz Convite sem "T R X + colegas esperando"', conv.length > 0 && !conv.some((s) => /colegas esperando/.test(s)) && !['T', 'R', 'X'].every((l) => conv.includes(l)), JSON.stringify(conv.filter((s) => s.length < 25)).slice(0, 160));
    await F.pg.evaluate(async (it) => { const { cartaz } = await import('/cartaz.js'); const b = await cartaz(it); await fetch(`/api/admin/agenda/${it.id}/imagem`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: b }); }, comImg);
    const r1 = await api(F.pg, 'POST', `/api/admin/agenda/${comImg.id}/publicar`);
    const r2 = await api(F.pg, 'POST', `/api/admin/agenda/${semImg.id}/publicar`);
    const pid = r1.d.item.postId;
    const st = await api(J.pg, 'GET', '/api/stories');
    const g = (st.d.groups || []).find((x) => x.official);
    const s1 = g && g.stories.find((x) => x.postId === pid);
    check('post programado com imagem vira status oficial do UniRad', !!s1 && !!s1.post && !!s1.post.image, JSON.stringify(g && g.stories.map((x) => x.postId)));
    check('post programado sem imagem não vira status', !!g && !g.stories.some((x) => x.postId === r2.d.item.postId) && r2.d.publicados === 1);
    await J.pg.goto(B + '/'); await sleep(3500);
    const bar = await J.pg.evaluate(() => !![...document.querySelectorAll('.stitem')].find((x) => x.textContent.includes('UniRad')));
    check('anel UniRad aparece na barra de status', bar);
    await J.pg.evaluate(() => { const b = [...document.querySelectorAll('.stitem')].find((x) => x.textContent.includes('UniRad')); b.querySelector('.stav').click(); }); await sleep(1500);
    const cv = await J.pg.evaluate(() => { const c = document.querySelector('.stcard'); if (!c) return null; const p = c.querySelector('.stcb p'), r = c.getBoundingClientRect(), pr = p.getBoundingClientRect(), lh = parseFloat(getComputedStyle(p).lineHeight); return { logo: !!c.querySelector('.stca .avofc svg'), letra: !!c.querySelector('.stca .avatar'), linhas: Math.round(pr.height / lh), dentro: pr.bottom <= r.bottom + 1, img: !!c.querySelector('img') }; });
    check('cartão do status: imagem do post e emblema do UniRad (não a letra "U")', !!cv && cv.img && cv.logo && !cv.letra, JSON.stringify(cv));
    check('cartão do status: texto com no máximo 5 linhas e dentro da borda', !!cv && cv.linhas <= 5 && cv.dentro, JSON.stringify(cv));
    await J.pg.evaluate(() => { const b = document.querySelector('[data-action="close-modal"]'); if (b) b.click(); });
  } catch (e) { check('status oficial: parou com erro', false, String(e.message).split('\n')[0]); }

  /* ---------- 5: legenda em foto deitada ---------- */
  try {
    const k = await foto(J.pg, 1280, 720, '#2a6cf0');
    const r = await api(J.pg, 'POST', '/api/stories', { image: k, text: 'Bom dia, equipe! Plantão na TC' });
    await J.pg.goto(B + '/'); await sleep(3500);
    await J.pg.evaluate(() => { const b = document.querySelector('.stitem .stav[data-g="0"]'); b.click(); }); await sleep(2000);
    const m = await J.pg.evaluate(() => { const c = document.querySelector('.stcap'), i = document.querySelector('.stimg'); if (!c || !i) return null; const a = c.getBoundingClientRect(), b = i.getBoundingClientRect(); return { cap: [Math.round(a.top), Math.round(a.bottom)], img: [Math.round(b.top), Math.round(b.bottom)] }; });
    check('legenda em foto deitada fica inteira dentro da foto', !!m && m.cap[0] >= m.img[0] && m.cap[1] <= m.img[1] + 1, JSON.stringify(m) + ' ' + r.s);
    await J.pg.evaluate(() => { const b = document.querySelector('[data-action="close-modal"]'); if (b) b.click(); });
  } catch (e) { check('legenda: parou com erro', false, String(e.message).split('\n')[0]); }

  /* ---------- 2: limpeza não apaga foto que ainda está em uso ---------- */
  try {
    const k = await foto(J.pg, 800, 800, '#0b7d88');
    const p = await api(J.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: k, text: `Foto do plantão ${tag}` });
    const s = await api(J.pg, 'POST', '/api/stories', { image: k, text: 'Mesma foto no status' });
    sql(`UPDATE stories SET created_at = created_at - 90000000 WHERE id = '${s.d.id}'`); /* local: status vencido */
    await fetch(B + '/__scheduled?cron=0+7+*+*+*').catch(() => {}); await sleep(5000);
    const sum = Number(String(sql(`SELECT COUNT(*) AS n FROM stories WHERE id = '${s.d.id}'`)).match(/"n":\s*(\d+)/)[1]);
    check('limpeza noturna: status vencido sai', sum === 0, String(sum));
    check('limpeza noturna: a foto do post (mesma do status) continua', (await imgOk(J.pg, k)) === 200 && p.s === 201);
    const k2 = await foto(J.pg, 800, 800, '#6a2bd0');
    await api(J.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: k2, text: `Outra foto ${tag}` });
    const s2 = await api(J.pg, 'POST', '/api/stories', { image: k2, text: 'Vou apagar este status' });
    const d2 = await api(J.pg, 'DELETE', `/api/stories/${s2.d.id}`);
    check('apagar o status não apaga a foto do post', d2.s === 200 && (await imgOk(J.pg, k2)) === 200);
    const k3 = await foto(J.pg, 800, 800, '#e2307e');
    const s3 = await api(J.pg, 'POST', '/api/stories', { image: k3, text: 'Só no status' });
    sql(`UPDATE stories SET created_at = created_at - 90000000 WHERE id = '${s3.d.id}'`);
    await fetch(B + '/__scheduled?cron=0+7+*+*+*').catch(() => {}); await sleep(5000);
    check('foto que só estava no status vencido é apagada (economia)', (await imgOk(J.pg, k3)) === 404);
  } catch (e) { check('limpeza: parou com erro', false, String(e.message).split('\n')[0]); }

  sql(`UPDATE users SET is_admin = 0 WHERE id = '${F.me.id}'`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
