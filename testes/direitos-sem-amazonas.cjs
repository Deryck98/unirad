/* Aba Direitos neutra para qualquer região (v391): "Meu salário atrasou", "Como criar um sindicato" e o cartão do salário não citam o Amazonas
   nem o CRTR 19; o aviso da convenção do Amazonas (cartão "Piso salarial") só aparece para quem é da 19ª Região. O cartão "Registro no CRTR" cita Manaus e o CRTR 19 só para a 19ª. Nomes inventados.
   Uso: node testes/direitos-sem-amazonas.cjs (servidor local ligado) */
const { chromium, devices } = require('playwright'), { execSync } = require('child_process'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), st = Date.now(), sleep = (m) => new Promise((r) => setTimeout(r, m)), SO_AM = /Amazonas|Manaus|CRTR (da )?19|crtr19|19ª/i, AVISO = 'Convenção coletiva da radiologia no Amazonas: em verificação.';
let ok = 0, ruim = 0; const check = (n, c, x = '') => { if (c) ok++; else ruim++; console.log(`${c ? 'OK   ' : 'FALHA'} ${n}${c || x === '' ? '' : `  — ${JSON.stringify(x).slice(0, 400)}`}`); };
(async () => {
  execSync('npx wrangler d1 execute unirad-db --local --command "DELETE FROM pw_log"', { cwd: ROOT, stdio: 'pipe' });
  const br = await chromium.launch(); let n = 0;
  const conta = async (nome, region) => { const c = await br.newContext(); let r; for (let i = 0; i < 6; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `da${st}x${n++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 8e4)) + 'T', role: 'Técnico em Radiologia', region, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; } const ck = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.close(); return ck; };
  const sete = await conta('Celeste Moringa', 8), am = await conta('Nadir Cupuaçu', 19);
  const ver = async (ck, w, tema, semRegiao, escolhe) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies([{ name: 'unirad_session', value: ck, url: B }]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { const o = { 'unirad-tema': t, 'unirad-onb': '1', 'unirad-push-ask': String(Date.now()), unirad_feliz_visto: '2027', unirad_retro2026_x: '1' }; for (const k in o) localStorage.setItem(k, o[k]); }, tema);
    if (semRegiao) await c.route('**/api/me*', async (r) => { const x = await r.fetch(), j = await x.json(); if (j.user) j.user.region = null; await r.fulfill({ response: x, json: j }); });
    const p = await c.newPage(), erros = []; p.on('pageerror', (e) => erros.push(String(e))); await p.goto(B + '/'); await p.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('.nav [data-t=direitos]')); await sleep(900);
    await p.click('.nav [data-t=direitos]'); await p.waitForSelector('.dfabas'); await sleep(900);
    if (escolhe) { await p.selectOption('[data-action="nr-pick"]', String(escolhe)); await sleep(700); }
    const le = () => p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); const h = (e) => (e ? e.innerText + ' ' + [...e.querySelectorAll('a')].map((a) => a.href).join(' ') : ''), cartao = (t) => [...document.querySelectorAll('details.drcard')].find((e) => e.querySelector('summary b').textContent === t);
      return { A: h(cartao('Meu salário atrasou')), B: h([...document.querySelectorAll('.unioncard')].find((e) => e.textContent.startsWith('Como criar um sindicato'))), C: h(document.querySelector('#dr-salario')), D: h(document.querySelector('#dr-piso')), E: h(document.querySelector('#dr-registro')), lado: document.documentElement.scrollWidth - innerWidth }; });
    const q = await le(); await p.click('.dfabas [data-v=dir]'); await sleep(400); const r = { ...(await le()), B: q.B }; /* v402: o sindicato fica na aba Quem decide */
    if (process.env.FOTO && !semRegiao) { await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector(innerWidth === 390 ? '#dr-registro .drsrc' : '#dr-piso .drsrc').scrollIntoView({ block: 'center' }); }); await p.screenshot({ path: `${process.env.FOTO}/c-${w}-${tema}-${ck === am ? 'am' : 'outra'}.png` }); }
    await c.close(); return { ...r, erros }; };
  const outras = (n, r) => {
    check(`${n}: nenhum dos quatro lugares cita o Amazonas nem o CRTR 19`, ['A', 'B', 'C', 'D'].every((k) => r[k] && !SO_AM.test(r[k])), ['A', 'B', 'C', 'D'].map((k) => k + ':' + ((r[k].match(SO_AM) || [''])[0] || (r[k] ? 'ok' : 'vazio'))));
    check(`${n}: não vê o aviso da convenção do Amazonas`, !!r.D && !r.D.includes(AVISO)); };
  const FR19 = 'Em Manaus, o registro é no CRTR da 19ª Região (AM/RR).';
  const regOutra = (n, r, frase) => check(`${n}: "Registro no CRTR" sem Manaus, sem 19ª e sem o link do CRTR 19`, r.E.includes(frase) && !SO_AM.test(r.E) && !/undefined|null|=>/.test(r.E), r.E);
  const reg19 = (n, r) => check(`${n}: "Registro no CRTR" com a frase e o link do CRTR 19`, r.E.includes(FR19) && /https:\/\/crtr19\.gov\.br/.test(r.E) && !/=>/.test(r.E), r.E);
  const textos = (n, r) => check(`${n}: textos aprovados em A, B e C`, r.A.includes('O CRTR fiscaliza o exercício da profissão, mas não cobra salário: a cobrança de valores segue as vias trabalhistas.') && r.B.includes('Se na sua região não há sindicato registrado para a categoria, estes são os passos, resumidos:') && r.C.includes('Atraso é infração trabalhista (CLT, art. 459).') && /planalto/.test(r.C) && r.lado <= 0 && !r.erros.length, r);
  const combos = [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']];
  const R7 = [], RA = []; for (const [w, t] of combos) { const [a, b] = await Promise.all([ver(sete, w, t), ver(am, w, t)]); R7.push(a); RA.push(b); }
  combos.forEach(([w, t], i) => { const n = `${w} ${t}`; outras(`${n}, 8ª Região`, R7[i]); textos(`${n}, 8ª Região`, R7[i]); textos(`${n}, 19ª Região`, RA[i]); check(`${n}, 19ª Região: vê o aviso da convenção do Amazonas`, RA[i].D.includes(AVISO), RA[i].D);
    regOutra(`${n}, 8ª Região`, R7[i], 'Na sua região, o registro é no CRTR da 8ª Região (BA, AL e SE).'); reg19(`${n}, 19ª Região`, RA[i]); });
  const [s0, s19] = await Promise.all([ver(sete, 390, 'claro', true), ver(sete, 390, 'claro', true, 19)]);
  outras('sem região', s0); check('sem região, escolheu a 19ª na lista: passa a ver o aviso', s19.D.includes(AVISO), s19.D); regOutra('sem região', s0, 'O registro é feito no CRTR da sua região.'); reg19('sem região, escolheu a 19ª na lista', s19);
  console.log(`\n${ok} OK, ${ruim} falha(s)`); await br.close(); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.stack); console.log(`${ok} OK, ${ruim} falha(s) e o teste parou`); process.exit(1); });
