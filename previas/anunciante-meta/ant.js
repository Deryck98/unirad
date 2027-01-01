/* PRÉVIA: entra no fim do app.js só durante as capturas. Números, contas e anúncios inventados. Nada vai para o servidor. */
const AM_TIPO = { tec: ['técnicos', 'Técnicos', 'técnico'], tcl: ['tecnólogos', 'Tecnólogos', 'tecnólogo'], est: ['estudantes', 'Estudantes', 'estudante'] };
const AM_OBJ = {
  link: ['link', 'Mais cliques no link', 'O botão abre o seu site', (n) => (n === 1 ? 'clique no link' : 'cliques no link')],
  zap: ['msg', 'Mais conversas no WhatsApp', 'O botão abre a conversa com você', (n) => (n === 1 ? 'conversa aberta no WhatsApp' : 'conversas abertas no WhatsApp')],
  perfil: ['user', 'Mais visitas ao perfil', 'O botão abre o seu perfil no UniRad', (n) => (n === 1 ? 'visita ao perfil' : 'visitas ao perfil')],
  curso: ['book', 'Mais visitas ao curso', '', () => 'visitas ao curso'], loja: ['sacola', 'Mais visitas ao produto', '', () => 'visitas ao produto']
};
const amE = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const amPub = (t) => (t && t.length && t.length < 3 ? amE(t.map((k, i) => AM_TIPO[k][i ? 0 : 1])) : 'Todos os tipos de conta');
const am1 = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/* ---- 1. por que estou vendo ---- */
const AM_ITENS = (meu) => [['pt-porque', 'alert', 'Por que estou vendo este anúncio?'], ['pt-oculta', 'eyeoff', 'Ocultar este anúncio'], meu ? ['pt-painel', 'chart', 'Ir ao painel do anunciante'] : ['pt-den', 'flag', 'Denunciar', ' danger']];
const amMenu = (meu) => `<div class="overlay" data-action="close-modal"><div class="sheet msheet" role="dialog" aria-label="Opções" data-stop="1" id="msheet"><div class="grab" id="grab"><i></i></div>${AM_ITENS(meu).map(([a, i, t, c = '']) => `<button class="mi${c}" data-action="${a}">${ic(i, 22)}<span>${t}</span></button>`).join('')}<button class="mi cancel" data-action="close-modal"><span>Cancelar</span></button></div></div>`;
const amMenu0 = menuSheet;
menuSheet = function () { const m = ui.menu, d = m.kind === 'post' && (findPost((x) => x.id === m.id) || {}).ad; return d ? amMenu(d.meu) : amMenu0(); };
modalStDen = function () { return amMenu(false); };
const amLi = (i, t, s) => `<li>${ic(i, 22)}<span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></li>`;
MODAIS_EXTRA.ptporque = () => {
  const p = ui.ptW, d = p.ad, r = svReg(ui.user.region), eu = ui.amEu || 'tec';
  return sheet('Por que este anúncio?', `<p class="ptin">${p.official ? 'O <b>UniRad</b>' : `<b>${esc(p.author)}</b>`} está divulgando este anúncio no UniRad. Você viu porque:</p>
    <ul class="ampq">${d.br ? amLi('pin', 'É para todo o Brasil', 'Todas as regiões do CRTR podem ver') : amLi('pin', `Você é da ${r}`, 'E este anúncio é para toda a região')}
    ${d.pub ? amLi('user', `É para ${amE(d.pub.map((k) => AM_TIPO[k][0]))}`, `No seu cadastro, você é ${AM_TIPO[eu][2]}`) : ''}
    ${d.tipo === 'loja' ? amLi('sacola', 'Você ainda não tem este produto', 'Quem já comprou não vê') : ''}
    ${amLi('clock', d.volta ? 'Você tocou, curtiu ou comentou nele hoje' : 'Você ainda não tinha visto hoje', d.volta ? 'Por isso ele pode voltar, até 3 vezes no dia' : 'Quem só passa vê uma vez por dia')}</ul>
    <p class="amlgpd">${ic('lock', 18)}<span>Usamos só a região e o tipo de conta do seu cadastro. Quem anuncia vê só totais, nunca quem viu. Nada é vendido, e o que você faz como anônimo fica de fora.</span></p>
    <div class="ambt2"><button type="button" class="btn out" data-action="pt-oculta">${ic('eyeoff', 18)} Ocultar este anúncio</button><button type="button" class="btn out danger" data-action="pt-den">${ic('flag', 18)} Denunciar</button></div>`);
};

