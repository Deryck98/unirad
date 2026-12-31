/* UniRad: status para quem vende (dez/2026).
   Botão de venda no status de foto ou vídeo, só para quem tem o plano Destaque dos cursos; etiqueta "Patrocinado" e anel
   dourado; onde o anúncio aparece (Brasil, minha região ou até 5 regiões do CRTR); fileira com até 5 anunciantes por vez,
   fora quem a pessoa segue; toque contado uma vez por pessoa; números só para o dono; plano vencido tira tudo na hora;
   anônimo nunca; 3 por dia; 3 denúncias de golpe tiram o botão; fundador desliga; cursos com "Patrocinado" e região.
   No código antigo falha; no novo passa. Só nomes inventados e foto desenhada.
   Uso: node testes/status-venda.cjs (servidor local, migração 0065 no banco local; PARTE=servidor ou PARTE=tela roda só uma;
   CAPTURA=1 salva as telas em previas/status-venda-pronto) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), PREV = path.join(ROOT, 'previas', 'status-venda-pronto'), P = process.env.PARTE || '', CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 300) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DIA = 86400000, st = Date.now();
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results;

(async () => {
  const br = await chromium.launch(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome, region, extra = {}) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `sv${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false, ...extra } }); if (r.status() < 300) break; }
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };
    return { id: u.id, nome, ck, q, r: c.request };
  };
  try { sql('DELETE FROM pw_log; DELETE FROM stories; DELETE FROM story_views; DELETE FROM vendedores; UPDATE cursos SET estado = \'retirado\''); } catch {}
  /* foto desenhada */
  const pg0 = await (await br.newContext()).newPage(); await pg0.setContent('<canvas id=c width=720 height=1280></canvas>');
  const foto = Buffer.from((await pg0.evaluate(() => { const c = document.getElementById('c'), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 720, 1280); g.addColorStop(0, '#10264d'); g.addColorStop(1, '#2e7fb8'); x.fillStyle = g; x.fillRect(0, 0, 720, 1280); x.strokeStyle = '#cfe6ff'; x.lineWidth = 14; for (const r of [90, 160, 230]) { x.beginPath(); x.arc(360, 520, r, 0, 7); x.stroke(); } return c.toDataURL('image/jpeg', 0.85).split(',')[1]; })), 'base64');
  const sobe = async (q) => (await (await q.r.post(B + '/api/upload', { data: foto, headers: { 'content-type': 'image/jpeg' } })).json()).key;
  const posta0 = async (q, venda, mais = {}) => q.q('POST', '/api/stories', { image: await sobe(q), bg: 0, ...(venda ? { venda } : {}), ...mais });
  /* v379: endereço novo espera a conferência do UniRad (tem o próprio teste: patrocinado). Aqui é aprovado logo depois de publicar */
  const posta = async (q, venda, mais) => { const r = await posta0(q, venda, mais); if (r.d.espera) aprovaLinks(r.d.id); return r; };
  const aprovaLinks = (sid) => { const s = sql(`SELECT stickers FROM stories WHERE id = '${sid}'`)[0], v = JSON.parse(s.stickers).items.find((x) => x.k === 'venda'); sql(`UPDATE anuncios SET estado = 'ar', decidido_em = ${Date.now()} WHERE id = '${v.a}'; UPDATE stories SET anuncio_onde = '${v.o}' WHERE id = '${sid}'`); };
  const ate = (q, t) => sql(`INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${q.id}', ${t}, 1) ON CONFLICT (user_id) DO UPDATE SET destaque_ate = excluded.destaque_ate`);
  const curso = (q, i, t, mod, cid) => { const id = crypto.randomUUID(); sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, cidade, estado, created_at, updated_at) VALUES ('${id}', 'venda-${st}-${i}', '${q.id}', '${t}', 'Curso de exemplo, com aulas curtas.', '${mod}', 9700, 'https://exemplo.com.br/turma', ${cid ? `'${cid}'` : 'NULL'}, 'aprovado', ${st - i}, ${st - i})`); return { id, slug: `venda-${st}-${i}` }; };
  const LINK = { t: 'Saiba mais', d: 'link', u: 'https://exemplo.com.br/turma', onde: 'br' };
  const acha = (l, id) => { for (const g of [l.mine, ...l.groups]) for (const s of g.stories) if (s.id === id) return { g, s }; return null; };
  const lista = async (q, br2) => (await q.q('GET', '/api/stories' + (br2 ? '?brasil=1' : ''))).d;

  const lia = await conta('Lia Moraes', 19), beto = await conta('Beto Prado', 19), rui = await conta('Rui Sala', 5);
  ate(lia, st + 20 * DIA);
  const c1 = curso(lia, 1, 'Tomografia do zero', 'online'), c2 = curso(lia, 2, 'Posicionamento na prática', 'presencial', 'Manaus');

  if (P !== 'tela') {
    console.log('\n== servidor ==');
    let r = await posta(beto, LINK); check('sem o plano Destaque: o servidor recusa o botão', r.s === 403, r);
    const ruins = [['http', { ...LINK, u: 'http://exemplo.com.br' }], ['encurtado', { ...LINK, u: 'https://bit.ly/abc' }], ['encurtado com www', { ...LINK, u: 'https://www.tinyurl.com/abc' }], ['texto inventado', { ...LINK, t: 'Compre já' }], ['texto do WhatsApp em site', { ...LINK, t: 'Chamar no WhatsApp' }], ['WhatsApp torto', { t: 'Chamar no WhatsApp', d: 'zap', u: '123', onde: 'br' }], ['6 regiões', { ...LINK, onde: [1, 2, 3, 4, 5, 6] }], ['região 25', { ...LINK, onde: [25] }], ['sem escolher onde', { ...LINK, onde: [] }], ['curso de outra pessoa', { t: 'Saiba mais', d: 'curso', c: crypto.randomUUID(), onde: 'br' }]];
    const rs = []; for (const [n, v] of ruins) { const x = await posta(lia, v); if (x.s !== 400) rs.push([n, x.s]); }
    check('recusa http, encurtador, texto fora da lista, WhatsApp torto, mais de 5 regiões e curso que não é meu', !rs.length, rs);
    r = await posta(lia, LINK, { anon: true }); check('status anônimo nunca leva botão', r.s === 400, r);
    r = await lia.q('POST', '/api/stories', { text: 'oi', bg: 1, venda: LINK }); check('só em foto ou vídeo', r.s === 400, r);
    r = await posta(lia, null, { stickers: { w: 390, h: 693, items: [{ k: 'venda', t: 0, d: 'link', u: 'https://exemplo.com.br' }] } }); { const x = r.d.id && acha(await lista(beto), r.d.id); check('botão enfiado nas figurinhas é ignorado', !x || (!x.s.venda && !JSON.stringify(x.s.stickers || '').includes('venda')), x); if (r.d.id) await lia.q('DELETE', '/api/stories/' + r.d.id); }

    r = await posta(lia, { t: 'Ver oferta', d: 'curso', c: c1.id, onde: 'br' }); const s1 = r.d.id; check('com o plano: publica com botão para o meu curso', r.s < 300 && !!s1, r);
    let x = acha(await lista(beto), s1) || { s: {} };
    check('quem vê recebe o botão com o curso, fora das figurinhas', x.s.venda && x.s.venda.t === 'Ver oferta' && x.s.venda.c === c1.slug && !x.s.stickers, x.s);
    x = acha(await lista(rui), s1); check('Brasil todo: aparece também em outra região', !!(x && x.s.venda), x);
    r = await posta(lia, { t: 'Chamar no WhatsApp', d: 'zap', u: '(92) 90000-0000', onde: 'meu' }); const s2 = r.d.id; x = acha(await lista(beto), s2) || { s: {} };
    check('WhatsApp: DDD e número viram o endereço do WhatsApp', x.s.venda && x.s.venda.u.startsWith('https://wa.me/5592900000000?text='), x.s);
    check('minha região: fora dela não aparece', !acha(await lista(rui), s2) && !acha(await lista(rui, true), s2));
    r = await posta(lia, { ...LINK, onde: [5, 14] }); const s3 = r.d.id;
    check('regiões escolhidas: aparece na 5ª e não na 19ª', !!acha(await lista(rui), s3) && !acha(await lista(beto), s3));
    r = await posta(lia, LINK); check('3 status com botão por dia: o 4º é recusado', r.s === 429, r);
    r = await posta(lia, null); check('sem botão continua podendo publicar, sem etiqueta', r.s < 300 && !(acha(await lista(beto), r.d.id) || { s: { venda: 1 } }).s.venda, r);

    /* toque: uma vez por pessoa; números só do dono */
    await beto.q('POST', `/api/stories/${s1}/view`); for (let i = 0; i < 3; i++) await beto.q('POST', `/api/stories/${s1}/toque`); await rui.q('POST', `/api/stories/${s1}/toque`); await lia.q('POST', `/api/stories/${s1}/toque`);
    r = await lia.q('GET', `/api/stories/${s1}/views`); check('números do dono: 2 viram, 2 tocaram (cada pessoa uma vez, sem contar o dono)', r.d.numeros && r.d.numeros.viram === 2 && r.d.numeros.tocaram === 2, r.d);
    r = await beto.q('GET', `/api/stories/${s1}/views`); check('os números não vão para mais ninguém', !r.d.numeros && !(acha(await lista(beto), s1).s.numeros), r);

    /* plano vencido */
    ate(lia, st - DIA); x = acha(await lista(beto), s1);
    check('plano vencido: botão e etiqueta somem; vira status comum na região', x && !x.s.venda, x);
    check('plano vencido: some de quem estava fora da região', !acha(await lista(rui), s1));
    r = await lia.q('GET', `/api/stories/${s1}/views`); check('plano vencido: o dono ainda vê os números', r.d.numeros && r.d.numeros.tocaram === 2, r.d);
    ate(lia, st + 20 * DIA); check('renovou: volta tudo', !!(acha(await lista(rui), s1) || { s: {} }).s.venda);

    /* fundador desliga */
    sql(`UPDATE users SET is_admin = 1 WHERE id = '${rui.id}'`);
    r = await rui.q('POST', `/api/cursos/vendedor/${lia.id}`, { botao: false }); check('Painel: fundador desliga o botão da pessoa', r.s === 200 && !(acha(await lista(beto), s1) || { s: {} }).s.venda, r);
    r = await rui.q('GET', '/api/cursos/admin'); check('Painel mostra desligado e o Destaque continua', (r.d.vendedores || []).some((v) => v.id === lia.id && v.botao === false && v.destaque), r.s);
    await rui.q('POST', `/api/cursos/vendedor/${lia.id}`, { botao: true }); check('religou', !!acha(await lista(beto), s1).s.venda);

    /* denúncias */
    const den = [beto, rui, await conta('Nina Prates', 19)];
    await den[0].q('POST', `/api/stories/${s1}/denunciar`, { motivo: 'golpe' }); await den[0].q('POST', `/api/stories/${s1}/denunciar`, { motivo: 'golpe' }); await den[1].q('POST', `/api/stories/${s1}/denunciar`, { motivo: 'golpe' });
    check('2 pessoas (uma repetindo): o botão continua', !!acha(await lista(beto), s1).s.venda);
    await den[2].q('POST', `/api/stories/${s1}/denunciar`, { motivo: 'golpe' }); x = acha(await lista(beto), s1);
    check('3 pessoas diferentes: o botão sai, o status fica', x && !x.s.venda, x);
    r = await rui.q('GET', '/api/notifications'); check('o fundador recebe o aviso no sino', JSON.stringify(r.d).includes('3 pessoas denunciaram'), r.s);
    sql(`UPDATE users SET is_admin = 0 WHERE id = '${rui.id}'`);

    /* fileira: quem sigo, 5 anunciantes, minha região */
    sql('DELETE FROM stories; DELETE FROM pw_log');
    const ads = []; for (let i = 0; i < 7; i++) { const a = await conta(['Ana Luz', 'Caio Lemos', 'Davi Melo', 'Enzo Alves', 'Gabi Nunes', 'Hugo Braga', 'Iris Vaz'][i], 5); ads.push(a); }
    sql(ads.map((a) => `INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${a.id}', ${st + DIA}, 1);`).join(' '));
    for (const a of ads) await posta(a, LINK);
    const duda = await conta('Duda Reis', 5), mel = await conta('Mel Costa', 19), enzo = await conta('Theo Pires', 19);
    for (const q of [duda, enzo, mel]) await q.q('POST', '/api/stories', { text: 'Bom dia', bg: 2 });
    sql(`INSERT INTO follows (follower_id, followee_id, created_at, status) VALUES ('${beto.id}', '${duda.id}', ${st}, 'ok'); UPDATE users SET verified = 1, selo_plano = 'basico', selo_ate = ${st + DIA} WHERE id = '${enzo.id}'`);
    let l = await lista(beto), pos = (q) => l.groups.findIndex((g) => g.userId === q.id), na = () => ads.filter((a) => pos(a) >= 0);
    check('fileira: 7 anunciantes, só 5 por vez', na().length === 5, na().length);
    check('ordem: quem sigo, os 5 patrocinados, depois a minha região', pos(duda) < Math.min(...na().map(pos)) && Math.max(...na().map(pos)) < Math.min(pos(mel), pos(enzo)), l.groups.map((g) => g.name));
    check('na região, quem tem plano vem antes de quem não tem', pos(enzo) < pos(mel), l.groups.map((g) => g.name));
    for (const g of l.groups) if (ads.some((a) => a.id === g.userId)) await beto.q('POST', `/api/stories/${g.stories[0].id}/view`);
    const antes = na().map((a) => a.id); l = await lista(beto); check('giram: na próxima abertura entram os que eu ainda não vi', ads.filter((a) => !antes.includes(a.id)).every((a) => pos(a) >= 0) && na().length === 5, l.groups.map((g) => g.name));
    sql(ads.slice(0, 6).map((a) => `INSERT INTO follows (follower_id, followee_id, created_at, status) VALUES ('${beto.id}', '${a.id}', ${st}, 'ok');`).join(' '));
    l = await lista(beto); check('quem eu sigo nunca some, mesmo com mais de 5, e ocupa as vagas', ads.slice(0, 6).every((a) => pos(a) >= 0) && pos(ads[6]) < 0, l.groups.map((g) => g.name));
    r = await beto.q('DELETE', '/api/stories/' + crypto.randomUUID());

    /* cursos por região */
    const vit = async (q) => (await q.q('GET', '/api/cursos')).d.cursos || [], ach = (cs, c) => cs.find((y) => y.id === c.id) || {};
    let a1 = await vit(beto), a2 = await vit(rui);
    check('curso presencial: Destaque só na região de quem vende; o online, no Brasil todo', ach(a1, c2).destaque && !ach(a2, c2).destaque && !!ach(a2, c2).id && ach(a2, c1).destaque, [ach(a1, c2), ach(a2, c2)]);
    const corpo = { titulo: 'Posicionamento na prática', descricao: 'Curso de exemplo, com aulas curtas.', modalidade: 'presencial', cidade: 'Manaus', preco: '97', link: 'https://exemplo.com.br/turma' };
    r = await lia.q('PUT', '/api/cursos/' + c2.id, { ...corpo, onde: [5] }); a1 = await vit(beto); a2 = await vit(rui);
    check('mudar onde aparece vale na hora, sem nova análise', r.d.estado === 'aprovado' && !ach(a1, c2).destaque && ach(a2, c2).destaque, r);
    r = await lia.q('PUT', '/api/cursos/' + c2.id, corpo); check('salvar sem mexer em "onde" mantém a escolha', ach(await vit(rui), c2).destaque);
    r = await lia.q('GET', '/api/cursos/regioes'); check('regiões sem ninguém', Array.isArray(r.d.vazias) && !r.d.vazias.includes(19), r.d);
  }

  if (P !== 'servidor') {
    sql(`DELETE FROM pw_log; DELETE FROM stories; DELETE FROM vendedores; INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${lia.id}', ${st + 20 * DIA}, 1); INSERT OR REPLACE INTO config (k, v) VALUES ('cursos:destaque_preco', '2990')`);
    if (CAP) fs.mkdirSync(PREV, { recursive: true });
    const iph = devices['iPhone 13']; let sT = {}; const { d: pad } = await posta(lia, { t: 'Saiba mais', d: 'link', u: 'https://exemplo.com.br/turma', onde: 'br' }, { caption: 'Turma nova de tomografia' });
    const abre = async (q, tema) => { const c = await br.newContext({ ...iph, defaultBrowserType: undefined, locale: 'pt-BR', serviceWorkers: 'block', ...(CAP ? {} : { deviceScaleFactor: 1 }) }); await c.addCookies([q.ck]); await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()) })) localStorage.setItem(a, v); }, tema);
      const p = await c.newPage(); p.setDefaultTimeout(9000); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('.stitem') && !document.querySelector('.splash')); await sleep(500);
      p.foto = async (n) => { if (CAP) { await sleep(400); await p.screenshot({ path: path.join(PREV, `${n}-${tema}.png`) }); } }; return p; };
    const editor = async (p) => { await p.click('[data-action=new-story]:visible'); await p.setInputFiles('#snFile', { name: 'f.jpg', mimeType: 'image/jpeg', buffer: foto }); await p.waitForSelector('#sed .sed-minha'); await sleep(400); await p.click('[data-action=sx-fig]'); await p.waitForFunction(() => { const e = document.getElementById('svLin'); return e && e.textContent; }); };
    const arrasta = (p, sel) => p.evaluate(async (s) => { const e = document.querySelector(s), t = (y) => new Touch({ identifier: 1, target: e, clientX: 190, clientY: y }), ev = (n, y) => e.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: n === 'touchend' ? [] : [t(y)], changedTouches: [t(y)] })); ev('touchstart', 300); for (let y = 310; y < 620; y += 30) { ev('touchmove', y); await new Promise((r) => setTimeout(r, 12)); } ev('touchend', 620); await new Promise((r) => setTimeout(r, 450)); }, sel);
    const um = async (tema) => {
      const T = tema + ': ';
      /* sem plano */
      let p = await abre(rui, tema); await editor(p); await p.foto('01-sem-plano');
      check(T + 'sem o plano: linha discreta com "Ver plano"', (await p.textContent('#svLin')).includes('Ver plano') && !(await p.$('.svlin.on')));
      await p.click('[data-action=sv-plano]'); await p.waitForSelector('.cudest'); await p.goBack(); await sleep(500); check(T + '"Ver plano" abre Meus cursos e o voltar devolve ao editor com a foto', !!(await p.$('#sed .sed-minha'))); check(T + 'sem erro na tela', !p.erros.length, p.erros); await p.context().close();
      /* com plano */
      p = await abre(lia, tema); await editor(p); await p.foto('02-com-plano'); await p.click('[data-action=sv-abre]'); await p.waitForSelector('#svFolha'); await p.foto('03-botao-curso');
      check(T + 'curso online: sugere Brasil todo', (await p.textContent('.svir')).includes('Brasil todo'));
      await p.selectOption('#svCurso', c2.id); check(T + 'curso presencial: sugere minha região', (await p.textContent('.svir')).includes('Minha região'));
      await p.click('[data-action=sv-t][data-v="2"]'); check(T + '"Chamar no WhatsApp" deixa só o WhatsApp', (await p.$$('[data-action=sv-d]')).length === 1);
      await p.click('[data-action=sv-ok]'); check(T + 'sem número: avisa e não fecha', (await p.textContent('#svErr')).includes('Número inválido')); await p.fill('#svZap', '(92) 90000-0000'); await p.foto('04-botao-whatsapp');
      await p.click('[data-action=sv-onde]'); await p.foto('05-onde'); await p.click('[data-action=sv-m][data-v=reg]'); for (const r of [19, 14, 5, 4, 8]) await p.click(`.svrg[data-v="${r}"]`);
      check(T + '5 regiões: chega no limite e trava as outras', (await p.textContent('.svrgh')).includes('5 de 5') && (await p.isDisabled('.svrg[data-v="1"]'))); await p.foto('06-onde-5-regioes');
      await p.fill('#svBusca', 'para'); check(T + 'busca sem acento', (await p.$$('.svrg')).length >= 2 && (await p.$$('.svrg')).length < 6);
      await p.goBack(); await sleep(400); check(T + 'voltar: das regiões para o botão de venda, com o número guardado', (await p.inputValue('#svZap')) === '(92) 90000-0000' && (await p.textContent('.svir')).includes('5 regiões'));
      await p.click('[data-action=sv-onde]'); await arrasta(p, '#svFolha .svcab'); check(T + 'deslizar para baixo volta um passo', !!(await p.$('#svZap'))); await arrasta(p, '#svFolha h3'); check(T + 'deslizar de novo fecha a janela e o editor fica', !(await p.$('#svFolha')) && !!(await p.$('#sed')));
      await p.click('[data-action=sx-fig]'); await p.waitForSelector('.svlin.on'); await p.click('.svlin.on'); await p.click('[data-action=sv-ok]'); await p.waitForSelector('.svsed .svbot'); await p.foto('07-editor-pronto');
      await p.click('.sed-anon'); check(T + 'Anônimo ligado: o botão some', !(await p.$('.svbot'))); await p.foto('08-editor-anonimo'); await p.click('.sed-anon'); check(T + 'Anônimo desligado: volta', !!(await p.$('.svbot')));
      await p.click('[data-action=stedit-send]'); await p.waitForFunction(() => !document.querySelector('#sed')).catch(async () => { await p.screenshot({ path: path.join(require('os').tmpdir(), 'status-venda-erro.png') }); throw new Error('não publicou: ' + (await p.textContent('#toast')) + ' ' + p.erros); }); await sleep(900); for (const s of sql(`SELECT id FROM stories WHERE user_id = '${lia.id}' AND anuncio_onde IS NULL AND stickers LIKE '%venda%'`)) aprovaLinks(s.id); await p.reload(); await p.waitForFunction(() => document.querySelector('.stitem') && !document.querySelector('.splash')); await sleep(500); const novo = (await lista(lia)).mine.stories.find((s) => s.venda && s.venda.d === 'zap' && !sT[s.id]); if (novo) sT[novo.id] = 1; check(T + 'publica com o botão', !!novo);
      /* dono */
      await p.click('.stitem [data-action=st-open]'); await p.waitForSelector('#stv'); await beto.q('POST', `/api/stories/${pad.id}/view`); await p.evaluate(() => {}); await p.click('[data-action=st-views]'); await p.waitForSelector('.svnum'); await p.foto('11-numeros'); check(T + 'dono vê os números no painel', /viram|viu/.test(await p.textContent('.svnum'))); check(T + 'sem erro na tela', !p.erros.length, p.erros); await p.context().close();
      /* quem vê */
      p = await abre(beto, tema); await p.foto('09-fileira'); check(T + 'fileira: anel dourado', await p.evaluate(() => { const e = document.querySelector('.svgr .stav.ring'); return !!e && (e.classList.contains('seen') || getComputedStyle(e).backgroundColor === 'rgb(245, 179, 1)') && /patrocinado/.test(e.getAttribute('aria-label')); }));
      await p.click('.svgr [data-action=st-open]'); await p.waitForSelector('#stv .svbot'); await p.foto('10-visto'); check(T + 'quem vê: botão e "Patrocinado" ao lado da hora', (await p.textContent('.sthead small')).includes('Patrocinado'));
      const c0 = await p.evaluate(() => { const b = document.querySelector('.svbot').getBoundingClientRect(), l = document.querySelector('.stcap'), f = document.querySelector('.stfoot').getBoundingClientRect(); return { l: !l || l.getBoundingClientRect().bottom <= b.top, f: b.bottom <= f.top + 1 }; }); check(T + 'o botão não cobre a legenda nem a barra de resposta', c0.l && c0.f, c0);
      await p.evaluate(() => { window.open = (u) => { window.__u = u; return {}; }; }); await p.click('.svbot'); await sleep(400);
      if (!(await p.$('.stlinku'))) { check(T + 'WhatsApp abre direto, com a mensagem pronta', /^https:\/\/wa\.me\/55\d+\?text=/.test(await p.evaluate(() => window.__u || ''))); await p.touchscreen.tap(30, 300); await p.waitForFunction(() => document.querySelector('.svbot') && !/WhatsApp/.test(document.querySelector('.svbot').textContent)); await p.click('.svbot'); } await p.waitForSelector('.stlinku'); await p.foto('12-saindo'); check(T + 'abre "Você está saindo do UniRad", sem o aviso de curso', !(await p.textContent('.sheet')).includes('aba Cursos')); await sleep(300);
      await p.goBack(); await sleep(400); check(T + 'voltar devolve ao status', !!(await p.$('#stv'))); check(T + 'sem erro na tela', !p.erros.length, p.erros); await p.context().close();
      /* cursos */
      p = await abre(beto, tema); await p.click('[data-action="cu-vitrine"]:visible'); await p.waitForSelector('.cucard.dest'); await p.foto('13-cursos'); const tg = await p.evaluate(() => [...document.querySelectorAll('.cucard.dest')].map((e) => [...e.querySelectorAll('.cutag')].map((x) => x.textContent).join(' + ')));
      check(T + 'cursos: "Patrocinado"; no presencial, a cidade ao lado', tg.includes('Patrocinado') && tg.includes('Patrocinado + Presencial · Manaus'), tg); await p.context().close();
      p = await abre(lia, tema); await p.click('[data-action="cu-vitrine"]:visible'); await p.click('[data-action=cu-meus]'); await p.waitForSelector('.cumeu'); await p.click('.cumeu:has-text("Tomografia") [data-action=cu-editar]'); await p.waitForSelector('#svOnde'); await p.evaluate(() => document.querySelector('#svCampo').scrollIntoView()); await p.foto('14-curso-onde');
      check(T + 'cadastro do curso: "Onde o Destaque aparece", com a sugestão', (await p.textContent('.svop.on')).includes('Brasil todo')); await p.fill('[name=titulo]', 'Outro título'); await p.click('[data-action=cu-mod][data-v=presencial]'); check(T + 'virou presencial: sugere minha região e não perde o que foi digitado', (await p.textContent('.svop.on')).includes('Minha região') && (await p.inputValue('[name=titulo]')) === 'Outro título');
      await p.goBack(); await p.waitForSelector('.cumeu'); await p.click('.cudest [data-action=cu-dest]'); await p.waitForSelector('.pgben'); await p.foto('15-plano'); check(T + 'plano Destaque fala do botão e de onde aparece', /Patrocinado[\s\S]*Botão "Saiba mais" no status[\s\S]*Você escolhe onde aparece/.test(await p.textContent('.pgben'))); check(T + 'sem erro na tela', !p.erros.length, p.erros); await p.context().close();
    };
    for (const t of ['claro', 'escuro']) { console.log(`\n== tela, ${t} ==`); await um(t); }
  }
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('PAROU: ' + e.message.slice(0, 600)); console.log(`${ok} OK, ${fail} falha(s) e o teste parou`); process.exit(1); });
