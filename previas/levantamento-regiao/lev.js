/* PRÉVIA: entra no fim do app.js só durante as capturas. Números, pessoas e respostas inventados. Nada vai para o servidor. */
const LV = { gente: 1283, meta: 5000, min: 10, v: null, ver: 'mine', tab: 'vot', prop: null, mut: false, reg: null, apoio: false, pv: null };
const lvN = (n) => Number(n).toLocaleString('pt-BR');
const LVR = { 1: 41, 2: 88, 3: 132, 4: 121, 5: 215, 6: 74, 7: 36, 8: 97, 9: 52, 10: 83, 11: 58, 12: 34, 13: 27, 14: 46, 15: 71, 16: 33, 17: 12, 18: 6, 19: 57 };
const LVU = {}; for (const m of MAPA) (LVU[m.reg] = LVU[m.reg] || []).push(m.uf);
const lvUf = (r) => [...LVU[r]].sort().join(' e '), lvReg = (r) => `${r}ª Região`;
const LVQ = {
  a: { q: 'Na sua região, o salário acompanha a responsabilidade?', o: ['Sim', 'Em parte', 'Não', 'Prefiro não dizer'], br: [9, 27, 58, 6], meu: [7, 25, 61, 7], n: 1283, nr: 57, fim: 'Termina em 12 dias' },
  b: { q: 'Quanto estão oferecendo de salário na sua região?', o: ['Até R$ 2.000', 'De R$ 2.001 a R$ 3.000', 'De R$ 3.001 a R$ 4.000', 'Mais de R$ 4.000', 'Não vi vaga'], br: [18, 37, 22, 9, 14], meu: [20, 36, 21, 8, 15], n: 902, nr: 41, fim: 'Termina em 20 dias' },
};
const lvEx = '<p class="lvex">Prévia: números inventados</p>';
const lvBarra = (v, m) => `<span class="lvln" role="img" aria-label="${lvN(v)} de ${lvN(m)}"><i style="width:${Math.max(2, (v / m) * 100)}%"></i></span>`;
const lvFaixa = () => `<button type="button" class="lvfx" data-action="lv-abrir" data-v="mapa"><span><b>Censo da Radiologia 2027</b><em>${lvN(LV.gente)} de ${lvN(LV.meta)} colegas</em></span>${lvBarra(LV.gente, LV.meta)}</button>`;
const lvBarras = (o, p, eu, off) => o.map((t, i) => `<div class="opt res${i === eu ? ' mine' : ''}${off ? ' off' : ''}">${pollBar(p[i])}<span>${t}${i === eu ? ' <small class="lveu">seu voto</small>' : ''}</span><b>${p[i]}%</b></div>`).join('');
function lvVota(k) {
  const Q = LVQ[k], est = ui.user.student, meu = k === 'a' ? LV.v : LV.vb;
  const abas = `<div class="segtabs lvsg">${[['mine', 'Minha região'], ['br', 'Brasil']].map(([a, t]) => `<button type="button" class="${LV.ver === a ? 'on' : ''}" aria-pressed="${LV.ver === a}" data-action="lv-ver" data-v="${a}">${t}</button>`).join('')}</div>`;
  const pe = `<div class="muted small lvpe">${ic('lock', 14)}<span>Voto secreto: só a soma da região aparece. ${Q.fim}.</span></div>`;
  if (est) return `<div class="poll">${lvBarras(Q.o, Q.br, -1, 1)}<div class="muted small">${lvN(Q.n)} votos · ${ic('cap', 13)} votar em pergunta de salário e escala: só quem tem CRTR</div></div>${lvFaixa()}`;
  if (meu == null) return `<div class="poll">${Q.o.map((t, i) => `<button class="opt" data-action="lv-voto" data-k="${k}" data-i="${i}">${pollBar(0)}<span>${t}</span><b></b></button>`).join('')}${pe}</div>${lvFaixa()}`;
  const r = LV.ver === 'mine';
  return `${abas}<div class="poll">${lvBarras(Q.o, r ? Q.meu : Q.br, meu)}<div class="muted small">${lvN((r ? Q.nr : Q.n) + 1)} votos ${r ? `na ${lvReg(ui.user.region)} (${lvUf(ui.user.region)})` : 'no Brasil'}</div></div>
    ${LV.desf ? `<div class="lvdes" role="status"><span>${ic('check', 16)} Voto guardado</span><button type="button" class="linkbtn" data-action="lv-desfaz">Desfazer</button></div>` : ''}
    <div class="row gap8 lvbt"><button type="button" class="btn small out" data-action="lv-abrir" data-v="mapa">Ver por região</button><button type="button" class="btn small" data-action="lv-share" data-v="votei">${ic('out', 16)} Eu votei!</button></div>${lvFaixa()}`;
}
function lvPoll(p) { const m = /^LEV:(\w)$/.exec(p.lev || ''); return m ? lvVota(m[1]) : pollHtml(p); }
/* ----- central do censo: votações, mapa, propostas, conselhos ----- */
const LVT = [['vot', 'Votações'], ['mapa', 'Mapa'], ['prop', 'Propostas'], ['cons', 'Conselhos']];
const lvNiv = (n) => (n < LV.min ? 0 : n < 50 ? 1 : n < 100 ? 2 : 3);
const lvNr = (r) => LVR[r] + (r === ui.user.region && LV.v != null ? 1 : 0);
function lvMapa() {
  const sel = LV.reg;
  return `<div class="lvmeta"><div><b>${lvN(LV.gente)}</b><span>colegas já participaram</span></div>${lvBarra(LV.gente, LV.meta)}<small>Meta: ${lvN(LV.meta)}</small></div>
    <p class="muted small lvdica">Toque num estado para ver o resultado da região do CRTR.</p>
    <svg class="lvmp" viewBox="0 0 380 384" role="group" aria-label="Mapa da participação por estado">
      <defs><pattern id="lvh" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" class="n0"/><path d="M0 0V5" class="lvhl"/></pattern></defs>
      ${MAPA.map((m) => `<path d="${m.d}" class="lvuf n${lvNiv(lvNr(m.reg))}${sel === m.reg ? ' on' : ''}" data-action="lv-reg" data-v="${m.reg}" role="button" aria-label="${m.uf}: ${lvNr(m.reg)} votos"/>`).join('')}
      ${sel ? MAPA.filter((m) => m.reg === sel).map((m) => `<path d="${m.d}" class="lvsel"/>`).join('') : ''}
      ${MAPA.map((m) => `<text x="${m.lx}" y="${m.ly + 3}" class="t${lvNiv(lvNr(m.reg))}${['AL', 'SE', 'DF'].includes(m.uf) ? ' p' : ''}">${m.uf}</text>`).join('')}</svg>
    <div class="lvleg" aria-label="Legenda, em votos">${[['0', 'menos de 10'], ['1', '10 a 49'], ['2', '50 a 99'], ['3', '100 ou mais']].map(([n, t]) => `<span><i class="c${n}"></i>${t}</span>`).join('')}</div>
    <h4 class="lvh4">Regiões com mais votos</h4>${Object.keys(LVR).map(Number).sort((a, b) => lvNr(b) - lvNr(a)).slice(0, 5).map((r) => `<button type="button" class="lrow lvlr" data-action="lv-reg" data-v="${r}"><span>${lvReg(r)} <small class="muted">${lvUf(r)}</small></span><b>${lvNr(r)}</b></button>`).join('')}<button type="button" class="linkbtn lvtod">Ver as 19 regiões</button>`;
}
const LVP = [
  { id: 1, t: 'Na sua região, a escala chega com quanto tempo de antecedência?', a: 'Nadir Cupuaçu', ap: 86, uf: 'AM', regs: [[19, 41], [5, 18], [14, 12]], out: 15 },
  { id: 2, t: 'Você tem dosímetro próprio no seu local de trabalho?', a: null, ap: 64, regs: [[5, 22], [3, 17]], out: 25 },
  { id: 3, t: 'O seu local oferece treinamento quando chega aparelho novo?', a: 'Bento Graviola', ap: 37, regs: [[8, 14]], out: 23 },
];
const lvAp = (p) => p.ap + (LV.apoio && p.id === 1 ? 1 : 0);
const lvPropCard = (p) => { const on = LV.apoio && p.id === 1, n = lvAp(p); return `<div class="dcard lvpc"><div class="muted small">${p.a ? `${esc(p.a)}${p.id === 3 ? ' · <span class="lvtit">Voz da categoria</span>' : ''}` : 'Profissional anônimo'} · há ${p.id + 1} dias${p.uf ? ` <span class="lvmob">Mobilização ${p.uf}</span>` : ''}</div><p>${p.t}</p>${lvBarra(n, 100)}<div class="row between lvpl"><span><b>${n}</b> de 100 apoios</span><span class="row gap8"><button type="button" class="linkbtn" data-action="lv-prop" data-v="${p.id}">Abrir</button><button type="button" class="chip2${on ? ' on' : ''}" aria-pressed="${on}" data-action="lv-apoio" data-v="${p.id}">${on ? 'Você apoia' : 'Apoiar'}</button></span></div></div>`; };
const LVS = { env: ['send', 'Enviado'], resp: ['check', 'Respondido'], sem: ['clock', 'Sem resposta há 30 dias'], rec: ['x', 'Recusado por escrito'] };
const LVC = [['Região A', 'resp', '03/05', 'EX-0001', '24/05'], ['Região B', 'env', '18/05', 'EX-0002', ''], ['Região C', 'sem', '12/04', 'EX-0003', ''], ['Região D', 'rec', '10/04', 'EX-0004', '28/04']];
const lvCons = () => `<div class="acard lvmeu"><b>CRTR da ${lvReg(19)}</b><span class="muted small">${lvUf(19)}</span><p><b>87 colegas</b> já pediram uma consulta oficial.</p><button type="button" class="btn" data-action="lv-oficio">Leve ao seu CRTR</button></div>
  <h4 class="lvh4">Respostas dos conselhos</h4><p class="muted small">Só datas e protocolos, registrados pelo UniRad.</p>${LVC.map(([r, s, d, p, x]) => `<div class="lvco"><div><b>CRTR ${r} (exemplo)</b><small>Enviado em ${d} · <span class="lvnw">protocolo ${p}</span>${x ? `<br>${s === 'rec' ? 'Recusa recebida' : 'Resposta recebida'} em ${x}` : ''}</small></div><span class="lvst ${s}">${ic(LVS[s][0], 14)}${LVS[s][1]}</span></div>`).join('')}`;
