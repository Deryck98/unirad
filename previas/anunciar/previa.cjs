/* PRÉVIA "Anunciar" e "Por que parou". NÃO entra no app: o app.js da main é aberto de verdade e as trocas abaixo são feitas só no navegador do teste.
   Uso: node previas/anunciar/previa.cjs <pasta das capturas> (servidor local ligado). Só contas inventadas. */
const { chromium, devices } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', CAP = process.argv[2], DIA = 864e5, st = Date.now(); fs.mkdirSync(CAP, { recursive: true });
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: path.join(__dirname, '../..'), stdio: 'pipe' }).toString()).pop().results;

const CODIGO = String.raw`
/* por que o anúncio parou e o que fazer. Uma regra só, um botão por motivo */
const ptPq = (i, pq, faz, btn) => '<div class="ptpq" role="status"><p>' + ic(i, 20) + '<span><small>Por que parou</small>' + pq + '</span></p><p>' + ic('check', 20) + '<span><small>O que fazer</small>' + faz + '</span></p>' + (btn || '') + '</div>';
const ptPqB = (t, a, mais = '') => '<button type="button" class="btn" data-action="' + a + '"' + mais + '>' + t + '</button>';
const ptPqEspera = '<button type="button" class="btn" disabled>' + ic('clock', 16) + ' Aguardar conferência</button>';
function ptPqTopo() {
  const D = ui.ptD, M = ui.cuMeus || {}, v = M.vendedor || {}, s = destSit(M), n = D.anuncios.length; if (D.oficial || !n) return '';
  if (D.desligado) return ptPq('alert', 'O UniRad desligou os seus anúncios.', 'Fale com o UniRad para saber o motivo.', ptPqB('Falar com o UniRad', 'open-fb'));
  if (D.destaque) return '';
  const pq = s === 'vencido' ? 'Seu plano Destaque venceu em ' + diaMes(v.venceu) + '.' : 'Seu plano Destaque não está ativo.', volta = n === 1 ? 'Seu anúncio volta sozinho, sem nova conferência.' : 'Seus anúncios aprovados voltam sozinhos, sem nova conferência.';
  return ptPq('clock', pq, M.pagando ? 'Seu pagamento está em conferência. Você recebe um aviso no sino.' : s === 'pedido' ? 'Espere a resposta do UniRad. Você recebe um aviso no sino.' : s === 'semcurso' ? 'Cadastre seu curso. Depois, peça o plano em Meus cursos.' : (s === 'vencido' ? 'Renove o plano. ' : 'Ative o plano. ') + volta, destBotao(M, 'big'));
}
function ptParou(x) {
  const D = ui.ptD, M = ui.cuMeus || {}; if (x.tipo === 'link' || x.teste || D.desligado || (!D.destaque && !D.oficial)) return null;
  const id = ' data-id="' + esc(x.id) + '"', c = x.tipo === 'curso' ? (M.cursos || []).find((y) => y.id === x.alvo) : null, o = x.tipo === 'post' ? 'a publicação' : x.tipo === 'curso' ? 'o curso' : 'o vídeo';
  if (x.estado === 'recusado') return { usa: 'edita', h: ptPq('alert', 'O UniRad não aprovou. Motivo: ' + esc(x.motivo || ''), 'Corrija o que foi pedido e envie de novo.', ptPqB('Corrigir', 'pt-edita', id)) };
  if (x.estado === 'fila') return { h: x.volta === 'den' ? ptPq('flag', 'Seu anúncio recebeu denúncias e saiu do ar.', 'Nada por enquanto. O UniRad vai conferir, e você recebe um aviso no sino.', ptPqEspera)
    : x.volta ? ptPq('clock', 'Você mudou o anúncio ou ' + o + '.', 'Nada por enquanto. O UniRad confere de novo, e você recebe um aviso no sino.', ptPqEspera)
      : ptPq('clock', 'Ele ainda não entrou no ar: o UniRad confere antes.', 'Nada por enquanto. Você recebe um aviso no sino.', ptPqEspera).replace('Por que parou', 'Por que não está no ar') };
  if (x.estado === 'pausado') return { usa: 'pausa', h: ptPq('clock', 'Você pausou este anúncio.', 'Quando quiser, toque em Voltar ao ar. Não precisa de nova conferência.', ptPqB('Voltar ao ar', 'pt-pausa', id + ' data-v="0"')) };
  if (x.cursoFora) {
    const e = c && c.estado, ed = ' data-id="' + esc(x.alvo) + '"';
    if (e === 'analise') return { h: ptPq('clock', 'O curso deste anúncio está em conferência.', 'Nada por enquanto. Quando o curso for aprovado, o anúncio volta sozinho.', ptPqEspera) };
    if (e === 'pausado') return { h: ptPq('clock', 'Você pausou o curso deste anúncio.', 'Reative o curso. O anúncio volta junto.', ptPqB('Reativar curso', 'cu-pausa', ed + ' data-p="0"')) };
    if (e === 'correcao' || e === 'recusado') return { h: ptPq('alert', 'O curso deste anúncio precisa de correção.' + (c.motivo ? ' Motivo: ' + esc(c.motivo) : ''), 'Corrija o curso. Quando ele for aprovado, o anúncio volta sozinho.', ptPqB('Corrigir curso', 'cu-editar', ed)) };
    if (e === 'retirado') return { h: ptPq('alert', 'O UniRad tirou o curso deste anúncio da vitrine.', 'Fale com o UniRad para saber o motivo.', ptPqB('Falar com o UniRad', 'open-fb')) };
    return { usa: 'edita', h: ptPq('alert', 'Você excluiu o curso deste anúncio.', 'Cadastre um curso. Depois de aprovado, crie um anúncio para ele. Este aqui pode ser excluído.', ptPqB('Cadastrar curso', 'cu-novo')) };
  }
  if (x.tipo !== 'curso' && ui.user.private && !D.oficial) return { h: ptPq('lock', 'Seu perfil está privado. Anúncio de ' + (x.tipo === 'post' ? 'publicação' : 'vídeo') + ' só aparece com o perfil público.', 'Abra as Configurações e desligue "Perfil privado". O anúncio volta sozinho.', ptPqB('Abrir Configurações', 'cfg-open')) };
  return null;
}
`;
const CSS = `.ptpq{margin:12px 0;padding:14px;border-radius:14px;background:#fff6e0;border:1px solid #f0cf85}html[data-theme=dark] .ptpq{background:#2b2312;border-color:#5f4a1c}
.ptpq p{display:flex;gap:10px;margin:0 0 10px;font-size:15px;line-height:1.4}.ptpq p svg{flex:none;margin-top:2px;color:#b45309}html[data-theme=dark] .ptpq p svg{color:#fbbf24}.ptpq p span{min-width:0;overflow-wrap:anywhere}.ptpq small{display:block;font-size:13px;font-weight:600;color:var(--muted)}
.ptpq .btn svg{color:inherit;stroke:currentColor}.sheet .ptpq .btn{width:100%;margin:2px 0 0!important;min-height:50px;height:50px;font-size:15px;display:flex;align-items:center;justify-content:center;gap:6px}`;
const troca = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('trecho não é único: ' + a.slice(0, 80)); return s.replace(a, () => b); };
function novo(s) {
  s = troca(s, 'function ptBloco(x) {', CODIGO + 'function ptBloco(x) {\n  const pq = ptParou(x);');
  /* a faixa do motivo entra no lugar das notas soltas */
  s = troca(s, "${x.motivo && x.estado === 'recusado' ? `<p class=\"ptnota\"><span>Motivo:", "${pq ? pq.h : ''}${!pq && x.motivo && x.estado === 'recusado' ? `<p class=\"ptnota\"><span>Motivo:");
  s = troca(s, "${x.estado === 'fila' ? '<p class=\"ptnota\"><span>O UniRad confere antes", "${!pq && x.estado === 'fila' ? '<p class=\"ptnota\"><span>O UniRad confere antes");
  s = troca(s, "${fora ? ptRenova() : ''}<div class=\"ptbts\">${lk || ", "<div class=\"ptbts\">${(pq && pq.usa === 'edita') || lk || ");
  s = troca(s, "${!lk && (x.estado === 'ar' || x.estado === 'pausado') ?", "${!(pq && (pq.usa === 'pausa' || x.cursoFora)) && !lk && (x.estado === 'ar' || x.estado === 'pausado') ?");
  s = troca(s, "'Fora do ar: o curso saiu da vitrine' : t}", "'Fora do ar' : (pq || ui.ptD.desligado) && x.estado === 'ar' ? 'Fora do ar' : pq && x.volta ? 'Fora do ar, em conferência' : t}");
  s = troca(s, ": PT_EST[x.estado] || PT_EST.fila, lk", ": (x.cursoFora || pq || (ui.ptD && ui.ptD.desligado)) && x.estado === 'ar' ? PT_EST.fora : PT_EST[x.estado] || PT_EST.fila, lk");
  s = troca(s, "' + ptDest(x.u || x.alvo) : x.titulo;", "' + ptDest(x.u || x.alvo) : x.cursoFora && !((ui.cuMeus || {}).cursos || []).some((y) => y.id === x.alvo) ? 'Curso excluído' : x.titulo;");
  s = troca(s, "${D.poucos && D.destaque && !D.desligado ? ptPoucos() : ''}", "${D.poucos && D.destaque && !D.desligado && !no.some(ptParou) ? ptPoucos() : ''}");
  s = troca(s, 'com cartão maior.</small>${pe}</div>`', 'com cartão maior.</small>${M.semCurso ? `<small>${DEST_SEM_CURSO}.</small><div class="dbacts"><button class="btn sm" data-action="cu-novo">Cadastrar curso</button><button class="linkbtn" data-action="cu-dest">Ver benefícios</button></div>` : pe}</div>`');
  s = troca(s, "const topo = sc ? destSemCurso() :", "const topo = ptPqTopo() ? ptPqTopo() : sc ? (no.some((x) => x.cursoFora) ? '' : destSemCurso()) :");
  /* entrada "Anunciar" */
  s = troca(s, "${api && u.student ? `<div class=\"prow\"><button class=\"btn out\" data-action=\"crtr-open\">", "${u.temCurso ? `<div class=\"prow\"><button class=\"btn\" data-action=\"pt-entra\">${ic('chart', 18)} Anunciar</button></div>` : ''}${api && u.student ? `<div class=\"prow\"><button class=\"btn out\" data-action=\"crtr-open\">");
  s = troca(s, "const pe = `<div class=\"dbacts\">${destBotao(M, 'sm')}<button", "const pe = `<div class=\"dbacts\">${destBotao(M, 'sm')}${s === 'ativo' && M.anuncio && !M.semCurso ? `<button class=\"btn sm${destBotao(M, 'sm') ? ' out' : ''}\" data-action=\"pt-entra\">${ic('chart', 16)} Anunciar</button>` : ''}<button");
  s = troca(s, "${destBotao(M, 'big')}${destSit(M) === 'pedido'", "${destSit(M) === 'ativo' && M.anuncio && !M.semCurso ? `<button class=\"btn big\" data-action=\"pt-entra\">${ic('chart', 20)} Anunciar</button>` : ''}${destBotao(M, 'big')}${destSit(M) === 'pedido'");
  s = troca(s, "  if (a === 'pt-criar') {", `  if (a === 'pt-entra') {
    try { const [D, M] = await Promise.all([Store.anMeus(), Store.cursosMeus(true)]); ui.ptD = D; ui.cuMeus = M; } catch (e) { return toast(msgDe(e)); }
    if (ui.ptD.desligado) return ptAcao('pt-painel', el); if (ui.cuMeus.semCurso) { ui.cuDel = null; return ui.modal ? openOver('meuscursos') : openModal('meuscursos'); } if (!ui.ptD.destaque) { ui.destFase = ''; return ui.modal ? openOver('destben') : openModal('destben'); }
    ui.ptDir = true; return ptAcao('pt-criar', el);
  }
  if (a === 'pt-criar') {`);
  s = troca(s, "closeModal(); toast(r.estado === 'fila' ? 'Enviado. O UniRad vai conferir.' : 'Anúncio atualizado.'); ptCarrega();", "closeModal(); toast(r.estado === 'fila' ? 'Enviado. O UniRad vai conferir.' : 'Anúncio atualizado.'); if (ui.ptDir) { ui.ptDir = false; setTimeout(() => ptAcao('pt-painel', el), 400); } else ptCarrega();");
  return s;
}

