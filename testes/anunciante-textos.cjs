/* UniRad: TEXTOS DO ANUNCIANTE (v396). O plano Destaque diz que dá direito a anunciar no Início e até onde vai cada opção de região; anúncio
   recusado tem "Enviar de novo" e o motivo inteiro no sino; editar a publicação anunciada avisa antes; alcance atrasado, mês grátis já usado,
   Excluir, cor da borda e aviso de vencimento dizem o que de fato acontece. Só textos. No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/anunciante-textos.cjs (servidor local com --test-scheduled; LARGURA=390|360; TEMA=claro|escuro; CAPTURA=pasta) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = process.env.RAIZ || path.join(__dirname, '..'), CAP = process.env.CAPTURA || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).replace(/\s+/g, ' ').slice(0, 300) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DIA = 864e5, st = Date.now(), HOJE = Math.floor((st - 108e5) / DIA);
const sql = (q) => { for (let i = 0; ; i++) try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results; } catch (e) { if (i > 1) throw e; } };
const MOTIVO = 'O link abre uma página que pede cadastro antes de mostrar o curso. Troque por um endereço que abra direto na página da turma, com o preço e a data de início bem visíveis para quem tocar. FIM';
const U = 'https://exemplo.com.br/turma';

(async () => {
  const br = await chromium.launch(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext(), r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `tx${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'segredo123', consent: true, fill: 5000, anon: false } });
    if (r.status() >= 300) throw new Error('conta: ' + r.status() + ' ' + (await r.text()).slice(0, 200));
    const u = (await r.json()).user, ck = { name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], url: B, secure: false }; await c.clearCookies(); await c.addCookies([ck]);
    return { id: u.id, ck, q: async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; } };
  };
  sql('DELETE FROM pw_log; DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM vendedores; DELETE FROM notifications; UPDATE users SET is_admin = 0');
  const lia = await conta('Lia Moraes'), nova = await conta('Nina Prates'), usou = await conta('Rui Sala'), cinco = await conta('Caio Duarte'), zero = await conta('Bia Nunes'), fim = await conta('Otto Reis'), adm = await conta('Davi Melo');
  const curso = (u, n) => `INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, created_at, updated_at) VALUES ('${crypto.randomUUID()}', 'tx${n}-${st}', '${u.id}', 'Tomografia do zero', 'Curso de exemplo.', 'online', 9700, 'https://exemplo.com.br/curso', 'aprovado', ${st}, ${st})`;
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${adm.id}'; UPDATE users SET presenca_perguntada = 1; ${[lia, nova, cinco, zero, fim].map(curso).join('; ')}; INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${lia.id}', ${st + 20 * DIA}, 1), ('${usou.id}', ${st - 40 * DIA}, 1), ('${cinco.id}', ${st + 4.5 * DIA}, 1), ('${zero.id}', ${st + 0.5 * DIA}, 1), ('${fim.id}', ${st - 0.5 * DIA}, 1)`);
  const cid = sql(`SELECT id FROM cursos WHERE user_id = '${lia.id}'`)[0].id;
  const post = async (text) => (await lia.q('POST', '/api/posts', { text, cat: 'geral', scope: 'brasil', anon: false })).d.id;
  const comum = await post('Bom plantão para todo mundo.'), pRec = await post('Oficina de posicionamento no sábado.'), pAr = await post('Turma nova de tomografia em fevereiro.');
  const aprova = async (id) => { const x = ((await adm.q('GET', '/api/anuncios/admin')).d.fila || []).find((y) => y.id === id); return adm.q('POST', `/api/anuncios/${id}/decisao`, { acao: 'aprovar', v: x && x.v }); };
  const cria = async (d) => (await lia.q('POST', '/api/anuncios', { botao: 'Saiba mais', onde: 'br', lugares: ['inicio', 'status'], ...d })).d.id;
  const aPost = await cria({ tipo: 'post', alvo: pAr, destino: U }), aCurso = await cria({ tipo: 'curso', alvo: cid }), aRec = await cria({ tipo: 'post', alvo: pRec, destino: U });
  await aprova(aPost); await aprova(aCurso); check('o anúncio é recusado com motivo', (await adm.q('POST', `/api/anuncios/${aRec}/decisao`, { acao: 'recusar', motivo: MOTIVO })).s === 200);
  const aVid = crypto.randomUUID(), aLink = crypto.randomUUID();
  sql(`INSERT INTO anuncios (id, user_id, tipo, alvo, botao, destino, onde, estado, criado_em) VALUES ('${aVid}', '${lia.id}', 'video', 'video/x|foto/x|12', 'Saiba mais', '${U}', 'BR|s', 'pausado', ${st}), ('${aLink}', '${lia.id}', 'link', '${U}', 'Saiba mais', '${U}', 'BR', 'recusado', ${st}); INSERT INTO anuncio_dias (anuncio_id, dia, vistas, toques) VALUES ('${aCurso}', ${HOJE - 1}, 40, 2)`);

  /* 16: o aviso de vencimento, pela rotina de verdade */
  await (await br.newContext()).request.get(B + '/__scheduled?cron=' + encodeURIComponent('0 11 * * *')); await sleep(2500);
  await adm.q('POST', `/api/admin/vendedores/${fim.id}`, { destaque: 'lembrar' });
  const av = async (u) => ((await u.q('GET', '/api/notifications?full=1')).d.items || []).filter((x) => /^dest/.test(x.type));
  for (const [u, t, d] of [[cinco, 'dest5', /vence em 5 dias.*anúncios saem do ar/], [zero, 'dest0', /vence hoje.*anúncios saem do ar/], [fim, 'destx', /venceu.*anúncios saíram do ar/]]) { const l = await av(u), x = l.find((y) => y.type === t); check(`aviso de vencimento (${t}): os anúncios saem do ar, texto inteiro`, x && d.test(x.snippet) && /\.$/.test(x.snippet) && x.snippet.length <= 100 && d.test(x.text), l.map((y) => [y.type, y.snippet, y.text])); }

  const roda = async (lar, tema) => {
    const T = `${lar} ${tema}: `;
    const abre = async (q, cor) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: lar, height: 780 }, defaultBrowserType: undefined, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: CAP ? 2 : 1 }); await c.addCookies([q.ck]);
      await c.addInitScript(([t, r]) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-theme': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027', ...(r ? { 'unirad-cor': r } : {}) })) try { localStorage.setItem(a, v); } catch {} }, [tema, cor]);
      await c.route((u) => u.pathname === '/app.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8') + '\nwindow.__t = { ui, render, openModal, ptCarrega, abrePagar };' }));
      const p = await c.newPage(); p.setDefaultTimeout(9000); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); await p.goto(B + '/');
      await p.waitForFunction(() => window.__t && __t.ui.posts && __t.ui.posts.length && !document.querySelector('.splash')); await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, tema); await sleep(600);
      p.foto = async (n) => { if (CAP) { await sleep(450); await p.screenshot({ path: path.join(CAP, `${n}-${lar}-${tema}.png`), animations: 'disabled' }); } };
      p.toca = (s) => p.evaluate((x) => { const e = document.querySelector(x); if (!e) throw new Error('sem ' + x); e.click(); }, s); p.tx = (s = '#gsheet') => p.evaluate((x) => (document.querySelector(x) || { innerText: '' }).innerText, s);
      p.cabe = () => p.evaluate(() => { const s = document.querySelector('#gsheet'); return !s || s.scrollWidth <= s.clientWidth + 1; }); p.vai = (s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) e.scrollIntoView({ block: 'center' }); }, s); return p;
    };
    const destaque = async (p) => { await p.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'cu-vitrine'; b.style.display = 'none'; document.querySelector('main').appendChild(b); b.click(); }); await p.waitForSelector('[data-action=cu-meus]'); await p.toca('[data-action=cu-meus]'); await p.waitForSelector('.cudest [data-action=cu-dest]'); await p.toca('.cudest [data-action=cu-dest]'); await p.waitForSelector('.dbd'); await sleep(400); };
    let p = await abre(nova), t;
    await destaque(p); t = await p.tx();
    check(T + '6: o plano diz que dá direito a anunciar no Início', /Anuncie no Início/.test(t), t); check(T + '7: região de cada coisa, como o app faz', /Anúncio: sua região ou o Brasil todo/.test(t) && /até 5 das 17 regiões/.test(t), t);
    const borda = () => p.evaluate(() => { const c = getComputedStyle(document.querySelector('.dbd')).borderTopColor.match(/\d+/g).map(Number), [r, g, b] = c; return Math.max(r, g, b) - Math.min(r, g, b) < 30 ? 'cinza' : b > r && b > g ? 'azul' : g > r ? 'verde' : 'amarela'; });
    check(T + '15: a borda do texto é a da tela (azul)', (await borda()) === 'azul' && /borda azul/.test(t), [await borda(), t]); check(T + '13: quem não usou ainda vê o mês grátis', /Quero o mês grátis/.test(t)); check(T + 'a janela do plano cabe', await p.cabe()); await p.foto('01-plano');
    for (const [cor, nome] of [['chumbo', 'cinza'], ['fluoroscopia', 'verde']]) { await p.evaluate((c) => { document.documentElement.dataset.cor = c; __t.render(); }, cor); await sleep(250); t = await p.tx(); check(T + `15: com o tema ${cor}, o texto acompanha a cor`, (await borda()) === nome && t.includes('borda ' + nome), [await borda(), t.match(/borda \S+/)]); }
    await p.context().close();

    p = await abre(usou); await p.evaluate(() => { __t.openModal('ptpainel'); __t.ptCarrega(); }); await p.waitForSelector('#gsheet .cudest'); t = await p.tx(); check(T + '13: quem já usou não vê "1º mês grátis" no painel', !/mês grátis/.test(t) && /Cadastr/.test(t), t); await p.foto('02-gratis-usado'); await p.context().close();

    p = await abre(lia); const painel = async () => { await p.evaluate(() => { __t.openModal('ptpainel'); __t.ptCarrega(); }); await p.waitForSelector(`.ptbl[data-id="${aPost}"]`); await sleep(300); };
    await painel(); t = await p.tx(`.ptbl[data-id="${aCurso}"]`); check(T + '12: alcance atrasado: até 15 minutos', /podem demorar até 15 minutos/.test(t) && !/próxima aparição/.test(t), t); await p.vai(`.ptbl[data-id="${aCurso}"] .ptk`); await p.foto('03-alcance');
    t = await p.tx(`.ptbl[data-id="${aRec}"]`); check(T + '8: o painel diz como enviar de novo', /Enviar de novo/.test(t), t); check(T + 'o painel cabe', await p.cabe()); await p.vai(`.ptbl[data-id="${aRec}"] .ptad`); await p.foto('04-recusado');
    for (const [id, n, r] of [[aPost, 'publicação', /publicação continua.*com as reações e os comentários/], [aCurso, 'curso', /reações e os comentários do anúncio somem de vez\. O curso continua/], [aVid, 'vídeo', /vídeo também é apagado/], [aLink, 'botão do status', /botão sai do seu status.*O status continua/]]) {
      await p.toca(`.ptbl[data-id="${id}"] [data-action=pt-exclui]`); await p.waitForFunction(() => /Excluir este anúncio\?/.test(document.body.innerText)); await sleep(250); t = await p.evaluate(() => document.body.innerText.split('Excluir este anúncio?').pop().replace(/\s+/g, ' ')); check(T + `14: Excluir ${n}: o que some e o que fica`, r.test(t), t.slice(0, 260)); await p.foto('05-excluir-' + n.slice(0, 5).replace(/[çí]/g, 'c'));
      await p.goBack(); await sleep(350); if (!(await p.$(`.ptbl[data-id="${aPost}"]`))) await painel();
    }
    await p.toca(`.ptbl[data-id="${aRec}"] [data-action=pt-edita]`); await p.waitForSelector('#ptEnv'); t = await p.tx(); check(T + '8: recusado: o botão é "Enviar de novo"', (await p.innerText('#ptEnv')) === 'Enviar de novo' && /confere de novo antes/.test(t), await p.innerText('#ptEnv')); await p.vai('#ptEnv'); await p.foto('06-enviar-de-novo');
    check(T + '13: quem já usou não vê "1º mês grátis" no anúncio', !/mês grátis/.test(t) && /O anúncio vale enquanto o plano estiver ativo/.test(t), t); await p.goBack(); await sleep(350); if (!(await p.$(`.ptbl[data-id="${aPost}"]`))) await painel();
    await p.toca(`.ptbl[data-id="${aPost}"] [data-action=pt-edita]`); await p.waitForSelector('#ptEnv'); check(T + 'no ar: o botão continua "Salvar"', (await p.innerText('#ptEnv')) === 'Salvar'); check(T + 'sem erro', !p.erros.length, p.erros); await p.context().close();

    p = await abre(lia); const edita = async (id) => { await p.waitForSelector(`article:not([data-ad]) [data-action=menu-post][data-id="${id}"]`, { state: 'attached' }); await p.toca(`article:not([data-ad]) [data-action=menu-post][data-id="${id}"]`); await p.waitForSelector('[data-action=menu-edit]').catch(async (e) => { if (CAP) await p.screenshot({ path: path.join(CAP, 'dbg.png') }); throw new Error('menu: ' + (await p.evaluate(() => JSON.stringify([window.__t.ui.menu, window.__t.ui.modal])))); }); await p.toca('[data-action=menu-edit]'); await p.waitForSelector('form[data-form=edit]'); await sleep(300); return p.tx('form[data-form=edit]'); };
    await sleep(900); /* a lista assenta antes do toque */
    t = await edita(pAr); check(T + '10: editar publicação anunciada avisa antes de salvar', /é um anúncio seu/.test(t) && /sai do ar e volta para a conferência/.test(t), t); check(T + '10: cabe', await p.cabe()); await p.foto('07-editar');
    await p.toca('form[data-form=edit] [data-action=close-modal]'); await sleep(350); check(T + '10: publicação comum não tem aviso', !/anúncio/.test(await edita(comum))); await p.context().close();

    p = await abre(lia); await p.evaluate(() => { const b = document.querySelector('[data-action=open-notifs]'); b.click(); }); await p.waitForSelector('.nrow'); await sleep(700);
    const s = await p.evaluate(() => { const e = [...document.querySelectorAll('.ntxt2')].find((x) => /não está no ar\. Motivo/.test(x.textContent)); if (!e) return null; e.scrollIntoView({ block: 'center' }); return { fim: /FIM/.test(e.textContent), corta: e.scrollHeight > e.clientHeight + 1, sobra: e.scrollWidth > e.clientWidth + 1 }; });
    check(T + '9: o motivo da recusa aparece inteiro no sino', s && s.fim && !s.corta && !s.sobra, s); await p.foto('08-sino'); check(T + 'sem erro no sino', !p.erros.length, p.erros); await p.context().close();

    p = await abre(fim); await p.evaluate(() => document.querySelector('[data-action=open-notifs]').click()); await p.waitForSelector('.nrow'); await sleep(600); t = await p.evaluate(() => document.body.innerText); check(T + '16: aviso de vencimento no sino', /anúncios saíram do ar/.test(t) && (await p.evaluate(() => [...document.querySelectorAll('.ntxt2')].filter((e) => /Destaque/.test(e.textContent)).every((e) => e.scrollHeight <= e.clientHeight + 1))), t.slice(-300)); await p.foto('09-vencimento');
    await p.evaluate(() => { __t.abrePagar('destaque'); }); await p.waitForSelector('.pgben'); t = await p.tx(); check(T + '6, 7 e 15 na tela de compra', /Anuncie no Início/.test(t) && /até 5 das 17 regiões/.test(t) && /borda azul/.test(t), t); await p.foto('10-compra'); await p.context().close();
  };
  const casos = []; for (const l of process.env.LARGURA ? [Number(process.env.LARGURA)] : [390, 360]) for (const t of process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro']) casos.push([l, t]);
  for (const [l, t] of casos) try { await roda(l, t); } catch (e) { check(`${l} ${t}: roteiro sem parar`, false, e.message); }
  /* 10, no servidor: o que o aviso diz é o que acontece */
  await lia.q('PATCH', '/api/posts/' + pAr, { text: 'Turma nova de tomografia em março.' }); check('editar mesmo tira do ar e volta para a conferência', sql(`SELECT estado FROM anuncios WHERE id = '${aPost}'`)[0].estado === 'fila');
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FALHA parou com erro:', e); process.exit(1); });
