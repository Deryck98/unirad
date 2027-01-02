/* Bloco "Na sua região" na aba Direitos (dez/2026).
   Confere:
   1) regioes.json: arquivo válido (17 regiões, campos e datas certos), sem valor de piso (R$, "piso 2026"),
      Mediador só no endereço geral, AM sem sindicato com o texto aprovado, CRTR 19 com a diretoria provisória,
      SP (SINTTAR, 30/11/2026) marcado "encerrada";
   2) data.js: 8ª = Bahia, Alagoas e Sergipe; 9ª = Goiás, Tocantins, Rondônia e Acre; sem a 7ª e a 18ª;
   3) sw.js: v196 e regioes.json guardado para uso sem internet;
   4) tela: bloco abaixo do "Em 1 minuto" e antes de "Seus direitos"; "Piso: depende da convenção ou da lei da sua região";
      PR vigente com registro e Mediador; SP "Vigência encerrada em 30/11/2026, nova em verificação";
      data final já passada vira "encerrada" sozinha; ES "em verificação" e o site do CRTR 13; AM sem sindicato;
      quem tem região NÃO vê lista para trocar; sem região: só a lista, que não salva nada no perfil;
      rodapé "Informação orientativa..."; erro com "Tentar de novo"; escuro e computador sem estouro e sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/regiao-direitos.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' });
const MED = 'https://www3.mte.gov.br/sistemas/mediador/';
const RODAPE = /Informação orientativa, conferida (no Mediador \(MTE\) )?em \d{2}\/\d{2}\/\d{4}\. Confirme com seu sindicato ou CRTR\. Não é orientação jurídica\./;
const AM = 'Não encontramos sindicato registrado para a categoria no Amazonas. Em caso de dúvida ou denúncia, procure o CRTR 19 ou o Ministério Público do Trabalho.';

/* 1) arquivo de dados */
let J = null;
try { J = JSON.parse(fs.readFileSync(path.join(ROOT, 'regioes.json'), 'utf8')); } catch (e) { /* sem arquivo na main */ }
check('regioes.json existe e é JSON válido', !!J);
if (J) {
  const iso = (d) => d === '' || /^\d{4}-\d{2}-\d{2}$/.test(d);
  const RG = (n) => J.regioes.find((r) => r.regiao === n) || {};
  check('17 regiões da lista do CONTER (sem a 7ª e a 18ª), cada uma com estados e sede', Array.isArray(J.regioes) && J.regioes.map((r) => r.regiao).join() === '1,2,3,4,5,6,8,9,10,11,12,13,14,15,16,17,19' && J.regioes.every((r) => r.estados && r.sede));
  const SIT = ['vigente', 'encerrada', 'em verificação', 'sem sindicato'];
  const ruins = (J.linhas || []).filter((l) => !(l.regiao >= 1 && l.regiao <= 19 && l.estado && SIT.includes(l.situacao) && iso(l.vigencia_inicio) && iso(l.vigencia_fim) && iso(l.conferido_em) && (!l.registro || /^[A-Z]{2,3}\d{5,6}\/\d{4}$/.test(l.registro))));
  check('cada linha com região, estado, situação válida, datas AAAA-MM-DD e registro no formato do Mediador', (J.linhas || []).length > 0 && ruins.length === 0, ruins.map((l) => l.regiao + l.estado).join(' '));
  const txt = JSON.stringify(J);
  check('nenhum valor no arquivo (R$, %, "piso 2026")', !/R\$|%|piso\s*20\d\d|\d+[.,]\d{2}\b/i.test(txt), (txt.match(/R\$|%|piso\s*20\d\d/i) || [''])[0]);
  /* dez/2026: convenções conferidas no Mediador em 13/12/2026 */
  const MEDR = [2, 3, 5, 6, 8, 9, 10, 15, 16];
  check('9 regiões conferidas no Mediador (MTE) em 13/12/2026 (PR, CE, SP, MG, BA, GO, RN, PE, RS)', MEDR.every((r) => J.linhas.some((l) => l.regiao === r && l.conferido_em === '2026-12-13' && l.conferido_onde === 'no Mediador (MTE)')));
  const regs = (uf) => J.linhas.filter((l) => l.estado === uf).map((l) => l.registro).filter(Boolean).join(' ');
  check('PR: 4 convenções (PR002283, PR001638, PR001351, PR001457), sem a PR003716/2025', regs('PR') === 'PR002283/2026 PR001638/2026 PR001351/2026 PR001457/2026');
  check('CE: CE001267 e CE001450, sem o aditivo CE001382', regs('CE') === 'CE001267/2026 CE001450/2026' && !/CE001382/.test(txt));
  check('SP: SP002434 e SP011286, sem a SP005202; capital/Campinas/Baixada "em verificação"', regs('SP') === 'SP002434/2026 SP011286/2025' && !/SP005202/.test(txt) && J.linhas.some((l) => l.estado === 'SP' && /Capital, Campinas e Baixada Santista: Não encontramos convenção registrada para a sua cidade\. Em verificação\./.test(l.nota)));
  check('MG: MG000734 + hospitais e clínicas privadas "em verificação"', regs('MG') === 'MG000734/2026' && J.linhas.some((l) => l.estado === 'MG' && l.situacao === 'em verificação' && !l.registro));
  check('BA: BA000841/2025 (sem a SINDHOSBA) + hospitais e clínicas privadas "em verificação"', regs('BA') === 'BA000841/2025' && !/SINDHOSBA/.test(txt) && J.linhas.some((l) => l.estado === 'BA' && l.situacao === 'em verificação' && !l.registro));
  check('GO: GO000260 e SRT00126; 9ª sem o rodapé "Tocantins: em verificação."', regs('GO') === 'GO000260/2025 SRT00126/2025' && !RG(9).rodape_extra);
  check('RN: RN000231 (sem a RN000014) + contratação direta "em verificação"', regs('RN') === 'RN000231/2026' && !/RN000014/.test(txt) && J.linhas.some((l) => l.estado === 'RN' && l.situacao === 'em verificação' && !l.registro));
  check('PE: PE001394/2025, 01/09/2025 a 31/08/2026', regs('PE') === 'PE001394/2025' && J.linhas.some((l) => l.registro === 'PE001394/2025' && l.vigencia_inicio === '2025-09-01' && l.vigencia_fim === '2026-08-31'));
  check('RS: sem número (sai a RS003360/2024; RS003908 e RS005527 não entram), só "em verificação"', regs('RS') === '' && !/RS00(3360|3908|5527)/.test(txt) && J.linhas.filter((l) => l.estado === 'RS').every((l) => l.situacao === 'em verificação'));
  check('sem julgar terceirização/PJ (nada de "legal"/"ilegal")', !/\b(i?legal)\b/i.test(txt));
  check('nenhum link profundo do Mediador nem Pontotel', !/mediador\/\w|pontotel/i.test(txt));
  check('sites de CRTR só em https', J.regioes.every((r) => !r.crtr_site || /^https:\/\//.test(r.crtr_site)));
  check('8ª = BA, AL e SE; 9ª = GO, TO, RO e AC', RG(8).estados === 'BA, AL e SE' && RG(9).estados === 'GO, TO, RO e AC');
  check('PR e CE: conferidos no Mediador (MTE) em 13/12/2026', J.linhas.filter((l) => l.estado === 'PR' || l.estado === 'CE').every((l) => l.conferido_em === '2026-12-13' && l.conferido_onde === 'no Mediador (MTE)'));
  check('AM: texto antigo "não há atualmente sindicato" saiu', !/não há atualmente sindicato/i.test(txt));
  check('AM: sem sindicato, com o texto aprovado', J.linhas.some((l) => l.estado === 'AM' && l.situacao === 'sem sindicato' && l.nota === AM));
  check('CRTR 19: diretoria provisória (Res. CONTER 28/2026)', /diretoria provisória até a eleição 2026\/2030 \(Res\. CONTER 28\/2026\)/i.test(RG(19).crtr_nota));
  const sp = J.linhas.find((l) => l.sindicato === 'SINTTAR' && l.estado === 'SP');
  check('SP (SINTTAR, 30/11/2026) marcado "encerrada"', sp && sp.vigencia_fim === '2026-11-30' && sp.situacao === 'encerrada');
}
/* 2) e 3) cadastro de regiões e cache */
const dataJs = fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8');
check('data.js: sem a 7ª e a 18ª', !/id: (7|18),/.test(dataJs));
check("data.js: 8ª Região = 'Bahia, Alagoas e Sergipe'", /id: 8,\s+name: '8ª Região',\s+states: 'Bahia, Alagoas e Sergipe' \}/.test(dataJs));
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
check('sw.js v197 ou mais novo e regioes.json no cache para uso sem internet', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 197 && /'regioes\.json'/.test(sw));

(async () => {
  const br = await chromium.launch();
  const abrir = async ({ reg, tema = 'claro', ctx = devices['iPhone 13'], rota = null }) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...ctx, serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); }, tema);
    const pg = await c.newPage(); pg.setDefaultTimeout(5000); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    const escritas = []; pg.on('request', (r) => { if (r.method() !== 'GET' && /\/api\/(me|profile|user)/.test(r.url())) escritas.push(r.method() + ' ' + r.url()); });
    await pg.goto(B + '/api/health');
    const email = `nr${Date.now()}x${Math.random().toString(36).slice(2, 7)}@ex.com`;
    await pg.evaluate(async ({ email, reg }) => fetch('/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name: 'Teste Região', email, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: reg || 1, password: 'senha12345', consent: true, fill: 5000, anon: false }) }), { email, reg });
    if (!reg) sql(`UPDATE users SET region = 0 WHERE email = '${email}'`);
    if (rota) await pg.route('**/regioes.json', rota);
    await pg.goto(B + '/'); await sleep(3000);
    await pg.click('[data-action="tab"][data-t="direitos"]'); await sleep(1500);
    const bloco = async () => (await pg.locator('.nrcard').first().innerText().catch(() => ''));
    return { c, pg, errs, escritas, bloco, email };
  };
  const semEstouro = (pg) => pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const campos = (pg) => pg.locator('.drpage input, .drpage textarea, .drpage select, .drpage form').count();
  try {
    /* Paraná: vigente, com registro e Mediador */
    let t = await abrir({ reg: 10 });
    const ordem = await t.pg.evaluate(() => { const h = document.querySelector('.drhero'), r = document.getElementById('dr-regiao'), d = document.getElementById('dr-direitos'); return !!(h && r && d) && !!(h.compareDocumentPosition(r) & 4) && !!(r.compareDocumentPosition(d) & 4); });
    check('bloco "Na sua região" fica abaixo do "Em 1 minuto" e antes de "Seus direitos"', ordem);
    check('"Em 1 minuto": Piso depende da convenção ou da lei da sua região', /depende da convenção ou da lei da sua região/.test(await t.pg.locator('.drnums').innerText().catch(() => '')));
    let b = await t.bloco();
    check('PR: 10ª Região, SINTERPAR, Vigente', /10ª Região/.test(b) && /SINTERPAR/.test(b) && /Vigente/.test(b), b.slice(0, 80));
    check('PR: registro PR002283/2026 escrito ao lado do Mediador', /PR002283\/2026/.test(b) && /Busque pelo número do registro/.test(b));
    const med = await t.pg.locator('.nrcard a', { hasText: 'Mediador' }).evaluateAll((as) => as.map((a) => [a.href, a.target, a.rel]));
    check('Mediador: endereço geral, aba nova, noopener', med.length === 1 && med[0][0] === MED && med[0][1] === '_blank' && /noopener/.test(med[0][2]), JSON.stringify(med));
    check('rodapé "Informação orientativa, conferida ... em ..."', RODAPE.test(b));
    check('PR: "Vale para os municípios listados na convenção. Confira no Mediador."', b.includes('Vale para os municípios listados na convenção. Confira no Mediador.'));
    check('PR: as 4 convenções aparecem, cada uma com "Onde vale"', (b.match(/SINTERPAR × (SINDIPAR|SHESSMAR)/g) || []).length === 4 && (b.match(/Onde vale:/g) || []).length === 4 && /Onde vale: Maringá, Sarandi/.test(b));
    check('PR: PR001638/2026 confirmado volta a aparecer', /PR001638\/2026/.test(b));
    if (0) check('PR: convenção "em verificação" não mostra o número do registro (PR001638/2026), só "em verificação"', !/PR001638/.test(b) && /SINTERPAR × SHESSMAR\s*Em verificação[\s\S]*Registro no Mediador: em verificação/.test(b), b.slice(b.indexOf('SHESSMAR'), b.indexOf('SHESSMAR') + 140).replace(/\n/g, ' | '));
    check('PR: "Busque pelo número do registro" com os 4', /Busque pelo número do registro: PR002283\/2026, PR001638\/2026, PR001351\/2026, PR001457\/2026/.test(b));
    const card = await t.pg.locator('.unioncard.how').innerText().catch(() => '');
    check('"Como criar um sindicato": "Se na sua região não há sindicato registrado para a categoria"', /Se na sua região não há sindicato registrado para a categoria, estes são os passos/.test(card) && !/Hoje não há sindicato/.test(card));
    check('PR: rodapé "conferida no Mediador (MTE) em 13/12/2026"', /conferida no Mediador \(MTE\) em 13\/12\/2026\./.test(b));
    check('quem tem região não vê lista para trocar de região', await campos(t.pg) === 0);
    check('nenhum valor de piso no bloco', !/R\$\s?\d|piso\s*20\d\d/i.test(b));
    check('sem estouro de largura no celular (PR)', await semEstouro(t.pg));
    check('sem erro de JavaScript (PR)', t.errs.length === 0, t.errs[0] || '');
    await t.c.close();
    /* São Paulo: encerrada */
    t = await abrir({ reg: 5 }); b = await t.bloco();
    check('SP: rodapé "conferida no Mediador (MTE) em 13/12/2026"', /conferida no Mediador \(MTE\) em 13\/12\/2026\./.test(b));
    check('SP: capital, Campinas e Baixada Santista "em verificação"', /Não encontramos convenção registrada para a sua cidade\. Em verificação\./.test(b));
    check('SP: "Vigência encerrada em 30/11/2026, nova em verificação"', /Vigência encerrada em 30\/11\/2026, nova em verificação/.test(b), b.slice(0, 200));
    await t.c.close();
    /* data final já passou: vira encerrada sozinha, mesmo marcada "vigente" */
    t = await abrir({ reg: 10, rota: async (r) => { const res = await r.fetch(); const j = await res.json(); j.linhas = j.linhas.map((l) => (l.registro === 'PR002283/2026' ? { ...l, vigencia_inicio: '2024-01-01', vigencia_fim: '2025-01-31', situacao: 'vigente' } : l)); r.fulfill({ response: res, body: JSON.stringify(j) }); } });
    b = await t.bloco();
    check('data final passada: mostra sozinho "Vigência encerrada ..., nova em verificação"', /SINTERPAR × SINDIPAR\s*Vigência encerrada em 31\/01\/2025, nova em verificação/.test(b), b.slice(0, 200));
    await t.c.close();
    /* Espírito Santo: em verificação, sem site do CRTR */
    t = await abrir({ reg: 13 }); b = await t.bloco();
    check('ES: dados "Em verificação"', /Em verificação/.test(b));
    check('ES: botão "CRTR 13" com o site conferido', /\bCRTR 13\b/.test(b) && !/Achar o CRTR/.test(b));
    await t.c.close();
    /* Amazonas (claro) */
    t = await abrir({ reg: 19 }); b = await t.bloco();
    check('AM: texto aprovado de "sem sindicato"', b.includes(AM));
    check('AM: CRTR 19 com diretoria provisória, sem nomes', /Diretoria provisória até a eleição 2026\/2030 \(Res\. CONTER 28\/2026\)/.test(b));
    check('AM: link do CRTR 19', await t.pg.locator('.nrcard a[href="https://crtr19.gov.br/"]').count() === 1);
    await t.c.close();
    /* Amazonas (escuro) */
    t = await abrir({ reg: 19, tema: 'escuro' });
    check('escuro: bloco aparece, sem estouro e sem erro', (await t.bloco()).length > 0 && await semEstouro(t.pg) && t.errs.length === 0, t.errs[0] || '');
    await t.c.close();
    /* sem região: só a lista, e não salva nada */
    t = await abrir({ reg: 0 });
    const sel = t.pg.locator('.drpage select[data-action="nr-pick"]');
    check('sem região: aparece a lista de região, e só ela', await sel.count() === 1 && await campos(t.pg) === 1);
    check('sem região: avisa que nada é salvo no perfil', /Nada é salvo no seu perfil/.test(await t.bloco()));
    await sel.selectOption('10'); await sleep(800);
    b = await t.bloco();
    check('sem região: ao escolher a 10ª, mostra o PR', /10ª Região/.test(b) && /SINTERPAR/.test(b));
    /* todas as 17 regiões: nenhum valor em reais, "piso 2026" nem 12x48; CE com o rodapé do Mediador */
    const proib = [], faltam = [], regVer = [], venc = [], rodape = []; let ce = '';
    const hoje = new Date().toLocaleDateString('sv'), br = (d) => d.split('-').reverse().join('/');
    for (const { regiao: r } of J.regioes) {
      { await t.pg.reload(); await sleep(2500); if (!(await t.pg.locator('.drpage').count())) await t.pg.click('[data-action="tab"][data-t="direitos"]'); }
      const sl = t.pg.locator('.drpage select[data-action="nr-pick"]');
      try { await sl.waitFor({ timeout: 10000 }); } catch { await t.pg.screenshot({ path: require('os').tmpdir() + '/nr-debug.png' }); throw new Error(`lista não apareceu na região ${r}: ` + (await t.pg.locator('main').first().innerText()).slice(0, 120)); }
      await sl.selectOption(String(r)); await sleep(400);
      const tx = await t.bloco(); if (r === 2) ce = tx;
      if (!new RegExp(`${r}ª Região`).test(tx) || /R\$|%|piso\s*20\d\d|12\s?x\s?48/i.test(tx)) proib.push(r);
      const ls = J.linhas.filter((l) => l.regiao === r);
      for (const l of ls) {
        if (l.convencao && !tx.includes(l.convencao)) faltam.push(`${r}:${l.convencao}`);
        if (l.para_quem && !tx.includes('Para quem: ' + l.para_quem)) faltam.push(`${r}:para_quem`);
        if (l.onde_vale && !tx.includes('Onde vale: ' + l.onde_vale)) faltam.push(`${r}:onde_vale`);
        if (l.registro && l.situacao === 'em verificação' && tx.includes(l.registro)) regVer.push(l.registro);
        if (l.vigencia_fim && l.vigencia_fim < hoje && !tx.includes(`Vigência encerrada em ${br(l.vigencia_fim)}, nova em verificação`)) venc.push(l.registro || l.convencao);
      }
      if (r === 9 && /Tocantins: em verificação\./.test(tx)) rodape.push('9:Tocantins');
      const med = ls.some((l) => l.conferido_onde);
      if (med !== /conferida no Mediador \(MTE\) em 13\/12\/2026\./.test(tx) || (!med && !/conferida em 12\/12\/2026\./.test(tx))) rodape.push(r);
    }
    check('17 regiões: nenhum valor em reais, nenhum %, nem "piso 2026" nem 12x48 no bloco', proib.length === 0, proib.join(','));
    check('17 regiões: estados com várias convenções mostram todas, com "Para quem" e "Onde vale"', faltam.length === 0, faltam.join(' | '));
    check('17 regiões: nenhum número de registro em convenção "em verificação"', regVer.length === 0, regVer.join(' '));
    check('17 regiões: vigência vencida aparece como "Vigência encerrada em ..., nova em verificação"', venc.length === 0, venc.join(' '));
    check('17 regiões: rodapé "no Mediador (MTE) em 13/12/2026" só nas conferidas; demais "em 12/12/2026"', rodape.length === 0, rodape.join(','));
    check('CE: rodapé "conferida no Mediador (MTE) em 13/12/2026"', /conferida no Mediador \(MTE\) em 13\/12\/2026\./.test(ce));
    const regDb = execSync(`npx wrangler d1 execute unirad-db --local --json --command "SELECT region FROM users WHERE email = '${t.email}'"`, { cwd: ROOT, stdio: 'pipe' }).toString();
    check('sem região: a escolha não foi salva (perfil continua sem região)', /"region":\s*0/.test(regDb) && t.escritas.length === 0, regDb.replace(/\s+/g, ' ').slice(0, 120));
    await t.c.close();
    /* erro ao carregar: "Tentar de novo" */
    let falhar = true;
    t = await abrir({ reg: 10, rota: (r) => (falhar ? r.abort() : r.continue()) });
    check('erro: mensagem e botão "Tentar de novo"', /Algo deu errado do nosso lado|Sem internet/.test(await t.bloco()) && await t.pg.locator('.nrmsg [data-action="tenta"]').count() === 1);
    falhar = false; await t.pg.click('.nrmsg [data-action="tenta"]'); await sleep(1000);
    check('erro: "Tentar de novo" carrega os dados', /SINTERPAR/.test(await t.bloco()));
    await t.c.close();
    /* computador */
    t = await abrir({ reg: 10, ctx: { viewport: { width: 1280, height: 900 } } });
    check('computador 1280px: bloco aparece, sem estouro e sem erro', /SINTERPAR/.test(await t.bloco()) && await semEstouro(t.pg) && t.errs.length === 0, t.errs[0] || '');
    await t.c.close();
  } catch (e) {
    check('roteiro sem exceção', false, e.message.split('\n')[0]);
  }
  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})();
