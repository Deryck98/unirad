/* VOCÊ SABIA? Curiosidades do Início (só no celular). As do app ficam aqui e funcionam sem internet; as do Painel vêm do servidor
   (worker/curiosidades.js), no máximo uma busca por dia, e ficam guardadas no aparelho.
   Cada pessoa vê uma por dia (dia de Manaus) e não repete até ter visto todas. O que já foi visto fica só neste aparelho.
   Os textos foram aprovados pelo dono: não mude sem pedido. */
export const GRUPOS = { historia: 'História', funciona: 'Como funciona', protecao: 'Proteção', anatomia: 'Anatomia e técnica', tomo: 'Tomografia e ressonância', dia: 'Dia a dia', profissao: 'Profissão' };
/* as 12 primeiras: iguais e nesta ordem */
export const CURIOSIDADES = [
  `Em 8 de novembro de 1895, Wilhelm Röntgen descobriu os raios X.`,
  `A primeira radiografia de uma pessoa mostrou a mão da esposa de Röntgen, com a aliança.`,
  `Röntgen recebeu o primeiro Prêmio Nobel de Física, em 1901.`,
  `O "X" de raios X vem de incógnita: Röntgen ainda não sabia o que eram esses raios.`,
  `O Dia Internacional da Radiologia é comemorado em 8 de novembro.`,
  `Na Primeira Guerra Mundial, Marie Curie ajudou a levar aparelhos de raio X para perto dos soldados feridos.`,
  `O raio X é da mesma família da luz, mas com muito mais energia.`,
  `Os ossos aparecem brancos na chapa porque absorvem mais raios X do que os tecidos moles.`,
  `O chumbo está nos aventais porque bloqueia muito bem a radiação.`,
  `A tomografia computadorizada rendeu o Nobel de Medicina de 1979 a Allan Cormack e Godfrey Hounsfield.`,
  `ALARA é o princípio de usar a menor dose de radiação que seja razoavelmente possível.`,
  `O marcador D ou E no exame existe para ninguém confundir o lado do paciente.`,
];
const GRUPO_12 = ['historia', 'historia', 'historia', 'historia', 'historia', 'historia', 'funciona', 'funciona', 'protecao', 'historia', 'protecao', 'anatomia'];
/* as outras, por grupo: [id, texto]. O id não muda nunca (é o que diz se a pessoa já viu) */
const NOVAS = {
  historia: [
    ['n4', 'Röntgen não patenteou a descoberta: quis que todos pudessem usar.'],
    ['n5', 'Poucas semanas depois da descoberta dos raios X, médicos já usavam o método para achar balas e agulhas dentro do corpo.'],
    ['n6', 'Na Primeira Guerra, Marie Curie criou carros com aparelho de raio X para os feridos: os "Petites Curies", cerca de 20 veículos.'],
    ['n7', 'Entre os anos 1930 e 1950, lojas de sapato tinham aparelho de raio X para ver o pé dentro do sapato. Hoje seria impensável.'],
    ['n8', 'Múmias são radiografadas desde o fim do século XIX.'],
    ['n10', 'O primeiro tomógrafo foi usado em 1971, em Londres. Hounsfield ganhou o Nobel em 1979.'],
  ],
  funciona: [
    ['n13', 'No tubo, só cerca de 1% da energia vira raio X. O resto vira calor.'],
    ['n14', 'O ânodo é de tungstênio porque aguenta calor altíssimo.'],
    ['n15', 'O kV controla a penetração dos raios. O mAs controla a quantidade.'],
    ['n16', 'A grade antidifusora melhora o contraste porque barra a radiação espalhada.'],
    ['n17', 'Dobrou a distância da fonte, a dose cai para um quarto.'],
    ['n18', 'Depois do exame, ninguém fica radioativo. Aparelho desligado não emite nada.'],
    ['n19', 'Na medicina nuclear é o contrário: o paciente recebe um radiofármaco e ele mesmo emite a radiação.'],
    ['n20', 'Ressonância e ultrassom não usam radiação ionizante.'],
  ],
  protecao: [
    ['n21', 'Os três aliados da proteção: tempo, distância e blindagem.'],
    ['n23', 'O avental plumbífero comum tem 0,25 ou 0,5 mm de chumbo equivalente.'],
    ['n24', 'Avental se guarda pendurado: dobrado, o chumbo racha.'],
    ['n25', 'O dosímetro mede a dose que o profissional acumula, por isso deve ser usado sempre.'],
    ['n26', 'Em muitos serviços, a luz vermelha acesa na porta quer dizer "exame em andamento".'],
    ['n27', 'Crianças são mais sensíveis à radiação, por isso a dose é ajustada para elas.'],
    ['n28', 'Toda paciente em idade fértil deve ser perguntada sobre uma possível gravidez antes do exame.'],
    ['n29', 'Todos recebem radiação natural todos os dias, do solo, do espaço e até de alimentos, como a banana.'],
    ['n30', 'Uma radiografia de tórax equivale a poucos dias de radiação natural.'],
  ],
  anatomia: [
    ['n31', 'No tórax em PA, os raios entram pelas costas. Assim o coração aparece menos ampliado.'],
    ['n32', 'O tórax se radiografa em inspiração profunda, para os pulmões aparecerem bem abertos.'],
    ['n33', 'O marcador de lado (D ou E) é essencial: chapa sem ele pode ser recusada.'],
    ['n34', 'O escafoide é o osso do punho mais fraturado, e às vezes a fratura só aparece dias depois.'],
    ['n35', 'O fêmur é o maior osso do corpo. O menor é o estribo, no ouvido, com cerca de 3 mm.'],
    ['n36', 'O adulto tem 206 ossos. O bebê nasce com mais de 270.'],
    ['n37', 'Em PA de adulto, o coração maior que a metade da largura do tórax (índice acima de 0,5) pode indicar aumento.'],
    ['n38', 'As placas de crescimento nos ossos da mão ajudam a estimar a idade óssea.'],
    ['n39', 'Na panorâmica odontológica, o aparelho gira em volta da cabeça.'],
    ['n40', 'Na mamografia, a compressão da mama melhora a imagem e reduz a dose.'],
    ['n41', 'Bário e iodo são contrastes: deixam órgãos e vasos visíveis no exame.'],
    ['n42', 'Fluoroscopia é raio X em tempo real, como um filme do corpo em movimento.'],
  ],
  tomo: [
    ['n43', 'Na tomografia, a água vale 0 na escala Hounsfield e o ar vale −1000.'],
    ['n44', 'A tomografia dá mais dose que a radiografia comum, às vezes dezenas de vezes. Por isso só se indica quando precisa.'],
    ['n45', 'O tomógrafo monta a imagem em fatias, com o tubo girando em volta do paciente.'],
    ['n46', 'Um ímã de ressonância de 1,5 tesla é cerca de 30 mil vezes mais forte que o campo magnético da Terra.'],
    ['n47', 'O barulho da ressonância é das bobinas vibrando.'],
    ['n48', 'Na sala de ressonância, objeto de metal vira projétil. Por isso a triagem é rígida.'],
  ],
  dia: [
    ['n49', 'Antes havia câmara escura e produtos químicos. No digital, a imagem aparece em segundos.'],
    ['n50', 'DICOM é o padrão mundial das imagens médicas, e o PACS é o sistema que as guarda.'],
    ['n51', 'No raio X portátil, o técnico leva o aparelho até o leito, na UTI.'],
    ['n52', 'O cateterismo e a hemodinâmica usam fluoroscopia.'],
    ['n53', 'O PET-CT junta medicina nuclear e tomografia em um só exame.'],
    ['n54', 'A radiografia também inspeciona soldas e peças na indústria e já revelou pinturas escondidas sob quadros.'],
  ],
  profissao: [
    ['n55', 'O técnico em radiologia atua em raio X, tomografia, ressonância, mamografia, hemodinâmica, medicina nuclear e radioterapia.'],
    ['n56', 'A Lei 7.394, de 1985, regulamenta a profissão no Brasil.'],
    ['n57', 'A Lei 7.394 prevê jornada máxima de 24 horas semanais para técnicos em radiologia.'],
    ['n58', 'Na radioterapia, a radiação é usada para tratar câncer, e o técnico faz parte da equipe.'],
    ['n59', 'Uma chapa bem posicionada evita repetição e poupa o paciente de dose extra.'],
    ['n60', 'O técnico é a última pessoa com o paciente antes do laudo, e a imagem que ele faz é a base do diagnóstico.'],
  ],
};
/* imagens reais: SÓ de licença livre, conferida na página da própria imagem. Aparecem em Configurações › Créditos das imagens.
   chave: { arq, titulo, desc, autor, licenca, link, p (largura dividida pela altura) } */
