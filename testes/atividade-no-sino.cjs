/* Atividade do dia também na lista do raiozinho, e cartão de destaque no feed (celular):
   a mesma que está depois da 3ª publicação, uma por dia; anel do status novo gira colorido; some para quem já fez, para quem tocou no X e se o aviso do quiz ou do desafio
   já chegou hoje; o voltar volta para a lista; nada é gravado no banco; computador igual a antes.
   Uso: node testes/atividade-no-sino.cjs (TEMA=claro|escuro, LARGURA=390|360, CAPTURA=pasta salva as imagens) */
const { chromium, devices } = require('playwright'), { execSync } = require('child_process'), fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), sleep = (m) => new Promise((r) => setTimeout(r, m)), CAP = process.env.CAPTURA || '', W = Number(process.env.LARGURA || 390), DIA = 864e5;
const w = (a) => execSync(`npx wrangler d1 execute unirad-db --local ${a}`, { cwd: ROOT, stdio: 'pipe' }).toString(), sql = (q) => { const t = w(`--json --command "${q}"`); return JSON.parse(t.slice(t.indexOf('[')))[0].results; };
let ok = 0, ruim = 0; const check = (n, c, x = '') => { if (c) ok++; else ruim++; console.log(`${c ? 'ok ' : 'FALHOU'} ${n}${c || !x ? '' : ` (${String(x).slice(0, 300)})`}`); };
(async () => {
  const st = Date.now(), REG = 2 + (Math.floor(st / 1000) % 18); let n = 0;
  for (const f of fs.readdirSync(path.join(ROOT, 'migrations')).filter((x) => /^00(7[0-4])/.test(x))) try { w(`--file migrations/${f}`); } catch { /* o banco local já tem */ }
  sql("DELETE FROM pw_log; DELETE FROM quiz_respostas; DELETE FROM quiz_placar; DELETE FROM quiz_perguntas; DELETE FROM config WHERE k LIKE 'quiz:%' OR k = 'desafio:aviso'");
  sql([1, 2, 3, 4].map((i) => `INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, tipo, tema, enunciado) VALUES ('as-${i}', '', '[\\"Um\\",\\"Dois\\",\\"Tres\\",\\"Quatro\\"]', 1, 'Teste', '', '', '', 1, ${i}, 'texto', 'Proteção radiológica', 'Pergunta ${i}?')`).join(';'));
  const br = await chromium.launch();
  const conta = async (nome) => { const c = await br.newContext(); for (let i = 0; i < 6; i++) { const r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `as${n++}x${st}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 8e4)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (r.status() !== 201) continue; const ck = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.addCookies([{ name: 'unirad_session', value: ck, url: B }]); return { id: (await r.json()).user.id, ck, post: async (u, d) => { const x = await c.request.post(B + u, { data: d || {} }); return x.ok() ? x.json() : { erro: x.status() }; } }; } throw new Error('conta'); };
  const A = await conta('Celeste Moringa'), G = []; for (const x of ['Bento Graviola', 'Nadir Cupuaçu', 'Iara Tucumã']) G.push(await conta(x)); sql('DELETE FROM pw_log');
  sql(`UPDATE users SET verified=1, email_ok_at=1 WHERE id IN (${[A, ...G].map((x) => `'${x.id}'`).join()})`);
  const dBr = (t) => new Date(t - 3 * 36e5).toISOString().slice(0, 10);
  sql(`INSERT INTO quiz_placar (user_id, seq, recorde, ultimo_dia, semana, pts_semana, acertos, pontos, region, esconder) VALUES ('${A.id}', 6, 9, '${dBr(st - DIA)}', '2000-01-03', 20, 31, 400, ${REG}, 0)`);
  const T = ['Passagem de plantão com pão de queijo é outro nível.', 'Alguém tem uma boa rotina para coluna lombar em paciente com muita dor? Aqui fazemos tudo deitado.', 'Bom dia, pessoal! Começando mais um plantão com café e bom humor.', 'Dica: separe os chassis por tamanho antes de o plantão apertar.', 'Quem aí já fez curso de tomografia? Vale a pena?', 'Bom descanso para quem folga hoje!', 'Avental pendurado, nunca dobrado. Ele dura muito mais assim.', 'Primeira semana na ressonância. Quanta coisa nova!', 'Estudando incidências de ombro. Aceito dicas.', 'Colega bom é o que avisa que a sala já está limpa.', 'Dosímetro no lugar certo, sempre.', 'Que venha um ano de mais respeito pela nossa profissão.', 'Hoje a impressora colaborou. Milagre!', 'Treinando posicionamento de mão e punho.', 'Alguém indica um livro de anatomia radiológica?', 'Meu primeiro plantão noturno foi tranquilo.', 'Café passado, sala pronta. Bora!'];
  for (let i = T.length - 1; i >= 0; i--) { await G[i % 3].post('/api/posts', { text: T[i], cat: 'geral', scope: 'regiao', anon: false }); if (i % 5 === 4) sql('DELETE FROM pw_log'); }
  await A.post('/api/posts', { text: 'Dica: anote o que aprendeu em cada plantão.', cat: 'geral', scope: 'regiao', anon: false }); sql(`UPDATE posts SET created_at=1 WHERE user_id='${A.id}'`);
  for (const q of G) await q.post('/api/stories', { text: 'Bom plantão!', bg: 2, anon: false });
  const cid = (await A.post('/api/chats', { userId: G[0].id })).id; await A.post(`/api/chats/${cid}/messages`, { text: 'Troca o plantão de sábado comigo?' }); await G[0].post(`/api/chats/${cid}/messages`, { text: 'Troco sim!' }); sql('DELETE FROM pw_log');
  const tela = async (tema, { quando = 0, calmo = false, pc = false, q = A } = {}) => {
    const c = await br.newContext(pc ? { viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', timezoneId: 'America/Manaus' } : { ...devices['iPhone 13'], viewport: { width: W, height: 844 }, screen: { width: W, height: 844 }, deviceScaleFactor: CAP ? 2 : 1, serviceWorkers: 'block', timezoneId: 'America/Manaus', reducedMotion: calmo ? 'reduce' : 'no-preference' });
    await c.addCookies([{ name: 'unirad_session', value: q.ck, url: B }]); if (quando) await c.clock.install({ time: quando }); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { const o = { 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), 'unirad-onb': '1', unirad_inst_hide: '9999999999999', unirad_chtip: '1', unirad_feliz_visto: '2027', unirad_retro2026_x: '1', unirad_mconv_chk: String(Date.now()) }; for (const k in o) if (!localStorage.getItem(k)) localStorage.setItem(k, o[k]); }, tema);
    const p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => { if (/Content Security/i.test(m.text())) err.push(m.text()); });
    const abre = async () => { await p.goto(B + '/'); await p.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main article.post'), null, { timeout: 20000 }); await sleep(900); };
    await abre();
    return { p, c, err, abre, fim: () => c.close(), ac: (a, d = {}) => p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, [a, d]).then(() => sleep(900)),
      mapa: () => p.evaluate(() => { let n = 0; const o = {}; for (const e of document.querySelector('main.feed').children) { if (e.matches('article.post')) n++; else if (e.matches('.atv')) o[e.dataset.k] = n; } return o; }),
      foto: async (nome, sel, y = 200) => { if (!CAP) return; if (sel) await p.evaluate(([s, y]) => { const e = document.querySelector(s); if (e) scrollTo(0, e.getBoundingClientRect().top + scrollY - y); }, [sel, y]); await sleep(700); fs.mkdirSync(CAP, { recursive: true }); await p.screenshot({ path: `${CAP}/${nome}-${tema}${W === 390 ? '' : '-' + W}.jpg`, type: 'jpeg', quality: 82 }); } };
  };
  const meia = (t) => Math.floor((t - 4 * 36e5) / DIA), agora = Date.now(); /* um dia comum (fora do Ano Novo) em que a atividade do dia é a pedida: 0 desafio, 1 quiz, 2 você sabia, 3 plantão */
  const base = Date.UTC(2027, 1, 1, 15), dia = (k) => base + ((k - (meia(base) % 4) + 4) % 4) * DIA, ORD = ['desafio', 'quiz', 'sabe', 'termo'];
  const uid = A.id, sino = async (p) => { await p.evaluate(() => scrollTo(0, 0)); await p.locator('.top [data-action="open-notifs"]').tap(); await p.waitForSelector('#gsheet .ntitle'); await sleep(1300); }, tem = (p) => p.evaluate(() => [...document.querySelectorAll('#gsheet .atv')].map((e) => e.dataset.k).join());
  const antes = () => sql(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${uid}'`)[0].n, NOME = { desafio: '.desj', quiz: '.overlay', sabe: '.sabej', termo: '.tmoj' };
  const caso = async (tema) => {
    const t0 = `${tema} ${W}: `, n0 = antes();
    await Promise.all([0, 1, 2, 3].map(async (k) => {
      const a = ORD[k], V = await tela(tema, { quando: dia(k), calmo: k === 3 }), p = V.p;
      const e = await p.evaluate((a) => { const c = document.querySelector(`main .atv[data-k="${a}"]`); if (!c) return null; const g = getComputedStyle(c), b = getComputedStyle(c.querySelector('.atvb')), r = c.getBoundingClientRect(); return { borda: g.borderTopColor, raio: g.borderTopLeftRadius, botao: b.backgroundColor, l: r.left, d: innerWidth - r.right, h: r.height, larg: document.documentElement.scrollWidth, x: c.querySelector('.atvx').offsetWidth }; }, a);
      check(`${t0}${a}: cartão com contorno e botão azuis, inteiro na tela`, e && /10, 108, 255/.test(e.borda) && /10, 108, 255/.test(e.botao) && e.raio === '16px' && e.l === 12 && e.d === 12 && e.h < 90 && e.larg === W && e.x >= 44, JSON.stringify(e)); await V.foto(`d${k}-feed-${a}`, `main .atv[data-k="${a}"]`, 420);
      await sino(p); const l = await tem(p); check(`${t0}${a}: aparece na lista do raiozinho, e só ela`, l === a, l); await V.foto(`d${k}-sino-${a}`); if (!l) { await V.fim(); return; }
      { const an = await p.evaluate(() => document.querySelector('#gsheet .atv').getAnimations().length + (window.__an || 0)); check(`${t0}${a}: ${k === 3 ? '"reduzir movimento": sem brilho' : 'brilho azul ao abrir a lista'}`, k === 3 ? !an : an >= 1, an); }
      check(`${t0}${a}: fica no alto da lista`, await p.evaluate(() => { const y = (q) => { const e = document.querySelector(q); return e ? e.getBoundingClientRect().top : 9999; }; return y('#gsheet .atv') < y('#gsheet .nrow'); }));
      await p.locator('#gsheet .atv .atvg').tap(); await sleep(1200); check(`${t0}${a}: tocar abre a atividade`, a === 'quiz' ? /Que exame é esse/i.test(await p.textContent('.overlay')) && !(await p.$('.ntitle')) : !!(await p.$(NOME[a]))); await p.goBack(); await sleep(900); check(`${t0}${a}: o voltar volta para a lista`, !!(await p.$('.ntitle')));
      if (a === 'sabe') check(`${t0}sabe: leu, sai da lista e não entra outra no lugar`, (await tem(p)) === '');
      if (a === 'desafio') {
        check(`${t0}desafio: abrir sem responder não tira`, (await tem(p)) === a); await p.locator('#gsheet .atv .atvx').tap(); await sleep(800); check(`${t0}X na lista: some da lista e do feed`, (await tem(p)) === '' && !(await V.mapa()).desafio && !!(await p.$('.ntitle')));
      }
      if (a === 'quiz') { /* o aviso do dia já está na lista: não repete */
        await p.route(/\/api\/notif/, async (r) => { const x = await r.fetch(), d = await x.json().catch(() => null); if (d && d.items) d.items.unshift({ id: 'zz1', type: 'quiz', t: dia(1), snippet: '6', read: true }); await r.fulfill({ response: x, json: d }); }); await V.abre(); await sino(p); check(`${t0}aviso do quiz já chegou hoje: não repete na lista`, (await tem(p)) === '' && /vai acabar hoje/.test(await p.textContent('#gsheet')));
      }
      if (k === 2) { const m = await p.evaluate(() => { const g = getComputedStyle(document.querySelector('nav.nav .navplus')); return [g.backgroundImage, g.boxShadow].join(' | '); }); check(`${t0}+ da barra de baixo azul e iluminado`, /radial-gradient.*10, 108, 255/.test(m) && !/\| none/.test(m), m); }
      if (k === 1) { /* anel de quem tem status novo: o próprio anel colorido gira, fino e sem tracinhos amarelos */
        await V.abre(); const an = await p.evaluate(() => { const b = document.querySelector('.stbar .stav.ring:not(.seen)'), g = getComputedStyle(b, '::before'); return { bg: g.backgroundImage, igual: g.backgroundImage === getComputedStyle(b).backgroundImage, pad: getComputedStyle(b).padding }; });
        check(`${t0}anel do status novo: as cores do anel, traço fino`, /conic-gradient/.test(an.bg) && !/svg/.test(an.bg) && an.igual && an.pad === '2px', JSON.stringify(an));
      }
      check(`${t0}${a}: sem erro na página`, !V.err.length, V.err.join('|')); await V.fim();
    }));
    check(`${t0}nada foi gravado no banco`, antes() === n0);
  };
  for (const t of process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro']) await caso(t);
  const P = await tela('claro', { quando: dia(0), pc: true }); await P.ac('open-notifs'); await sleep(800); check('computador: a lista fica como antes', !!(await P.p.$('.ntitle')) && !(await P.p.$('.atv'))); await P.fim();
  await br.close(); console.log(`\n${ok} OK, ${ruim} falha(s)`); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.stack); process.exit(1); });
