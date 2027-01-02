/* UniRad: O DONO VÊ O PRÓPRIO ANÚNCIO e FREQUÊNCIA COM INTERAÇÃO (v384). No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/anuncio-dono-frequencia.cjs (servidor local; PARTE=servidor|tela; TEMA=claro|escuro; LARGURA=390|360; CAPTURA=pasta) */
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
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `df${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; if (r.status() === 429) sql('DELETE FROM pw_log'); }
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

  if (P !== 'tela') {
    console.log('\n== o dono vê o próprio anúncio ==');
    let f = await feed(lia), s = await fileira(lia); check('conta comum: vê o próprio no Início', f.some((x) => x.id === ip && x.meu), f.map((x) => x.id)); check('conta comum: e no status', s.some((x) => x.id === ip && x.meu && x.venda), s);
    f = await feed(adm, true); s = await fileira(adm, true); check('atuando como UniRad: vê a Colinha no Início', f.some((x) => x.id === il && x.meu), f); check('atuando como UniRad: e no status', s.some((x) => x.id === il && x.meu && x.g.official), s);
    for (const [q, id, o] of [[lia, ip], [adm, il, true]]) { const T = o ? 'UniRad: ' : 'conta comum: ';
      await viu(q, id, '', o); await acao(q, id, 'toque', {}, o); await viu(q, id, 's', o); await acao(q, id, 'toque', { l: 's' }, o); await acao(q, id, 'interagiu', {}, o);
      check(T + 'viu, tocou e interagiu com o próprio: o painel continua em zero', (await num(q, id, o)) === '0,0', await num(q, id, o)); check(T + 'nada gravado na soma do anúncio (a cota dos outros não muda)', !sql(`SELECT 1 FROM anuncio_dias WHERE anuncio_id LIKE '${id}%'`).length); }
    check('o que a conta UniRad vê fica na linha dela, não na do fundador', linha('unirad').length > 0 && !linha(adm.id).length, [linha('unirad'), linha(adm.id)]);
    check('denunciar o próprio: recusado', (await acao(lia, ip, 'denunciar', { motivo: 'golpe' })).s === 403 && (await acao(adm, il, 'denunciar', { motivo: 'golpe' }, true)).s === 403);
    sql(`INSERT INTO loja_compras (user_id, produto_id, pedido_id, criado_em) VALUES ('${adm.id}', 'colinha-essencial', 'X', ${st})`); sql('DELETE FROM anuncio_pessoas');
    check('fundador que já tem a Colinha: na conta pessoal não vê', !(await feed(adm)).some((x) => x.id === il)); check('como UniRad continua vendo', (await feed(adm, true)).some((x) => x.id === il));
    await viu(beto, ip); check('quem é de fora conta', (await num(lia, ip)) === '1,0', await num(lia, ip));
    await acao(lia, ip, 'ocultar', { v: true }); check('o dono pode ocultar o próprio', !(await feed(lia)).some((x) => x.id === ip) && !(await fileira(lia)).some((x) => x.id === ip)); await acao(lia, ip, 'ocultar', { v: false });

    console.log('\n== frequência ==');
    sql('DELETE FROM anuncio_pessoas; DELETE FROM anuncio_dias'); const tem = async (q) => [(await feed(q)).some((x) => x.id === ip), (await fileira(q)).some((x) => x.id === ip)].join();
    await viu(beto, ip); check('só viu no Início: lá não volta hoje; no status ainda pode', (await tem(beto)) === 'false,true', await tem(beto)); await viu(beto, ip); check('repetir o aviso de visto não conta de novo', (await num(lia, ip)) === '1,0');
    await viu(nina, ip); let r = await acao(nina, ip, 'interagiu'); check('curtiu, comentou ou abriu: pode voltar', r.s === 200 && (await tem(nina)) === 'true,true', [r, await tem(nina)]); f = await feed(nina); check('vem marcado como volta (o app deixa 10 publicações antes)', (f.find((x) => x.id === ip) || {}).volta === true, f); check('interação não entra em número nenhum', (await num(lia, ip)) === '2,0');
    await viu(nina, ip, 's'); check('2ª vez, no status: soma com o Início e ainda pode voltar', (await tem(nina)) === 'true,true'); await viu(nina, ip); check('3ª vez: chega, agora só amanhã', (await tem(nina)) === 'false,false', await tem(nina)); await viu(nina, ip); check('a 4ª não conta', (await num(lia, ip)) === '4,0', await num(lia, ip));
    check('um marcador só por anúncio, com a contagem', linha(nina.id).filter((x) => x.startsWith('i:')).join() === `i:${ip}:3`, linha(nina.id));
    await acao(rui, ip, 'toque'); await viu(rui, ip); check('tocou antes de contar a aparição: é a 1ª, não a 2ª', linha(rui.id).includes(`i:${ip}:1`) && (await tem(rui)) === 'true,true', linha(rui.id)); await acao(rui, ip, 'toque'); check('toque repetido não conta', (await num(lia, ip)) === '5,1', await num(lia, ip));
    await acao(rui, ip, 'ocultar', { v: true }); check('ocultou: não volta, mesmo tendo interagido', (await tem(rui)) === 'false,false');
    const fixa = (id, l) => sql(`INSERT INTO anuncio_pessoas (user_id, dia, vistos, ocultos) VALUES ('${id}', ${HOJE}, '${JSON.stringify(l).replace(/"/g, '\\"')}', '[]') ON CONFLICT (user_id) DO UPDATE SET dia = excluded.dia, vistos = excluded.vistos, ocultos = '[]'`);
    fixa(beto.id, ['f:a', 's:b', 'f:c', 'f:d']); r = await feed(beto); check('já viu 4 hoje: cabe só mais 1', r.length === 1, r.length); r = await viu(beto, r[0].id); check('chegou a 5: o servidor avisa', r.d.resta === 0, r); check('5 por dia, somando Início e status', !(await feed(beto)).length && !(await fileira(beto)).length);
    fixa(beto.id, ['f:a', 's:b', `f:${lia.id}`, `i:${ip}:2`, 'f:c']); check('a volta também conta no total de 5', !(await feed(beto)).length);
    fixa(beto.id, [`f:${lia.id}`, `i:${ip}:1`, ...Array.from({ length: 58 }, (_, i) => 't:x' + i)]); await viu(beto, ip); let l = linha(beto.id); check('lista cheia (60): sai toque antigo, a conta não se perde', l.length === 60 && l.includes(`i:${ip}:2`) && l.includes(`f:${lia.id}`), [l.length, l.slice(0, 3)]);
    await acao(beto, ip, 'toque'); l = linha(beto.id); check('e continua certa depois de mais uma ação', l.length === 60 && l.includes(`i:${ip}:2`) && l.includes(`f:${lia.id}`) && (await tem(beto)) === 'true,true', l.slice(0, 3));
    fixa(beto.id, [`f:${lia.id}`, `i:${ip}:3`]); sql('UPDATE anuncio_pessoas SET dia = dia - 1'); check('no dia seguinte começa do zero', (await tem(beto)) === 'true,true');
  }

  if (P !== 'servidor') {
    sql('DELETE FROM pw_log; DELETE FROM loja_compras'); if (CAP) fs.mkdirSync(CAP, { recursive: true });
    for (let i = 0; i < 18; i++) { await post([rui, nina][i % 2], ['Dica do dia: confira a identificação antes de cada exame.', 'Alguém tem um resumo de protocolo de tórax?', 'Plantão tranquilo por aqui. Bom descanso a todos!'][i % 3] + ' ' + (i + 1)); if (i % 5 === 4) sql('DELETE FROM pw_log'); }
    sql(`UPDATE posts SET created_at = created_at - 9000000 WHERE id = '${pid}'`);
    const abre = async (q, tema, mais = {}) => {
      const c = await br.newContext({ ...devices['iPhone 13'], ...(LAR !== 390 ? { viewport: { width: LAR, height: 664 } } : {}), defaultBrowserType: undefined, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: CAP ? 2 : 1 }); await c.addCookies([q.ck, ...(q.ck2 || [])]);
      await c.addInitScript(([t, m]) => { for (const [a, v] of Object.entries(m)) try { sessionStorage.setItem(a, v); } catch {} for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-theme': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027', ...m })) try { localStorage.setItem(a, v); } catch {} const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }, [tema, mais]);
      const p = await c.newPage(); p.setDefaultTimeout(9000); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.on('console', (m) => { if (/Content Security/.test(m.text()) && !/cloudflare/.test(m.text())) p.erros.push(m.text()); });
      p.vai = async () => { await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('article.post') && !document.querySelector('.splash')); await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, tema); await sleep(900); }; await p.vai();
      p.foto = async (n) => { if (CAP) { await sleep(450); await p.screenshot({ path: path.join(CAP, `${n}-${LAR}-${tema}.jpg`), type: 'jpeg', quality: 84, animations: n.includes('status') ? 'allow' : 'disabled' }); } }; return p;
    };
    /* deixa no ar só um dos dois anúncios (troca de verdade, para o servidor não usar a memória de 3 minutos) */
    const so = async (id) => { for (const [q, x, o] of [[lia, ip, false], [adm, il, true]]) for (const v of [id === x, id !== x]) await q.q('POST', `/api/anuncios/${x}/pausa`, { pausar: v }, o); };
    const leva = async (p, id) => { await p.waitForSelector(`article[data-ad="${id}"]`, { state: 'attached' }); await p.evaluate((x) => { const e = document.querySelector(`article[data-ad="${x}"]`), t = document.querySelector('header'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - (t ? t.offsetHeight : 60) - 10); }, id); };
    const lugar = (p, id) => p.evaluate((x) => [...document.querySelectorAll('main.feed article.post')].findIndex((e) => e.dataset.ad === x), id);
    for (const tema of process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro']) {
      console.log(`\n== tela, ${tema}, ${LAR} px ==`);
      for (const [q, id, o, nome, mais] of [[lia, ip, false, 'conta-comum', {}], [adm, il, true, 'unirad', { 'unirad-atuar': '1' }]]) {
        const T = `${tema}, ${nome}: `; sql('DELETE FROM anuncio_pessoas; DELETE FROM anuncio_dias'); await so(id);
        let p = await abre(q, tema, mais), n = (await p.$$('.svgr')).length; check(T + 'o anúncio está na fileira de status, com o anel dourado', n === 1, n);
        if (n) {
          await p.foto(`${nome}-1-fileira`); await p.click('.svgr [data-action=st-open]'); await p.waitForSelector('#stv .svbot'); await p.foto(`${nome}-2-status`);
          check(T + 'status igual aos outros: "Patrocinado" e o botão', (await p.textContent('.sthead small')) === 'Patrocinado' && !!(await p.$('.stfoot .ptmeust')));
          await p.click('#stv .stmais'); await p.waitForSelector('#msheet [data-action=pt-painel]'); check(T + '⋮ no status: "Ir ao painel do anunciante", sem denunciar', !/Denunciar/.test(await p.textContent('#msheet'))); await p.foto(`${nome}-3-status-menu`);
          await p.click('#msheet [data-action=pt-painel]'); await p.waitForSelector(`.ptbl[data-id="${id}"]`); await p.goBack(); await sleep(500); check(T + 'voltar: do painel para o status', !!(await p.$('#stv .svbot')));
        }
        await p.context().close(); sql('DELETE FROM anuncio_pessoas');
        p = await abre(q, tema, mais); const tem = await p.waitForSelector(`article[data-ad="${id}"]`, { state: 'attached' }).then(() => 1, () => 0); check(T + 'o anúncio está no Início, depois do 4º post', tem && (await lugar(p, id)) === 4, tem && (await lugar(p, id)));
        if (tem) {
          await leva(p, id); await sleep(1500); await p.foto(`${nome}-4-inicio`); check(T + '"Patrocinado" embaixo do nome, com o botão', (await p.textContent('article[data-ad] .ptsel')) === 'Patrocinado' && !!(await p.$('article[data-ad] .ptcta')));
          await p.click('article[data-ad] [data-action=menu-post]'); await p.waitForSelector('#msheet [data-action=pt-painel]'); const mt = await p.textContent('#msheet'); check(T + '⋮ no Início: painel e ocultar, sem denunciar', /Ir ao painel do anunciante/.test(mt) && /Ocultar este anúncio/.test(mt) && !/Denunciar/.test(mt), mt); await p.foto(`${nome}-5-inicio-menu`);
          await p.click('#msheet [data-action=pt-painel]'); await p.waitForSelector(`.ptbl[data-id="${id}"]`); await sleep(400); await p.evaluate((x) => document.querySelector(`.ptbl[data-id="${x}"]`).scrollIntoView({ block: 'center' }), id);
          const nn = await p.evaluate((x) => [...document.querySelectorAll(`.ptbl[data-id="${x}"] .ptk b`)].map((e) => e.textContent).slice(0, 2).join(), id); check(T + 'viu no Início e no status: o painel continua em zero', nn === '0,0', nn); await p.foto(`${nome}-6-painel-em-zero`);
          await p.goBack(); await sleep(500); await p.click('article[data-ad] .ptcta'); await sleep(900); check(T + 'tocar no botão abre normalmente', !!(await p.$(o ? '.ljcapa' : '.stlinku'))); check(T + 'e não conta toque', (await num(q, id, o)) === '0,0', await num(q, id, o));
        }
        check(T + 'sem erro na tela', !p.erros.length, p.erros); await p.context().close();
      }
      /* curtir faz voltar, com 10 publicações antes */
      sql('DELETE FROM anuncio_pessoas; DELETE FROM anuncio_dias; DELETE FROM likes'); await so(ip); const T = tema + ', frequência: ';
      let p = await abre(beto, tema); await leva(p, ip); await sleep(1500); await p.vai(); check(T + 'só viu no Início: ao abrir de novo não vem lá, e continua no status', !(await p.$(`article[data-ad="${ip}"]`)) && !!(await p.$('.svgr')));
      sql('DELETE FROM anuncio_pessoas'); await p.vai(); await leva(p, ip); await sleep(1300); await p.route('**/api/posts/*/like', (r) => r.fulfill({ status: 500, body: '{}' })); await p.click('article[data-ad] [data-action=like]'); await sleep(900); check(T + 'curtir falhou: volta atrás com "Não deu certo" e não marca interação', /Não deu certo/.test(await p.textContent('#toast')) && !(await p.$('article[data-ad] .act.liked')) && !linha(beto.id).some((x) => x.startsWith('i:')), linha(beto.id)); await p.unroute('**/api/posts/*/like');
      await p.click('article[data-ad] [data-action=like]'); await sleep(900); check(T + 'curtiu: marcou uma vez', linha(beto.id).join() === `f:${lia.id}:${ip.slice(0, 8)},i:${ip}:1`, linha(beto.id));
      await p.evaluate(() => window.scrollTo(0, 0)); await p.vai(); const v = await p.waitForSelector(`article[data-ad="${ip}"]`, { state: 'attached' }).then(() => lugar(p, ip), () => -1); check(T + 'curtiu: volta, depois de pelo menos 10 publicações, e no status', v >= 10 && !!(await p.$('.svgr')), v);
      if (v > 0) { await leva(p, ip); await sleep(1400); check(T + 'a volta conta mais uma aparição no painel', (await num(lia, ip)) === '3,0', await num(lia, ip)); await p.click('article[data-ad] [data-action=menu-post]'); await p.click('[data-action=pt-porque]'); await p.waitForSelector('.ptpq'); check(T + '"Por que estou vendo este anúncio?" explica a volta', /até 3 vezes no dia/.test(await p.textContent('#gsheet')), await p.textContent('#gsheet')); await p.foto('frequencia-por-que'); }
      check(T + 'sem erro na tela', !p.erros.length, p.erros); await p.context().close();
    }
  }
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('PAROU: ' + (e.stack || e.message).slice(0, 900)); console.log(`${ok} OK, ${fail} falha(s) e o teste parou`); process.exit(1); });