function lvVots() {
  return `<div class="lvq"><div class="muted small">Aberta · ${LVQ.b.fim.toLowerCase()}</div><h4>${LVQ.b.q}</h4>${lvVota('b').replace(lvFaixa(), '')}</div>
    <h4 class="lvh4">Você já votou</h4><button type="button" class="lrow lvlr"><span>${LVQ.a.q}<br><small class="muted">${lvN(LVQ.a.n + 1)} votos</small></span>${ic('chev', 18)}</button>`;
}
MODAIS_EXTRA.lvcentral = () => sheet('Censo da Radiologia 2027', `<div class="segtabs lvtb" role="group" aria-label="Partes do censo">${LVT.map(([k, t]) => `<button type="button" class="${LV.tab === k ? 'on' : ''}" aria-pressed="${LV.tab === k}" data-action="lv-abrir" data-v="${k}">${t}</button>`).join('')}</div>${lvEx}
  ${LV.tab === 'mapa' ? lvMapa() : LV.tab === 'vot' ? lvVots() : LV.tab === 'cons' ? lvCons() : `<button type="button" class="btn lvnv" data-action="lv-nova">${ic('plus', 18)} Fazer uma proposta</button><div class="lvop"><b>Em alta</b><span class="muted small">Com 100 apoios, vai para análise do UniRad.</span></div>${LVP.map(lvPropCard).join('')}`}`);
