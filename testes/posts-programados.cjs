/* Posts oficiais programados (agenda do painel do fundador).
   - O fundador cola uma lista CSV (data, horario, tipo, titulo, texto, opcoes, fonte); o servidor confere linha a linha.
   - Pelo painel (iPhone 13): conferir mostra a prévia de cada imagem; agendar guarda os posts com a imagem.
   - Na hora marcada (tarefa a cada 10 min) sai como UniRad, com imagem, e quem segue o UniRad recebe aviso.
   - Nunca sai duas vezes; o que ainda não chegou na hora espera; post sem imagem também sai.
   - Os 6 modelos (dica, curiosidade, direitos, colega, leve, convite) cabem inteiros mesmo com texto longo.
   - Só o fundador usa.
   Antes: falha; depois: passa.
   Como rodar: npx wrangler dev --port 8787 --test-scheduled (em outro terminal) e depois: node testes/posts-programados.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: path.join(__dirname, '..'), stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* data de daqui a N dias, no formato DD/MM/AAAA (horário de Manaus) */
const dia = (n) => { const d = new Date(Date.now() - 4 * 3600e3 + n * 86400e3); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, dev) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `pp${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  sql(`DELETE FROM config WHERE k LIKE 'agd:%'`); /* começa com a agenda vazia (banco local de teste) */
  const A = await conta('Fundadora Agenda', devices['iPhone 13']); sql(`UPDATE users SET is_admin = 1 WHERE id = '${A.me.id}'`);
  const F = await conta('Seguidora Agenda');

  /* 1. conferir a lista */
  const csvRuim = ['data;horario;tipo;titulo;texto;opcoes;fonte', `31/02/2030;09:00;dica;Título;Texto;;`, `${dia(2)};25:00;dica;Título;Texto;;`, `01/01/2020;09:00;dica;Título;Texto;;`, `${dia(2)};09:00;poema;Título;Texto;;`, `${dia(2)};09:00;enquete;Pergunta;;Só uma;`, `${dia(2)};09:00;dica;Título;${'x'.repeat(601)};;`, `${dia(2)};09:00;dica;;;;`].join('\n');
  let r = await api(A.pg, 'POST', '/api/admin/agenda/conferir', { csv: csvRuim });
  const er = (r.d && r.d.erros) || [];
  check('lista com erros: cada linha errada aparece com o número e o motivo', r.s === 200 && er.length === 7 && er.every((e) => e.linha >= 2) && /data/.test(er[0].erro) && /horário/.test(er[1].erro) && /passou/.test(er[2].erro) && /tipo/.test(er[3].erro) && /opç/.test(er[4].erro) && /texto/.test(er[5].erro) && /título ou o texto/.test(er[6].erro), JSON.stringify(er.map((e) => e.linha + ':' + e.erro.slice(0, 25))));
  const sv = await api(A.pg, 'POST', '/api/admin/agenda', { csv: csvRuim });
  check('lista com erros não agenda nada', sv.s === 400 && ((await api(A.pg, 'GET', '/api/admin/agenda')).d.itens || []).length === 0, String(sv.s));
  /* tipo em branco: modelo do dia da semana */
  const dSeg = [...Array(8).keys()].map((k) => k + 1).find((k) => new Date(Date.now() - 4 * 3600e3 + k * 86400e3).getUTCDay() === 2);
  r = await api(A.pg, 'POST', '/api/admin/agenda/conferir', { csv: `${dia(dSeg)},10:00,,"Título, com vírgula","Texto com ""aspas""",,` });
  check('tipo em branco usa o modelo do dia (terça = dica), aspas e vírgulas funcionam', r.d && r.d.itens.length === 1 && r.d.itens[0].tipo === 'dica' && r.d.itens[0].titulo === 'Título, com vírgula' && r.d.itens[0].texto === 'Texto com "aspas"', JSON.stringify(r.d && r.d.itens[0]));

  /* 2. só o fundador */
  const nf = await api(F.pg, 'POST', '/api/admin/agenda/conferir', { csv: `${dia(2)},09:00,dica,a,b,,` });
  check('quem não é fundador não usa a agenda', nf.s === 403, String(nf.s));

  /* 3. pelo painel: colar, conferir (prévia) e agendar */
  const T1 = `Dica programada ${tag}`, T2 = `Curiosidade programada ${tag}`, T3 = `Só texto programado ${tag}`, T4 = `Depois ${tag}`;
  const csv = ['data,horario,tipo,titulo,texto,opcoes,fonte', `${dia(1)},09:00,dica,Proteção|radiológica|em 3 passos,${T1},,Manual de proteção`, `${dia(1)},10:00,curiosidade,Os raios X nasceram em|1895,${T2},,`, `${dia(1)},11:00,texto,,${T3},,`, `${dia(9)},11:00,leve,Radiologia|em uma frase,${T4}|É só ficar parado.,,`].join('\n');
  await A.pg.goto(B + '/'); await sleep(3500);
  await A.pg.evaluate(() => { const b = document.querySelector('[data-action="open-admin"]'); if (b) b.click(); }); await sleep(1500);
  const tab = A.pg.locator('[data-action="adm-tab"][data-v="agd"]');
  check('painel tem a aba Agenda', (await tab.count()) === 1);
  if (await tab.count()) {
    await tab.tap(); await sleep(1200);
    await A.pg.fill('#admcsv', csv);
    await A.pg.locator('[data-action="adm-agd-check"]').tap();
    await A.pg.waitForFunction(() => document.querySelectorAll('.agdprev img[src^="blob:"]').length >= 3, null, { timeout: 20000 }).catch(() => {});
    const pv = await A.pg.evaluate(() => ({ itens: document.querySelectorAll('.agdprev .agdit').length, imgs: [...document.querySelectorAll('.agdprev img[src^="blob:"]')].map((i) => [i.naturalWidth, i.naturalHeight]), btn: (document.querySelector('[data-action="adm-agd-save"]') || {}).textContent }));
    check('conferir mostra a prévia de cada post, com a imagem 1080 x 1080', pv.itens === 4 && pv.imgs.length === 3 && pv.imgs.every(([w, h]) => w === 1080 && h === 1080) && /Agendar 4 posts/.test(pv.btn || ''), JSON.stringify(pv));
    await A.pg.locator('[data-action="adm-agd-save"]').tap();
    await A.pg.waitForFunction(() => !document.querySelector('[data-action="adm-agd-save"]') && document.querySelectorAll('.agdit').length >= 4, null, { timeout: 30000 }).catch(() => {});
    await sleep(800);
  }
  let itens = (await api(A.pg, 'GET', '/api/admin/agenda')).d.itens || [];
  const it = (t) => itens.find((x) => (x.texto || '').startsWith(t));
  check('os 4 posts ficaram agendados', itens.length === 4 && itens.every((x) => x.status === 'pending'), String(itens.length));
  check('quem tem modelo ficou com a imagem guardada; "só texto" sem imagem', !!(it(T1) && it(T1).image && it(T2) && it(T2).image && it(T4) && it(T4).image && it(T3) && !it(T3).image));
  check('a lista mostra os agendados com a imagem', (await A.pg.$$('.agdit img[src*="/api/img/"]')).length === 3);

  /* 4. chega a hora: os 3 de amanhã viram "agora"; o de daqui a 9 dias espera */
  for (const t of [T1, T2, T3]) if (it(t)) sql(`UPDATE config SET v = json_set(v, '$.when', ${Date.now() - 60000}) WHERE k = 'agd:${it(t).id}'`);
  await fetch(B + '/__scheduled?cron=*/10+*+*+*+*').catch(() => {}); await sleep(4000);
  await fetch(B + '/__scheduled?cron=*/10+*+*+*+*').catch(() => {}); await sleep(3000); /* rodar de novo não pode duplicar */
  itens = (await api(A.pg, 'GET', '/api/admin/agenda')).d.itens || [];
  check('na hora marcada, os 3 saíram; o de daqui a 9 dias continua esperando', [T1, T2, T3].every((t) => it(t) && it(t).status === 'done' && it(t).postId) && it(T4) && it(T4).status === 'pending', JSON.stringify(itens.map((x) => x.status)));
  const feed = (await api(F.pg, 'GET', '/api/posts?scope=brasil')).d.posts || [];
  const p1 = feed.filter((p) => p.text.includes(T1)), p3 = feed.find((p) => p.text.includes(T3));
  check('sai uma vez só, como UniRad oficial, com título, texto e fonte', p1.length === 1 && p1[0].official && p1[0].author === 'UniRad' && /Proteção radiológica em 3 passos/.test(p1[0].text) && /Fonte: Manual de proteção/.test(p1[0].text) && !/\|/.test(p1[0].text), JSON.stringify(p1.map((p) => p.text.slice(0, 60))));
  check('o post sai com a imagem do modelo', !!(p1[0] && p1[0].image));
  if (p1[0] && p1[0].image) { const im = await F.pg.evaluate(async (k) => { const r = await fetch('/api/img/' + encodeURIComponent(k)); const b = await r.blob(); const bm = await createImageBitmap(b); return [r.status, bm.width, bm.height]; }, p1[0].image); check('a imagem abre e tem 1080 x 1080', im[0] === 200 && im[1] === 1080 && im[2] === 1080, JSON.stringify(im)); }
  check('post sem imagem também sai', !!p3 && !p3.image);
  const nt = ((await api(F.pg, 'GET', '/api/notifications')).d.items || []).filter((x) => x.type === 'official');
  check('quem segue o UniRad recebe aviso (várias publicações viram um aviso só)', nt.length === 1 && /UniRad/.test(nt[0].text), JSON.stringify(nt.map((x) => x.text)));

  /* 5. publicar agora e apagar */
  r = await api(A.pg, 'POST', `/api/admin/agenda/${it(T4).id}/publicar`);
  check('"Publicar agora" publica na hora', r.s === 200 && r.d.publicados === 1 && r.d.item.status === 'done');
  const p4 = ((await api(F.pg, 'GET', '/api/posts?scope=brasil')).d.posts || []).find((p) => p.text.includes(T4));
  check('no tipo leve, as falas viram linhas no texto do post (sem a barra)', !!p4 && p4.text.includes(`${T4}\nÉ só ficar parado.`) && !p4.text.includes('|'), p4 ? JSON.stringify(p4.text) : '');
  const r2 = await api(A.pg, 'POST', `/api/admin/agenda/${it(T4).id}/publicar`);
  check('e não publica duas vezes', r2.s === 400);
  const sv2 = (await api(A.pg, 'POST', '/api/admin/agenda', { csv: `${dia(3)},09:00,dica,Apagar,Este vai ser apagado ${tag},,` })).d.itens[0];
  const del = await api(A.pg, 'DELETE', `/api/admin/agenda/${sv2.id}`);
  check('"Apagar" tira da fila', del.s === 200 && !((await api(A.pg, 'GET', '/api/admin/agenda')).d.itens || []).some((x) => x.id === sv2.id));

  /* 6. os 7 modelos cabem inteiros, com texto curto e com texto no limite */
  const fit = await A.pg.evaluate(async () => {
    const { desenharCartaz, MODELOS } = await import('/cartaz.js'); const out = [];
    const longo = 'Texto bem longo para conferir que a imagem encolhe a letra e não corta nada no fim da frase. '.repeat(7).slice(0, 600);
    for (const tipo of Object.keys(MODELOS)) for (const [t, x] of [['Curto|destaque', 'Texto curto.'], ['Um título bem comprido com noventa letras para ver se cabe|inteiro', longo]]) {
      const c = document.createElement('canvas'); const m = await desenharCartaz(c, { tipo, titulo: t, texto: tipo === 'leve' ? x + '|Resposta' : x, fonte: 'Fonte de teste com um nome razoavelmente comprido' });
      out.push({ tipo, cabe: m.cabe, escala: m.escala, w: c.width, h: c.height });
    }
    return out;
  });
  check('os 7 modelos existem (com novidade) e todos cabem inteiros (texto curto e no limite de 600 letras)', fit.length === 14 && fit.every((f) => f.cabe && f.w === 1080 && f.h === 1080), JSON.stringify(fit.filter((f) => !f.cabe)));
  check('texto longo deixa a letra menor, mas legível (escala de 0,4 ou mais)', fit.every((f) => f.escala >= 0.4), JSON.stringify(fit.map((f) => f.escala)));

  sql(`UPDATE users SET is_admin = 0 WHERE id = '${A.me.id}'`);
  sql(`DELETE FROM config WHERE k LIKE 'agd:%'`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