/* ---- 4. painel ---- */
Object.assign(PT_EST, { fim: ['check', 'Encerrado', ' pz'], prog: ['clock', 'Programado', ' pz'] });
ptBloco = function (x) {
  const [i, t, c] = PT_EST[x.estado], fim = x.estado === 'fim', prog = x.estado === 'prog', O = AM_OBJ[x.obj], fr = x.alc ? am1(x.vistas / x.alc) : '0';
  return `<section class="ptbl" data-id="${esc(x.id)}"><div class="ptad">${ptMini(x, x.tipo)}<span><b>${esc(x.titulo)}</b><small>${{ post: 'Publicação', curso: 'Curso', loja: 'Produto da Loja' }[x.tipo]} · ${ptOnde(x)}</small><em class="ptest${c}">${ic(i, 14)} ${t}${x.quando ? ` ${x.quando}` : ''}</em></span></div>
    <p class="amfi"><span>${ic('pin', 16)} ${x.br ? 'Brasil todo' : 'Minha região'}</span><span>${ic('users', 16)} ${amPub(x.pub)}</span><span>${ic('calend', 16)} ${x.per || 'Sem prazo'}</span></p>
    ${prog ? '<p class="ptnota"><span>Já foi conferido. Entra no ar sozinho no dia marcado.</span></p>' : `<h4 class="pth">${fim ? 'Resultado final' : 'Últimos 7 dias'}</h4>
    <div class="amres">${ic(O[0], 24)}<span><b>${nMil(x.toques)}</b> ${O[3](x.toques)}<small>Toques no botão "${esc(x.botao)}"</small></span></div>
    <div class="ptk amk"><div><b>${nMil(x.alc)}</b><small><strong>Alcance</strong>pessoas diferentes</small></div><div><b>${nMil(x.vistas)}</b><small><strong>Aparições</strong>vezes que apareceu</small></div><div><b>${fr}</b><small><strong>Frequência média</strong>aparições por pessoa</small></div><div><b>${ptCem(x)}</b><small><strong>Toques</strong>a cada 100 aparições</small></div></div>
    <p class="ptsep">${x.inicio ? `<span>${ptN('Início:', x.ni)}</span>` : ''}${x.status ? `<span>${ptN('Status:', x.ns)}</span>` : ''}</p>`}
    <div class="ptbts">${fim ? '<button type="button" class="btn">Colocar no ar de novo</button>' : `<button type="button" class="btn out">Editar</button>${prog ? '' : '<button type="button" class="btn out">Pausar</button>'}`}<button type="button" class="btn out danger">Excluir</button></div></section>`;
};
const amPainel0 = modalPtPainel;
modalPtPainel = function () { return amPainel0().replace('<p class="ptin">', '<p class="ptin">').replace('</button>\n    <section', '</button><p class="ammeu">O que você vê ou toca nos seus anúncios não entra nestes números.</p>\n    <section'); };

