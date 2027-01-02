/* UniRad: "POR QUE ESTOU VENDO ESTE ANÚNCIO?" (Início e status) e ALCANCE + FREQUÊNCIA no painel (v388). No código antigo falha; no novo passa.
   Só nomes inventados. Uso: node testes/anuncio-porque-alcance.cjs (servidor local; PARTE=servidor|tela; TEMA=claro|escuro; LARGURA=390|360; CAPTURA=pasta) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), P = process.env.PARTE || '', CAP = process.env.CAPTURA || '', LAR = Number(process.env.LARGURA) || 390;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i) || '').slice(0, 400) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DIA = 86400000, st = Date.now(), HOJE = Math.floor((st - 3 * 36e5) / DIA);
const sql = (q) => { for (let i = 0; ; i++) try { return JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results; } catch (e) { if (i > 3) throw e; } };
const TX = ['Alguém indica um bom livro de posicionamento?', 'Chegou aparelho novo no setor.', 'Dica: confira sempre a identificação.', 'Como vocês organizam a escala?', 'Bom plantão a todos!', 'Quem vai ao encontro da categoria?'];
const ddmm = (d) => new Date(d * DIA).toISOString().slice(5, 10).split('-').reverse().join('/');

(async () => {
  const br = await chromium.launch(); let k = 0;
  const conta = async (name, region = 19) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name, email: `pq${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; if (r.status() === 429) sql('DELETE FROM pw_log'); }
    if (r.status() >= 300) throw new Error('conta: ' + r.status()); const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    return { id: u.id, ck, q: async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; } };
  };
  sql('DELETE FROM pw_log; DELETE FROM stories; DELETE FROM story_views; DELETE FROM loja_compras; DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM anuncio_denuncias; DELETE FROM vendedores; DELETE FROM posts; UPDATE users SET is_admin = 0');
  const celeste = await conta('Celeste Moringa'), nadir = await conta('Nadir Cupuaçu'), bento = await conta('Bento Graviola'), iris = await conta('Íris Tamarindo'), caio = await conta('Caio Jambeiro');
  sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, link, estado, created_at, updated_at, cliques) VALUES ('${require('crypto').randomUUID()}', 'tc-${celeste.id}', '${celeste.id}', 'Curso de exemplo', 'Aulas curtas.', 'online', 'https://exemplo.com.br', 'pausado', 1, 1, 0); INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, link, estado, created_at, updated_at, cliques) VALUES ('${require('crypto').randomUUID()}', 'tc-${nadir.id}', '${nadir.id}', 'Curso de exemplo', 'Aulas curtas.', 'online', 'https://exemplo.com.br', 'pausado', 1, 1, 0); INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${celeste.id}', ${st + 20 * DIA}, 1), ('${nadir.id}', ${st + 20 * DIA}, 1); INSERT OR IGNORE INTO loja_produtos (id, nome, descricao, categoria, ativo, ordem, criado_em, atualizado_em) VALUES ('colinha-essencial', 'Colinha de Posicionamento Essencial', 'Posicionamento de bolso.', 'digital', 1, 1, ${st}, ${st}); UPDATE loja_produtos SET ativo = 1 WHERE id = 'colinha-essencial'`);
  const post = async (q, text) => (await q.q('POST', '/api/posts', { text, cat: 'geral', scope: 'brasil', anon: false })).d.id;
  const pA = await post(celeste, 'Turma de janeiro aberta: tomografia do zero, com aulas curtas.'), pB = await post(nadir, 'Plantão de dúvidas toda quarta, às 20h.'), pC = await post(celeste, 'Aula aberta sobre mamografia.');
  for (let i = 0; i < 12; i++) await post([bento, iris][i % 2], TX[i % TX.length]); sql(`DELETE FROM pw_log; UPDATE posts SET created_at = created_at - 9000000 WHERE id IN ('${pA}', '${pB}', '${pC}')`);
  /* a: novo, da região, Início e status; b: no ar há 20 dias, Brasil; c: só viram há 8 dias; l: produto da Loja, da conta oficial */
  const a = crypto.randomUUID(), b = crypto.randomUUID(), c = crypto.randomUUID(), l = crypto.randomUUID(), U = 'https://exemplo.com.br/turma';
  const novo = (id, dono, tipo, alvo, onde, criado) => `INSERT INTO anuncios (id, user_id, tipo, alvo, botao, destino, onde, estado, criado_em, decidido_em) VALUES ('${id}', '${dono}', '${tipo}', '${alvo}', '${tipo === 'loja' ? 'Ver na Loja' : 'Saiba mais'}', ${tipo === 'loja' ? 'NULL' : `'${U}'`}, '${onde}', 'ar', ${criado}, ${criado})`;
  sql([novo(a, celeste.id, 'post', pA, ',19,', st - 2 * DIA), novo(b, nadir.id, 'post', pB, 'BR', st - 20 * DIA), novo(c, celeste.id, 'post', pC, 'BR', st - 20 * DIA), novo(l, 'unirad', 'loja', 'colinha-essencial', 'BR', st)].join('; '));
  const meus = async (q) => (await q.q('GET', '/api/anuncios/meus')).d.anuncios || [], viu = (q, id, lug) => q.q('POST', '/api/anuncios/vistos', { ids: [id], ...(lug ? { l: lug } : {}) });
  const marcas = (id) => { const r = sql(`SELECT ocultos FROM anuncio_pessoas WHERE user_id = '${id}'`)[0]; return r ? JSON.parse(r.ocultos).filter((x) => x.startsWith('a:')) : []; };

  if (P !== 'tela') {
    console.log('\n== alcance e frequência ==');
    await viu(bento, a); sql(`UPDATE anuncio_pessoas SET dia = dia - 1, ocultos = replace(ocultos, ':${HOJE}', ':${HOJE - 1}'); UPDATE anuncio_dias SET dia = dia - 1`); /* ontem */
    const antes = sql("SELECT (SELECT COUNT(*) FROM anuncio_pessoas) AS p, (SELECT COUNT(*) FROM anuncio_dias) AS d")[0];
    await viu(bento, a, 's'); const depois = sql("SELECT (SELECT COUNT(*) FROM anuncio_pessoas) AS p, (SELECT COUNT(*) FROM anuncio_dias) AS d")[0];
    check('uma aparição: a linha da pessoa (a mesma) e a soma do dia, 2 gravações como antes', antes.p === 1 && depois.p === 1 && antes.d === 1 && depois.d === 2, [antes, depois]);
    check('a marca passa de um dia para o outro: último dia, primeiro dia e vezes', marcas(bento.id).join() === `a:${a.slice(0, 8)}:${HOJE}:${HOJE - 1}:2`, marcas(bento.id));
    await viu(bento, a, 's'); check('repetir no mesmo dia e no mesmo lugar não conta (frequência igual)', marcas(bento.id).join().endsWith(':2'), marcas(bento.id));
    await viu(iris, a); await viu(celeste, a); await viu(celeste, a, 's'); check('o que o dono vê não deixa marca', !marcas(celeste.id).length, marcas(celeste.id));
    await viu(bento, b); await viu(iris, b); sql(`INSERT INTO anuncio_dias (anuncio_id, dia, vistas, toques) VALUES ('${b}', ${HOJE - 3}, 98, 4)`); /* b já aparecia antes de a conta começar */
    sql(`INSERT INTO anuncio_pessoas (user_id, dia, vistos, ocultos) VALUES ('${caio.id}', ${HOJE - 8}, '[]', '["a:${c.slice(0, 8)}:${HOJE - 8}:${HOJE - 9}:2","a:00000000:${HOJE - 31}:${HOJE - 40}:5"]')`);
    const mb = (await meus(nadir))[0] || {}, l1 = await meus(celeste), ma = l1.find((x) => x.id === a) || {}, mc = l1.find((x) => x.id === c) || {};
    check('3 aparições para 2 pessoas: alcance 2, frequência 1,5, sem aviso', ma.vistas === 3 && ma.alc === 2 && ma.freq === 1.5 && !ma.desde, ma);
    check('anúncio mais antigo que a conta: alcance 2, frequência só do que foi contado e "desde" hoje', mb.vistas === 100 && mb.alc === 2 && mb.freq === 1 && mb.desde === ddmm(HOJE), mb);
    check('quem viu há 8 dias fica fora dos últimos 7', mc.vistas === 0 && mc.alc === 0, mc);
    check('o painel não recebe ninguém, só números', ![bento.id, iris.id, caio.id].some((x) => JSON.stringify(l1).includes(x)));
    check('cada um vê só os próprios anúncios', l1.length === 2 && !l1.some((x) => x.id === b), l1.length);
    await caio.q('POST', `/api/anuncios/${l}/ocultar`, { v: true }); await viu(caio, a); const mk = marcas(caio.id);
    check('o que passou de 30 dias sai; o resto e o "ocultar" ficam', mk.length === 2 && !mk.some((x) => x.startsWith('a:00000000')) && sql(`SELECT ocultos FROM anuncio_pessoas WHERE user_id = '${caio.id}'`)[0].ocultos.includes(l), mk);
    const f = (await caio.q('GET', '/api/anuncios')).d.anuncios || []; check('a marca não esconde anúncio de ninguém', f.some((x) => x.id === b) && !f.some((x) => x.id === l), f.map((x) => x.id));
  }

  if (P !== 'servidor') {
    if (CAP) fs.mkdirSync(CAP, { recursive: true });
    for (const tema of process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro']) {
      console.log(`\n== tela, ${tema}, ${LAR} px ==`); const T = tema + ': ';
      const abre = async (q) => {
        const cx = await br.newContext({ ...devices['iPhone 13'], ...(LAR !== 390 ? { viewport: { width: LAR, height: 664 } } : {}), defaultBrowserType: undefined, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: CAP ? 2 : 1 }); await cx.addCookies([q.ck]);
        await cx.addInitScript((t) => { for (const [x, v] of Object.entries({ 'unirad-tema': t, 'unirad-theme': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027' })) try { localStorage.setItem(x, v); } catch {} const g = Storage.prototype.getItem; Storage.prototype.getItem = function (x) { return String(x).startsWith('unirad-exame-visto') ? '1' : g.call(this, x); }; }, tema);
        /* o app de verdade, com uma janela para o teste olhar por dentro (só no navegador do teste) */
        await cx.route((u) => u.pathname === '/app.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8') + '\nwindow.__t = { ui, curStory, storyList, render, openModal, ptCarrega };' }));
        const p = await cx.newPage(); p.setDefaultTimeout(9000); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.on('console', (m) => { if (/Content Security/.test(m.text()) && !/cloudflare/.test(m.text())) p.erros.push(m.text()); });
        await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('article.post') && !document.querySelector('.splash')); await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, tema); await sleep(900);
        p.foto = async (n) => { if (CAP) { await sleep(450); await p.screenshot({ path: path.join(CAP, `${n}-${LAR}-${tema}.jpg`), type: 'jpeg', quality: 84, animations: 'disabled' }); } };
        p.larga = () => p.evaluate(() => { const s = document.querySelector('#gsheet,#msheet'); return s && s.scrollWidth > s.clientWidth + 1; }); return p;
      };
      const itens = (p) => p.evaluate(() => [...document.querySelectorAll('#msheet .mi:not(.cancel)')].map((x) => x.textContent.trim()).join('|'));
      const TRES = 'Sobre esta conta|Por que estou vendo este anúncio?|Salvar|Tenho interesse|Não tenho interesseEsconde todos os anúncios desta conta|Denunciar anúncio';
      sql('DELETE FROM anuncio_pessoas; DELETE FROM anuncio_denuncias; DELETE FROM pw_log');

      /* deixa no ar só o que interessa; a troca pelo app limpa a memória de anúncios do servidor (3 minutos) */
      const noAr = async (ids) => { sql(`UPDATE anuncios SET estado = CASE WHEN id IN (${ids.map((x) => `'${x}'`).join()}) THEN 'ar' ELSE 'pausado' END`); for (const v of ids.includes(a) ? [true, false] : [false, true]) await celeste.q('POST', `/api/anuncios/${a}/pausa`, { pausar: v }); };
      await noAr([a]); let p = await abre(bento);
      const card = `article[data-ad="${a}"]`; await p.waitForSelector(card, { state: 'attached' }); await p.evaluate((s) => window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 200), card); await sleep(300);
      await p.click(card + ' [data-action=menu-post]'); await p.waitForSelector('#msheet [data-action=pt-porque]'); check(T + 'Início, ⋮: as 6 opções', (await itens(p)) === TRES, await itens(p)); await p.foto('01-inicio-menu');
      await p.click('#msheet [data-action=pt-porque]'); const abriu = await p.waitForSelector('.ptpq', { timeout: 4000 }).then(() => 1, () => 0); check(T + 'Início: abre a explicação', !!abriu);
      if (abriu) {
        const t = await p.textContent('#gsheet'); check(T + 'explica a região, sem falar de tipo de conta', /Você é da 19ª Região/.test(t) && /Usamos só a região do seu cadastro/.test(t) && !/No seu cadastro, você é/.test(t), t); check(T + 'com Não tenho interesse e Denunciar, sem passar da largura', /Não tenho interesse/.test(t) && /Denunciar/.test(t) && !(await p.larga())); await p.foto('02-inicio-por-que');
        /* público por tipo de conta: a tela já sabe mostrar; quem manda o dado é a próxima etapa */
        await p.evaluate(() => { __t.ui.ptW.ad.pub = ['Técnico em Radiologia', 'Tecnólogo em Radiologia']; __t.render(); }); const t2 = await p.textContent('#gsheet'); check(T + 'quando o anúncio tiver tipo de conta, explica', /É para técnicos e tecnólogos/.test(t2) && /você é técnico/.test(t2) && /a região e o tipo de conta/.test(t2), t2); await p.evaluate(() => { delete __t.ui.ptW.ad.pub; __t.render(); });
        await p.click('#gsheet [data-action=pt-den]'); await p.waitForSelector('[data-why=golpe]'); check(T + 'Início: Denunciar pergunta o motivo', true); await p.click('.lnk[data-why=""]'); await sleep(500);
        await p.click(card + ' [data-action=menu-post]'); await p.click('#msheet [data-action=pt-porque]'); await p.waitForSelector('.ptpq'); await p.click('#gsheet [data-action=pt-oculta]'); await p.waitForSelector('.ptocu'); check(T + 'Início: Ocultar some com o anúncio na hora', !(await p.$(card + ' .ptcta'))); await p.click('[data-action=pt-volta]'); await sleep(600);
      }
      check(T + 'Início sem erro', !p.erros.length, p.erros); await p.context().close();

      sql('DELETE FROM anuncio_pessoas'); await noAr([l]); p = await abre(iris); await p.evaluate(() => window.scrollTo(0, 0));
      const oficial = `[data-action=st-open][data-id="unirad"], .svgr [data-action=st-open]`; const abreSt = async () => { await p.click(oficial); await p.waitForSelector('#stv .svbot'); await sleep(300); };
      await abreSt(); const qual = await p.evaluate(() => __t.curStory().s.tipo); await p.click('#stv .stmais'); const mn = await p.waitForSelector('#msheet [data-action=pt-porque]', { timeout: 4000 }).then(() => 1, () => 0); check(T + 'status, ⋮: o mesmo menu do Início', !!mn && (await itens(p)) === TRES, mn && (await itens(p)));
      if (mn) {
        await p.foto('03-status-menu'); const id0 = await p.evaluate(() => __t.curStory().s.id); await p.click('#msheet [data-action=pt-porque]'); await p.waitForSelector('.ptpq'); const t = await p.textContent('#gsheet'); check(T + 'status: explica o motivo deste anúncio', (qual === 'loja' ? /todo o Brasil/.test(t) && /ainda não tem este produto/.test(t) : /19ª Região|todo o Brasil/.test(t)) && !(await p.larga()), [qual, t]); await p.foto('04-status-por-que');
        await sleep(6500); check(T + 'o status espera parado enquanto a pessoa lê', (await p.evaluate(() => __t.curStory().s.id)) === id0);
        await p.goBack(); await sleep(500); check(T + 'voltar: um passo, de volta ao mesmo status', !!(await p.$('#stv .svbot')) && !(await p.$('.ptpq')) && (await p.evaluate(() => __t.curStory().s.id)) === id0);
        await p.click('#stv .stmais'); await p.click('#msheet [data-action=pt-den]'); await p.waitForSelector('[data-action=st-den-mot]'); await p.goBack(); await sleep(400); check(T + 'status: Denunciar abre os motivos e o voltar volta ao status', !!(await p.$('#stv .svbot')));
        await p.click('#stv .stmais'); await p.click('#msheet [data-action=pt-porque]'); await p.click('#gsheet [data-action=pt-oculta]'); await sleep(1500); check(T + 'status: Ocultar tira o anúncio e guarda', !(await p.evaluate((x) => __t.storyList().some((g) => g.stories.some((s) => s.id === x)), id0)) && !(((await iris.q('GET', '/api/stories')).d.groups || []).some((g) => g.stories.some((s) => s.id === id0))));
      }
      check(T + 'status sem erro', !p.erros.length, p.erros); await p.context().close();

      /* status feito no editor, com botão (sem passar pelo Painel do anunciante): o mesmo menu, sem "Ocultar este anúncio" */
      await noAr([a]); await celeste.q('POST', `/api/anuncios/${a}/pausa`, { pausar: true }); const ed = crypto.randomUUID();
      sql(`DELETE FROM stories; INSERT INTO stories (id, user_id, text, bg, region, created_at, stickers, anuncio_onde) VALUES ('${ed}', '${nadir.id}', 'Plantão de dúvidas hoje.', 2, 19, ${Date.now() - 60000}, '{"items":[{"k":"venda","x":50,"y":80,"t":0,"d":"link","u":"${U}"}]}', ',19,')`);
      p = await abre(bento); await p.evaluate(() => window.scrollTo(0, 0)); await p.click('.sitem:has-text("Nadir") [data-action=st-open], [data-action=st-open][aria-label*="Nadir"]'); await p.waitForSelector('#stv .svbot'); await p.click('#stv .stmais');
      const me = await p.waitForSelector('#msheet [data-action=pt-porque]', { timeout: 4000 }).then(() => 1, () => 0); check(T + 'status do editor com botão, ⋮: o motivo e Denunciar', !!me && (await itens(p)) === 'Por que estou vendo este anúncio?|Denunciar', me && (await itens(p)));
      if (me) { await p.click('#msheet [data-action=pt-porque]'); await p.waitForSelector('.ptpq'); const t = await p.textContent('#gsheet'); check(T + 'status do editor: explica a região e as 24 horas', /19ª Região/.test(t) && /24 horas/.test(t) && !/Ocultar/.test(t), t); await p.click('#gsheet [data-action=pt-den]'); await p.click('[data-action=st-den-mot]'); await sleep(900); check(T + 'status do editor: a denúncia chega', /Denúncia enviada/.test(await p.textContent('#toast')), await p.textContent('#toast')); }
      check(T + 'status do editor sem erro', !p.erros.length, p.erros); await p.context().close(); sql('DELETE FROM stories');

      /* painel com números de exemplo: 52 pessoas no anúncio novo; o antigo com a conta começada há 2 dias; o outro ainda sem conta */
      const alc = (id, n, de, v) => Array.from({ length: n }, (_, i) => `('x-${id.slice(0, 4)}-${i}', ${HOJE - 1}, '[]', '["a:${id.slice(0, 8)}:${HOJE - 1}:${HOJE - de}:${i < v ? 2 : 1}"]')`).join(',');
      sql(`DELETE FROM anuncio_pessoas; DELETE FROM anuncio_dias; UPDATE anuncios SET user_id = '${celeste.id}' WHERE id = '${b}'; INSERT INTO anuncio_dias (anuncio_id, dia, vistas, toques) VALUES ('${a}', ${HOJE - 1}, 48, 4), ('${a}:s', ${HOJE - 1}, 25, 2), ('${b}', ${HOJE - 4}, 300, 12), ('${b}', ${HOJE - 1}, 24, 3), ('${c}', ${HOJE - 5}, 40, 1); INSERT INTO anuncio_pessoas (user_id, dia, vistos, ocultos) VALUES ${alc(a, 52, 2, 21)}, ${alc(b, 20, 2, 4)}`);
      await noAr([a, b, c]); await sleep(61000); /* a soma fica 1 minuto na memória do servidor */
      p = await abre(celeste); await p.evaluate(() => { __t.openModal('ptpainel'); __t.ptCarrega(); }); await p.waitForSelector(`.ptbl[data-id="${a}"]`); await sleep(500);
      const num = (id) => p.evaluate((x) => [...document.querySelectorAll(`.ptbl[data-id="${x}"] .ptk b`)].map((e) => e.textContent).join('|'), id), bl = (id) => p.textContent(`.ptbl[data-id="${id}"]`);
      check(T + 'painel: alcance, aparições, frequência e toques a cada 100', (await num(a)) === '52|73|1,4|8,2', await num(a)); check(T + 'painel: o total de toques em destaque', /6 toques/.test(await bl(a)), await bl(a)); check(T + 'painel: sem aviso quando a conta é completa', !/desde \d/.test(await bl(a)));
      check(T + 'painel: nos primeiros dias, "desde" com a data', (await num(b)) === '20|324|1,2|4,6' && new RegExp('contam desde ' + ddmm(HOJE - 2)).test(await bl(b)), [await num(b), await bl(b)]);
      check(T + 'painel: aparecia antes e ninguém contado ainda: traço e explicação', /^–\|40\|–/.test(await num(c)) && /podem demorar até 15 minutos/.test(await bl(c)), [await num(c), await bl(c)]);
      check(T + 'painel: nada passa da largura', !(await p.larga()));
      await p.evaluate((x) => { const g = document.getElementById('gsheet'); g.scrollTop = 0; }, a); await p.foto('05-painel'); await p.evaluate((x) => document.querySelector(`.ptbl[data-id="${x}"] .ptk`).scrollIntoView({ block: 'center' }), b); await p.foto('06-painel-desde');
      sql(`UPDATE anuncios SET user_id = '${nadir.id}' WHERE id = '${b}'`); check(T + 'painel sem erro', !p.erros.length, p.erros); await p.context().close();
    }
  }
  await br.close(); console.log(`\n${ok} certos, ${fail} com falha`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('PAROU', e); process.exit(1); });