MODAIS_EXTRA.lvreg = () => { const r = LV.reg, n = lvNr(r), pouco = n < LV.min, Q = LVQ.a, p = r === 19 ? Q.meu : [8, 29, 57, 6];
  return sheet(`${lvReg(r)} · ${lvUf(r)}`, `${lvEx}<div class="seltq lvsq"><label class="muted small">Votação</label><button type="button" class="lvselb">${Q.q}${ic('chevd', 18)}</button></div>
  ${pouco ? `<div class="lvpou" role="status">${ic('lock', 26)}<b>Ainda são poucos votos aqui</b><p>Para ninguém ser identificado, o resultado da região só aparece com ${LV.min} votos ou mais.</p>${lvBarra(n, LV.min)}<small><b>${n}</b> de ${LV.min} votos</small></div><button type="button" class="btn" data-action="lv-share" data-v="chama">${ic('out', 18)} Chamar colegas de ${lvUf(r)}</button><p class="muted small">Estes votos já contam no total de participantes do Brasil.</p>`
    : `<div class="lvbig"><b>${n}</b><span>colegas votaram nesta região</span></div><div class="poll">${lvBarras(Q.o, p, r === 19 ? LV.v : -1)}</div><button type="button" class="btn" data-action="lv-oficio">Leve ao seu CRTR</button><button type="button" class="btn out lvsp" data-action="lv-share" data-v="reg">${ic('out', 18)} Compartilhar resultado</button><p class="muted small">Levantamento voluntário entre usuários do UniRad, não é pesquisa científica.</p>`}`); };