export const IMAGENS = {
  mao: { arq: 'fig/sabe/mao-1895.webp', titulo: 'A mão com anel, 22 de dezembro de 1895', desc: 'Radiografia de uma mão com anel, de 1895', autor: 'Wilhelm Röntgen', licenca: 'Domínio público', link: 'https://commons.wikimedia.org/wiki/File:First_medical_X-ray_by_Wilhelm_R%C3%B6ntgen_of_his_wife_Anna_Bertha_Ludwig%27s_hand_-_18951222.jpg', p: 0.736 },
  anodo: { arq: 'fig/sabe/anodo.webp', titulo: 'Ânodo giratório de um tubo de raio X usado', desc: 'Disco do ânodo de um tubo de raio X, com marcas de uso', autor: 'Royonx', licenca: 'CC0', link: 'https://commons.wikimedia.org/wiki/File:Anode_Tube_RayonX.jpg', p: 1.293 },
};
const COM_IMAGEM = { a2: 'mao', n14: 'anodo' }; /* id da curiosidade: chave da imagem */
const item = (id, texto, grupo) => ({ id, texto, grupo, ...(IMAGENS[COM_IMAGEM[id]] ? { real: COM_IMAGEM[id] } : {}) });
/* a fila do app: primeiro as novas, um grupo de cada vez para variar; as 12 antigas, que muita gente já viu, por último */
const montes = Object.entries(NOVAS).map(([g, l]) => l.map(([id, t]) => item(id, t, g))), maior = Math.max(...montes.map((l) => l.length));
export const DO_APP = [];
for (let i = 0; i < maior; i++) for (const l of montes) if (l[i]) DO_APP.push(l[i]);
CURIOSIDADES.forEach((t, i) => DO_APP.push(item('a' + (i + 1), t, GRUPO_12[i])));
/* estas continuam a frase de outra: saem logo depois dela */
for (const [id, antes] of [['n57', 'n56'], ['n5', 'a2'], ['n4', 'a3']]) { const x = DO_APP.splice(DO_APP.findIndex((c) => c.id === id), 1)[0]; DO_APP.splice(DO_APP.findIndex((c) => c.id === antes) + 1, 0, x); }

