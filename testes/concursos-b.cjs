/* Concursos, parte B (pedido de 21/12/2026).
   1) Inscrição encerrada: etiqueta "ENCERRADO", cartão mais apagado e no fim da lista de Concursos, sem apagar.
   2) "Mover para Concursos" no menu ⋮ do autor da vaga e do fundador: muda só o tipo, nada some (texto, comentários);
      quando falta nome ou prazo, abre um quadro rápido com contador para completar; quando dá para tirar do texto, move direto.
      Quem não é autor nem fundador não vê a opção e o servidor recusa.
   3) Sugestão que não bloqueia: no tipo Vaga, escrevendo "concurso", "edital" ou "banca", aparece
      "Parece um concurso. Publicar em Concursos?" ("Sim, Concursos" troca o tipo; "Manter em Vagas" esconde).
   Telas em 390 e 360 px, claro e escuro, com toque simulado. Contas, órgãos e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/concursos-b.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'concursos-b'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CC = { nome: 'Concurso Saúde de Vila Serena 2027', orgao: 'Secretaria de Saúde de Vila Serena', vagas: 12, ate: '2099-01-15', edital: 'https://editais.exemplo.gov.br/vila-serena.pdf' };

(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const REG = 2 + (stamp % 20);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `cb${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const pub = async (X, b) => { try { sql('DELETE FROM pw_log'); } catch {} return api(X.pg, 'POST', '/api/posts', { scope: 'regiao', anon: false, ...b }); };

  const AUT = await conta('Autora Vagas Lumen');
  const OUT = await conta('Outro Colega Tamarindo');
  const FUN = await conta('Fundadora Inventada Serra'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${FUN.me.id}'`);

  /* encerrado: prazo que já passou, publicado por último (seria o primeiro da lista) */
  await pub(AUT, { text: 'Edital aberto, bora estudar!', cat: 'concursos', concurso: CC });
  await sleep(300);
  const rEnc = await pub(AUT, { text: 'Esse já fechou, fica de registro.', cat: 'concursos', concurso: { ...CC, nome: 'Concurso Serra Clara 2025', orgao: 'Fundação de Saúde Serra Clara', ate: '2025-12-10' } });
  check('concurso com prazo passado continua publicado', rEnc.s === 201, String(rEnc.s));

  /* vaga sem nome nem prazo (quadro) e vaga com nome e prazo no texto (move direto) */
  const v1 = await pub(AUT, { text: `Vaga de técnico para escala noturna ${stamp}`, cat: 'vagas', place: 'Consórcio Vale Azul' });
  const v2 = await pub(OUT, { text: `Concurso Saúde do Vale Azul com inscrições até 20/01 · edital em https://editais.exemplo.gov.br/vale-azul.pdf ${stamp}`, cat: 'vagas' });
  const v3 = await pub(AUT, { text: `Mais uma vaga de técnico ${stamp}`, cat: 'vagas' });
  await pub(AUT, { text: `Plantão de fim de semana ${stamp}`, cat: 'vagas' });
  await api(OUT.pg, 'POST', `/api/posts/${v1.d.id}/comments`, { text: 'Tenho interesse!', anon: false });

  /* servidor */
  const x1 = await api(OUT.pg, 'POST', `/api/posts/${v3.d.id}/concurso`, { concurso: { nome: 'Teste', ate: '2099-01-01' } });
  check('quem não é autor nem fundador não move', x1.s === 403, String(x1.s));
  const x2 = await api(AUT.pg, 'POST', `/api/posts/${v3.d.id}/concurso`, { concurso: { nome: '', ate: '2099-01-01' } });
  check('sem nome: recusado', x2.s === 400, String(x2.s));
  const x3 = await api(AUT.pg, 'POST', `/api/posts/${v3.d.id}/concurso`, { concurso: { nome: 'Seleção Inventada', ate: '2099-01-01', edital: 'javascript:alert(1)' } });
  check('edital que não é https: recusado', x3.s === 400, String(x3.s));
  const x4 = await api(AUT.pg, 'POST', `/api/posts/${v3.d.id}/concurso`, { concurso: { nome: 'Seleção Inventada 2027', ate: '2099-01-01' } });
  check('autor move a própria vaga (edital e órgão opcionais)', x4.s === 200 && sql(`SELECT cat FROM posts WHERE id = '${v3.d.id}'`).includes('"concursos"'), String(x4.s));
  const x5 = await api(AUT.pg, 'POST', `/api/posts/${v3.d.id}/concurso`, { concurso: { nome: 'De novo', ate: '2099-01-01' } });
  check('só vaga pode ser movida', x5.s === 400, String(x5.s));

  if (CAP) fs.mkdirSync(DIR, { recursive: true });
  const TELAS = [[390, 844, 'claro', AUT], [360, 780, 'escuro', AUT], [390, 844, 'escuro', AUT], [360, 780, 'claro', FUN]];
  for (let t = 0; t < TELAS.length; t++) {
    const [W, H, tema, X] = TELAS[t]; const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } });
    await c.addCookies(await X.c.cookies());
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const tap = async (sel) => { const e = await pg.$(sel); if (!e) throw new Error('não achei ' + sel); await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); await sleep(250); const b = await e.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    const foto = async (nome) => { if (CAP) await pg.screenshot({ path: path.join(DIR, `${nome}-${W}-${tema}.png`) }); };
    const menuDe = async (k) => { await pg.evaluate((k) => { const a = [...document.querySelectorAll('main.feed article.post')].find((p) => p.textContent.includes(k)); a.querySelector('[data-action="menu-post"]').setAttribute('data-teste', '1'); }, k); await tap('[data-teste="1"]'); await sleep(800); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1200);
    try {
      await tap('.top [data-action="open-search"]'); await sleep(700); await tap('#srtopo [data-to="vagas"]'); await sleep(1300);
      if (t === 0 || t === 2) {
        await tap('.cctabs [data-c="concursos"]'); await sleep(1500);
        const l = await pg.evaluate(() => [...document.querySelectorAll('main.feed article.post')].filter((p) => p.querySelector('.cctag')).map((p) => ({ enc: p.classList.contains('ccenc'), tag: !!p.querySelector('.ccencl'), op: getComputedStyle(p.querySelector('.ccbox')).opacity, t: p.querySelector('.ccrow').textContent })));
        const ult = l[l.length - 1] || {};
        check(`${tag}: encerrado vai para o fim da lista`, l.length >= 2 && ult.enc && l.filter((x) => x.enc).length === 1, JSON.stringify(l.map((x) => x.enc)));
        check(`${tag}: encerrado com etiqueta ENCERRADO, mais apagado`, ult.tag && +ult.op < 1 && /Inscrições encerradas em 10\/12/.test(ult.t), JSON.stringify(ult));
        if (t === 0) { await pg.evaluate(() => { const a = document.querySelector('main.feed article.post.ccenc'); window.scrollTo(0, a.getBoundingClientRect().top + scrollY - 260); }); await sleep(300); await foto('1-encerrado'); }
        if (t === 2) { /* sugestão no tipo Vaga */
          await tap('.nav .navplus'); await sleep(900);
          await tap('#gsheet .chips [data-v="vagas"]'); await sleep(300);
          const sug0 = await pg.evaluate(() => document.getElementById('ccSug').hidden);
          await pg.fill('#gsheet textarea[name="text"]', 'Saiu o edital! Banca definida, inscrições até 15/01.'); await sleep(300);
          const sug1 = await pg.evaluate(() => { const s = document.getElementById('ccSug'); return !s.hidden && /Parece um concurso\. Publicar em Concursos\?/.test(s.textContent) && [...s.querySelectorAll('button')].every((b) => b.getBoundingClientRect().height >= 44); });
          check(`${tag}: sugestão aparece ao escrever edital/banca (e não antes)`, sug0 && sug1);
          await foto('4-sugestao');
          await tap('#ccSug [data-action="cc-sug-sim"]'); await sleep(400);
          const tr = await pg.evaluate(() => ({ cat: document.getElementById('catSel').value, ex: !document.getElementById('concExtra').hidden, sug: document.getElementById('ccSug').hidden, txt: document.querySelector('#gsheet textarea[name="text"]').value }));
          check(`${tag}: "Sim, Concursos" troca o tipo e mantém o texto`, tr.cat === 'concursos' && tr.ex && tr.sug && /Banca definida/.test(tr.txt), JSON.stringify(tr));
          await tap('#gsheet .chips [data-v="vagas"]'); await sleep(300);
          const volta = await pg.evaluate(() => !document.getElementById('ccSug').hidden);
          await tap('#ccSug [data-action="cc-sug-nao"]'); await sleep(300);
          const nao = await pg.evaluate(() => ({ h: document.getElementById('ccSug').hidden, cat: document.getElementById('catSel').value }));
          check(`${tag}: "Manter em Vagas" esconde e não bloqueia`, volta && nao.h && nao.cat === 'vagas', JSON.stringify(nao));
        }
      }
      if (t === 1) { /* autor: vaga sem nome nem prazo -> quadro rápido */
        await menuDe(`escala noturna ${stamp}`);
        const mi = await pg.evaluate(() => { const b = document.querySelector('#msheet [data-action="cc-mover"]'); return b ? { t: b.textContent, h: b.getBoundingClientRect().height } : null; });
        check(`${tag}: autor vê "Mover para Concursos" no ⋮`, !!(mi && /Mover para Concursos/.test(mi.t) && mi.h >= 44), JSON.stringify(mi));
        await foto('2-menu');
        await tap('#msheet [data-action="cc-mover"]'); await sleep(800);
        const q = await pg.evaluate(() => { const f = document.getElementById('ccMovF'); return f ? { org: f.querySelector('[name="cc_orgao"]').value, cnt: [...f.querySelectorAll('.cc-cnt')].map((o) => o.textContent), grab: !!document.getElementById('grab') } : null; });
        check(`${tag}: faltando nome e prazo, abre o quadro com contadores e órgão preenchido`, !!(q && q.org === 'Consórcio Vale Azul' && q.cnt.length === 4 && q.cnt[1] === '19/80' && q.grab), JSON.stringify(q));
        await pg.fill('#ccMovF [name="cc_nome"]', 'Seleção do Vale Azul 2027');
        const cnt = await pg.evaluate(() => document.querySelector('#ccMovF .cc-cnt[data-cc="nome"]').textContent);
        check(`${tag}: contador do quadro acompanha`, cnt === '25/80', cnt);
        await foto('3-quadro');
        await tap('#ccMovF [data-action="cc-mover-ok"]'); await sleep(500);
        const e1 = await pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '));
        check(`${tag}: sem prazo avisa e não move`, /inscrições/.test(e1), e1);
        await pg.fill('#ccMovF [name="cc_ate"]', '28/02/2099');
        await tap('#ccMovF [data-action="cc-mover-ok"]'); await sleep(1500);
        const db = sql(`SELECT cat, text, concurso FROM posts WHERE id = '${v1.d.id}'`);
        const ncm = sql(`SELECT COUNT(*) AS n FROM comments WHERE post_id = '${v1.d.id}'`);
        check(`${tag}: virou concurso sem apagar texto nem comentário`, db.includes('"concursos"') && db.includes('escala noturna') && db.includes('2099-02-28') && ncm.includes('"n": 1'), db.slice(0, 300));
        const sai = await pg.evaluate((k) => ![...document.querySelectorAll('main.feed article.post')].some((p) => p.textContent.includes(k)) && !document.getElementById('gsheet'), `escala noturna ${stamp}`);
        check(`${tag}: some da aba Vagas e o quadro fecha`, sai);
      }
      if (t === 3) { /* fundador: vaga de outra pessoa com nome e prazo no texto -> move direto */
        await menuDe(`Concurso Saúde do Vale Azul`);
        const mi = await pg.evaluate(() => !!document.querySelector('#msheet [data-action="cc-mover"]'));
        check(`${tag}: fundador vê "Mover para Concursos" na vaga de outra pessoa`, mi);
        await tap('#msheet [data-action="cc-mover"]'); await sleep(1500);
        const db = sql(`SELECT cat, concurso FROM posts WHERE id = '${v2.d.id}'`);
        check(`${tag}: com nome e prazo no texto, move direto (com o link do edital)`, db.includes('"concursos"') && db.includes('Concurso Saúde do Vale Azul') && /20\d\d-01-20/.test(db) && db.includes('https://editais.exemplo.gov.br/vale-azul.pdf'), db.slice(0, 300));
        await pg.goBack(); await sleep(300);
      }
    } catch (e) { check(`${tag}: tela`, false, e.message); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  /* quem não é autor nem fundador não vê a opção */
  {
    const c = await br.newContext({ ...devices['iPhone 13'] }); await c.addCookies(await OUT.c.cookies());
    await c.addInitScript(() => { try { localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} });
    const pg = await c.newPage(); await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1200);
    const r = await pg.evaluate(async (k) => { const a = [...document.querySelectorAll('main.feed article.post')].find((p) => p.textContent.includes(k)); if (!a) return 'sem post'; a.querySelector('[data-action="menu-post"]').click(); await new Promise((r) => setTimeout(r, 700)); return document.querySelector('#msheet [data-action="cc-mover"]') ? 'viu' : 'não viu'; }, `Plantão de fim de semana ${stamp}`);
    const r2 = await pg.evaluate(async () => document.querySelector('#msheet') ? 'ok' : 'sem menu');
    check('outro colega não vê "Mover para Concursos"', r === 'não viu', r + ' ' + r2);
    await c.close();
  }
  for (const X of [AUT, OUT, FUN]) await X.c.close();
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