MODAIS_EXTRA.lvprop = () => { const p = LVP[0], n = lvAp(p), on = LV.apoio; return sheet('Proposta', `${lvEx}<div class="muted small">${esc(p.a)} · há 2 dias <span class="lvmob">Mobilização AM</span></div><h4 class="lvpt">${p.t}</h4><div class="lvbig"><b>${n}</b><span>de 100 apoios</span></div>${lvBarra(n, 100)}
  <div class="row gap8 lvbt"><button type="button" class="btn${on ? ' out' : ''}" aria-pressed="${on}" data-action="lv-apoio" data-v="1">${on ? ic('check', 18) + ' Você apoia' : 'Apoiar'}</button><button type="button" class="btn out" data-action="lv-share" data-v="prop">${ic('out', 18)} Pedir apoio</button></div>
  <h4 class="lvh4">De onde vêm os apoios</h4>${p.regs.map(([r, x]) => `<div class="lvor"><span>${lvReg(r)} <small class="muted">${lvUf(r)}</small></span>${lvBarra(x, 41)}<b>${x}</b></div>`).join('')}<div class="lvor"><span>Outras regiões <small class="muted">menos de 10 cada</small></span>${lvBarra(p.out, 41)}<b>${p.out}</b></div>
  <p class="muted small">Ninguém vê quem apoiou. Com 100 apoios, o UniRad confere as regras e abre a votação.</p><button type="button" class="linkbtn lvden">${ic('flag', 15)} Denunciar proposta</button>`); };
MODAIS_EXTRA.lvnova = () => sheet('Fazer uma proposta', `<label class="lvlb">Qual pergunta você quer fazer à categoria?<textarea rows="3" maxlength="140">Na sua região, a escala chega com quanto tempo de antecedência?</textarea></label><div class="lvlb">Respostas</div>${['Mais de 15 dias', 'De 7 a 15 dias', 'Menos de 7 dias', 'Em cima da hora'].map((x) => `<input class="lvin" value="${x}" maxlength="40" aria-label="Resposta">`).join('')}
  <div class="lvlb">Quem aparece</div><div class="segtabs"><button type="button" class="on">Com meu nome</button><button type="button">Anônimo</button></div>
  <ul class="lvrg"><li>${ic('check', 16)} Pergunta sobre o trabalho da categoria</li><li>${ic('x', 16)} Sem nome de hospital, empresa ou pessoa</li><li>${ic('x', 16)} Sem dizer que algo é ou não é lei</li></ul>
  <button type="button" class="btn">Enviar proposta</button><p class="muted small">Uma proposta por semana. Técnicos e tecnólogos com selo azul propõem; estudantes apoiam.</p>`);
const LVO = () => `Ao CRTR da 19ª Região\n\nAssunto: pedido de consulta oficial à categoria\n\nPrezados,\n\nSou profissional das técnicas radiológicas desta Região. Encaminho o resultado de um levantamento voluntário feito entre usuários do aplicativo UniRad (${lvUf(19)}).\n\nPergunta: ${LVQ.a.q}\nParticipantes na Região: ${lvNr(19)}\n${LVQ.a.o.map((t, i) => `${t}: ${LVQ.a.meu[i]}%`).join('\n')}\n\nPeço que este Conselho:\n1. registre este pedido e informe o número de protocolo;\n2. avalie abrir uma consulta oficial à categoria sobre o tema;\n3. responda por escrito o que pode fazer dentro da sua competência.\n\nEste levantamento é voluntário, entre usuários do UniRad, e não é pesquisa científica.\n\nAtenciosamente,\n[seu nome completo]\n[seu número de registro]`;
MODAIS_EXTRA.lvoficio = () => sheet('Leve ao seu CRTR', `${lvEx}<ol class="lvps"><li class="on"><i>1</i>Confira</li><li><i>2</i>Copie</li><li><i>3</i>Envie</li></ol><div class="lvof">${esc(LVO()).replace(/\n/g, '<br>')}</div>
  <button type="button" class="btn">${ic('copy', 18)} Copiar o ofício</button><div class="row gap8 lvbt"><button type="button" class="btn out">${ic('link', 18)} Canal do CRTR</button><button type="button" class="btn out">${ic('check', 18)} Já enviei</button></div><p class="muted small">Complete seu nome e registro depois de colar. O UniRad não guarda esses dados.</p>`);
