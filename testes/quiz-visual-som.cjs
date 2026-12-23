/* Quiz divertido: cartão colorido, cor por tema, botões A/B/C/D, tela de acerto (confete) e de erro (mostra a certa),
   resultado com "Desafiar um colega"; sons gerados no aparelho DESLIGADOS por padrão e a escolha lembrada; vibração
   só onde funciona (não no iPhone); cronômetro pronto mas desligado; "reduzir movimento" respeitado.
   Perguntas de teste só no banco local (apagadas no fim). Precisa do wrangler dev em :8787 e das migrações 0058/0059 locais.
   Antes: falha. Depois: passa.  Uso: node testes/quiz-visual-som.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const Q = (tema, q, ops, c) => `TEMA: ${tema}\nPERGUNTA: ${q}\nA: ${ops[0]}\nB: ${ops[1]}\nC: ${ops[2]}\nD: ${ops[3]}\nCERTA: ${'ABCD'[c]}\nEXPLICA: Explicação de teste desta pergunta.`;
const PERG = [['Anatomia', 'Pergunta de teste de anatomia número um?', ['Um A', 'Um B', 'Um C', 'Um D'], 0], ['Física e técnica', 'Pergunta de teste de física número dois?', ['Dois A', 'Dois B', 'Dois C', 'Dois D'], 1],
  ['Proteção radiológica', 'Pergunta de teste de proteção número três?', ['Tres A', 'Tres B', 'Tres C', 'Tres D'], 2]];
const CERTA = Object.fromEntries(PERG.map((p) => [p[2][0], p[3]]));
const COR = { 'Anatomia': 'qzt-anat', 'Física e técnica': 'qzt-fis', 'Proteção radiológica': 'qzt-prot' };

(async () => {
  try { sql("DELETE FROM pw_log; DELETE FROM quiz_respostas; DELETE FROM quiz_placar; DELETE FROM quiz_perguntas; DELETE FROM config WHERE k LIKE 'quiz:%'"); } catch (e) { check('tabelas do quiz no banco local', false, String(e.message).slice(0, 100)); }
  const br = await chromium.launch();
  const api = (pg, mt, u, b) => pg.evaluate(async ({ mt, u, b }) => { const r = await fetch(u, { method: mt, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { mt, u, b });
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `qv${Math.random().toString(36).slice(2, 9)}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const F = await conta('Fundador Exemplo Visual'), X = await conta('Jogadora Exemplo Som'), Y = await conta('Jogador Exemplo Vibra');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  const imp = await api(F.pg, 'POST', '/api/admin/quiz/importar', { texto: PERG.map((p) => Q(...p)).join('\n---\n'), gravar: true, de: 1, ate: 5 });
  check('3 perguntas de teste no banco local', imp.s === 200 && imp.d.importadas === 3, JSON.stringify(imp.d && imp.d.itens));

  /* tela de celular com um "contador de sons" no lugar do áudio real */
  const tela = async (P, dev, extra = {}) => {
    const c = await br.newContext({ ...devices[dev], serviceWorkers: 'block', ...extra }); await c.addCookies(await P.c.cookies());
    await c.addInitScript(() => {
      try { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); } catch { /* ok */ }
      window.__sons = 0; window.__vib = 0; window.__ac = 0;
      class AC { constructor() { window.__ac++; this.currentTime = 0; this.state = 'running'; this.destination = {}; } resume() {} createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect(x) { return x; } }; }
        createOscillator() { return { type: '', frequency: { setValueAtTime() {} }, connect(x) { return x; }, start() { window.__sons++; }, stop() {} }; } }
      window.AudioContext = AC; window.webkitAudioContext = AC;
      if (navigator.vibrate) navigator.vibrate = () => { window.__vib++; return true; };
    });
    const pg = await c.newPage(); const av = []; pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1500);
    return { c, pg, av };
  };
  const abreQuiz = async (pg) => { await pg.$eval('.qzcard [data-action="qz-abrir"]', (e) => e.click()); await pg.waitForSelector('.qzfull', { timeout: 8000 }); await sleep(700); };
  const responde = async (pg, certo) => {
    const ops = await pg.$$eval('.qzop span', (s) => s.map((x) => x.textContent));
    const c = CERTA[ops[0]], i = certo ? c : (c + 1) % 4;
    await pg.$eval(`.qzop[data-i="${i}"]`, (e) => e.click()); await sleep(1200);
  };

  const T = await tela(X, 'iPhone 13'), pg = T.pg;
  check('Início: cartão colorido com "Jogar agora"', await pg.$eval('.qzcard', (e) => e.classList.contains('qzfun') && /Jogar agora/.test(e.textContent)).catch(() => false));
  await abreQuiz(pg);
  const s0 = await pg.evaluate(() => { const b = document.querySelector('.qzfull [data-action="qz-som"]'); return { tem: !!b, pressed: b && b.getAttribute('aria-pressed'), salvo: localStorage.getItem('unirad-quiz-som') }; });
  check('som: botão de alto-falante no topo, DESLIGADO por padrão', s0.tem && s0.pressed === 'false' && s0.salvo === null, JSON.stringify(s0));
  check('vibração: sem botão no iPhone (não funciona lá)', await pg.locator('.qzfull [data-action="qz-vib"]').count() === 0);
  const v1 = await pg.evaluate(() => { const sh = document.getElementById('gsheet'); return { cls: sh.className, letras: [...document.querySelectorAll('.qzop i')].map((i) => i.textContent).join(''), tag: (document.querySelector('.qztag') || {}).textContent, crono: !!document.getElementById('qzCrono'), q: (document.querySelector('.qztxt .qzq') || {}).textContent }; });
  const temaQ = PERG.find((p) => p[1] === v1.q);
  check('pergunta: cor do tema, etiqueta do tema, botões A B C D e cartão com a pergunta', temaQ && v1.cls.includes(COR[temaQ[0]]) && v1.tag === temaQ[0] && v1.letras === 'ABCD', JSON.stringify(v1));
  check('cronômetro pronto mas DESLIGADO (não aparece)', v1.crono === false);
  await responde(pg, true);
  const ac = await pg.evaluate(() => ({ cls: document.getElementById('gsheet').className, conf: !!document.querySelector('.qzbanner.ok .qzconf'), txt: (document.querySelector('.qzbanner') || {}).textContent, ex: !!document.querySelector('.qzex'), sons: window.__sons }));
  check('acertou: tela verde, confete, "+10 pontos", chama da sequência e explicação', ac.cls.includes('qzr-ok') && ac.conf && /\+10 pontos/.test(ac.txt) && /🔥/.test(ac.txt) && ac.ex, JSON.stringify(ac));
  check('com o som desligado, nenhum som toca', ac.sons === 0, String(ac.sons));
  /* liga o som: a escolha fica salva no aparelho */
  await pg.$eval('.qzfull [data-action="qz-som"]', (e) => e.click()); await sleep(300);
  const s1 = await pg.evaluate(() => ({ pressed: document.querySelector('.qzfull [data-action="qz-som"]').getAttribute('aria-pressed'), salvo: localStorage.getItem('unirad-quiz-som'), sons: window.__sons }));
  check('tocar no alto-falante liga o som e guarda a escolha', s1.pressed === 'true' && s1.salvo === '1' && s1.sons > 0, JSON.stringify(s1));
  await pg.$eval('[data-action="qz-prox"]', (e) => e.click()); await sleep(700);
  const antes = await pg.evaluate(() => window.__sons);
  await responde(pg, false);
  const er = await pg.evaluate(() => ({ cls: document.getElementById('gsheet').className, txt: (document.querySelector('.qzbanner') || {}).textContent, sons: window.__sons }));
  check('errou: tela vermelha suave, mostra a certa e a explicação', er.cls.includes('qzr-no') && /A certa é/.test(er.txt) && !/errad|burr/i.test(er.txt), JSON.stringify(er));
  check('com o som ligado, toca ao escolher e ao errar', er.sons > antes, `${antes} → ${er.sons}`);
  /* a escolha é lembrada: abre o app de novo */
  await pg.reload(); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1500);
  await abreQuiz(pg);
  check('som: a escolha fica lembrada ao abrir de novo', await pg.$eval('.qzfull [data-action="qz-som"]', (e) => e.getAttribute('aria-pressed')).catch(() => '') === 'true');
  await responde(pg, true); await pg.$eval('[data-action="qz-prox"]', (e) => e.click()); await sleep(800);
  const fim = await pg.evaluate(() => ({ cls: document.getElementById('gsheet').className, med: !!document.querySelector('.qzmedg'), stats: (document.querySelector('.qzstats') || {}).textContent || '', des: (document.querySelector('.qzbtn.grande[data-action="qz-desafio"]') || {}).textContent }));
  check('resultado: medalha, pontos, dias seguidos, posição e botão grande "Desafiar um colega"', fim.med && /dias? seguidos?/.test(fim.stats) && /pontos/.test(fim.stats) && /no Brasil/.test(fim.stats) && /Desafiar um colega/.test(fim.des || ''), JSON.stringify(fim));
  await pg.goBack(); await sleep(500);
  check('nenhum som fora do quiz', await pg.evaluate(async () => { const n = window.__sons; document.body.click(); await new Promise((r) => setTimeout(r, 300)); return window.__sons === n; }));
  check('sem erros nas telas do quiz', T.av.length === 0, T.av.join(' | '));
  await T.c.close();

  /* Android: botão de vibração aparece, desligado; ligado, vibra ao acertar/errar. "Reduzir movimento": sem confete */
  const A = await tela(Y, 'Pixel 7', { reducedMotion: 'reduce' }), ap = A.pg;
  await abreQuiz(ap);
  const vb = await ap.evaluate(() => { const b = document.querySelector('.qzfull [data-action="qz-vib"]'); return b && b.getAttribute('aria-pressed'); });
  check('Android: botão de vibração aparece, desligado por padrão', vb === 'false', String(vb));
  await ap.$eval('.qzfull [data-action="qz-vib"]', (e) => e.click()); await sleep(300);
  const n0 = await ap.evaluate(() => window.__vib);
  await responde(ap, true);
  const r2 = await ap.evaluate(() => ({ vib: window.__vib, conf: (() => { const c = document.querySelector('.qzconf'); return c ? getComputedStyle(c).display : 'sem'; })(), salvo: localStorage.getItem('unirad-quiz-vib') }));
  check('Android: com a vibração ligada, vibra ao responder (e a escolha fica salva)', r2.vib > n0 && r2.salvo === '1', JSON.stringify(r2));
  check('"reduzir movimento" do celular: confete não aparece', r2.conf === 'none', r2.conf);
  await A.c.close();

  try { sql("DELETE FROM quiz_respostas; DELETE FROM quiz_placar; DELETE FROM quiz_perguntas; DELETE FROM config WHERE k LIKE 'quiz:%'"); } catch { /* ok */ }
  await br.close();
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
