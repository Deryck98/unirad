/* Aba Direitos reescrita a partir do guia "CRTR, CONTER e as Leis da Radiologia" (PR 1, dez/2026).
   Confere no celular (claro e escuro) e no computador:
   1) resumo no topo (CONTER/CRTR e o que NÃO fazem, 24h, 40%, piso da convenção) e o botão "Onde denunciar";
   2) 10 cards com "O que é", "O que vale para você", fonte com link oficial e "Verificado em";
   3) os 4 exemplos do dia a dia e o aviso "depende da sua região";
   4) "Onde denunciar": 7 canais, só links, aviso de que denunciar não paga, nenhum campo para digitar nada
      (a única exceção é a lista de região do bloco "Na sua região", só para quem não tem região: ver testes/regiao-direitos.cjs);
   5) regras do guia (seção 13): nenhum valor de piso (R$), nem "piso 2026", nem 40 dias de férias, nem 12x48,
      nem nomes de dirigentes; PLs "em tramitação, ainda não é lei"; férias por regime; adicionais não se somam;
   6) a entrada "Calculadora do piso" saiu da tela;
   7) aviso legal no rodapé; o que já existia (CONTER e CRTRs, sindicato) continua; nada estoura a largura.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/direitos-guia.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch();
  const abrir = async (tema, ctxOpts) => {
    try { execSync('npx wrangler d1 execute unirad-db --local --command "DELETE FROM pw_log"', { cwd: ROOT, stdio: 'pipe' }); } catch {}
    const c = await br.newContext({ ...ctxOpts, serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); }, tema);
    const pg = await c.newPage(); pg.setDefaultTimeout(5000); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/api/health');
    await pg.evaluate(async () => fetch('/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name: 'Teste Direitos', email: `dg${Date.now()}x${Math.random().toString(36).slice(2, 7)}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false }) }));
    await pg.goto(B + '/'); await sleep(3000);
    await pg.click('[data-action="tab"][data-t="direitos"]'); await sleep(1500);
    return { c, pg, errs };
  };
  try {
    const { c, pg, errs } = await abrir('claro', devices['iPhone 13']);
    const main = pg.locator('main.pad').first();
    const aba = async (p, v) => { await p.click(`.dfabas [data-v=${v}]`); await sleep(400); await p.evaluate(() => document.querySelectorAll('.drpage details').forEach((d) => { d.open = true; })); return p.locator('main.pad').first().innerText(); };
    /* 1) mapa (v402: o resumo "Em 1 minuto" virou a aba "Quem decide") */
    const hero = await aba(pg, 'quem');
    check('CONTER e CRTR não definem salário; salário é com o sindicato', /Não definem salário nem jornada/.test(hero) && /Salário é com o sindicato/.test(hero));
    const camposQ = await pg.locator('.drpage input, .drpage textarea, .drpage select, .drpage form').count();
    const canais = await pg.locator('.drch').allInnerTexts(), nDen = await pg.locator('.drden').count(), denLinks = await pg.locator('.drden a').evaluateAll((as) => as.map((a) => a.href));
    const em = await aba(pg, 'and'); await pg.click('.dfabas [data-v=dir]'); await sleep(400);
    /* 2) cards */
    const cards = pg.locator('#dr-outros ~ .drlist').first().locator('details.drcard');
    const n = await cards.count();
    check('6 cards em "Outros direitos"', n === 6, String(n));
    let completos = 0; const faltando = [];
    for (let i = 0; i < n; i++) {
      const d = cards.nth(i); await d.locator('summary').click(); await sleep(80);
      const t = await d.innerText();
      const hrefs = await d.locator('.drsrc a').evaluateAll((as) => as.map((a) => [a.href, a.target, a.rel]));
      const bom = /O QUE É|O que é/i.test(t) && /O que vale para você/i.test(t) && /Verificado em 10\/12\/2026/.test(t) && hrefs.length > 0 && hrefs.every(([h, tg, rl]) => /^https:\/\//.test(h) && tg === '_blank' && /noopener/.test(rl));
      if (bom) completos++; else faltando.push(t.split('\n')[0]);
      await d.locator('summary').click(); await sleep(40);
    }
    check('cada card tem "O que é", "O que vale para você", fonte com link e "Verificado em"', n === 6 && completos === 6, faltando.join(', '));
    const titulos = await cards.locator('summary b').allInnerTexts();
    for (const t of ['Hora extra', 'Salário até o 5º dia útil', 'Adicional noturno', 'Férias', 'Supervisor das técnicas (SATR)', 'Participação no conselho']) check(`card "${t}"`, titulos.includes(t));
    /* abrir todos para ler o texto completo */
    await pg.evaluate(() => document.querySelectorAll('.drpage details').forEach((d) => { d.open = true; }));
    const dir = await main.innerText(), full = hero + dir; /* as duas abas */
    /* 3) exemplos e região */
    for (const t of ['Meu salário atrasou', 'Faço mais de 24 horas por semana', 'Me contrataram como PJ', 'Como funciona o plantão']) check(`exemplo "${t}"`, full.includes(t));
    check('aviso "Isso depende da sua região, confira sua convenção."', (full.match(/Isso depende da sua região, confira sua convenção\./g) || []).length >= 4);
    /* 4) onde denunciar */
    check('Onde denunciar: 7 canais', nDen === 7, String(nDen));
    check('Onde denunciar: denunciar não paga o que é devido', /Denunciar fiscaliza e pune, mas não paga o que é devido/.test(full));
    check('Onde denunciar: UniRad não recebe denúncia nem dado pessoal', /A UniRad não recebe denúncias nem dados pessoais \(CRTR, CPF, holerite\)/.test(full));
    /* único campo aceito: a lista de região do bloco "Na sua região", e só para quem não tem região (aqui a pessoa tem a 19ª) */
    const campos = await pg.locator('.drpage input, .drpage textarea, .drpage select, .drpage form').count();
    const outros = await pg.locator('.drpage input, .drpage textarea, .drpage select:not([data-action="nr-pick"]), .drpage form').count();
    check('nenhum campo para digitar dados na aba Direitos (só a lista de região, e só sem região)', outros === 0 && campos === 0 && camposQ === 0, String([campos, camposQ]));
    check('canais com link levam a sites oficiais (.gov.br / mpt.mp.br)', denLinks.length >= 4 && denLinks.every((h) => /^https:\/\/([\w.-]+\.)?(gov\.br|mp\.br)\//.test(h)), denLinks.join(' '));
    for (const ch of ['CRTR da sua região', 'CONTER', 'Vigilância Sanitária', 'MPT', 'MTE', 'Sindicato da categoria', 'Justiça do Trabalho']) check(`canal "${ch}"`, canais.includes(ch));
    /* botão "Onde denunciar" leva até a seção */
    await aba(pg, 'quem'); await pg.evaluate(() => { document.querySelectorAll('.drpage details').forEach((d) => { d.open = false; }); scrollTo(0, 0); }); await sleep(300);
    await pg.click('[data-action="dr-go"]'); await sleep(1200);
    const topo = await pg.evaluate(() => document.getElementById('dr-denunciar').getBoundingClientRect().top);
    check('botão "Onde denunciar" rola até a seção', topo >= -5 && topo < 300, String(Math.round(topo)));
    /* 5) regras do guia */
    const proib = [[/R\$\s?\d/, 'valor em reais'], [/4\.538/, 'R$ 4.538,80'], [/3\.371/, 'R$ 3.371,42'], [/4\.800/, 'R$ 4.800'], [/piso 2026/i, 'piso 2026'], [/40 dias/i, '40 dias de férias'], [/12\s?x\s?48/i, '12x48'], [/Jorge Martim|Marly Lima|Antônio Leite|Cavalcante Júnior/i, 'nome de dirigente'], [/plantão de 12 horas já usa metade/i, 'frase do plantão de 12 h']];
    for (const [re, nome] of proib) check(`não aparece: ${nome}`, !re.test(full), (full.match(re) || [''])[0]);
    check('projetos de lei: "Ainda não é lei" e "não é lei" nos dois cartões', /Ainda não é lei/.test(em) && /Proposta em análise, não é lei/.test(em));
    check('férias: "verifique seu regime (CLT, servidor federal ou CCT)"', /verifique seu regime \(CLT, servidor federal ou CCT\)/.test(full));
    check('somar os dois adicionais depende do caso (v402)', /Somar os dois depende do caso/.test(full) && !/não se somam/.test(full));
    check('PJ: nem sempre legal nem sempre ilegal', /PJ não é sempre legal nem sempre ilegal/.test(full));
    check('piso: convenção primeiro; depois, o estado', /Primeiro a convenção\. Depois, o estado\./.test(full));
    check('itens pendentes aparecem como "em verificação"', (full.match(/em verificação/g) || []).length >= 4);
    check('CRTR 19ª Região (AM/RR) aparece', /19ª Região \(AM\/RR\)/.test(full));
    /* 6) calculadora */
    check('a entrada "Calculadora do piso" saiu da tela', await pg.locator('[data-action="open-calc"]').count() === 0 && !/Calculadora do piso/.test(full));
    /* 7) rodapé e o que já existia */
    const ult = await pg.evaluate(() => document.querySelector('main.drpage').lastElementChild.textContent);
    check('rodapé com a data é o último bloco da aba', /^Informação geral, não é orientação jurídica\. Conferido em /.test(ult), ult);
    check('sem estouro de largura no celular', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check('sem erro de JavaScript (claro)', errs.length === 0, errs[0] || '');
    await c.close();
    /* escuro */
    const e = await abrir('escuro', devices['iPhone 13']);
    const cor = await e.pg.evaluate(() => { const g = (s, p) => getComputedStyle(document.querySelector(s))[p]; return { tema: document.documentElement.dataset.theme, card: g('.drlist', 'backgroundColor'), body: g('body', 'backgroundColor'), aviso: g('.dfpe', 'color') }; });
    check('tema escuro: aba aplica as cores escuras', cor.tema === 'dark' && cor.card !== 'rgb(255, 255, 255)', JSON.stringify(cor));
    check('sem erro de JavaScript (escuro)', e.errs.length === 0, e.errs[0] || '');
    await e.c.close();
    /* computador */
    const d = await abrir('claro', { viewport: { width: 1280, height: 900 } });
    await d.pg.click('.dfabas [data-v=dir]'); await sleep(400);
    check('computador (1280 px): 6 + 6 cards e sem estouro', await d.pg.locator('.dfc').count() === 6 && await d.pg.locator('#dr-outros ~ .drlist').first().locator('details.drcard').count() === 6 && await d.pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await d.c.close();
  } catch (e) { check('rodou sem erro', false, String(e.message).slice(0, 200)); }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`);
  process.exit(fail ? 1 : 0);
})();
