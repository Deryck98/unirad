/* Atalhos de volta no Início (celular): uma linha fina, logo abaixo dos status, que desliza para o lado.
   Pessoas, Cursos, Loja (só para quem já a via), Agenda, Comunidades e Vagas; os mesmos continuam na busca; computador com a mesma fileira (v383).
   Uso: node testes/atalhos-inicio.cjs (TEMA=claro|escuro, LARGURA=390|360, CAPTURA=pasta salva as imagens) */
const { chromium, devices } = require('playwright'), { execSync } = require('child_process'), fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), sleep = (m) => new Promise((r) => setTimeout(r, m)), CAP = process.env.CAPTURA || '';
const w = (a) => execSync(`npx wrangler d1 execute unirad-db --local ${a}`, { cwd: ROOT, stdio: 'pipe' }).toString(), sql = (q) => w(`--json --command "${q}"`);
let ok = 0, ruim = 0; const check = (n, c, x = '') => { if (c) ok++; else ruim++; console.log(`${c ? 'ok ' : 'FALHOU'} ${n}${c || !x ? '' : ` (${String(x).slice(0, 300)})`}`); };
const SEM = 'Pessoas,Cursos,Agenda,Comunidades,Vagas', COM = 'Pessoas,Cursos,Loja,Agenda,Comunidades,Vagas';
(async () => {
  const st = Date.now(), REG = 2 + (Math.floor(st / 1000) % 18); let n = 0;
  try { w('--file migrations/0067_loja.sql'); } catch { /* o banco local já tem */ }
  sql('DELETE FROM pw_log'); const br = await chromium.launch();
  const conta = async (nome) => { const c = await br.newContext(); for (let i = 0; i < 6; i++) { const r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `at${n++}x${st}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 8e4)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (r.status() !== 201) continue; const ck = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.addCookies([{ name: 'unirad_session', value: ck, url: B }]); return { id: (await r.json()).user.id, ck, post: (u, d) => c.request.post(B + u, { data: d }) }; } throw new Error('cadastro'); };
  const A = await conta('Celeste Moringa'), G = [await conta('Bento Graviola'), await conta('Nadir Cupuaçu')]; sql('DELETE FROM pw_log');
  sql(`UPDATE users SET verified=1, email_ok_at=1 WHERE id IN (${[A, ...G].map((x) => `'${x.id}'`).join()})`);
  for (const [i, t] of ['Bom descanso para quem folga hoje!', 'Dica: separe os chassis por tamanho antes de o plantão apertar.', 'Passagem de plantão com pão de queijo é outro nível.'].entries()) await G[i % 2].post('/api/posts', { text: t, cat: 'geral', scope: 'regiao', anon: false });
  await G[0].post('/api/posts', { text: 'Vaga de técnico, plantão de 12 horas.', cat: 'vagas', scope: 'regiao', anon: false });
  for (const q of G) await q.post('/api/stories', { text: 'Bom plantão!', bg: 2, anon: false });
  const tela = async (tema, W, { loja = false, calmo = false, pc = false } = {}) => {
    const c = await br.newContext(pc ? { viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' } : { ...devices['iPhone 13'], viewport: { width: W, height: 844 }, screen: { width: W, height: 844 }, deviceScaleFactor: CAP ? 2 : 1, serviceWorkers: 'block', reducedMotion: calmo ? 'reduce' : 'no-preference' });
    await c.addCookies([{ name: 'unirad_session', value: A.ck, url: B }]); c.setDefaultTimeout(9000); await c.clock.install({ time: Date.UTC(2027, 1, 1, 15) });
    await c.addInitScript((t) => { const o = { 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), 'unirad-onb': '1', unirad_inst_hide: '9999999999999', unirad_chtip: '1', unirad_feliz_visto: '2027', unirad_retro2026_x: '1' }; for (const k in o) if (!localStorage.getItem(k)) localStorage.setItem(k, o[k]); }, tema);
    /* quem vê a Loja é decidido pelo servidor (user.loja); aqui a resposta é trocada para testar os dois casos */
    await c.route(/\/api\/(me|login)([?]|$)/, async (r) => { const x = await r.fetch(), d = await x.json().catch(() => null); if (d && d.user) { if (loja) d.user.loja = true; else delete d.user.loja; } await r.fulfill({ response: x, json: d }); });
    const p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => { if (/Content Security/i.test(m.text())) err.push(m.text()); });
    await p.goto(B + '/'); await p.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main article.post'), null, { timeout: 20000 }); await sleep(900);
    return { p, err, fim: () => c.close(), foto: async (nome) => { if (!CAP) return; await sleep(500); fs.mkdirSync(CAP, { recursive: true }); await p.screenshot({ path: `${CAP}/${nome}-${tema}-${W}.jpg`, type: 'jpeg', quality: 85 }); } };
  };
  const linha = (p) => p.evaluate(() => { const l = document.querySelector('main.feed .atlin'); const y = document.querySelector('main article.post').getBoundingClientRect().top; if (!l) return { y, nomes: '' }; const r = l.getBoundingClientRect(), b = [...l.children].map((e) => e.getBoundingClientRect()); return { y, nomes: [...l.children].map((e) => e.querySelector('span').textContent.trim()).join(), antes: l.previousElementSibling.className, depois: l.nextElementSibling.className, h: r.height, topos: new Set(b.map((x) => x.top)).size, toque: Math.min(...b.map((x) => x.height)), rola: l.scrollWidth > l.clientWidth, larg: document.documentElement.scrollWidth, fundo: getComputedStyle(l.children[0]).backgroundColor, risco: getComputedStyle(l.querySelector('i')).borderTopWidth, on: document.querySelectorAll('.atlin [onclick]').length }; });
  const caso = async (tema, W) => {
    const t0 = `${tema} ${W}: `;
    const S = await tela(tema, W); let r = await linha(S.p); check(`${t0}sem acesso à Loja: cinco atalhos`, r.nomes === SEM, r.nomes); console.log(`     1ª publicação começa em ${Math.round(r.y)} px`); check(`${t0}sem erro na página`, !S.err.length, S.err.join('|')); await S.fim();
    const V = await tela(tema, W, { loja: true, calmo: W === 360 }), p = V.p; r = await linha(p); check(`${t0}com acesso: a Loja está na linha`, r.nomes === COM, r.nomes); if (!r.nomes) { await V.fim(); return; }
    check(`${t0}logo abaixo dos status e acima das abas`, /stbar/.test(r.antes) && /vtabs/.test(r.depois), JSON.stringify(r)); check(`${t0}uma fileira só, com círculos de traço fino e sem fundo`, r.topos === 1 && r.h <= 90 && r.toque >= 44 && r.fundo === 'rgba(0, 0, 0, 0)' && r.risco === '1px' && !r.on, JSON.stringify(r)); check(`${t0}os seis cabem na tela, sem deslizar`, !r.rola && r.larg === W, JSON.stringify(r));
    check(`${t0}a Loja aparece inteira`, await p.evaluate((W) => document.querySelector('.atlin [data-action="lj-abrir"]').getBoundingClientRect().right <= W, W)); await V.foto('1-inicio-topo');
    for (const [a, nome] of [['open-people', 'Pessoas'], ['cu-vitrine', 'Cursos'], ['lj-abrir', 'Loja'], ['open-agenda', 'Agenda'], ['open-comms', 'Comunidades']]) {
      await p.locator(`.atlin [data-action="${a}"]`).tap(); await p.waitForSelector('.overlay'); await sleep(700); check(`${t0}${nome} abre`, new RegExp(nome, 'i').test(await p.textContent('.overlay')));
      if (a === 'lj-abrir') await V.foto('3-loja-aberta'); await p.goBack(); await sleep(600); check(`${t0}${nome}: o voltar volta ao Início`, !(await p.$('.overlay')) && !!(await p.$('.atlin')));
    }
    await p.locator('.atlin [data-action="cat"]').tap(); await sleep(1300); let v = await p.evaluate(() => ({ t: document.querySelector('main.feed').textContent, on: document.querySelector('.atlin [data-action="cat"]').getAttribute('aria-pressed'), n: document.querySelectorAll('article.post').length, sc: document.querySelector('.atlin').scrollLeft }));
    check(`${t0}Vagas: filtra e fica marcado`, /Mostrando só Vagas/.test(v.t) && v.on === 'true' && v.n === 1, JSON.stringify({ ...v, t: 0 })); await V.foto('2-vagas-ligado');
    await p.locator('.atlin [data-action="cat"]').tap(); await sleep(1300); check(`${t0}Vagas de novo: volta a tudo`, !(await p.$('.atfil')) && (await p.locator('article.post').count()) > 1);
    await p.locator('.top [data-action="open-search"]').tap(); await p.waitForSelector('#srq'); await sleep(500); const s = await p.evaluate(() => [...document.querySelectorAll('#srtopo .atl')].map((e) => (e.querySelector('span:last-child') || e).textContent).sort().join()); check(`${t0}os mesmos atalhos continuam na lupa`, s === COM.split(',').sort().join(), s); await V.foto('4-lupa');
    await p.goBack(); await sleep(500); check(`${t0}sem os cartões grandes no alto`, await p.locator('main.feed :is(.descard,.qzcard,.qzfaixa,.mconv,.tmpcd,.nvinv)').count() === 0); check(`${t0}sem erro na página (Loja)`, !V.err.length, V.err.join('|')); await V.fim();
  };
  for (const tema of process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro']) await Promise.all((process.env.LARGURA ? [Number(process.env.LARGURA)] : [390, 360]).map((W) => caso(tema, W)));
  const P = await tela('claro', 1280, { pc: true, loja: true }); check('computador: a mesma fileira de atalhos (v383)', (await P.p.$$('.atlin button')).length === 6 && !(await P.p.$('.pills'))); await P.fim();
  await br.close(); console.log(`\n${ok} OK, ${ruim} falha(s)`); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.stack); process.exit(1); });
