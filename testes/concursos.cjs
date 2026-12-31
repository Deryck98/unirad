/* Concursos, parte A (pedido de 21/12/2026).
   1) Tipo "Concurso" no botão +: nome, órgão, vagas (opcional), inscrições até, link do edital; contador em cada campo novo.
   2) Só links https (http:, javascript:, data: recusados); estudante não publica concurso; anônimo igual ao da vaga.
   3) Atalho Vagas abre as abas "💼 Vagas | 🏛️ Concursos": Vagas não mostra concurso; Concursos só mostra concurso.
   4) Cartão: etiqueta "🏛️ CONCURSO" com o nome, órgão, vagas, "Inscrições até dd/mm", "Ver edital ↗".
   5) "Ver edital" abre "Você está saindo do UniRad" com o endereço (rel="noopener noreferrer"); voltar fecha.
   6) O alerta de vaga não dispara para concurso; posts antigos continuam como estão.
   Telas em 390 e 360 px, claro e escuro, com toque simulado. Contas, órgãos e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/concursos.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'concursos-a'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CC = { nome: 'Concurso Saúde de Vila Serena 2027', orgao: 'Secretaria de Saúde de Vila Serena', vagas: 12, ate: '2027-01-15', edital: 'https://editais.exemplo.gov.br/vila-serena-2027.pdf' };

(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const REG = 2 + (stamp % 20);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, extra = {}) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const corpo = extra.kind === 'estudante'
      ? { kind: 'estudante', name: nome, email: `cc${n++}x${stamp}@exemplo.com`, password: 'senha12345', mat: `MT${stamp}${n}`, school: 'Escola Técnica Inventada', course: 'Técnico em Radiologia', region: REG, decl: true, fill: 5000, anon: false }
      : { name: nome, email: `cc${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false };
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, ...corpo, email: `cc${n++}x${stamp}@exemplo.com` })).s === 201) break;
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me };
  };
  const pub = async (X, b) => { try { sql('DELETE FROM pw_log'); } catch {} return api(X.pg, 'POST', '/api/posts', { scope: 'regiao', ...b }); };

  const AUT = await conta('Autora Concursos Lumen');
  const VAG = await conta('Vigia Vagas Iracema'); await api(VAG.pg, 'PATCH', '/api/me', { jobAlert: true });
  const EST = await conta('Estudante Rosa Pinhal', { kind: 'estudante' });

  /* regras do servidor */
  const r1 = await pub(AUT, { text: 'Edital publicado! Bora estudar, pessoal.', cat: 'concursos', anon: false, concurso: CC });
  check('técnico publica concurso', r1.s === 201, String(r1.s) + ' ' + JSON.stringify(r1.d));
  for (const [nm, ed] of [['http:', 'http://editais.exemplo.gov.br/x.pdf'], ['javascript:', 'javascript:alert(1)'], ['data:', 'data:text/html,oi']]) {
    const r = await pub(AUT, { text: 'Concurso com link ruim', cat: 'concursos', anon: false, concurso: { ...CC, edital: ed } });
    check(`link ${nm} recusado`, r.s === 400, String(r.s));
  }
  check('sem nome: recusado', (await pub(AUT, { text: 'Concurso sem nome', cat: 'concursos', concurso: { ...CC, nome: '' } })).s === 400);
  check('prazo inválido: recusado', (await pub(AUT, { text: 'Concurso sem prazo', cat: 'concursos', concurso: { ...CC, ate: '31/02/2027' } })).s === 400);
  const re = await pub(EST, { text: 'Concurso visto por estudante', cat: 'concursos', anon: false, concurso: CC });
  check('estudante não publica concurso', re.s === 403, String(re.s));
  const ra = await pub(AUT, { text: 'Concurso postado sem nome do autor', cat: 'concursos', concurso: { ...CC, nome: 'Seleção Anônima do Vale Azul', orgao: 'Consórcio Intermunicipal do Vale Azul', vagas: '' } });
  const rv = await pub(AUT, { text: 'Vaga de técnico em radiologia · plantão noturno', cat: 'vagas', anon: false });
  await sleep(1500);

  const lista = async (X, cat) => (await api(X.pg, 'GET', `/api/posts?scope=${REG}&cat=${cat}`)).d.posts || [];
  const lc = await lista(VAG, 'concursos'), lv = await lista(VAG, 'vagas');
  const meu = lc.find((p) => r1.d && p.id === r1.d.id);
  check('Concursos: só concurso', lc.length >= 2 && lc.every((p) => p.cat === 'concursos'), lc.map((p) => p.cat).join(','));
  check('Vagas: nenhum concurso', lv.length >= 1 && lv.every((p) => p.cat === 'vagas'), lv.map((p) => p.cat).join(','));
  check('campos do concurso chegam no post', !!(meu && meu.concurso && meu.concurso.nome === CC.nome && meu.concurso.orgao === CC.orgao && meu.concurso.vagas === 12 && meu.concurso.ate === CC.ate && meu.concurso.edital === CC.edital), JSON.stringify(meu && meu.concurso));
  const an = lc.find((p) => ra.d && p.id === ra.d.id);
  check('anônimo igual ao da vaga (sem autor)', !!(an && !an.authorId && /anônimo/i.test(an.author) && an.concurso && an.concurso.vagas === null), JSON.stringify(an && { a: an.author, id: an.authorId }));
  const sino = ((await api(VAG.pg, 'GET', '/api/notifications')).d.items || []).filter((x) => x.type === 'vaga');
  check('alerta de vaga não dispara para concurso (só para a vaga)', sino.length === 1, String(sino.length));
  check('vaga continua vaga (nada migra sozinho)', sql(`SELECT cat FROM posts WHERE id = '${rv.d && rv.d.id}'`).includes('"vagas"'));
  const plano = sql("EXPLAIN QUERY PLAN SELECT id FROM posts WHERE cat = 'concursos' AND region = 5 ORDER BY created_at DESC LIMIT 20");
  check('a lista por tipo pode usar o índice idx_posts_cat', plano.includes('idx_posts_cat'));

  /* telas, com toque simulado */
  if (CAP) fs.mkdirSync(DIR, { recursive: true });
  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (let t = 0; t < TELAS.length; t++) {
    const [W, H, tema] = TELAS[t]; const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } });
    await c.addCookies(await (t === 3 ? EST : AUT).c.cookies());
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const tap = async (sel) => { const e = await pg.$(sel); if (!e) throw new Error('não achei ' + sel); await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); await sleep(250); const b = await e.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    const foto = async (nome) => { if (CAP) await pg.screenshot({ path: path.join(DIR, `${nome}-${W}-${tema}.png`) }); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1200);
    try {
      if (t === 3) { /* estudante: o tipo Concurso aparece bloqueado */
        await tap('.nav .navplus'); await sleep(900);
        const bl = await pg.evaluate(() => { const b = [...document.querySelectorAll('#gsheet .chips .chip2')].find((x) => /Concurso/.test(x.textContent)); return !!(b && b.disabled); });
        check(`${tag}: estudante vê "Concurso" bloqueado`, bl);
        continue;
      }
      await tap('.top [data-action="open-search"]'); await sleep(700); await tap('#srtopo [data-to="vagas"]'); await sleep(1500);
      const abas = await pg.evaluate(() => [...document.querySelectorAll('.cctabs .cctab')].map((b) => [b.textContent.trim(), b.getAttribute('aria-selected'), b.getBoundingClientRect().height]));
      check(`${tag}: atalho Vagas abre as abas Vagas | Concursos`, abas.length === 2 && /Vagas/.test(abas[0][0]) && /Concursos/.test(abas[1][0]) && abas[0][1] === 'true' && abas.every((a) => a[2] >= 44), JSON.stringify(abas));
      const vgTag = await pg.evaluate(() => document.querySelectorAll('main.feed article.post .cctag').length);
      check(`${tag}: aba Vagas sem concurso`, vgTag === 0, String(vgTag));
      await tap('.cctabs [data-c="concursos"]'); await sleep(1500);
      const cs = await pg.evaluate(() => { const ps = [...document.querySelectorAll('main.feed article.post')]; return { n: ps.length, tags: ps.filter((p) => p.querySelector('.cctag')).length, txt: ps.map((p) => p.querySelector('.cctag') && p.querySelector('.cctag').textContent).join('|'), box: (ps[0] && ps[0].querySelector('.ccbox') || {}).textContent || '' }; });
      check(`${tag}: aba Concursos só com concurso e etiqueta`, cs.n >= 2 && cs.tags === cs.n && /🏛️ CONCURSO · /.test(cs.txt), JSON.stringify(cs));
      check(`${tag}: cartão com órgão, vagas, prazo e Ver edital`, /Inscrições até \d\d\/\d\d/.test(cs.box) && /Ver edital ↗/.test(cs.box), cs.box);
      await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      if (t === 0) await foto('1-abas-concursos');
      await tap('main.feed article.post .cced'); await sleep(900);
      const sai = await pg.evaluate(() => { const s = document.getElementById('gsheet'); const a = s && s.querySelector('a[target="_blank"]'); return { t: s ? s.textContent : '', rel: a && a.getAttribute('rel'), href: a && a.getAttribute('href'), grab: !!document.getElementById('grab') }; });
      check(`${tag}: "Você está saindo do UniRad" com o endereço`, /Você está saindo do UniRad/.test(sai.t) && /https:\/\/[a-z.]*exemplo\.gov\.br\//.test(sai.t) && sai.grab, sai.t.slice(0, 90));
      check(`${tag}: link do edital com rel="noopener noreferrer"`, sai.rel === 'noopener noreferrer' && /^https:/.test(sai.href || ''), `${sai.rel} ${sai.href}`);
      if (t === 2) await foto('3-saindo');
      await pg.goBack(); await sleep(700);
      check(`${tag}: voltar fecha o aviso e fica nos Concursos`, await pg.evaluate(() => !document.getElementById('gsheet') && !!document.querySelector('.cctabs .cctab.on[data-c="concursos"]')));
      if (t === 0 || t === 1) {
        await tap('.nav .navplus'); await sleep(900);
        await tap('#gsheet .chips [data-v="concursos"]'); await sleep(400);
        const f = await pg.evaluate(() => { const x = document.getElementById('concExtra'); return { vis: !!x && !x.hidden, ins: x ? x.querySelectorAll('input').length : 0, cnt: x ? [...x.querySelectorAll('.cc-cnt')].map((o) => o.textContent) : [], vaga: document.getElementById('vagaExtra').hidden }; });
        check(`${tag}: Concurso no + com 5 campos e contador em cada um`, f.vis && f.ins === 5 && f.cnt.length === 5 && f.cnt[0] === '0/80' && f.vaga, JSON.stringify(f));
        await pg.fill('#gsheet input[name="cc_nome"]', 'Processo seletivo do Vale Azul');
        const cnt = await pg.evaluate(() => document.querySelector('.cc-cnt[data-cc="nome"]').textContent);
        check(`${tag}: contador acompanha o que se escreve`, cnt === '30/80', cnt);
        if (t === 1) { await pg.evaluate(() => { document.getElementById('gsheet').scrollTop = 0; }); await sleep(200); await foto('2-publicar'); }
        await pg.fill('#gsheet input[name="cc_orgao"]', 'Consórcio Intermunicipal do Vale Azul');
        await pg.fill('#gsheet input[name="cc_ate"]', '30/01/2027');
        await pg.fill('#gsheet input[name="cc_edital"]', 'http://exemplo.gov.br/edital.pdf');
        await pg.fill('#gsheet textarea[name="text"]', `Cadastro reserva para técnico em radiologia ${W}${tema}.`);
        await tap('#postGo'); await sleep(700);
        const e1 = await pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '));
        check(`${tag}: link sem https avisa na tela`, /https:\/\//.test(e1), e1);
        await pg.fill('#gsheet input[name="cc_edital"]', 'https://exemplo.gov.br/edital.pdf');
        await pg.evaluate(() => { const a = document.getElementById('anonChk'); if (a && a.checked) a.click(); });
        try { sql('DELETE FROM pw_log'); } catch {}
        await tap('#postGo'); await sleep(2500);
        const novo = await pg.evaluate((k) => { const a = [...document.querySelectorAll('main.feed article.post')].find((p) => p.textContent.includes(k)); if (a) window.scrollTo(0, a.getBoundingClientRect().top + scrollY - 70); return a ? a.querySelector('.cctag') && a.querySelector('.cctag').textContent : null; }, `${W}${tema}`);
        check(`${tag}: publicado pela tela aparece com a etiqueta CONCURSO`, /🏛️ CONCURSO · Processo seletivo do Vale Azul/.test(novo || ''), String(novo));
        await sleep(400); if (t === 0) await foto('4-post-no-feed');
      }
    } catch (e) { check(`${tag}: tela`, false, e.message); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  for (const X of [AUT, VAG, EST]) await X.c.close();
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
