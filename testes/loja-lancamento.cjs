/* Loja: preço de lançamento por 7 dias, depois o normal sozinho; selo e preço riscado só no lançamento;
   quem clicou em Comprar paga o preço daquele dia (48 h); upgrade pela diferença dos preços do momento;
   datas, preços e texto pelo Painel. Como rodar: npx wrangler dev --port 8787 e: node testes/loja-lancamento.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'previas', 'loja-lancamento');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const FALSO = (t) => `<!DOCTYPE html><html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="font:18px system-ui;background:#0b1f3a;color:#fff;padding:60px 20px"><h1>${t}</h1><p id="js">sem script</p><button onclick="this.textContent='tocou'">Tocar</button><script>document.getElementById('js').textContent='script ok';try{document.cookie;fetch('/api/me').then(()=>{document.title='LEU A CONTA'}).catch(()=>{})}catch(e){}</script></body></html>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  check('sw.js v332 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 332);
  try { sql("DELETE FROM loja_compras; DELETE FROM loja_produtos; DELETE FROM pedidos; DELETE FROM pw_log; DELETE FROM config WHERE k >= 'loja:' AND k < 'loja;'"); } catch (e) { check('tabelas da Loja no banco local', false); process.exit(1); }
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch { /* não é json */ } return { s: r.status, d, t }; }, { m, u, b });
  let k = 0;
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `lj${k++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (r.s > 299) throw new Error('cadastro ' + r.t);
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const dono = await conta('Dono Teste'); const rita = await conta('Rita Exemplo'); const bia = await conta('Bia Exemplo'); const caio = await conta('Caio Exemplo');
  sql(`UPDATE users SET is_admin = 1, created_at = 1 WHERE id = '${dono.me.id}'`);
  sql("INSERT OR REPLACE INTO config (k, v) VALUES ('pix:chave', '11111111-2222-3333-4444-555555555555')");
  const dia = (n) => new Date(Date.now() - 4 * 3600000 + n * 86400000).toISOString().slice(0, 10), br2 = (d) => `${d.slice(8)}/${d.slice(5, 7)}`;
  await api(dono.pg, 'POST', '/api/admin/loja/iniciar');
  let adm = (await api(dono.pg, 'GET', '/api/admin/loja')).d;
  check('sem venda ligada, o lançamento não começou', adm.lanc.fase === 'sem' && !adm.lanc.inicio);
  const salva = (id, extra) => { const x = adm.produtos.find((y) => y.id === id); return api(dono.pg, 'POST', '/api/admin/loja/produto', { id, nome: x.nome, descricao: x.descricao, categoria: x.categoria, upgradeDe: x.upgradeDe, ...extra }); };
  for (const id of ['colinha-essencial', 'colinha-completa']) await dono.pg.evaluate(async ({ id, b }) => { await fetch(`/api/admin/loja/arquivo?id=${id}&tipo=conteudo`, { method: 'PUT', headers: { 'content-type': 'text/html' }, body: b }); await fetch(`/api/admin/loja/arquivo?id=${id}&tipo=amostra`, { method: 'PUT', headers: { 'content-type': 'text/html' }, body: b }); }, { id, b: FALSO('X') });
  adm = (await api(dono.pg, 'GET', '/api/admin/loja')).d;
  check('recusa lançamento maior ou igual ao preço normal', (await salva('colinha-essencial', { centavos: 1990, lancamento: 1990 })).s === 400);
  await salva('colinha-essencial', { ativo: true, centavos: 1990, lancamento: 1490 });
  await salva('colinha-completa', { ativo: true, centavos: 4990, lancamento: 3990 });
  adm = (await api(dono.pg, 'GET', '/api/admin/loja')).d;
  check('a primeira venda ligada abre hoje e dura 7 dias', adm.lanc.inicio === dia(0) && adm.lanc.fim === dia(6) && adm.lanc.faltam === 7, JSON.stringify(adm.lanc));
  const vit = async (u) => (await api(u.pg, 'GET', '/api/loja')).d, preco = (d) => d.produtos.map((x) => `${x.centavos}/${x.normal || '-'}`).join(' ');
  let v = await vit(rita);
  check('durante: preço de lançamento, normal riscado e selo com a data', preco(v) === '1490/1990 3990/4990' && v.selo === `Preço de lançamento até ${br2(dia(6))}`, preco(v) + ' ' + v.selo);
  const lanc = (b) => api(dono.pg, 'POST', '/api/admin/loja/lancamento', b);
  check('membro não muda o lançamento', (await api(rita.pg, 'POST', '/api/admin/loja/lancamento', {})).s === 403);
  check('data final antes da abertura é recusada', (await lanc({ inicio: dia(0), fim: dia(-1) })).s === 400);

  /* telas */
  const estados = { rita: await rita.c.storageState(), dono: await dono.c.storageState() };
  const telas = async (quais) => { for (const w of [390, 360]) for (const tema of ['claro', 'escuro']) for (const [nome, st, passos] of quais) {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 780 }, serviceWorkers: 'block', storageState: estados[st] });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad-onb', '1'); }, tema);
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 15000 }).catch(() => {}); await sleep(1500);
    await pg.evaluate(() => document.querySelectorAll('.overlay').forEach((e) => e.remove()));
    for (const sel of passos) { await pg.click(sel, { timeout: 8000 }); await sleep(800); }
    const larg = await pg.evaluate(() => [document.documentElement.scrollWidth, ...[...document.querySelectorAll('.sheet')].map((s) => s.scrollWidth)]);
    await pg.screenshot({ path: path.join(OUT, `${nome}-${w}-${tema}.png`) });
    check(`${nome} ${w} ${tema}: sem estourar a largura e sem erro`, larg.every((x) => x <= w) && !errs.length, `${larg} ${errs}`);
    await c.close();
  } };
  const abre = '[data-action="lj-abrir"]';
  await telas([['1-vitrine', 'rita', [abre]], ['2-produto', 'rita', [abre, '.ljtoque >> nth=1']], ['3-painel', 'dono', ['[data-action="tab"][data-t="perfil"]', '[data-action="open-admin"]:visible >> nth=0', '[data-action="adm-tab"][data-v="loj"]']]]);

  /* clicou em Comprar no lançamento; o preço sobe; o pedido vale pelo preço do clique */
  const q = await api(rita.pg, 'POST', '/api/loja/cotar', { produto: 'colinha-essencial' });
  check('Comprar devolve o preço de lançamento', q.d.centavos === 1490, q.t);
  await api(bia.pg, 'POST', '/api/loja/pedido', { produto: 'colinha-essencial' });
  await lanc({ inicio: dia(-7), fim: dia(-1) });
  v = await vit(caio);
  check('no 8º dia: só o preço normal, sem selo nem riscado', preco(v) === '1990/- 4990/-' && !v.selo, preco(v));
  const q2 = await api(rita.pg, 'POST', '/api/loja/cotar', { produto: 'colinha-essencial' });
  check('quem clicou antes continua vendo o preço do clique', q2.d.centavos === 1490 && q2.d.guardado, q2.t);
  const p1 = await api(rita.pg, 'POST', '/api/loja/pedido', { produto: 'colinha-essencial' });
  check('o pedido sai pelo preço do clique', p1.d.pedido.centavos === 1490, p1.t);
  check('quem não clicou paga o normal', (await api(caio.pg, 'POST', '/api/loja/cotar', { produto: 'colinha-essencial' })).d.centavos === 1990);
  adm = (await api(dono.pg, 'GET', '/api/admin/loja')).d;
  const daBia = adm.pendentes.find((x) => x.name === 'Bia Exemplo');
  check('pedido feito no lançamento continua com o preço de lançamento na fila', daBia.centavos === 1490);
  for (const x of adm.pendentes) await api(dono.pg, 'POST', '/api/admin/loja/pedido', { id: x.id, acao: 'ativar' });
  adm = (await api(dono.pg, 'GET', '/api/admin/loja')).d;
  check('Painel conta as vendas confirmadas por produto', adm.produtos.map((x) => x.vendas).join() === '2,0' && adm.lanc.fase === 'fim');
  check('quem comprou no lançamento continua com o produto', (await api(bia.pg, 'GET', '/api/loja/ler/colinha-essencial')).s === 200);
  check('upgrade depois: diferença dos preços normais', (await vit(bia)).produtos[1].centavos === 3000);
  await lanc({ inicio: dia(0) });
  check('upgrade no lançamento: diferença dos preços de lançamento', (await vit(bia)).produtos[1].centavos === 2500);

  /* preço guardado vence em 48 horas */
  sql(`UPDATE config SET v = '{\"c\":100,\"t\":1}' WHERE k = 'loja:cot:${rita.me.id}:colinha-essencial'`);
  check('preço guardado há mais de 48 horas não vale', (await api(caio.pg, 'GET', '/api/loja')).s === 200 && (await api(rita.pg, 'POST', '/api/loja/cotar', { produto: 'colinha-completa' })).d.centavos === 2500);

  /* abertura no futuro */
  await lanc({ inicio: dia(3), fim: dia(9) });
  v = await vit(caio);
  check('antes da abertura: "Abre em" e não vende', v.abre === br2(dia(3)) && v.produtos.every((x) => !x.vende) && !v.selo && (await api(caio.pg, 'POST', '/api/loja/pedido', { produto: 'colinha-completa' })).s === 409);
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})();