export const diaManaus = (agora = Date.now()) => Math.floor((agora - 4 * 36e5) / 864e5);
/* A de hoje. m: o que o aparelho guarda { v: [ids já vistos], dia, id } (dia e id só depois que a pessoa viu a de hoje).
   Já viu a de hoje: é ela até o fim do dia. Ainda não: a primeira da fila que nunca viu, com as do Painel na frente.
   Viu todas: recomeça, sem repetir a última. */
export function escolhe(m, painel = [], hoje = diaManaus()) {
  const fila = [...painel, ...DO_APP], v = new Set((m && m.v) || []);
  if (m && m.dia === hoje) { const c = fila.find((x) => x.id === m.id); if (c) return c; }
  return fila.find((x) => !v.has(x.id)) || fila.find((x) => x.id !== (m && m.id)) || fila[0];
}
/* marca a de hoje como vista. Se ela já estava na lista, é porque a pessoa viu todas: a lista recomeça */
export function viu(m, c, hoje = diaManaus()) {
  if (m && m.dia === hoje && m.id === c.id) return m;
  const v = (m && m.v) || []; return { v: [...(v.includes(c.id) ? [] : v), c.id], dia: hoje, id: c.id };
}

/* DESENHOS simples, um por grupo: a reserva para quando a cena do grupo (fig/sabe, feita em 3D para o UniRad) não abre. c: cores { t: traço, d: destaque, l: claro, m: meio }. No app vêm do tema (styles.css) */
const D = {
  /* filme na presilha, com a mão */
  historia: (c) => `<rect x="112" y="14" width="136" height="172" rx="8" fill="${c.m}"/><rect x="120" y="26" width="120" height="152" rx="4" fill="${c.l}" opacity=".16"/><path d="M96 14h168" stroke="${c.t}" stroke-width="6"/><path d="M140 8v12M220 8v12" stroke="${c.d}" stroke-width="8"/>
    <g stroke="${c.t}" stroke-width="8"><path d="M150 108l-3-15M145 83l-2-10M141 63l-1-5M169 104l-1-20M168 73l-1-14M166 48v-6M187 105l3-20M192 74l2-13M196 50l1-6M203 111l7-15M214 87l5-10M223 68l2-5"/><path d="M144 134l-10-11M128 115l-6-7" /></g><path d="M154 122q22-12 46 2l-4 24q-18 8-36 0z" fill="${c.t}" opacity=".85"/><path d="M162 160v18M192 160v18" stroke="${c.t}" stroke-width="12"/><ellipse cx="191.500" cy="77" rx="8" ry="4" fill="none" stroke="${c.d}" stroke-width="4"/>`,
  /* o tubo e o feixe */
  funciona: (c) => `<path d="M96 40h120q34 0 34 32t-34 32H96q-26 0-26-32t26-32z" fill="${c.l}" stroke="${c.t}" stroke-width="4"/><path d="M52 72h46M250 72h30" stroke="${c.t}" stroke-width="8"/><path d="M98 56v32" stroke="${c.t}" stroke-width="8"/><path d="M104 66h8v12h-8" stroke="${c.t}" stroke-width="3" fill="none"/><path d="M198 50l22 0v44l-40 0z" fill="${c.t}"/><path d="M118 72h64" stroke="${c.d}" stroke-width="4" stroke-dasharray="2 10"/><path d="M178 96l-46 84h112l-46-84z" fill="${c.d}" opacity=".3"/><path d="M182 112l-24 60M188 112v60M194 112l24 60" stroke="${c.d}" stroke-width="4"/><path d="M124 184h128" stroke="${c.t}" stroke-width="6"/>`,
  /* avental no cabide e dosímetro */
  protecao: (c) => `<path d="M180 30v-6a9 9 0 1 1 9-9" fill="none" stroke="${c.t}" stroke-width="4"/><path d="M128 52l52-22 52 22" fill="none" stroke="${c.t}" stroke-width="5"/><path d="M138 50h20q22 26 44 0h20l-4 40q2 10 14 12v68q0 8-8 8h-88q-8 0-8-8v-68q12-2 14-12z" fill="${c.m}"/><path d="M130 122h100" stroke="${c.t}" stroke-width="7"/><path d="M152 140v24M180 140v24M208 140v24" stroke="${c.l}" stroke-width="3" opacity=".6"/><rect x="190" y="84" width="20" height="28" rx="5" fill="${c.d}"/><path d="M195 92h10M195 98h10" stroke="${c.t}" stroke-width="2.500"/><g fill="none" stroke="${c.d}" stroke-width="4"><path d="M66 78q14 22 0 44M50 66q22 34 0 68M84 90q6 10 0 20"/></g><path d="M294 74l22 9v18q0 18-22 27-22-9-22-27V83z" fill="${c.l}" stroke="${c.t}" stroke-width="4"/><path d="M284 101l8 8 13-16" fill="none" stroke="${c.d}" stroke-width="5"/>`,
  /* tórax com o marcador D */
  anatomia: (c) => `<rect x="86" y="12" width="188" height="176" rx="12" fill="${c.m}"/><path d="M170 58q-40-4-52 50-6 34 0 50 26-14 48-6 6-46 4-94zM190 58q40-4 52 50 6 34 0 50-26-14-48-6-6-46-4-94z" fill="${c.l}" opacity=".28"/><g fill="none" stroke="${c.t}" stroke-width="5"><path d="M180 28v142" stroke-width="9" stroke-dasharray="7 7" stroke-linecap="butt"/><path d="M172 48q-34-14-62 4M188 48q34-14 62 4M170 70q-38-8-54 26M190 70q38-8 54 26M169 92q-40-6-56 28M191 92q40-6 56 28M168 114q-36-4-54 28M192 114q36-4 54 28"/></g><path d="M178 104q34-6 36 26 0 22-36 22z" fill="${c.t}" opacity=".55"/><rect x="96" y="22" width="22" height="24" rx="5" fill="${c.d}"/><path d="M103 28v12h3q6 0 6-6t-6-6z" fill="none" stroke="${c.k}" stroke-width="2.600"/>`,
  /* tomógrafo: anel e mesa */
  tomo: (c) => `<rect x="108" y="14" width="144" height="150" rx="40" fill="${c.l}" stroke="${c.t}" stroke-width="4"/><circle cx="180" cy="86" r="46" fill="${c.m}" stroke="${c.t}" stroke-width="4"/><circle cx="180" cy="86" r="58" fill="none" stroke="${c.d}" stroke-width="4" stroke-dasharray="60 31.100"/><path d="M180 60v52M154 86h52" stroke="${c.d}" stroke-width="2.500" opacity=".8"/><path d="M58 112h206q8 0 8 7t-8 7H58q-8 0-8-7t8-7z" fill="${c.t}"/><path d="M76 126v52M104 126v52M60 182h62" stroke="${c.t}" stroke-width="7"/><path d="M124 164v18M236 164v18M108 184h144" stroke="${c.t}" stroke-width="7"/><path d="M286 40h34M286 58h24M286 76h34" stroke="${c.d}" stroke-width="5"/>`,
  /* tela com a imagem e o aparelho portátil */
  dia: (c) => `<rect x="60" y="24" width="150" height="104" rx="10" fill="${c.m}" stroke="${c.t}" stroke-width="4"/><g stroke="${c.l}" stroke-width="7"><path d="M112 48l46 52"/></g><g fill="${c.l}"><circle cx="106" cy="50" r="7"/><circle cx="114" cy="42" r="7"/><circle cx="156" cy="106" r="7"/><circle cx="164" cy="98" r="7"/></g><path d="M178 44h18M178 56h12M74 114h16" stroke="${c.d}" stroke-width="4"/><path d="M135 130v28M104 162h62" stroke="${c.t}" stroke-width="7"/><path d="M296 168V46q0-10-10-10h-30" fill="none" stroke="${c.t}" stroke-width="7"/><path d="M238 28h26v22h-26z" fill="${c.t}"/><path d="M240 54l-10 30h42l-10-30z" fill="${c.d}" opacity=".45"/><rect x="262" y="120" width="56" height="44" rx="8" fill="${c.l}" stroke="${c.t}" stroke-width="4"/><path d="M274 134h20" stroke="${c.d}" stroke-width="5"/><circle cx="274" cy="174" r="9" fill="${c.t}"/><circle cx="306" cy="174" r="9" fill="${c.t}"/>`,
  /* crachá do técnico, com o X da radiologia */
  profissao: (c) => `<path d="M146 0l26 52M214 0l-26 52" stroke="${c.d}" stroke-width="12"/><rect x="118" y="50" width="124" height="138" rx="14" fill="${c.l}" stroke="${c.t}" stroke-width="4"/><path d="M168 62h24" stroke="${c.t}" stroke-width="6"/><circle cx="180" cy="106" r="28" fill="${c.m}"/><path d="M169 92l22 28M191 92l-22 28" stroke="${c.d}" stroke-width="7"/><path d="M142 150h76M156 166h48" stroke="${c.t}" stroke-width="7"/><g stroke="${c.t}" stroke-width="4"><path d="M62 76v20M52 86h20M300 116v20M290 126h20" opacity=".5"/></g><circle cx="78" cy="142" r="7" fill="${c.d}"/><circle cx="286" cy="70" r="7" fill="${c.d}"/>`,
};
const VARS = { t: 'var(--st)', d: 'var(--sd)', l: 'var(--sl)', m: 'var(--sm)', k: 'var(--sk)' };
export const desenho = (g, cores = VARS, w = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200"${w} fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(D[g] || D.historia)(cores)}</svg>`;
