/* PATROCINADO: SÓ CONTA QUEM VIU DE VERDADE, e Início e status contam separados (v390). No código antigo falha; no novo passa. Só nomes inventados.
   Início: metade do cartão por 1 s. Status: 2,5 s na tela. Só viu: 1 vez em cada lugar por dia. Interagiu: até 3 somando os dois. 5 por dia no total.
   Uso: node testes/anuncio-viu-de-verdade.cjs (servidor local; PARTE=servidor|tela; TEMA=claro|escuro; LARGURA=390|360; CAPTURA=pasta) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), P = process.env.PARTE || '', CAP = process.env.CAPTURA || '', LAR = Number(process.env.LARGURA) || 390;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i) || '').slice(0, 400) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DIA = 86400000, st = Date.now(), HOJE = Math.floor((st - 3 * 36e5) / DIA);
const sql = (q) => { for (let i = 0; ; i++) try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).at(-1).results; } catch (e) { if (i > 4) throw e; execSync('sleep 1'); } };
const U = 'https://exemplo.com.br/turma', TUDO = ['inicio', 'status'];

(async () => {
  const br = await chromium.launch(); let k = 0;
  const conta = async (nome, region = 19) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `vv${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; if (r.status() === 429) sql('DELETE FROM pw_log'); }
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data, ofc) => { const x = await c.request.fetch(B + url, { method: m, data, headers: ofc ? { 'x-atuar': 'unirad' } : {} }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };
    return { id: u.id, c, nome, ck, q, r: c.request };
  };
  sql('DELETE FROM pw_log; DELETE FROM stories; DELETE FROM story_views; DELETE FROM loja_compras; DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM anuncio_denuncias; DELETE FROM vendedores; DELETE FROM posts; UPDATE users SET is_admin = 0');
  const pg0 = await (await br.newContext()).newPage(); await pg0.setContent('<canvas id=c width=900 height=900></canvas>');
  const foto = Buffer.from((await pg0.evaluate(() => { const c = document.getElementById('c'), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 900, 900); g.addColorStop(0, '#10264d'); g.addColorStop(1, '#2e7fb8'); x.fillStyle = g; x.fillRect(0, 0, 900, 900); x.strokeStyle = '#9fd0f5'; x.lineWidth = 24; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(450, 450, 90 + i * 70, 0, 7); x.stroke(); } return c.toDataURL('image/jpeg', 0.9); })).split(',')[1], 'base64');
  const sobe = async (q) => (await (await q.r.post(B + '/api/upload', { data: foto, headers: { 'content-type': 'image/jpeg' } })).json()).key;
  const post = async (q, text, mais = {}, ofc) => (await q.q('POST', '/api/posts', { text, cat: 'geral', scope: 'brasil', anon: false, ...mais }, ofc)).d.id;
  const lia = await conta('Lia Moraes'), beto = await conta('Beto Prado'), nina = await conta('Nina Prates'), rui = await conta('Rui Sala'), adm = await conta('Davi Melo');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${adm.id}'; INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, link, estado, created_at, updated_at, cliques) VALUES ('${require('crypto').randomUUID()}', 'tc-${lia.id}', '${lia.id}', 'Curso de exemplo', 'Aulas curtas.', 'online', 'https://exemplo.com.br', 'pausado', 1, 1, 0); INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${lia.id}', ${st + 20 * DIA}, 1)`);
  { const r = await adm.r.post(B + '/api/ofc/unlock', { data: { password: 'segredo123' } }), s = /unirad_ofc=([^;]+)/.exec(r.headers()['set-cookie'] || ''); adm.ck2 = [{ name: 'unirad_ofc', value: s[1], url: B, secure: false }]; await adm.c.addCookies(adm.ck2); }
  sql(`INSERT OR IGNORE INTO loja_produtos (id, nome, descricao, categoria, ativo, ordem, criado_em, atualizado_em) VALUES ('colinha-essencial', 'Colinha de Posicionamento Essencial', 'Posicionamento de bolso.', 'digital', 1, 1, ${st}, ${st}); UPDATE loja_produtos SET ativo = 1`);
  const feed = async (q, ofc) => (await q.q('GET', '/api/anuncios', undefined, ofc)).d.anuncios || [];
  const fileira = async (q, ofc) => ((await q.q('GET', '/api/stories', undefined, ofc)).d.groups || []).flatMap((g) => g.stories.filter((x) => x.an).map((x) => ({ ...x, g })));
  const cria = async (q, d, ofc) => { const r = await q.q('POST', '/api/anuncios', d, ofc), x = ((await adm.q('GET', '/api/anuncios/admin')).d.fila || []).find((y) => y.id === r.d.id); await adm.q('POST', `/api/anuncios/${r.d.id}/decisao`, { acao: 'aprovar', v: x && x.v }); return r.d.id; };
  const num = async (q, id, ofc) => { const m = ((await q.q('GET', '/api/anuncios/meus', undefined, ofc)).d.anuncios || []).find((x) => x.id === id); return m ? `${m.vistas},${m.toques}` : 'sem'; };
  const viu = (q, id, l, ofc) => q.q('POST', '/api/anuncios/vistos', { ids: [id], ...(l ? { l } : {}) }, ofc), acao = (q, id, a, d = {}, ofc) => q.q('POST', `/api/anuncios/${id}/${a}`, d, ofc);
  const linha = (id) => { const r = sql(`SELECT vistos FROM anuncio_pessoas WHERE user_id = '${id}'`)[0]; return r ? JSON.parse(r.vistos) : []; };
  const pid = await post(lia, 'Turma de janeiro aberta. Tomografia do zero, com aulas curtas.', { image: await sobe(lia) });
  const ip = await cria(lia, { tipo: 'post', alvo: pid, botao: 'Saiba mais', destino: U, onde: 'meu', lugares: TUDO });
  const il = await cria(adm, { tipo: 'loja', alvo: 'colinha-essencial', lugares: TUDO }, true);

  const tem = async (q) => [(await feed(q)).some((x) => x.id === ip), (await fileira(q)).some((x) => x.id === ip)].join(), zera = () => sql('DELETE FROM anuncio_pessoas; DELETE FROM anuncio_dias; DELETE FROM story_views; DELETE FROM pw_log');
  const total = () => sql(`SELECT COALESCE(SUM(vistas), 0) AS n FROM anuncio_dias WHERE anuncio_id LIKE '${ip}%'`)[0].n, fixa = (id, l) => sql(`INSERT INTO anuncio_pessoas (user_id, dia, vistos, ocultos) VALUES ('${id}', ${HOJE}, '${JSON.stringify(l).replace(/"/g, '\\"')}', '[]') ON CONFLICT (user_id) DO UPDATE SET dia = excluded.dia, vistos = excluded.vistos`);
  /* status feito no editor, com o botão de venda */
  const doEditor = async () => { const u = 'https://exemplo.com.br/outra', a = crypto.randomUUID(), id = crypto.randomUUID(); sql(`INSERT INTO anuncios (id, user_id, tipo, alvo, botao, destino, onde, estado, criado_em) VALUES ('${a}', '${lia.id}', 'link', '${u}', 'Saiba mais', '${u}', 'BR', 'ar', 1)`); const r = await lia.q('POST', '/api/stories', { image: await sobe(lia), anon: false, venda: { t: 'Saiba mais', d: 'link', u, onde: 'br' }, stickers: { w: 390, h: 693, items: [] } }); return { id: r.d.id || id, a, r }; };

  if (P !== 'tela') {
    console.log('\n== Início e status contam separados =='); zera();
    await viu(beto, ip); check('viu no Início: some do Início e continua no status', (await tem(beto)) === 'false,true', await tem(beto)); await viu(beto, ip); check('o mesmo aviso de novo não conta 2 vezes', total() === 1, total());
    await viu(beto, ip, 's'); check('viu também no status: agora só amanhã', (await tem(beto)) === 'false,false', await tem(beto)); await viu(beto, ip, 's'); await viu(beto, ip); check('máximo de 2 por dia para quem só viu', total() === 2, total());
    await viu(nina, ip, 's'); check('viu no status: some do status e continua no Início', (await tem(nina)) === 'true,false', await tem(nina)); check('no Início vem como novo, não como volta', !(await feed(nina)).find((x) => x.id === ip)?.volta);
    let m = (await lia.q('GET', '/api/anuncios/meus')).d.anuncios.find((x) => x.id === ip); check('painel: 3 aparições separadas por lugar', m.vistas === 3 && m.ni[0] === 1 && m.ns[0] === 2, m);
    console.log('\n== quem interagiu: até 3, somando os dois =='); zera();
    await viu(beto, ip); await viu(beto, ip, 's'); await acao(beto, ip, 'interagiu'); check('viu nos dois e interagiu: pode mais uma', (await tem(beto)) === 'true,true', await tem(beto)); await viu(beto, ip); check('3ª vez: chega', (await tem(beto)) === 'false,false' && total() === 3, [await tem(beto), total()]); await viu(beto, ip, 's'); check('a 4ª não conta', total() === 3, total());
    await viu(nina, ip); await acao(nina, ip, 'toque'); await viu(nina, ip, 's'); await viu(nina, ip, 's'); const r3 = await viu(nina, ip, 's'); check('interagiu no Início: as outras 2 podem ser no status', total() === 6 && r3.d.n === 0, total()); check('3 aparições gastam 3 das 5', r3.d.resta === 2, r3.d);
    await acao(rui, ip, 'toque', { l: 's' }); await viu(rui, ip, 's'); await viu(rui, ip); check('tocou antes de contar a 1ª: nada conta a mais', linha(rui.id).includes(`i:${ip}:2`) && (await tem(rui)) === 'true,true', linha(rui.id));
    console.log('\n== 5 por dia, no total =='); zera();
    fixa(beto.id, ['f:a', 's:a', 'f:b', 's:b']); let r = await viu(beto, ip); check('a 5ª conta e o servidor avisa', r.d.n === 1 && r.d.resta === 0, r); r = await viu(beto, ip, 's'); check('a 6ª não conta', r.d.n === 0 && total() === 1, r); check('e mais nenhum anúncio chega', !(await feed(beto)).length && !(await fileira(beto)).length);
    fixa(nina.id, [`f:${lia.id}`, `i:${ip}:2`]); r = await viu(nina, il); check('linha gravada antes desta versão continua valendo', r.d.resta === 2, r); fixa(nina.id, [`f:${lia.id}`]); check('e a marca antiga do Início não esconde o status', (await tem(nina)) === 'false,true', await tem(nina));
    sql('UPDATE anuncio_pessoas SET dia = dia - 1'); check('no dia seguinte começa do zero', (await tem(nina)) === 'true,true');
    console.log('\n== status feito no editor =='); zera(); const ed = await doEditor(); check('status com botão no ar', !!ed.r.d.id, ed.r);
    if (ed.r.d.id) { const soma = () => (sql(`SELECT vistas AS n FROM anuncio_dias WHERE anuncio_id = '${ed.a}:s'`)[0] || { n: 0 }).n, v = (q, rapido) => q.q('POST', `/api/stories/${ed.r.d.id}/view`, rapido ? { rapido: true } : undefined);
      await v(beto, true); check('passou voando: fica em "quem viu", mas não conta como anúncio visto', soma() === 0 && !linha(beto.id).length && sql(`SELECT 1 FROM story_views WHERE story_id = '${ed.r.d.id}' AND user_id = '${beto.id}'`).length === 1, [soma(), linha(beto.id)]); await v(nina); check('viu de verdade: conta uma vez', soma() === 1, soma()); await v(nina); check('de novo: não conta', soma() === 1, soma()); check('e o Início continua podendo mostrar este anunciante', (await feed(nina)).some((x) => x.id === ip)); sql(`DELETE FROM stories; DELETE FROM anuncios WHERE id = '${ed.a}'`); }
  }

  if (P !== 'servidor') {
    if (CAP) fs.mkdirSync(CAP, { recursive: true }); sql('DELETE FROM pw_log');
    for (let i = 0; i < 18; i++) { await post([rui, nina][i % 2], ['Dica do dia: confira a identificação antes de cada exame.', 'Alguém tem um resumo de protocolo de tórax?', 'Plantão tranquilo por aqui. Bom descanso a todos!'][i % 3] + ' ' + (i + 1)); if (i % 5 === 4) sql('DELETE FROM pw_log'); }
    sql(`UPDATE posts SET created_at = created_at - 9000000 WHERE id = '${pid}'`); await adm.q('POST', `/api/anuncios/${il}/pausa`, { pausar: true }, true);
    const abre = async (q, tema, mais = {}) => {
      const c = await br.newContext({ ...devices['iPhone 13'], ...(LAR !== 390 ? { viewport: { width: LAR, height: 664 } } : {}), defaultBrowserType: undefined, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: tema === 'escuro' ? 'reduce' : 'no-preference', deviceScaleFactor: CAP ? 2 : 1 }); await c.addCookies([q.ck, ...(q.ck2 || [])]);
      await c.addInitScript(([t, m]) => { for (const [a, v] of Object.entries(m)) try { sessionStorage.setItem(a, v); } catch {} for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-theme': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027', ...m })) try { localStorage.setItem(a, v); } catch {} const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }, [tema, mais]);
      const p = await c.newPage(); p.setDefaultTimeout(9000); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.on('console', (m) => { if (/Content Security/.test(m.text()) && !/cloudflare/.test(m.text())) p.erros.push(m.text()); });
      p.vai = async () => { await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('article.post') && !document.querySelector('.splash')); await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, tema); await sleep(900); }; await p.vai();
      p.foto = async (n) => { if (CAP) { await sleep(450); await p.screenshot({ path: path.join(CAP, `${n}-${LAR}-${tema}.jpg`), type: 'jpeg', quality: 84, animations: n.includes('status') ? 'allow' : 'disabled' }); } }; return p;
    };
    const leva = async (p, id) => { await p.waitForSelector(`article[data-ad="${id}"]`, { state: 'attached' }); await p.evaluate((x) => { const e = document.querySelector(`article[data-ad="${x}"]`), t = document.querySelector('header'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - (t ? t.offsetHeight : 60) - 10); }, id); };
    for (const tema of process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro']) {
      const T = `${tema}, ${LAR}: `; console.log(`\n== tela ${T}`); zera(); const marcas = () => linha(beto.id).map((x) => x.slice(0, 2)).join();
      let p = await abre(beto, tema), pediu = 0; p.on('request', (r) => { if (/anuncios\/vistos/.test(r.url())) pediu++; });
      const passa = async (ms) => { await leva(p, ip); await sleep(ms); await p.evaluate(() => scrollTo(0, 0)); await sleep(1500); };
      check(T + 'anúncio no Início e na fileira', !!(await p.$(`article[data-ad="${ip}"]`)) && !!(await p.$('.svgr'))); await passa(350); await passa(350); check(T + 'passou voando pelo Início: nada conta', pediu === 0 && marcas() === '', [pediu, marcas()]);
      const abreSt = async () => { await p.evaluate(() => scrollTo(0, 0)); await p.click('.sgr [data-action=st-open], .svgr [data-action=st-open]'); await p.waitForSelector('#stv .svbot'); }, fecha = async () => { if (await p.$('#stv')) await p.click('#stv [data-action=close-modal]', { timeout: 1500 }).catch(() => {}); /* o status pode ter acabado sozinho */ await sleep(900); };
      await abreSt(); await sleep(800); await fecha(); await sleep(2200); check(T + 'passou voando pelo status: nada conta', pediu === 0 && marcas() === '', [pediu, marcas()]);
      await p.vai(); check(T + 'e o anúncio continua nos dois lugares ao abrir de novo', !!(await p.$(`article[data-ad="${ip}"]`)) && !!(await p.$('.svgr')));
      await abreSt(); await sleep(600); await p.foto('status-visto'); { const g = await p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), m = r('#stv .stmais'), x = r('#stv .sthead [data-action=close-modal]'); return { vao: x.left - m.right, fim: innerWidth - x.right, alt: Math.abs(m.top - x.top) }; }); check(T + 'status: os três pontos ao lado do X', Math.abs(g.vao) <= 1 && g.fim < 16 && g.alt < 1, g); } await sleep(3000); check(T + 'ficou no status: conta uma vez', pediu === 1 && marcas() === 's:', [pediu, marcas()]); await fecha(); check(T + 'e continua no Início', !!(await p.$(`article[data-ad="${ip}"]`)));
      await leva(p, ip); await sleep(1900); await p.foto('inicio-visto'); check(T + 'viu no Início por 1 segundo: conta a 2ª', pediu === 2 && marcas() === 's:,f:' && total() === 2, [pediu, marcas(), total()]); await sleep(1200); await p.evaluate(() => scrollTo(0, 0)); await sleep(500); await leva(p, ip); await sleep(1500); check(T + 'rolou e voltou: a mesma aparição não conta 2 vezes', pediu === 2 && total() === 2, [pediu, total()]);
      await p.vai(); check(T + 'viu nos dois: só amanhã', !(await p.$(`article[data-ad="${ip}"]`)) && !(await p.$('.svgr')));
      /* tocar no botão antes dos 2,5 s é ver de verdade */
      zera(); await p.vai(); await abreSt(); await sleep(500); await p.click('#stv .svbot'); await sleep(1500); const ln = linha(beto.id); check(T + 'tocou no botão logo: conta a aparição (1) e o toque (1)', total() === 1 && ln.includes(`i:${ip}:1`) && sql(`SELECT toques AS n FROM anuncio_dias WHERE anuncio_id = '${ip}:s'`)[0].n === 1, [total(), ln]); await p.goBack().catch(() => {}); await sleep(2800); check(T + 'e o tempo na tela não conta de novo', total() === 1, total());
      check(T + 'sem erro na tela', !p.erros.length, p.erros); await p.context().close();
    }
  }
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('PAROU', String(e.stack).slice(0, 700)); console.log(`${ok} OK, ${fail} falha(s) e o teste parou`); process.exit(1); });
