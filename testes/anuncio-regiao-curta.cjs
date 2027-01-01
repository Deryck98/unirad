/* UniRad: PATROCINADO em região com poucas publicações (v387). Com 1 a 4 publicações o anúncio entra depois da última, em vez de
   sumir; com 5 ou mais continua depois da 4ª. Frequência e limite de 5 por dia não mudam. No código antigo falha; no novo passa.
   Só nomes inventados. Uso: node testes/anuncio-regiao-curta.cjs (servidor local; TEMA=claro|escuro; LARGURA=390|360; CAPTURA=pasta; BASE) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '', LAR = Number(process.env.LARGURA) || 390, TEMA = process.env.TEMA || 'claro';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 300) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DIA = 86400000, st = Date.now(), R = 7;
const sql = (q) => { for (let i = 0; ; i++) try { return JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results; } catch (e) { if (i > 2) throw e; } };
const TX = ['Alguém indica um bom livro de posicionamento?', 'Chegou aparelho novo no setor.', 'Dica: confira sempre a identificação.', 'Como vocês organizam a escala?', 'Bom plantão a todos!', 'Quem vai ao encontro da categoria?'];

(async () => {
  const br = await chromium.launch(); let k = 0;
  const conta = async (name) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name, email: `rc${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: R, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; if (r.status() === 429) sql('DELETE FROM pw_log'); }
    if (r.status() >= 300) throw new Error('conta: ' + r.status()); const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.close();
    return { id: u.id, ck: { name: 'unirad_session', value: s, url: B, secure: false } };
  };
  /* região 7 só com as publicações deste teste; um anúncio só no ar, da conta oficial */
  const ad = crypto.randomUUID();
  sql(`DELETE FROM pw_log; UPDATE posts SET region = 5 WHERE region = ${R}; UPDATE anuncios SET estado = 'pausado' WHERE estado = 'ar'; DELETE FROM anuncio_pessoas; INSERT OR IGNORE INTO loja_produtos (id, nome, descricao, categoria, ativo, ordem, criado_em, atualizado_em) VALUES ('colinha-essencial', 'Colinha de Posicionamento Essencial', 'Posicionamento de bolso.', 'digital', 1, 1, ${st}, ${st}); UPDATE loja_produtos SET ativo = 1 WHERE id = 'colinha-essencial'; INSERT INTO anuncios (id, user_id, tipo, alvo, botao, onde, estado, criado_em, decidido_em) VALUES ('${ad}', 'unirad', 'loja', 'colinha-essencial', 'Ver na Loja', 'BR|i', 'ar', ${st}, ${st})`);
  const autora = await conta('Íris Tamarindo'), leitor = await conta('Caio Jambeiro');
  /* o servidor guarda a lista de anúncios por 3 minutos: excluir um anúncio pelo app faz ele ler de novo */
  { const x = crypto.randomUUID(); sql(`INSERT INTO anuncios (id, user_id, tipo, alvo, botao, onde, estado, criado_em) VALUES ('${x}', '${autora.id}', 'post', 'x', 'Saiba mais', 'BR', 'pausado', ${st})`); const c = await br.newContext(); await c.addCookies([autora.ck]); const d = await c.request.delete(B + '/api/anuncios/' + x); if (d.status() !== 200) throw new Error('memória: ' + d.status()); await c.close(); }
  let n = 0; const publica = (ate) => { const v = []; for (; n < ate; n++) v.push(`('${crypto.randomUUID()}', '${autora.id}', 'geral', 'regiao', ${R}, 0, 'Íris Tamarindo', '${TX[n]}', ${st - 3600000 + n * 1000})`); sql(`INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, created_at) VALUES ${v.join(', ')}`); };
  const pessoa = (v) => { const d = Math.floor((Date.now() - 3 * 3600000) / DIA); sql(`DELETE FROM anuncio_pessoas WHERE user_id = '${leitor.id}'` + (v ? `; INSERT INTO anuncio_pessoas (user_id, dia, vistos, ocultos) VALUES ('${leitor.id}', ${d}, '${JSON.stringify(v)}', '[]')` : '')); };
  const abre = async () => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: LAR, height: 760 }, serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: TEMA === 'escuro' ? 'dark' : 'light' }); await c.addCookies([leitor.ck]);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.setDefaultTimeout(9000);
    await p.addInitScript(() => { try { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad_feliz_visto', '2027'); } catch { /* ok */ } });
    const veio = p.waitForResponse((r) => /\/api\/anuncios$/.test(r.url())).then((r) => r.json());
    await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('article.post') && !document.querySelector('.splash')); p.veio = (await veio).anuncios.length;
    for (let i = 0; i < 12; i++) { if (await p.$('article[data-ad]')) break; await sleep(300); }
    await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, TEMA); await sleep(300);
    return p;
  };
  const ve = (p) => p.evaluate(() => { const l = [...document.querySelectorAll('main article.post')]; return { posts: l.filter((e) => !e.dataset.ad).length, lugar: l.findIndex((e) => e.dataset.ad), ads: l.filter((e) => e.dataset.ad).length, larg: document.documentElement.scrollWidth <= innerWidth }; });
  const T = `${TEMA} ${LAR}: `;
  for (const q of [1, 2, 3, 4, 5, 6]) {
    publica(q); pessoa(null); const p = await abre(), v = await ve(p), quer = Math.min(q, 4);
    check(T + `${q} ${q > 1 ? 'publicações' : 'publicação'}: o anúncio vem ${q < 5 ? 'depois da última' : 'depois da 4ª, como antes'}`, v.posts === q && v.ads === 1 && v.lugar === quer && v.larg && !p.erros.length, { ...v, veio: p.veio, erros: p.erros });
    if (q === 2) {
      if (v.ads) { await p.evaluate(() => { const e = document.querySelector('article[data-ad]'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 330); }); await sleep(1800); if (CAP) await p.screenshot({ path: path.join(CAP, `regiao-2-posts-${TEMA}-${LAR}.png`) }); }
      check(T + 'apareceu na tela: conta como visto no Início', /f:unirad/.test((sql(`SELECT vistos FROM anuncio_pessoas WHERE user_id = '${leitor.id}'`)[0] || {}).vistos || ''));
      const p2 = await abre(), w = await ve(p2); check(T + 'já viu hoje: não aparece de novo', p2.veio === 0 && w.ads === 0 && w.posts === 2, w); await p2.context().close();
      pessoa(['f:unirad', `i:${ad}:1`]); const p3 = await abre(), y = await ve(p3); check(T + 'o que volta (quem interagiu) continua precisando de 10 publicações', p3.veio === 1 && y.ads === 0, y); await p3.context().close();
      pessoa(['f:a', 's:b', 'f:c', 's:d', 'f:e']); const p4 = await abre(), z = await ve(p4); check(T + 'já chegou nos 5 do dia: não aparece', p4.veio === 0 && z.ads === 0, z); await p4.context().close();
    }
    if (q === 4) { await p.evaluate(() => { const b = document.querySelector('main .tabs [data-v="seguindo"], [data-action=view][data-v="seguindo"]'); b.click(); }); await sleep(1500); check(T + 'a aba Seguindo não muda', !(await ve(p)).ads); }
    await p.context().close();
  }
  sql(`DELETE FROM anuncios WHERE id = '${ad}'; DELETE FROM posts WHERE user_id = '${autora.id}'; DELETE FROM anuncio_pessoas; UPDATE anuncios SET estado = 'ar' WHERE estado = 'pausado'`);
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FALHA parou com erro: ' + String(e.stack).slice(0, 600)); process.exit(1); });