/* ----- quem abre a votação ----- */
MODAIS_EXTRA.lvcriar = () => sheet('Abrir votação', `<div class="lvquem">${logo(34, 'x')}<span><b>UniRad</b><small class="muted">Você está abrindo como a conta oficial</small></span></div>
  <div class="lvlb">Tipo de pergunta</div><div class="segtabs"><button type="button">Opinião</button><button type="button" class="on">Valor em faixas</button></div>
  <label class="lvlb">Pergunta<textarea rows="2" maxlength="140">${LVQ.b.q}</textarea></label><div class="lvlb">Faixas</div>${LVQ.b.o.map((x) => `<input class="lvin" value="${x}" aria-label="Faixa">`).join('')}
  <div class="lvopc"><span><b>Só quem tem CRTR vota</b><small>Ligado sozinho: pergunta de salário ou escala</small></span><input type="checkbox" class="sw" checked aria-label="Ligado"></div><div class="lvopc"><span><b>Faz parte do Censo 2027</b><small>Conta para a meta de ${lvN(LV.meta)}</small></span><input type="checkbox" class="sw" checked aria-label="Ligado"></div><div class="lvopc"><span><b>Avisar no sino</b><small>No máximo um aviso de votação por semana</small></span><input type="checkbox" class="sw" checked aria-label="Ligado"></div>
  <div class="lvlb">Fica aberta por</div><div class="segtabs"><button type="button">7 dias</button><button type="button">15 dias</button><button type="button" class="on">30 dias</button></div><button type="button" class="btn">Publicar votação</button>`);
function lvPainel() {
  return `${lvEx}<div class="acard"><div class="row between"><b>Chegaram a 100 apoios</b><span class="lvct">1</span></div><p class="lvpq">Na sua região, a escala chega com quanto tempo de antecedência?</p><div class="muted small">100 apoios · mais fortes em AM e RR</div><ul class="lvrg"><li>${ic('check', 16)} Sem nome de hospital, empresa ou pessoa</li><li>${ic('check', 16)} Não afirma piso nem o que é lei</li></ul><div class="row gap8"><button type="button" class="btn out">Recusar</button><button type="button" class="btn">Aprovar e abrir</button></div></div>
    <div class="list lvli">${[['plus', 'Abrir votação', 'Opinião ou valor em faixas', 'lv-criar'], ['chart', 'Gerar dossiê', 'Por votação ou pelo censo inteiro', 'lv-doss'], ['calend', 'Marcar mutirão', 'Próximo: nenhum marcado', ''], ['book', 'Respostas dos conselhos', '4 registros', '']].map(([i, t, s, a]) => `<button type="button" class="lrow lvlr"${a ? ` data-action="${a}"` : ''}>${ic(i, 20)}<span><b>${t}</b><br><small class="muted">${s}</small></span>${ic('chev', 18)}</button>`).join('')}</div>
    <div class="acard"><b>Quem pode abrir votação</b><div class="lvau">${logo(34, 'y')}<span>UniRad</span><small class="muted">sempre</small></div><div class="lvau">${avatar('Nadir Cupuaçu', '', 'sm')}<span>Nadir Cupuaçu</span><button type="button" class="linkbtn">Retirar</button></div><button type="button" class="btn out small">${ic('plus', 16)} Autorizar outra conta</button><p class="muted small">A votação dela só vai ao ar depois do seu toque.</p></div>
    <div class="acard"><b>Ajustes</b><div class="lvaj"><span>Meta de apoios</span><b>100</b></div><div class="lvaj"><span>Mínimo de votos por região</span><b>10</b></div><div class="lvaj"><span>Meta do censo</span><b>${lvN(LV.meta)}</b></div></div>`;
}
const LVCM = ['O trabalho aumentou e a equipe continua do mesmo tamanho.', 'Aqui melhorou um pouco depois da troca de escala.'];
MODAIS_EXTRA.lvdoss = () => sheet('Gerar dossiê', `${lvEx}<div class="lvlb">Votações</div><label class="lvck"><input type="checkbox" checked><span>${LVQ.a.q}<small class="muted">1.284 votos</small></span></label><label class="lvck"><input type="checkbox"><span>${LVQ.b.q}<small class="muted">902 votos</small></span></label>
  <div class="lvlb">Comentários em destaque <small class="muted">sem nome</small></div>${LVCM.map((x) => `<label class="lvck"><input type="checkbox" checked><span>“${x}”</span></label>`).join('')}<label class="lvlb">Pedido ao órgão<textarea rows="3">Abrir uma consulta oficial à categoria sobre remuneração e responsabilidade técnica.</textarea></label>
  <button type="button" class="btn">${ic('download', 18)} Gerar PDF</button><button type="button" class="btn out lvsp">${ic('foto', 18)} Gerar em imagens</button><div class="lvlb">Acompanhar</div><div class="row gap8"><button type="button" class="btn out small">Enviado em…</button><button type="button" class="btn out small">Resposta em…</button></div>`);
