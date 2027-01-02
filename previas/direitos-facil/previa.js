/* Prévia "Direitos fácil" (não faz parte do app). Ícones: desenho próprio. ?t=mapa|cartoes|andamento &tema=claro|escuro &abre=id */
const DATA = '1/jan/2027', P = new URLSearchParams(location.search);
const I = {
  sim: '<path d="M4 12.5l5 5L20 6.5"/>', espera: '<path d="M6 3h12M6 21h12M7 3c0 5 10 6 10 9s-10 4-10 9M17 3c0 5-10 6-10 9s10 4 10 9"/>', quem: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', depende: '<path d="M12 4v16M6 20h12M4 8h16M4 8l-2 6h5zM20 8l-3 6h5z"/>',
  cracha: '<rect x="5" y="6" width="14" height="15" rx="2"/><path d="M10 6V3h4v3M9 17c0-3 6-3 6 0"/><circle cx="12" cy="12" r="1.8"/>', congresso: '<path d="M3 20h18M10 20V5M14 20V5M2 20a3.200 3.200 0 016.400 0M15.600 13.500a3.200 3.200 0 006.400 0z"/>', estado: '<path d="M12 21s7-6.5 7-11.5A7 7 0 005 9.500C5 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  uniao: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c0-7 12-7 12 0M14 14c4-1 8 1 8 6"/>', lupa: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>', martelo: '<path d="M13 4l6 6M10 7l6 6M12 5l-3 3M18 11l-3 3M12 10L4 18l2 2 8-8M13 21h8"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', mais: '<path d="M12 3l9 16H3z"/><path d="M12 9v4M12 16v.01"/>', aposenta: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 15l3 2 5-4"/>', dose: '<rect x="7" y="7" width="10" height="14" rx="2"/><path d="M10 7V3h4v4M10 12h4M10 16h4"/>', moeda: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.500"/><path d="M6.500 12v.01M17.500 12v.01"/>',
  seta: '<path d="M9 5l7 7-7 7"/>', volta: '<path d="M15 5l-7 7 7 7"/>', link: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', lamp: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.500c1 1 1 2 1 2.500h6c0-.5 0-1.500 1-2.500A6 6 0 0012 3z"/>', aqui: '<circle cx="12" cy="12" r="4"/>', vazio: ''
};
const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const ST = { lei: ['sim', 'Está em lei'], and: ['espera', 'Ainda não é lei'], rec: ['quem', 'A quem recorrer'], dep: ['depende', 'Depende do caso'] };
const tag = (k, t) => `<span class="tag ${k}">${ic(ST[k][0])}${t || ST[k][1]}</span>`;
const li = (k, t, n) => `<div class="l ${k}">${ic(ST[k][0])}<div><b>${n || ST[k][1]}</b>${t}</div></div>`;
const ORG = [
  ['cracha', 'CONTER e CRTR', 'Registro, ética e fiscalização da profissão.', 'Não definem salário nem jornada.'],
  ['congresso', 'Congresso', 'Faz as leis que valem no Brasil todo.'],
  ['estado', 'Assembleia do estado', 'Aprova o piso regional, quando o estado cria um.'],
  ['uniao', 'Sindicato', 'Negocia salário, reajuste e regras da sua região.'],
  ['lupa', 'Anvisa e vigilância', 'Regras do serviço e proteção contra a radiação.'],
  ['martelo', 'Justiça do Trabalho', 'Quando o seu direito não é cumprido.']
];
const mapa = () => `<h1>Quem decide o quê</h1><p class="sub">Ache o seu problema e veja quem cuida dele.</p>
  <div class="mapa"><svg aria-hidden="true"></svg><div class="meio">Meu trabalho<br>na radiologia</div>${ORG.map((o, i) => `<section class="org" style="--c:var(--o${i + 1})"><span class="ico">${ic(o[0])}</span><b>${o[1]}</b><p>${o[2]}</p>${o[3] ? `<p class="nao">${o[3]}</p>` : ''}</section>`).join('')}</div>
  <div class="faixa" ><span class="tag neu">${ic('lamp')}Macete</span><div><b>Registro é no CRTR. Salário é com o sindicato.</b><p>Não pagaram? Justiça do Trabalho.</p></div></div>
  <a class="btn" href="#">Abrir o site do meu CRTR ${ic('link')}</a>`;
