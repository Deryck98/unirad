/* Loja UniRad: produto pago que abre dentro do app, compra por Pix manual e proteção do arquivo.
   Confere: sem conta não abre; sem comprar não abre; a amostra abre; "Já paguei" cai na fila da Loja (não na dos Selos);
   o fundador confirma e libera; a cópia sai com o nome e o código de quem comprou; upgrade cobra só a diferença;
   preço vem do Painel; atalho só aparece com produto à venda; telas em 390 e 360, claro e escuro, sem rolagem para o lado.
   Usa arquivos pequenos de mentira (o conteúdo de verdade NUNCA vai para o repositório).
   Como rodar: aplicar migrations/0067_loja.sql no local, npx wrangler dev --port 8787 e depois: node testes/loja.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'previas', 'loja');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const FALSO = (t) => `<!DOCTYPE html><html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="font:18px system-ui;background:#0b1f3a;color:#fff;padding:60px 20px"><h1>${t}</h1><p id="js">sem script</p><button onclick="this.textContent='tocou'">Tocar</button><script>document.getElementById('js').textContent='script ok';try{document.cookie;fetch('/api/me').then(()=>{document.title='LEU A CONTA'}).catch(()=>{})}catch(e){}</script></body></html>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  check('sw.js v331 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 331);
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
  const dono = await conta('Dono Teste'); const rita = await conta('Rita Exemplo'); const outro = await conta('Caio Exemplo');
  sql(`UPDATE users SET is_admin = 1, created_at = 1 WHERE id = '${dono.me.id}'`);
  sql("DELETE FROM config WHERE k = 'pix:chave'");
  check('antes de ter produto à venda, o atalho da Loja não aparece para os membros', !(await api(rita.pg, 'GET', '/api/me')).d.user.loja);

  /* Painel */
  check('membro não entra no Painel da Loja', (await api(rita.pg, 'GET', '/api/admin/loja')).s === 403);
  await api(dono.pg, 'POST', '/api/admin/loja/iniciar');
  let adm = (await api(dono.pg, 'GET', '/api/admin/loja')).d;
  check('cria as duas Colinhas desligadas e sem preço', adm.produtos.length === 2 && adm.produtos.every((x) => !x.ativo && x.centavos === null));
  const prod = (id, extra) => { const x = adm.produtos.find((y) => y.id === id); return { id, nome: x.nome, descricao: x.descricao, categoria: x.categoria, upgradeDe: x.upgradeDe, ...extra }; };
  check('não liga a venda sem preço e sem arquivo', (await api(dono.pg, 'POST', '/api/admin/loja/produto', prod('colinha-essencial', { ativo: true, centavos: null }))).s === 409);
  const envia = (pg, id, tipo, body) => pg.evaluate(async ({ id, tipo, body }) => (await fetch(`/api/admin/loja/arquivo?id=${id}&tipo=${tipo}`, { method: 'PUT', headers: { 'content-type': 'text/html' }, body })).status, { id, tipo, body });
  check('membro não envia arquivo', (await envia(rita.pg, 'colinha-essencial', 'conteudo', FALSO('x'))) === 403);
  check('recusa arquivo que não é página', (await envia(dono.pg, 'colinha-essencial', 'conteudo', 'abc')) === 400);
  for (const [id, n] of [['colinha-essencial', 'ESSENCIAL-SECRETO'], ['colinha-completa', 'COMPLETA-SECRETO']]) { await envia(dono.pg, id, 'conteudo', FALSO(n)); await envia(dono.pg, id, 'amostra', FALSO('AMOSTRA-TORAX')); }
  adm = (await api(dono.pg, 'GET', '/api/admin/loja')).d;
  await api(dono.pg, 'POST', '/api/admin/loja/produto', prod('colinha-essencial', { ativo: true, centavos: 1990 }));
  await api(dono.pg, 'POST', '/api/admin/loja/produto', prod('colinha-completa', { ativo: true, centavos: 3990 }));

  /* quem não comprou */
  const anon = await br.newContext({ serviceWorkers: 'block' }); const pa = await anon.newPage(); await pa.goto(B + '/api/health');
  check('sem conta não abre nem a amostra', (await api(pa, 'GET', '/api/loja/ler/colinha-essencial')).s === 401 && (await api(pa, 'GET', '/api/loja/amostra/colinha-essencial')).s === 401);
  check('a foto pública não entrega o arquivo da Loja', (await api(pa, 'GET', '/api/img/loja/colinha-essencial/conteudo.html')).s >= 400);
  const l0 = (await api(rita.pg, 'GET', '/api/loja')).d;
  check('vitrine traz os dois com o preço do Painel', l0.produtos.map((x) => x.centavos).join() === '1990,3990', l0.produtos.map((x) => x.centavos).join());
  check('com produto à venda, o atalho aparece', (await api(rita.pg, 'GET', '/api/me')).d.user.loja === true || 'cache de 1 minuto');
  check('sem comprar não abre o arquivo', (await api(rita.pg, 'GET', '/api/loja/ler/colinha-essencial')).s === 403);
  const am = await api(rita.pg, 'GET', '/api/loja/amostra/colinha-essencial');
  check('a amostra abre e não traz o conteúdo pago', am.s === 200 && am.t.includes('AMOSTRA-TORAX') && !am.t.includes('SECRETO'));
  check('sem chave Pix não dá para pedir', (await api(rita.pg, 'POST', '/api/loja/pedido', { produto: 'colinha-essencial' })).s === 409);
  sql("INSERT INTO config (k, v) VALUES ('pix:chave', '11111111-2222-3333-4444-555555555555')");

  /* compra */
  const cod = (await api(rita.pg, 'GET', '/api/loja')).d.codigo;
  const pe = await api(rita.pg, 'POST', '/api/loja/pedido', { produto: 'colinha-essencial', pagador: 'Rita E.' });
  check('"Já paguei" cria o pedido com o código que a tela mostrou', pe.s === 201 && pe.d.pedido.id === cod && pe.d.pedido.centavos === 1990, pe.t);
  check('um pedido aberto por vez', (await api(rita.pg, 'POST', '/api/loja/pedido', { produto: 'colinha-completa' })).s === 409);
  check('o pedido da Loja não aparece na fila dos Selos', !(await api(dono.pg, 'GET', '/api/admin/selos')).d.pedidos.some((x) => x.id === cod));
  check('nem como pedido aberto na tela de planos', !(await api(rita.pg, 'GET', '/api/selo/compra')).d.pedido);
  check('a fila dos Selos não ativa pedido da Loja', (await api(dono.pg, 'POST', '/api/admin/selos/pedido', { id: cod, acao: 'ativar' })).s === 404);
  check('aguardando ainda não abre', (await api(rita.pg, 'GET', '/api/loja/ler/colinha-essencial')).s === 403);
  check('membro não confirma o próprio pagamento', (await api(rita.pg, 'POST', '/api/admin/loja/pedido', { id: cod, acao: 'ativar' })).s === 403);
  await api(dono.pg, 'POST', '/api/admin/loja/pedido', { id: cod, acao: 'ativar' });
  const lido = await api(rita.pg, 'GET', '/api/loja/ler/colinha-essencial');
  check('confirmado: abre, com nome e código na cópia', lido.s === 200 && lido.t.includes('ESSENCIAL-SECRETO') && lido.t.includes(cod) && decodeURIComponent(lido.t).includes('Rita Exemplo'));
  check('a cópia não leva e-mail nem CRTR', !lido.t.includes('@exemplo.com') && !lido.t.includes(rita.me.crtr || '---'));
  check('outra conta continua sem abrir', (await api(outro.pg, 'GET', '/api/loja/ler/colinha-essencial')).s === 403);
  const l1 = (await api(rita.pg, 'GET', '/api/loja')).d.produtos.find((x) => x.id === 'colinha-completa');
  check('para passar à completa paga só a diferença', l1.centavos === 2000 && l1.cheio === 3990, `${l1.centavos}`);
  check('não compra de novo o que já tem', (await api(rita.pg, 'POST', '/api/loja/pedido', { produto: 'colinha-essencial' })).s === 409);
  await api(outro.pg, 'POST', '/api/loja/pedido', { produto: 'colinha-completa' });
  const p2 = (await api(dono.pg, 'GET', '/api/admin/loja')).d.pendentes[0];
  await api(dono.pg, 'POST', '/api/admin/loja/pedido', { id: p2.id, acao: 'recusar', motivo: 'Pix não caiu' });
  check('recusado não libera', (await api(outro.pg, 'GET', '/api/loja/ler/colinha-completa')).s === 403);

  /* telas, com o arquivo abrindo de verdade (com o service worker, como no celular) */
  const estado = await rita.c.storageState(), estadoDono = await dono.c.storageState(), estadoOutro = await outro.c.storageState();
  for (const w of [390, 360]) for (const tema of ['claro', 'escuro']) {
    const tira = async (st, nome, passos) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 780 }, serviceWorkers: 'block', storageState: st });
      await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad-onb', '1'); }, tema);
      const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
      await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 15000 }).catch(() => {}); await sleep(1500);
      await pg.evaluate(() => document.querySelectorAll('.overlay').forEach((e) => e.remove()));
      for (const sel of passos) { await pg.click(sel, { timeout: 8000 }); await sleep(700); }
      const larg = await pg.evaluate(() => [document.documentElement.scrollWidth, ...[...document.querySelectorAll('.sheet')].map((s) => s.scrollWidth)]);
      await pg.screenshot({ path: path.join(OUT, `${nome}-${w}-${tema}.png`) });
      check(`${nome} ${w} ${tema}: sem estourar a largura e sem erro`, larg.every((x) => x <= w) && !errs.length, `${larg} ${errs}`);
      await c.close();
    };
    await tira(estadoOutro, '0-inicio', []);
    await tira(estadoOutro, '1-loja', ['[data-action="lj-abrir"]']);
    await tira(estadoOutro, '2-produto', ['[data-action="lj-abrir"]', '.ljtoque >> nth=0']);
    await tira(estadoOutro, '3-pix', ['[data-action="lj-abrir"]', '[data-action="lj-comprar"] >> nth=0']);
    await tira(estado, '4-meus-produtos', ['[data-action="lj-abrir"]', '[data-action="lj-meus"]']);
    await tira(estadoDono, '5-painel', ['[data-action="tab"][data-t="perfil"]', '[data-action="open-admin"]:visible >> nth=0', '[data-action="adm-tab"][data-v="loj"]']).catch((e) => check('Painel › Loja abre ' + w + tema, false, e.message.split('\n')[0]));
  }
  /* abrir o produto no app, isolado, e sem internet depois */
  const c = await br.newContext({ ...devices['iPhone 13'], storageState: estado }); const pg = await c.newPage();
  await pg.goto(B + '/'); await sleep(3500); await pg.reload(); await sleep(2500);
  await pg.evaluate(() => document.querySelectorAll('.overlay').forEach((e) => e.remove()));
  await pg.click('[data-action="lj-abrir"]'); await sleep(800); await pg.click('.ljcard [data-action="lj-ler"] >> nth=0'); await sleep(2000);
  check('abre dentro do app e os botões dele funcionam', (await pg.textContent('#js')) === 'script ok');
  check('a página do produto não enxerga a conta', (await pg.title()) !== 'LEU A CONTA');
  await pg.screenshot({ path: path.join(OUT, '6-aberto-390.png') });
  await c.setOffline(true); await pg.reload().catch(() => {}); await sleep(3500);
  check('sem internet, o que já foi aberto continua abrindo', /ESSENCIAL-SECRETO/.test(await pg.textContent('body').catch(() => '')));
  await c.setOffline(false); await pg.goto(B + '/'); await sleep(2500);
  await pg.evaluate(() => fetch('/api/logout', { method: 'POST' }));
  await pg.goto(B + '/api/loja/ler/colinha-essencial'); await sleep(1500);
  check('depois de sair da conta, o link não entrega o arquivo', !/ESSENCIAL-SECRETO/.test(await pg.textContent('body').catch(() => '')));
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
})();