/* ----- cartões 9:16 no estilo do Mural de atrasos ----- */
async function lvCartao(k) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), F = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const dk = document.documentElement.dataset.theme === 'dark', C = dk ? ['#0b1f3a', '#05080f', '#161e2f', '#e6ebf5', '#93a1bb', '#27324a', '#7aadff'] : ['#0b1f3a', '#1f6feb', '#ffffff', '#14213a', '#5f6b80', '#e3e8f0', '#1f6feb'];
  await document.fonts.load('800 80px UniBrand'); const em = await loadImgSoft('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false })));
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C[0]); g.addColorStop(1, C[1]); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, 250, 84, 0, 7); x.fill(); x.drawImage(em, W / 2 - 80, 170, 160, 160); x.textAlign = 'center'; x.font = '800 76px UniBrand, Georgia, serif'; x.fillText('UniRad', W / 2, 416);
  const V = k === 'votei', P = k === 'prop'; x.font = `800 ${V ? 132 : 80}px ${F}`; let y = V ? 620 : 560; for (const l of wrapLines(x, V ? 'Eu votei!' : P ? 'Ajude esta proposta a virar votação!' : 'O que a nossa região respondeu', W - 150)) { x.fillText(l, W / 2, y); y += 92; }
  const CX = 72, CW = W - 144, CY = V ? 720 : y + 10, ch = V ? 800 : 740; x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 14; rrect(x, CX, CY, CW, ch, 44); x.fillStyle = C[2]; x.fill(); x.restore();
  const bar = (v, yy) => { rrect(x, CX + 64, yy, CW - 128, 26, 13); x.fillStyle = C[5]; x.fill(); rrect(x, CX + 64, yy, (CW - 128) * v, 26, 13); x.fillStyle = C[6]; x.fill(); };
  const tx = (s, px, cor, yy, w = 600, al = 'center') => { x.font = `${w} ${px}px ${F}`; x.fillStyle = cor; x.textAlign = al; x.fillText(s, al === 'center' ? W / 2 : CX + 64, yy); };
  if (V) { tx('CENSO DA RADIOLOGIA 2027', 38, C[4], CY + 100); tx('Já somos', 56, C[3], CY + 230); tx(lvN(LV.gente), 210, C[6], CY + 430, 800); tx('colegas no Brasil', 52, C[3], CY + 520); bar(LV.gente / LV.meta, CY + 600); tx(`Meta: ${lvN(LV.meta)}`, 40, C[4], CY + 700, 500); }
  else if (P) { const p = LVP[0]; x.font = `700 58px ${F}`; x.fillStyle = C[3]; x.textAlign = 'left'; let q = CY + 130; for (const l of wrapLines(x, p.t, CW - 128)) { x.fillText(l, CX + 64, q); q += 74; } tx(`${lvAp(p)}/100`, 170, C[6], CY + 530, 800); bar(lvAp(p) / 100, CY + 590); tx('apoios', 44, C[4], CY + 680, 500); }
  else { x.font = `700 48px ${F}`; x.fillStyle = C[3]; x.textAlign = 'left'; let q = CY + 104; for (const l of wrapLines(x, LVQ.a.q, CW - 128)) { x.fillText(l, CX + 64, q); q += 62; } LVQ.a.o.forEach((t, i) => { const yy = CY + 290 + i * 108; tx(t, 40, C[3], yy, 600, 'left'); x.textAlign = 'right'; x.fillText(LVQ.a.meu[i] + '%', CX + CW - 64, yy); bar(LVQ.a.meu[i] / 100, yy + 20); }); }
  tx(V ? 'E você? O voto é secreto e leva segundos.' : P ? 'Um toque já ajuda. Ninguém vê quem apoiou.' : `${lvReg(19)} (${lvUf(19)}) · ${lvNr(19)} votos`, 38, 'rgba(255,255,255,.88)', 1640, 500); tx('unirad.app.br', 60, '#fff', 1722, 800); x.fillStyle = '#f5b301'; x.fillRect(W / 2 - 60, 1752, 120, 8); tx(k === 'reg' ? 'Levantamento voluntário, não é pesquisa científica · números de exemplo' : 'números de exemplo', 26, 'rgba(255,255,255,.7)', 1830, 400);
  return c.toDataURL('image/jpeg', 0.92);
}
async function lvShare(k) { ui.shareOut = { id: 'lev', src: null, wa: ' ', st: true, url: SITE, outro: 'do UniRad' }; openOver('shareout'); ui.shareOut.src = await lvCartao(k); render(); }
/* mutirão no Início e avisos no sino */
const lvMut = () => { ATV_IC.lev = ATV_IC.lev || ICONS.send; const a = [...document.querySelectorAll('main article.post')][1]; if (a && !document.querySelector('.atv[data-k=lev]')) a.insertAdjacentHTML('beforebegin', atvHtml('lev', 'Dia de cobrar o conselho', 'O ofício da sua região já está pronto', 'Abrir', 'lv-oficio')); };
const LVSN = [['O <b>CRTR Região A</b> (exemplo) respondeu em 24/05. Toque para ver.', '2 h'], ['Hoje é o <b>Dia de cobrar o conselho</b>. O ofício da sua região já está pronto.', '5 h'], ['Nova votação aberta: <b>Quanto estão oferecendo de salário na sua região?</b>', '2 d'], ['Sua proposta chegou a <b>100 apoios</b> e foi para análise.', '3 d']];
const lvSino = () => { const l = document.querySelector('.nrow.ni'); if (!l) return false; l.insertAdjacentHTML('beforebegin', LVSN.map(([t, q], i) => `<div class="nrow ni${i < 2 ? ' new' : ''}"><span class="nav2 nlogo">${logo(40, 's' + i)}</span><div class="nmid"><button class="nbody"><span class="ntxt2">${t} <span class="ntime">${q}</span></span></button></div><span class="ntime ntr">${q}</span></div>`).join('')); return true; };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action^="lv-"]'); if (!b) return; e.stopPropagation(); e.preventDefault(); const a = b.dataset.action, v = b.dataset.v;
  if (a === 'lv-voto') { if (b.dataset.k === 'a') { LV.v = +b.dataset.i; LV.gente++; LV.desf = true; } else LV.vb = +b.dataset.i; }
  else if (a === 'lv-desfaz') { LV.v = null; LV.desf = false; LV.gente--; } else if (a === 'lv-ver') LV.ver = v; else if (a === 'lv-apoio') LV.apoio = !LV.apoio;
  else if (a === 'lv-abrir') { LV.tab = v; if (ui.modal !== 'lvcentral') return openOver('lvcentral'); } else if (a === 'lv-reg') { LV.reg = +v; return openOver('lvreg'); }
  else if (a === 'lv-prop') return openOver('lvprop'); else if (a === 'lv-nova') return openOver('lvnova'); else if (a === 'lv-oficio') return openOver('lvoficio'); else if (a === 'lv-criar') return openOver('lvcriar'); else if (a === 'lv-doss') return openOver('lvdoss'); else if (a === 'lv-share') return void lvShare(v);
  render();
}, true);
window.__lv = { lvMut, lvSino, LV, ui, render, lvCartao, logo, openOver };