const C = [
  { id: 'jornada', i: 'relogio', t: 'Jornada', s: '24 horas por semana para quem trabalha com radiação.', k: ['lei', 'dep'], m: '24 horas = um dia inteiro por semana.',
    l: [['lei', 'A lei da profissão fixa 24 horas semanais.'], ['dep', 'Completar a semana com serviço administrativo é discutido na Justiça.'], ['rec', 'Sindicato ou Justiça do Trabalho.']], f: 'Lei 7.394/1985, art. 14' },
  { id: 'insalubridade', i: 'mais', t: 'Adicional de insalubridade', s: 'A lei fala em 40% a mais.', k: ['lei', 'dep'],
    l: [['lei', 'A lei prevê 40% por risco de vida e insalubridade.'], ['dep', 'Na Justiça, costumam pesar a exposição real, a perícia e a base do cálculo.'], ['rec', 'Sindicato ou Justiça do Trabalho.']], f: 'Lei 7.394/1985, art. 16; CLT, art. 195' },
  { id: 'aposentadoria', i: 'aposenta', t: 'Aposentadoria especial', s: '25 anos de trabalho com exposição à radiação.', k: ['lei', 'dep'], m: 'PPP: a sua prova. LTCAT: o laudo da empresa.',
    l: [['lei', 'São 25 anos de exposição, provados no INSS com o PPP. Ele é feito com base no laudo da empresa, o LTCAT.'], ['dep', 'Em junho de 2026, o STF derrubou a idade mínima. Confirme no INSS como está sendo aplicado. O efeito do EPI também depende do caso.'], ['rec', 'INSS, telefone 135, ou advogado previdenciário.']], f: 'Decreto 3.048/1999; Ministério da Previdência (ADI 6309)' },
  { id: 'protecao', i: 'dose', t: 'Proteção no trabalho', s: 'Dosímetro, treinamento e supervisor são obrigatórios.', k: ['lei'], tx: 'Regra obrigatória', m: 'Dosímetro troca todo mês. Treinamento, todo ano.',
    l: [['lei', 'Quem se expõe usa dosímetro individual, só seu, trocado todo mês.'], ['lei', 'A equipe é treinada no início e pelo menos uma vez por ano.'], ['lei', 'O serviço tem um supervisor de proteção radiológica, que pode parar uma atividade insegura.'], ['rec', 'Vigilância sanitária da sua cidade ou do estado.']], f: 'Anvisa, RDC 611/2022, arts. 14, 15, 65 e 66' },
  { id: 'piso', i: 'moeda', t: 'Piso salarial', s: 'Não existe um valor único para o Brasil.', k: ['dep'], m: 'Primeiro a convenção. Depois, o estado.',
    l: [['dep', 'Vale o piso da convenção coletiva da sua região. Sem ela, pode valer o piso do estado, onde existe. Paraná, Rio Grande do Sul e São Paulo têm.'], ['and', 'Um projeto na Câmara quer criar o piso nacional.'], ['rec', 'Sindicato da sua região.']], f: 'Lei Complementar 103/2000; sites dos governos do PR e do RS e da Assembleia de SP' },
  { id: 'registro', i: 'cracha', t: 'Registro no CRTR', s: 'Sem registro, não pode trabalhar.', k: ['lei'], m: 'Protocolo não é registro.',
    l: [['lei', 'Técnico e tecnólogo precisam do registro na região onde trabalham.'], ['rec', 'CRTR da sua região.']], f: 'Decreto 92.790/1986 (texto já usado no app)' }
];
const cartoes = () => `<h1>Seus direitos em uma frase</h1><p class="sub">Toque no cartão para ver o resto. A cor sempre diz a mesma coisa:</p>
  <div class="leg">${['lei', 'and', 'rec', 'dep'].map((k) => tag(k)).join('')}</div>
  ${C.map((c) => `<details id="${c.id}" ${P.get('abre') === c.id ? 'open' : ''}><summary><span class="q">${ic(c.i)}</span><span class="t"><strong>${c.t}</strong><em>${c.s}</em>${c.k.map((k) => tag(k, c.tx)).join(' ')}</span><span class="seta">${ic('seta')}</span></summary>
    <div class="d">${c.m ? `<div class="mac"><small>Macete</small><b>${c.m}</b></div>` : ''}${c.l.map(([k, t]) => li(k, t, k === 'lei' && c.tx)).join('')}<p class="fonte">Fonte: ${c.f}. Conferido em ${DATA}.</p></div></details>`).join('')}`;