(async () => {
  const br = await chromium.launch(); let k = 0;
  const APP = await (await fetch(B + '/app.js')).text(), NOVO = novo(APP), ST = await (await fetch(B + '/styles.css')).text();
  const conta = async (nome) => { const c = await br.newContext(); let r; for (let i = 0; i < 6; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `pv${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; }
    if (r.status() >= 300) throw new Error(await r.text()); const u = (await r.json()).user, v = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.close(); return { id: u.id, ck: { name: 'unirad_session', value: v, url: B, secure: false } }; };
  sql('DELETE FROM pw_log; DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM anuncio_denuncias; DELETE FROM vendedores; DELETE FROM cursos; DELETE FROM posts; DELETE FROM notifications');
  const V = {}; let Q = '';
  const S = { ativo: { q: 'curso', e: 'ar' }, pausado: { q: 'curso', e: 'pausado' }, fila: { q: 'curso', e: 'fila', novo: 1 }, denuncia: { q: 'curso', e: 'fila', volta: 'den' }, recusado: { q: 'post', e: 'recusado', motivo: 'O endereço do botão não abre. Confira o link.' }, vencido: { q: 'curso', e: 'ar', plano: -3 }, correcao: { q: 'curso', e: 'ar', cur: 'correcao' }, semcurso: { q: 'curso', e: 'ar', cur: 'x' }, privado: { q: 'post', e: 'ar', priv: 1 }, desligado: { q: 'curso', e: 'ar', off: 1 } };
  for (const [n, x] of Object.entries(S)) {
    const u = V[n] = { ...(await conta('Lia Moraes')), ...x }, cid = crypto.randomUUID(), pid = crypto.randomUUID(), aid = u.aid = crypto.randomUUID(), t = st - 9 * DIA;
    Q += `INSERT INTO vendedores (user_id, destaque_ate, gratis_usado, botao_off) VALUES ('${u.id}', ${st + (x.plano || 20) * DIA}, 1, ${x.off || 0});`;
    if (x.cur !== 'x') Q += `INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, motivo, created_at, updated_at) VALUES ('${cid}', 'tomo-${n}-${st}', '${u.id}', 'Tomografia do zero', 'Curso de exemplo, com aulas curtas.', 'online', 9700, 'https://exemplo.com.br/curso', '${x.cur || 'aprovado'}', ${x.cur ? "'Falta a carga horária na descrição.'" : 'NULL'}, ${t}, ${t});`;
    Q += `INSERT INTO posts (id, user_id, text, cat, scope, region, anon, created_at, mod_ok) VALUES ('${pid}', '${u.id}', 'Turma nova de tomografia em janeiro, com aulas curtas.', 'geral', 'brasil', 19, 0, ${t}, 1);`;
    Q += `INSERT INTO anuncios (id, user_id, tipo, alvo, botao, destino, onde, estado, motivo, criado_em, decidido_em) VALUES ('${aid}', '${u.id}', '${x.q}', '${x.q === 'post' ? pid : cid}', 'Saiba mais', ${x.q === 'post' ? "'https://exemplo.com.br/turma'" : 'NULL'}, 'BR', '${x.e}', ${x.motivo ? `'${x.motivo}'` : 'NULL'}, ${t}, ${x.novo ? 'NULL' : t + 36e5});`;
    if (!x.novo) Q += `INSERT INTO anuncio_dias (anuncio_id, dia, vistas, toques) VALUES ('${aid}', ${Math.floor((st - 108e5) / DIA) - 2}, 184, 9), ('${aid}:s', ${Math.floor((st - 108e5) / DIA) - 2}, 96, 4);`;
    if (x.priv) Q += `UPDATE users SET is_private = 1 WHERE id = '${u.id}';`;
  }
  sql(Q + 'UPDATE users SET presenca_perguntada = 1'); const erros = [];
  const abre = async (u, lar, tema, depois) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: lar, height: lar === 360 ? 720 : 780 }, defaultBrowserType: undefined, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: 2 }); await c.addCookies([u.ck]);
    if (depois) { await c.route('**/app.js*', (r) => r.fulfill({ body: NOVO, contentType: 'text/javascript' })); await c.route('**/styles.css*', (r) => r.fulfill({ body: ST + CSS, contentType: 'text/css' }));
      await c.route('**/api/me', async (r) => { const x = await r.fetch(), j = await x.json(); if (j.user) j.user.temCurso = u.cur !== 'x'; await r.fulfill({ response: x, json: j }); });
      await c.route('**/api/anuncios/meus', async (r) => { const x = await r.fetch(), j = await x.json(); if (u.volta) j.anuncios[0].volta = u.volta; await r.fulfill({ response: x, json: j }); }); }
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-theme': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027' })) try { localStorage.setItem(a, v); } catch {} const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }, tema);
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => erros.push(e.message)); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('article.post') && !document.querySelector('.splash')); await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, tema); await p.waitForTimeout(500);
    p.foto = async (n) => { await p.waitForTimeout(600); const r = await p.evaluate(() => [...document.querySelectorAll('.sheet *,.phero *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && e.getBoundingClientRect().width).length); if (r) erros.push(`${n} ${lar}: ${r} itens passam da largura`); await p.screenshot({ path: path.join(CAP, `${n}-${depois ? 'depois' : 'antes'}-${lar}-${tema}.png`), animations: 'disabled' }); };
    p.toca = (a) => p.evaluate((a) => { const e = [...document.querySelectorAll(`[data-action="${a}"]`)].pop(); if (!e) throw new Error('sem botão ' + a); e.click(); }, a);
    p.faz = (a) => p.evaluate((a) => { const e = document.createElement('button'); e.dataset.action = a; e.hidden = true; document.querySelector('#app,body').appendChild(e); e.click(); e.remove(); }, a); return p;
  };
  const LT = [[390, 'claro'], [360, 'escuro']], jobs = [];
  for (const [lar, tema] of LT) for (const d of [0, 1]) {
    jobs.push(async () => { const p = await abre(V.ativo, lar, tema, d); await p.evaluate(() => [...document.querySelectorAll('nav.nav button')].filter((b) => b.offsetWidth).pop().click()); await p.waitForSelector('.phero.ig .prow'); await p.foto('a1-perfil');
      if (d) { await p.toca('pt-entra'); await p.waitForSelector('#ptEnv'); await p.foto('a4-criar'); }
      await p.context().close(); });
    jobs.push(async () => { const p = await abre(V.ativo, lar, tema, d); await p.faz('cu-meus'); await p.waitForSelector('.cudest'); await p.foto('a2-meuscursos'); await p.faz('cu-dest'); await p.waitForSelector('.pgben'); await p.evaluate(() => document.getElementById('destPe').scrollIntoView({ block: 'end' })); await p.foto('a3-destaque'); await p.context().close(); });
    jobs.push(async () => { const p = await abre(V.semcurso, lar, tema, d); await p.faz('cu-meus'); await p.waitForSelector('.cudest'); await p.foto('a5-semcurso'); await p.context().close(); });
    for (const n of Object.keys(S).slice(1)) jobs.push(async () => { const p = await abre(V[n], lar, tema, d); await p.faz('pt-painel'); await p.waitForSelector('.ptbl'); await p.foto('b-' + n); await p.context().close(); });
  }
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { for (let j; (j = jobs.shift());) try { await j(); } catch (e) { erros.push(e.message.slice(0, 250)); } }));
  console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'sem erro', fs.readdirSync(CAP).length, 'capturas'); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
