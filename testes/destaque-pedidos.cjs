/* UniRad: PEDIDOS DE DESTAQUE (v394). Quem não tem curso é levado a cadastrar; depois do mês grátis, "Renovar por R$ 29,90/mês" pelo Pix manual;
   plano vencido mostra "Plano vencido" e o anúncio não aparece para ninguém; o pedido (novo ou renovação) chega em Painel do fundador › Cursos,
   com Ativar, Dar mais 1 mês e Recusar, e o fundador recebe no máximo 1 aviso por dia. No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/destaque-pedidos.cjs (servidor local; PARTE=servidor|tela; CAPTURA=pasta). A chave Pix é de mentira e só existe no banco local. */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = process.env.RAIZ || path.join(__dirname, '..'), P = process.env.PARTE || '', CAP = process.env.CAPTURA || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i) || '').slice(0, 400) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DIA = 86400000, st = Date.now(), CHAVE = '00000000-0000-4000-8000-000000000000';
const sql = (q) => { for (let i = 0; ; i++) try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results; } catch (e) { if (i > 1) throw e; } };
const PEDIDO = 'Quero o plano Destaque para os meus cursos (pedido feito em Meus cursos).';

(async () => {
  const br = await chromium.launch(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `dp${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; if (r.status() === 429) sql('DELETE FROM pw_log'); await sleep(200); }
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };
    return { id: u.id, nome, ck, q };
  };
  const TELAS = [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']];
  sql("DELETE FROM pw_log; DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM vendedores; DELETE FROM cursos; DELETE FROM feedback; DELETE FROM pedidos; DELETE FROM notifications; UPDATE users SET is_admin = 0; DELETE FROM config WHERE k IN ('cursos:destaque_preco', 'destaque:aviso')");
  const nomes = ['Davi Melo', 'Nina Prates', 'Caio Duarte', 'Rui Sala', 'Beto Prado', 'Lia Nunes'], [F, N, C, R, V, O] = await Promise.all(nomes.map(conta));
  const curso = (q, n, estado = 'aprovado') => `INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, created_at, updated_at, cliques) VALUES ('${crypto.randomUUID()}', 'dp-${st}-${n}', '${q.id}', 'Tomografia do zero', 'Aulas curtas, só para o teste.', 'online', 9700, 'https://exemplo.com.br/curso', '${estado}', ${st}, ${st}, 5)`;
  const vence = (q, t) => `INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${q.id}', ${t}, 1) ON CONFLICT (user_id) DO UPDATE SET destaque_ate = excluded.destaque_ate, gratis_usado = 1`;
  sql([`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`, 'UPDATE users SET presenca_perguntada = 1', `INSERT INTO config (k, v) VALUES ('pix:chave', '${CHAVE}') ON CONFLICT (k) DO UPDATE SET v = excluded.v`,
    curso(C, 1), curso(R, 2), curso(V, 3), vence(R, st - 2 * DIA), vence(V, st + 20 * DIA)].join('; '));
  await sleep(Number(process.env.ESPERA || 61000)); /* quem é o fundador fica 1 minuto na memória do servidor */
  const pede = (q) => q.q('POST', '/api/feedback', { kind: 'sugestao', text: PEDIDO }), meus = async (q) => (await q.q('GET', '/api/cursos/meus?pedido=1')).d, painel = async () => (await F.q('GET', '/api/cursos/admin')).d;
  const sino = (q, t) => sql(`SELECT snippet FROM notifications WHERE user_id = '${q.id}' AND snippet LIKE '%${t}%'`).length;
  const post = async (q, text) => (await q.q('POST', '/api/posts', { text, cat: 'geral', scope: 'brasil', anon: false })).d.id;
  const anuncia = async (q, alvo) => q.q('POST', '/api/anuncios', { tipo: 'post', alvo, botao: 'Saiba mais', destino: 'https://exemplo.com.br/turma', onde: 'br', lugares: ['inicio', 'status'] });
  const vez = async (q) => ((await q.q('GET', '/api/anuncios')).d.anuncios || []).length;
  const pc = await post(V, 'Turma de janeiro aberta: tomografia do zero.'), pn = await post(N, 'Plantão de dúvidas toda quarta.'), pr = await post(R, 'Últimas vagas da turma de janeiro.');

  if (P !== 'tela') {
    /* 1) sem curso */
    let r = await pede(N); check('sem curso: o pedido não entra e diz para cadastrar o curso', r.s === 409 && /Cadastre seu curso para anunciar/.test(r.d.error), r);
    check('sem curso: Meus cursos sabe disso', (await meus(N)).semCurso === true && !(await meus(C)).semCurso);
    sql(vence(N, st + 9 * DIA)); r = await anuncia(N, pn); check('sem curso: nem com o plano ativo dá para anunciar', r.s === 403 && /Cadastre seu curso/.test(r.d.error), r); sql(`DELETE FROM vendedores WHERE user_id = '${N.id}'`);
    sql(`INSERT INTO feedback (id, user_id, kind, text, done, created_at) VALUES ('${crypto.randomUUID()}', '${N.id}', 'sugestao', '${PEDIDO}', 0, ${st - 5 * DIA})`);
    let L = (await painel()).pedidos || [], x = L.find((y) => y.user === N.id); check('pedido antigo de quem não tem curso aparece para o fundador, marcado', !!x && x.semCurso === true, L);
    r = await F.q('POST', `/api/cursos/vendedor/${N.id}`, { destaque: 'ativar' }); check('o fundador não ativa quem não tem curso', r.s === 409, r);
    sql(curso(N, 9, 'analise')); x = ((await painel()).pedidos || []).find((y) => y.user === N.id); check('cadastrou o curso: o pedido antigo fica pronto para ativar', !!x && !x.semCurso, x);
    /* 4) pedidos e o aviso */
    r = await pede(C); const r2 = await pede(C); check('com curso: pede, e repetir não duplica', r.s === 201 && r2.s === 201 && sql(`SELECT 1 AS x FROM feedback WHERE user_id = '${C.id}'`).length === 1, [r, r2]);
    check('aviso no sino do fundador', sino(F, 'pedido de Destaque') === 1); check('quem pede não recebe aviso do próprio pedido', sino(C, 'pedido de Destaque') === 0);
    sql(`UPDATE feedback SET done = 1 WHERE user_id = '${C.id}'`); check('"Resolvido" em Mais não faz o pedido sumir de Cursos', ((await painel()).pedidos || []).some((y) => y.user === C.id));
    /* 2) renovar: preço e Pix da Loja */
    const pf = (await painel()).preco; check('preço sem mexer no banco: R$ 29,90', pf === 2990, pf); r = (await R.q('GET', '/api/selo/compra')).d; check('a tela de pagar mostra o preço e a chave guardada no Painel', r.chave === CHAVE && r.destaque && r.destaque.centavos === 2990, r);
    r = await R.q('POST', '/api/selo/pedido', { plano: 'destaque', pagador: 'Rui S' }); check('"Já paguei" cria o pedido de R$ 29,90', r.s === 201 && r.d.pedido && r.d.pedido.centavos === 2990, r); const cod = (r.d.pedido || {}).id;
    check('continua 1 aviso só no dia', sino(F, 'pedido de Destaque') === 1); check('o plano NÃO é ativado sozinho', !(await meus(R)).vendedor.destaque && (await meus(R)).pagando === true);
    x = ((await painel()).pedidos || []).find((y) => y.pix === cod); check('a renovação aparece em Pedidos de Destaque', !!x && x.centavos === 2990 && x.pagador === 'Rui S', x);
    r = await F.q('POST', `/api/cursos/vendedor/${R.id}`, { destaque: 'ativar' }); check('com Pix para conferir, "Renovar" da outra lista não dá um segundo mês', r.s === 409, r);
    r = await F.q('POST', '/api/admin/selos/pedido', { id: cod, acao: 'ativar' }); const ate = (await meus(R)).vendedor.destaque; check('o fundador confirma: 30 dias', r.s === 200 && Math.abs(ate - Date.now() - 30 * DIA) < 60000, [r, ate]);
    sql("UPDATE config SET v = '2020-01-01' WHERE k = 'destaque:aviso'"); sql(vence(O, st - DIA)); sql(curso(O, 7)); await O.q('POST', '/api/selo/pedido', { plano: 'destaque' }); check('no outro dia, avisa de novo', sino(F, 'pedido de Destaque') === 2);
    /* recusar: recebe o motivo e pode pedir de novo */
    r = await F.q('POST', `/api/cursos/vendedor/${C.id}`, { destaque: 'recusar', motivo: '' }); check('recusar pede o motivo', r.s === 400, r);
    r = await F.q('POST', `/api/cursos/vendedor/${C.id}`, { destaque: 'recusar', motivo: 'Falta a foto do curso' }); check('recusado: a pessoa recebe o motivo e pode pedir de novo na hora', r.s === 200 && sino(C, 'Falta a foto do curso') === 1 && (await meus(C)).pediu === false && !((await painel()).pedidos || []).some((y) => y.user === C.id), r);
    await pede(C); r = await F.q('POST', `/api/cursos/vendedor/${C.id}`, { destaque: 'ativar' }); check('ativar: mês grátis, e o pedido sai da lista', r.d.gratis === true && !((await painel()).pedidos || []).some((y) => y.user === C.id) && !sql(`SELECT 1 AS x FROM feedback WHERE user_id = '${C.id}' AND done = 0`).length, r);
    /* 3) plano vencido não aparece para ninguém, nem com a memória de 3 minutos */
    r = await anuncia(V, pc); const fl = ((await F.q('GET', '/api/anuncios/admin')).d.fila || [])[0] || {}; await F.q('POST', `/api/anuncios/${r.d.id}/decisao`, { acao: 'aprovar', v: fl.v }); const antes = await vez(N); sql(vence(V, Date.now() - 1000));
    check('no ar: aparece. Venceu: some na hora', antes === 1 && (await vez(O)) === 0, [antes, r]); const fi = JSON.stringify((await O.q('GET', '/api/stories')).d); check('vencido também não aparece no status', !fi.includes(r.d.id));
    check('sem login ninguém vê os pedidos, e quem não é fundador também não', (await C.q('GET', '/api/cursos/admin')).s === 403);
    /* apagar o preço no Painel continua fechando a venda */
    await F.q('PUT', '/api/cursos/admin/preco', { preco: '' }); r = (await painel()).preco; await F.q('PUT', '/api/cursos/admin/preco', { preco: '29,90' }); check('preço apagado no Painel: "a definir"; salvo de novo: R$ 29,90', r === null && (await painel()).preco === 2990, r);
  }

  if (P !== 'servidor') {
    if (CAP) fs.mkdirSync(CAP, { recursive: true });
    const abre = async (q, [W, T]) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: 844 }, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: CAP ? 2 : 1 }); await c.addCookies([q.ck]);
      await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-theme': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_relatou: '1', unirad_ofc_sg: '1' })) localStorage.setItem(a, v); }, T);
      const p = await c.newPage(); p.setDefaultTimeout(9000); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('article.post') && !document.querySelector('.splash')); await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, T); await sleep(700);
      p.foto = async (n, sel) => { if (!CAP) return; if (sel) await p.evaluate((s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel); await sleep(350); await p.screenshot({ path: path.join(CAP, `${n}-${W}-${T}.png`), animations: 'disabled' }); }; return p;
    };
    const mc = async (p) => { await p.click('[data-action="cu-vitrine"]:visible'); await p.click('[data-action=cu-meus]'); await p.waitForSelector('.cudest'); await sleep(400); }, tx = (p, s) => p.innerText(s).then((t) => t.replace(/\s+/g, ' ')).catch(() => '');
    const fund = async (T) => { const p = await abre(F, T); await p.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'open-admin'; document.querySelector('main').appendChild(b); b.click(); }); await p.click('[data-action=adm-tab][data-v=cur]'); await p.waitForSelector('#cuPrecoIn'); await sleep(400); return p; };
    const lado = (p) => p.evaluate(() => { const s = document.getElementById('gsheet'); return s.scrollWidth - s.clientWidth <= 1 && document.documentElement.scrollWidth <= innerWidth; });
    sql([`DELETE FROM cursos WHERE user_id = '${N.id}'`, `DELETE FROM feedback`, 'DELETE FROM pedidos', 'DELETE FROM anuncios', `DELETE FROM vendedores WHERE user_id IN ('${N.id}', '${C.id}', '${O.id}')`, vence(R, st - 2 * DIA),
      `INSERT INTO anuncios (id, user_id, tipo, alvo, botao, destino, onde, estado, criado_em, decidido_em) VALUES ('${crypto.randomUUID()}', '${R.id}', 'post', '${pr}', 'Saiba mais', 'https://exemplo.com.br/turma', 'BR', 'ar', ${st}, ${st})`,
      `INSERT INTO feedback (id, user_id, kind, text, done, created_at) VALUES ('${crypto.randomUUID()}', '${C.id}', 'sugestao', '${PEDIDO}', 0, ${Date.now() - 3600000})`, `INSERT INTO pedidos (id, user_id, produto, plano, meses, centavos, gratis, pagador, situacao, criado_em) VALUES ('UR-AB23', '${O.id}', 'curso', 'destaque', 1, 2990, 0, 'Lia N', 'aguardando', ${Date.now() - 7200000})`, curso(O, 8), vence(O, st + 2 * DIA)].join('; '));
    await Promise.all(TELAS.map(async (T) => {
      const n = `${T[0]} ${T[1]}: `;
      try {
        let p = await abre(N, T), t; await mc(p); t = await tx(p, '.cudest'); await p.foto('1-sem-curso');
        check(n + 'sem curso: "Cadastre seu curso para anunciar" e nenhum pedido solto', /Cadastre seu curso para anunciar/.test(t) && /Cadastrar curso/.test(t) && !/Quero o mês grátis/.test(t), t);
        await p.click('.ptent'); await p.waitForFunction(() => !/Meus cursos/.test(document.querySelector('.sheet h3').textContent)); await sleep(700); t = await tx(p, '#gsheet'); await p.foto('2-sem-curso-painel'); check(n + 'o Painel do anunciante diz o mesmo, com o botão', /Cadastre seu curso para anunciar/.test(t) && !/Criar anúncio/.test(t), t);
        await p.click('#gsheet [data-action="cu-novo"]'); await p.waitForSelector('.sheet form'); check(n + 'o botão abre o cadastro do curso', /Divulgar meu curso/.test(await tx(p, '.sheet h3'))); await p.goBack(); await sleep(600); check(n + 'voltar: um passo, no Painel do anunciante', /Painel do anunciante/.test(await tx(p, '.sheet h3')) && !p.erros.length, p.erros); await p.context().close();
        p = await abre(R, T); await mc(p); const bt = await p.$eval('.cudest .btn', (e) => [e.textContent.trim(), e.disabled]); await p.foto('3-renovar'); check(n + '"Renovar por R$ 29,90/mês" ligado', /^Renovar por R\$\s29,90\/mês$/.test(bt[0]) && !bt[1], bt);
        const linha = (s) => p.$eval(s + ' .dbcom', (e) => { const c = getComputedStyle(e), m = getComputedStyle(e.closest('.cudest, .dbpreco').querySelector('.muted:not(.dbcom)')); return [e.textContent, c.fontSize === m.fontSize && c.color === m.color, e.scrollWidth <= e.parentElement.clientWidth]; }).catch(() => []), COM = 'O UniRad está no começo: o alcance cresce com a comunidade. Você acompanha os números reais no painel.';
        t = await linha('.cudest'); check(n + 'aviso "está no começo" no cartão, letra pequena e cor suave', t[0] === COM && t[1] && t[2], t); await p.click('.cudest [data-action="cu-dest"]'); await p.waitForSelector('.dbex'); await sleep(400); t = await linha('.dbpreco'); await p.foto('12-beneficios', '.dbpreco'); check(n + 'o mesmo aviso em "Ver benefícios"', t[0] === COM && t[1] && t[2] && (await lado(p)), t); await p.goBack(); await sleep(500);
        await p.click('.ptent'); await p.waitForSelector('.ptbl'); await sleep(500); t = await tx(p, '.ptbl .ptest'); const cor = await p.$eval('.ptbl .ptest', (e) => getComputedStyle(e).color); await p.foto('4-plano-vencido');
        check(n + 'selo "Plano vencido", cor de aviso', t === 'Plano vencido' && cor === (T[1] === 'escuro' ? 'rgb(251, 191, 36)' : 'rgb(180, 83, 9)'), [t, cor]); check(n + 'botão de renovar no alto e no anúncio, sem rolar para o lado', (await p.$$('#gsheet [data-action="pg-destaque"]')).length === 2 && (await lado(p)));
        await p.click('#gsheet [data-action="pg-destaque"]'); await p.waitForSelector('.pgpreco'); await sleep(300); await p.foto('5-renovar-plano'); await p.click('[data-action="pg-pix"]'); await p.waitForSelector('.pgchave'); await sleep(300); t = await tx(p, '#gsheet'); await p.foto('6-pix'); check(n + 'Pix: valor, chave, código e "Já paguei"', /R\$\s29,90/.test(t) && t.includes(CHAVE) && /UR-[A-Z0-9]{4}/.test(t) && /Já paguei/.test(t), t);
        for (let i = 0; i < 3; i++) { await p.goBack(); await sleep(450); } check(n + 'voltar: um passo de cada vez, até Meus cursos', /Meus cursos/.test(await tx(p, '.sheet h3')) && !p.erros.length, p.erros); await p.context().close();
        p = await fund(T); t = await tx(p, '#destPed'); await p.foto('7-pedidos'); check(n + 'Painel › Cursos: "Pedidos de Destaque (2)" com Ativar, Dar mais 1 mês e Recusar', /Pedidos de Destaque \(2\)/.test(t) && /Ativar/.test(t) && /Dar mais 1 mês/.test(t) && /Recusar/.test(t) && /UR-AB23/.test(t), t); check(n + 'a lista do fundador avisa do plano vencido', /plano vencido, não aparece/.test(await tx(p, '#gsheet')));
        await p.click('#destPed .cuped:last-child [data-action="adm-cu-dp-rec"]'); await sleep(300); await p.foto('8-recusar'); check(n + 'Recusar abre o motivo', !!(await p.$('#destMotTx')) && (await lado(p))); await p.click('#destPed [data-action="adm-cu-dp-rec"][data-id=""]'); await sleep(200);
        await p.click('#destPed [data-action="adm-cu-dp-ok"]'); await sleep(600); t = await tx(p, 'body'); await p.foto('9-confirmar'); check(n + 'Dar mais 1 mês pergunta se o Pix caiu', /O Pix já caiu na sua conta\?/.test(t) && !p.erros.length, p.erros); await p.context().close();
      } catch (e) { check(n + 'roteiro completo', false, String(e)); }
    }));
    /* de ponta a ponta, tocando */
    try {
      const T = TELAS[0]; let p = await abre(R, T); await mc(p); await p.click('.cudest [data-action="pg-destaque"]'); await p.click('[data-action="pg-pix"]'); await p.waitForSelector('#pgPag'); await p.fill('#pgPag', 'Rui S'); await p.click('[data-action="pg-enviar"]'); await p.waitForFunction(() => /Pagamento em conferência|aguardando conferência/.test(document.getElementById('gsheet').textContent)); await sleep(500); await p.foto('10-enviado'); check('"Já paguei": a tela mostra que está em conferência', true); await p.context().close();
      p = await fund(T); const c = p.locator('#destPed .cuped', { hasText: 'Rui Sala' }); await c.locator('[data-action="adm-cu-dp-ok"]').click(); await sleep(500); await p.getByRole('button', { name: 'Caiu, dar 1 mês' }).click(); await p.waitForFunction(() => !/Rui Sala/.test(document.getElementById('destPed').textContent)); check('o fundador confirma e o plano volta', !!(await meus(R)).vendedor.destaque);
      await p.locator('#destPed .cuped', { hasText: 'Caio Duarte' }).locator('[data-action="adm-cu-dp-ok"]').click(); await p.waitForFunction(() => !/Caio Duarte/.test(document.getElementById('destPed').textContent)); check('Ativar dá o mês grátis', !!(await meus(C)).vendedor.destaque); await p.foto('11-pedidos-depois'); await p.context().close();
      p = await abre(R, T); await mc(p); await p.click('.ptent'); await p.waitForSelector('.ptbl'); await sleep(400); check('renovado: o anúncio volta a "No ar"', (await tx(p, '.ptbl .ptest')) === 'No ar' && !(await p.$('.ptren'))); await p.context().close();
    } catch (e) { check('ponta a ponta', false, String(e)); }
  }
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})();