const PL = [
  { n: 'PL 5631/2026', t: 'Novas regras da profissão', x: 'Nasceu no Senado e, na Câmara, se chamava <b>PL 3661/2012</b>. É o mesmo projeto, com o texto mudado e número novo.',
    c: [['ok', 'Senado aprovou', '2012'], ['ok', 'Câmara mudou o texto e aprovou', 'Enviado ao Senado em 20/out/2026'], ['ja', 'Senado analisa as mudanças', 'Comissão de Assuntos Sociais, esperando relator'], ['', 'Presidente sanciona ou veta', '']],
    d: 'Mantém as 24 horas para quem trabalha exposto à radiação. Não trata de piso nem de insalubridade.' },
  { n: 'PL 2456/2025', t: 'Piso nacional do técnico', x: '',
    c: [['ja', 'Câmara: Comissão de Saúde', 'Esperando o parecer do relator'], ['', 'Câmara: Finanças e Constituição', ''], ['', 'Senado', ''], ['', 'Presidente sanciona ou veta', '']],
    d: 'Propõe R$ 4.800 por mês para 24 horas semanais. Hoje ninguém é obrigado a pagar esse valor por causa do projeto.' }
];
const andamento = () => `<h1>Em andamento</h1><p class="sub">Projeto não muda nada até virar lei. Veja onde cada um está.</p>
  ${PL.map((p) => `<article class="pl">${tag('and')}<h2>${p.t}</h2><p><b>${p.n}</b>${p.x ? `. ${p.x}` : ''}</p><ol class="cam">${p.c.map(([k, a, b]) => `<li class="${k}">${ic(k === 'ok' ? 'sim' : k === 'ja' ? 'aqui' : 'vazio')}<b>${a}${k === 'ja' ? ' <span class="nq">(está aqui)</span>' : ''}</b>${b}</li>`).join('')}</ol><div class="cx"><b>O que propõe</b>${p.d}</div><p class="fonte">Conferido em ${DATA}, no site ${p.n.includes('5631') ? 'do Senado e da Câmara' : 'da Câmara'}.</p></article>`).join('')}`;
const T = { mapa: ['Quem decide', mapa], cartoes: ['Direitos', cartoes], andamento: ['Em andamento', andamento] };
function linhas() {
  const m = document.querySelector('.mapa'); if (!m) return; const s = m.querySelector('svg'), R = m.getBoundingClientRect(), c = m.querySelector('.meio').getBoundingClientRect(), x0 = R.width / 2, y0 = c.bottom - R.top;
  s.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
  s.innerHTML = [...m.querySelectorAll('.org')].map((o, i) => { const r = o.getBoundingClientRect(), e = i % 2 === 0, x = (e ? r.right : r.left) - R.left, y = r.top - R.top + 34, k = (e ? -1 : 1) * (2 + 3 * (2 - (i >> 1))), q = e ? x + 1 : x - 1; return `<path style="stroke:var(--o${i + 1})" d="M${x0 + k} ${y0 - 6}V${y - 12}Q${x0 + k} ${y} ${q} ${y}"/>`; }).join('');
}
function abre(t) {
  document.getElementById('app').innerHTML = `<div class="topo"><span class="volta">${ic('volta')}</span><b>Direitos</b></div><nav class="abas" role="tablist">${Object.keys(T).map((k) => `<button role="tab" aria-selected="${k === t}" data-t="${k}">${T[k][0]}</button>`).join('')}</nav><main>${T[t][1]()}</main><footer class="pe">Informação geral, não é orientação jurídica. Conferido em ${DATA}.</footer>`;
  linhas();
}
document.documentElement.dataset.tema = P.get('tema') === 'escuro' ? 'escuro' : 'claro';
document.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) abre(b.dataset.t); if (e.target.closest('a[href="#"]')) e.preventDefault(); });
addEventListener('resize', linhas); abre(T[P.get('t')] ? P.get('t') : 'mapa');