/* ---- 2, 3 e 5. criar anúncio ---- */
const amChip = (on, k, v, t, role = 'radio') => `<button type="button" role="${role}" aria-checked="${on}" class="${on ? 'on' : ''}" data-action="am-c" data-k="${k}" data-v="${v}">${t}</button>`;
modalPtCriar = function () {
  const c = ui.ptC, n = { 'meu:': 70, 'meu:tec': 50, 'meu:tec,tcl': 70, 'br:': 830, 'br:tec': 650, 'br:tcl': 160, 'br:tec,tcl': 810 }[`${c.o}:${c.pub.join()}`] || 0, L = ui.ptO.posts;
  const dest = c.obj === 'zap' ? `<label class="ptcp">WhatsApp com DDD<input class="svin" type="tel" value="${esc(c.zap)}" placeholder="(00) 90000-0000"></label>${ptConversa()}` : c.obj === 'link' ? `<div class="ptcp">Texto do botão</div><div class="ptchs amch" role="radiogroup">${VENDA_TEXTOS.slice(0, 2).map((t, i) => amChip(c.t === i, 't', i, t)).join('')}</div><label class="ptcp">Link que o botão abre<input class="svin" type="url" value="${esc(c.link)}" placeholder="https://"></label>` : '<p class="ptnota"><span>O botão será "Ver perfil".</span></p>';
  return sheet('Criar anúncio', `<h4 class="pth um">1. O que anunciar</h4>${ptAbas('q', 'post', [['post', 'Publicação'], ['curso', 'Curso'], ['video', 'Vídeo']])}<div role="radiogroup">${L.map((y, i) => `<button type="button" class="svop ptop${i ? '' : ' on'}" role="radio" aria-checked="${!i}">${ptMini(y, 'post')}<span><b>${esc(y.titulo)}</b><small>${y.q}</small></span><em aria-hidden="true"></em></button>`).join('')}</div>
    <h4 class="pth" id="amObj">2. Objetivo</h4><div role="radiogroup" aria-label="Objetivo">${['link', 'zap', 'perfil'].map((k) => svOp(c.obj === k, 'am-c', k, AM_OBJ[k][0], AM_OBJ[k][1], AM_OBJ[k][2])).join('').replaceAll('data-action="am-c"', 'data-action="am-c" data-k="obj"')}</div>${dest}
    <h4 class="pth" id="amOnd">3. Onde aparece</h4><div role="group">${ptMarca(c.li, 'li', 'home', 'Início', 'No meio das publicações')}${ptMarca(c.ls, 'ls', 'foto', 'Status', 'Na fileira do alto, com o mesmo botão')}</div>
    <h4 class="pth" id="amPub">4. Quem vê</h4><div role="radiogroup" aria-label="Região">${svOp(c.o === 'meu', 'pt-o', 'meu', 'pin', 'Minha região', esc(svReg(ui.user.region)))}${svOp(c.o === 'br', 'pt-o', 'br', 'home', 'Brasil todo', 'Todas as regiões')}</div>
    <div class="ptcp">Tipo de conta</div><div class="ptchs amch" role="group" aria-label="Tipo de conta">${amChip(!c.pub.length, 'pub', '', 'Todos', 'checkbox')}${Object.keys(AM_TIPO).map((k) => amChip(c.pub.includes(k), 'pub', k, AM_TIPO[k][1], 'checkbox')).join('')}</div>
    <p class="ampes${n ? '' : ' nao'}" role="status">${ic('users', 18)}<span>${n ? `Cerca de <b>${nMil(n)} pessoas</b> podem ver` : '<b>Público pequeno demais.</b> Precisa de pelo menos 10 pessoas. Marque mais um tipo de conta ou Brasil todo.'}</span></p>
    <h4 class="pth" id="amPer">5. Período</h4><div class="segtabs">${[['', 'Sem prazo'], ['1', 'Escolher datas']].map(([v, t]) => `<button type="button" class="${c.per === v ? 'on' : ''}" aria-pressed="${c.per === v}" data-action="am-c" data-k="per" data-v="${v}">${t}</button>`).join('')}</div>${c.per ? `<div class="amdt"><label>Começa<input class="svin" type="date" value="${c.de}"></label><label>Termina<input class="svin" type="date" value="${c.ate}"></label></div><p class="ptnota"><span>Sai do ar sozinho no fim do último dia, pelo horário de Brasília.</span></p>` : '<p class="ptnota"><span>Fica no ar até você pausar, enquanto o plano estiver ativo.</span></p>'}
    <h4 class="pth">6. Plano</h4><div class="ptpag"><p class="ptpl"><span><b>Plano Destaque</b><small>1º mês grátis. O anúncio vale enquanto o plano estiver ativo</small></span></p></div>
    <p class="sxerr"></p><button type="button" class="btn big"${n ? '' : ' disabled'}>Enviar para conferência</button><p class="ptfim">O UniRad confere antes de entrar no ar. Vai sempre com a etiqueta "${PAT}".</p>`);
};
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-action="am-c"]'); if (!b) return; e.stopPropagation(); const c = ui.ptC, k = b.dataset.k, v = b.dataset.v;
  if (k === 'pub') c.pub = !v ? [] : c.pub.includes(v) ? c.pub.filter((x) => x !== v) : Object.keys(AM_TIPO).filter((x) => x === v || c.pub.includes(x)); else c[k] = k === 't' ? Number(v) : v;
  if (c.pub.length === 3) c.pub = []; const s = document.getElementById('gsheet'), y = s.scrollTop; render(); document.getElementById('gsheet').scrollTop = y;
}, true);
window.__am = { ui, render, openModal, closeModal };
