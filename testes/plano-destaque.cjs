/* Plano Destaque para quem vende curso: cartão em Meus cursos e janela "Ver benefícios" (dez/2026).
   Preço lido do Painel (muda lá, muda na tela); antes de pedir, enviando, erro, pedido enviado (lembrado ao abrir de novo),
   ativo, últimos 5 dias, vencido; nenhuma menção ao Plus com a venda dele fechada; etiqueta igual à da vitrine;
   deslizar e voltar como nas outras janelas; estudante e conta oficial ficam como eram. No código antigo falha; no novo passa.
   Só nomes inventados.
   Uso: node testes/plano-destaque.cjs (servidor local, migrações no banco local; CAPTURA=pasta salva as telas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 300) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DIA = 86400000, st = Date.now();
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results;
const dm = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const PEDIDO = 'Quero o plano Destaque para os meus cursos (pedido feito em Meus cursos).';

(async () => {
  const br = await chromium.launch(); let k = 0; if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `pd${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra } }); if (r.status() < 300) break; }
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };
    return { id: u.id, ck, q };
  };
  sql('DELETE FROM pw_log');
  const TELAS = [[390, 844, 'light', 'claro'], [390, 844, 'dark', 'escuro'], [360, 780, 'light', 'claro'], [360, 780, 'dark', 'escuro']];
  const F = await conta('Fundador Teste'), novos = []; for (const _ of TELAS) novos.push(await conta('Vendedor Novo'));
  const at = await conta('Vendedor Ativo'), fimm = await conta('Vendedor Final'), ven = await conta('Vendedor Vencido'), pl = await conta('Vendedor Plus'), ini = await conta('Vendedor Limite');
  const E = await conta('Estudante Teste', { kind: 'estudante', mat: `PD${st % 100000}7`, school: 'Escola Inventada', course: 'Técnico em Radiologia', decl: true, crtr: undefined, role: undefined });
  const T = { at: st + 22 * DIA, fimm: st + 5 * DIA - 60000, ven: st - 3 * DIA, ini: st + 5 * DIA + 3600000 };
  const vend = [...novos, at, fimm, ven, pl, ini];
  sql([`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`, `UPDATE users SET selo_plano = 'plus', selo_ate = ${st + 20 * DIA}, verified = 1 WHERE id = '${pl.id}'`,
    ...vend.map((q, i) => `INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, cidade, estado, created_at, updated_at, cliques) VALUES ('${crypto.randomUUID()}', 'pd-${st}-${i}', '${q.id}', 'Curso de exemplo ${i}', 'Aulas curtas, só para o teste.', 'online', 9700, 'https://exemplo.com.br/turma', NULL, 'aprovado', ${st - i}, ${st - i}, 37)`),
    ...[[at, T.at], [fimm, T.fimm], [ven, T.ven], [pl, T.ven], [ini, T.ini]].map(([q, t]) => `INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${q.id}', ${t}, 1)`)].join('; '));
  const preco = (v) => F.q('PUT', '/api/cursos/admin/preco', { preco: v });
  let r = await preco('29,90'); check('o fundador cadastra o preço no Painel', r.s === 200, r);

  const abre = async (q, [W, H, tema], toca = true) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies([q.ck]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_relatou: '1', unirad_ofc_sg: '1' })) localStorage.setItem(a, v); }, tema === 'dark' ? 'escuro' : 'claro');
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(String(e))); p.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) p.erros.push(m.text()); });
    await p.goto(B + '/'); await p.waitForSelector('[data-action="cu-vitrine"]:visible'); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(900);
    if (toca) { await p.tap('[data-action="cu-vitrine"]:visible'); await p.waitForSelector('[data-action="cu-meus"]'); await sleep(500); await p.tap('[data-action="cu-meus"]'); await p.waitForSelector('.cudest'); await sleep(500); }
    return p;
  };
  const cart = (p) => p.evaluate(() => { const e = document.querySelector('.cudest'); const b = e.querySelector('.btn'); return { t: e.innerText.replace(/\s+/g, ' '), b: b ? b.textContent.trim() : '', off: b && b.disabled, cor: b && getComputedStyle(b).backgroundColor, link: !!e.querySelector('[data-action="cu-dest"].linkbtn') }; });
  const jan = (p) => p.evaluate(() => { const s = document.getElementById('gsheet'), b = s.querySelector('.btn.big'); return { tit: s.querySelector('h3').textContent, t: s.innerText.replace(/\s+/g, ' '), ben: s.querySelectorAll('.pgben li').length, b: b ? b.textContent.trim() : '', off: b && b.disabled, etq: (s.querySelector('.dbd .cutag') || {}).textContent, trava: s.querySelectorAll('.pgben li svg rect').length, fora: !!s.querySelector('.dbfora'), larg: s.scrollWidth - s.clientWidth, larg2: document.documentElement.scrollWidth - innerWidth, inl: [...s.querySelectorAll('*')].some((e) => [...e.attributes].some((a) => /^on/.test(a.name))) }; });
  const benef = async (p, sel = '.cudest [data-action="cu-dest"].linkbtn') => { await p.tap(sel); await p.waitForSelector('.dbex'); await sleep(500); };
  const titulo = (p) => p.evaluate(() => (document.querySelector('.sheet h3') || {}).textContent || '');
  const foto = async (p, n, [W, , , tm], fim) => { if (!CAP) return; await p.evaluate((f) => { const s = document.getElementById('gsheet'); s.scrollTop = f ? s.scrollHeight : 0; }, !!fim); await sleep(250); await p.screenshot({ path: path.join(CAP, `${n}-${W}-${tm}.png`) }); };
  const semPlus = (t) => !/plus/i.test(t);

  const roda = async (T1, i) => {
    const n = `${T1[0]} ${T1[3]}: `, N = novos[i];
    try {
      /* antes de pedir */
      let p = await abre(N, T1), c = await cart(p); await foto(p, '1-antes-de-pedir-cartao', T1);
      check(n + 'cartão: título, preço do Painel, 1º mês grátis, botão amarelo e "Ver benefícios"', /Plano Destaque: seu curso na frente/.test(c.t) && /R\$ 29,90\/mês · 1º mês grátis/.test(c.t) && c.b === 'Quero o mês grátis' && c.cor === 'rgb(245, 179, 1)' && c.link, c);
      check(n + 'cartão não fala do Plus (venda fechada)', semPlus(c.t), c.t);
      await benef(p, '.cudest .btn'); let j = await jan(p); await foto(p, '2-janela-topo', T1); await foto(p, '2-janela-fim', T1, true);
      check(n + 'o botão do cartão abre a janela com 6 benefícios e "Como funciona"', j.tit === 'Plano Destaque' && j.ben === 6 && /Anuncie no Início/.test(j.t) && /Saiba mais/.test(j.t) && /até 3 por dia/.test(j.t) && /até 5 das 17 regiões/.test(j.t) && /O UniRad ativa o mês grátis/.test(j.t), j);
      check(n + 'preço: "R$ 29,90/mês depois do mês grátis" e nada some se vencer', /R\$ 29,90\/mês depois do mês grátis/.test(j.t) && /avisa antes de qualquer cobrança/.test(j.t) && /volta ao cartão compacto/.test(j.t), j.t);
      check(n + 'janela: sem Plus, sem Mercado Pago, sem rolagem para o lado, sem on...=', semPlus(j.t) && !/Mercado Pago/i.test(j.t) && j.larg <= 0 && j.larg2 <= 0 && !j.inl, j);
      check(n + 'a etiqueta do exemplo e a do texto são "Patrocinado"', j.etq === 'Patrocinado' && /etiqueta "Patrocinado"/.test(j.t) && !/Em destaque/.test(j.t), j.etq);
      /* deslizar e voltar */
      await p.evaluate(() => { document.getElementById('gsheet').scrollTop = 0; }); const g = await p.$eval('#grab', (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
      const cd = await p.context().newCDPSession(p), ev = (type, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: g[0], y }] });
      await ev('touchStart', g[1]); for (let y = g[1]; y < g[1] + 420; y += 30) { await ev('touchMove', y); await sleep(16); } await ev('touchEnd'); await sleep(800); const d1 = await titulo(p);
      await benef(p); await p.goBack(); await sleep(600); const d2 = await titulo(p);
      check(n + 'deslizar e voltar fecham a janela e voltam para Meus cursos', d1 === 'Meus cursos' && d2 === 'Meus cursos', [d1, d2]);
      /* erro, enviando, enviado */
      await benef(p); let modo = 'cai', solta; await p.route('**/api/feedback', async (rt) => { if (modo === 'cai') return rt.abort(); if (modo === 'chega') { await rt.fetch(); return rt.abort(); } await new Promise((x) => { solta = x; }); return rt.continue(); });
      await p.tap('#destPe .btn'); await p.waitForSelector('.dberr'); j = await jan(p); await foto(p, '3-erro', T1, true);
      check(n + 'sem internet: mensagem simples e "Tentar de novo"', j.b === 'Tentar de novo' && !j.off && /Sem conexão/.test(j.t), j);
      modo = 'espera'; await p.tap('#destPe .btn'); await p.waitForSelector('#destPe .btn[aria-busy]'); await sleep(200); j = await jan(p); await foto(p, '3-enviando', T1, true);
      check(n + 'enviando: "Enviando…" e botão desligado', /Enviando…/.test(j.b) && j.off, j.b);
      solta(); await p.waitForFunction(() => /Pedido enviado/.test((document.getElementById('destPe') || {}).textContent || '')); j = await jan(p); await foto(p, '4-pedido-enviado-janela', T1, true); check(n + 'pedido enviado: botão desligado na janela', j.b === 'Pedido enviado' && j.off, j);
      await p.goBack(); await sleep(600); c = await cart(p); await foto(p, '4-pedido-enviado-cartao', T1); check(n + 'pedido enviado: botão desligado no cartão', c.b === 'Pedido enviado' && c.off && c.link, c);
      check(n + 'sem erro na tela (novo)', !p.erros.length, p.erros); await p.context().close();
      p = await abre(N, T1); c = await cart(p); check(n + 'fechou e abriu de novo: o app lembra do pedido', c.b === 'Pedido enviado' && c.off, c); await p.context().close();
      /* ativo, últimos 5 dias, vencido */
      p = await abre(at, T1); c = await cart(p); await foto(p, '5-ativo-cartao', T1); check(n + `ativo: "Destaque ativo até ${dm(T.at)}", sem botão, com os cliques`, c.t.includes(`Destaque ativo até ${dm(T.at)}`) && !c.b && c.link && /37 cliques/.test(await p.innerText('.cumeu')), c);
      await benef(p); j = await jan(p); await foto(p, '5-ativo-janela', T1); check(n + 'ativo: a janela mostra a data, sem botão de pedir', j.t.includes(`Destaque ativo até ${dm(T.at)}`) && !j.b && !/Como funciona/.test(j.t), j); await p.context().close();
      p = await abre(fimm, T1); c = await cart(p); await foto(p, '6-ultimos-5-dias-cartao', T1); check(n + 'últimos 5 dias: aparece "Renovar"', /^Renovar por R\$\s29,90\/mês$/.test(c.b) && !c.off && /Faltam 5 dias/.test(c.t), c); await p.context().close();
      p = await abre(ven, T1); c = await cart(p); await foto(p, '7-vencido-cartao', T1); check(n + 'vencido: aviso, preço sem mês grátis, "Renovar" e contador trancado', c.t.includes(`Seu Destaque venceu em ${dm(T.ven)}`) && /^Renovar por R\$\s29,90\/mês$/.test(c.b) && !/grátis/.test(c.t) && /O contador é do plano Destaque/.test(await p.innerText('.cumeu')), c);
      await benef(p); j = await jan(p); await foto(p, '7-vencido-janela', T1); check(n + 'vencido: benefícios em cinza com cadeado e "Renovar"', j.fora && j.trava === 5 && /^Renovar por R\$\s29,90\/mês$/.test(j.b) && j.t.includes(`Seu Destaque venceu em ${dm(T.ven)}`), j);
      await p.tap('#destPe .btn'); await p.waitForSelector('.pgpreco'); await sleep(300); const pg = await p.innerText('#gsheet'); check(n + '"Renovar" abre a tela do Pix de sempre, com o preço do Painel e sem Plus', /R\$ 29,90/.test(pg) && semPlus(pg), pg);
      check(n + 'sem erro na tela (vencido)', !p.erros.length, p.erros); await p.context().close();
    } catch (e) { check(n + 'roteiro completo', false, String(e)); }
  };
  await Promise.all(TELAS.map(roda));

  try {
    const A = TELAS[0]; let p, c;
    p = await abre(ini, A); c = await cart(p); check('5 dias e 1 hora antes de vencer: ainda sem "Renovar"', !c.b, c); await p.context().close();
    p = await abre(pl, A); c = await cart(p); check('quem já tem Plus: vê só o valor que vai pagar, sem falar do Plus', /R\$ 14,95\/mês/.test(c.t) && semPlus(c.t), c); await p.context().close();
    /* a etiqueta da vitrine é a mesma da janela */
    p = await abre(E, A, false); await p.tap('[data-action="cu-vitrine"]:visible'); await p.waitForSelector('.cucard.dest .cutag'); const e = await p.evaluate(() => ({ tag: document.querySelector('.cucard.dest .cutag').textContent, meus: !!document.querySelector('[data-action="cu-meus"]') }));
    check('vitrine: a etiqueta do curso com Destaque é a mesma do exemplo', e.tag === 'Patrocinado', e); check('estudante continua sem "Meus cursos"', !e.meus); await p.context().close();
    /* preço: mudou no Painel, muda na tela */
    const outro = await conta('Vendedor Preço'); sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, created_at, updated_at, cliques) VALUES ('${crypto.randomUUID()}', 'pd-${st}-o', '${outro.id}', 'Curso de exemplo', 'Aulas curtas.', 'online', 9700, 'https://exemplo.com.br', 'aprovado', ${st}, ${st}, 0)`); await preco('45,50'); p = await abre(outro, A); c = await cart(p); await benef(p); const j = await jan(p);
    check('preço mudou no Painel: muda no cartão e na janela', /R\$ 45,50\/mês/.test(c.t) && /R\$ 45,50\/mês depois/.test(j.t) && !/29,90/.test(c.t + j.t), c);
    /* o pedido chegou mas a resposta se perdeu: tentar de novo não duplica */
    let v1 = 0; await p.route('**/api/feedback', async (rt) => { v1++; await rt.fetch(); return rt.abort(); }); await p.tap('#destPe .btn'); await p.waitForSelector('.dberr'); await p.tap('#destPe .btn'); await p.waitForFunction(() => /Pedido enviado/.test((document.getElementById('destPe') || {}).textContent || '')).catch(() => {});
    const ped = sql(`SELECT kind, text, done FROM feedback WHERE user_id = '${outro.id}'`); check('resposta perdida: tentar de novo não manda o pedido duas vezes', ped.length === 1 && v1 === 1 && ped[0].text === PEDIDO, ped); await p.context().close();
    const fb = (await F.q('GET', '/api/admin/feedback')).d.items || []; check('Painel: o pedido continua aparecendo como sugestão', fb.some((x) => x.kind === 'sugestao' && x.text === PEDIDO && x.who === 'Vendedor Preço'), fb.slice(0, 2));
    const pediu = async (q, x = '?pedido=1') => (await q.q('GET', '/api/cursos/meus' + x)).d.pediu;
    sql(`UPDATE feedback SET done = 1 WHERE user_id = '${outro.id}'`); const v = [await pediu(outro)]; sql(`UPDATE feedback SET created_at = ${st - 31 * DIA} WHERE user_id = '${outro.id}'`); v.push(await pediu(outro)); check('marcado como visto no Painel: lembra por 30 dias, depois pode pedir de novo', v[0] === true && v[1] === false, v);
    check('sem a pergunta da tela, o servidor nem procura o pedido', (await pediu(novos[0], '')) === false);
    r = await F.q('POST', `/api/cursos/vendedor/${novos[0].id}`, { destaque: 'ativar' }); p = await abre(novos[0], A); c = await cart(p); check('o fundador ativa o mês grátis: "Pedido enviado" vira "Destaque ativo"', r.d.gratis === true && /Destaque ativo até/.test(c.t) && !c.b, c); await p.context().close();
    await preco(''); p = await abre(ven, A); c = await cart(p); check('sem preço no Painel: nenhum valor inventado, botão desligado', !/R\$/.test(c.t) && c.off, c); await p.context().close();
  } catch (e) { check('segunda parte completa', false, String(e)); }
  await preco('29,90'); await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})();
