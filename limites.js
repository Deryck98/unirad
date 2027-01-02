/* Limites de texto usados pelo app (celular e computador) e pelo servidor: um número só, nos dois lados. */
export const COMENTARIO_MAX = 600; /* comentários e respostas, anônimos ou não */
export const IDADE_CARTAO = 18; /* a partir daqui a pessoa pode mostrar a idade no cartão de aniversário */
export const IDADE_MIN = 16; /* idade mínima para criar conta (caixinha do cadastro, conferida também no servidor) */
export const FOTOS_MAX = 5; /* fotos por post (a 1ª é a capa). Mudar só aqui: vale para o compositor e para o servidor */
/* Vídeo no status: mude só aqui (vale para o app e para o servidor). */
export const VIDEO_SEG_MAX = 30; /* duração máxima, em segundos */
export const VIDEO_MB_MAX = 15; /* tamanho máximo do arquivo, em MB */
export const VIDEO_DIA_MAX = 3; /* vídeos por conta a cada 24 horas, sem plano (e plano vencido) */
export const VIDEO_DIA_BASICO = 5; /* plano Básico (e Cortesia) */
export const VIDEO_DIA_PLUS = 10; /* plano Plus */
/* Fundador: sem limite, na conta pessoal e na conta oficial UniRad. Só status publicado e ainda no ar conta; apagar libera. */
/* Botão de venda no status (só para quem tem o plano Destaque dos cursos): vale para o app e para o servidor. */
export const VENDA_TEXTOS = ['Saiba mais', 'Ver oferta', 'Chamar no WhatsApp']; /* o último só leva para o WhatsApp */
export const VENDA_DIA_MAX = 3; /* status com botão por pessoa a cada 24 horas (apagar não devolve a vez) */
export const VENDA_REGIOES_MAX = 5; /* regiões por anúncio */
/* Pedido do mês grátis do Destaque: chega ao Painel como sugestão, com este texto. O servidor procura o mesmo texto para
   lembrar do pedido ("Pedido enviado"). Não mude: os pedidos já feitos deixariam de ser reconhecidos. */
export const DEST_PEDIDO = 'Quero o plano Destaque para os meus cursos (pedido feito em Meus cursos).';
export const DEST_SEM_CURSO = 'Cadastre seu curso para anunciar'; /* o plano Destaque e os anúncios são para quem tem curso no UniRad */
export const DEST_RENOVA_DIAS = 5; /* "Renovar" aparece nos últimos dias do Destaque, junto com o aviso do sino */
/* encurtadores: escondem o endereço de verdade, por isso não entram no botão */
const ENCURTA = ['bit.ly', 'bitly.com', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'v.gd', 'buff.ly', 'cutt.ly', 'rb.gy', 'rebrand.ly', 'shorturl.at', 'short.io', 't.ly', 'tiny.cc', 'encurtador.com.br', 'encurta.net', 'bl.ink', 'adf.ly', 'lnkd.in', 'shre.ink', 'x.gd', 'l1nq.com', 'encr.pw', 'abre.ai', 'acesse.one', 'acesse.dev', 'l1nk.dev', 'surl.li', 'dub.sh', 'soo.gd', 's.id', 'qr.ae'];
export const linkCurto = (u) => { let h = ''; try { h = new URL(u).hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, ''); } catch { return false; } return ENCURTA.some((d) => h === d || h.endsWith('.' + d)); };
/* WhatsApp digitado (DDD e número, com ou sem +55) -> só os números com o 55; vazio se não parece um telefone */
export const zapNumero = (v) => { let n = String(v || '').replace(/\D/g, '').replace(/^0+/, ''); if (n.length >= 12 && n.startsWith('55')) n = n.slice(2); return /^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(n) ? '55' + n : ''; };
/* "Chamar no WhatsApp": quem anuncia dá só o número; o app monta o endereço com a mensagem pronta. n = número com 55 ou https://wa.me/número */
/* número do botão de anúncio: só números (com ou sem parênteses, espaço e traço), no tamanho do Brasil; vazio = "Número inválido" */
export const zapVenda = (v) => { const t = String(v || '').replace(/^https:\/\/wa\.me\//, ''); return /^[\d\s()+.-]+$/.test(t) ? zapNumero(t) : ''; };
export const ZAP_OI = 'Olá! Vi seu anúncio no UniRad e gostaria de saber mais.';
export const zapLink = (n) => `https://wa.me/${String(n).replace(/^https:\/\/wa\.me\//, '').split('?')[0]}?text=${encodeURIComponent(ZAP_OI)}`;
/* Anúncio de CURSO: o botão abre a página do curso no UniRad. RESERVADO para a Fase 2 (compra dentro do app): com COMPRA_LIGADA = true
   todo anúncio de curso, inclusive os que já estão no ar, passa a mostrar BOTAO_COMPRA. Ainda não existe compra: não ligue antes dela. */
export const BOTAO_COMPRA = 'Comprar agora', COMPRA_LIGADA = false;
export const botaoAnuncio = (tipo, botao, ligada = COMPRA_LIGADA) => (tipo === 'curso' && ligada ? BOTAO_COMPRA : botao);
/* REGISTRO DE FALHAS: a mensagem de um erro pode trazer texto de alguém. Só passam as frases conhecidas do navegador, com nomes de peças
   do código; o resto vira "Erro sem detalhe". O app limpa antes de mandar e o servidor limpa de novo antes de guardar. */
const PECA = '[A-Za-z_$][\\w$]{0,30}(?:\\.[\\w$]{1,30}){0,4}';
const ERROS = [`Cannot (?:read|set) propert(?:y|ies) of (?:undefined|null) \\((?:reading|setting) '${PECA}'\\)`, `${PECA} is not (?:a function|defined|iterable|a constructor)`, `(?:undefined|null) is not an object \\(evaluating '${PECA}'\\)`,
  `Can't find variable: ${PECA}`, 'Maximum call stack size exceeded', 'Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource\\.?', 'Invalid regular expression', 'Out of memory', 'The quota has been exceeded\\.?', 'Importing a module script failed\\.?'].map((r) => new RegExp(`^(?:Uncaught )?(?:[A-Z][A-Za-z]{2,24}Error: )?(${r})$`));
export const erroLimpo = (m) => { const t = String(m || '').slice(0, 200).trim(); for (const r of ERROS) { const x = r.exec(t); if (x) return x[1].slice(0, 120); } return 'Erro sem detalhe'; };

/* Mural de propostas do Censo: as regras de conteúdo, iguais no app e no servidor. Devolve o aviso, ou '' quando está tudo certo.
   Pega o que dá para reconhecer no texto; o resto é conferido pelo fundador antes de virar votação */
const PROP_COMUM = new Set('Brasil Região Regiões Regional Federal Nacional Norte Nordeste Sul Sudeste Oeste Centro Conselho Conselhos Conselheiro Radiologia Radiografia Tomografia Ressonância Magnética Mamografia Medicina Nuclear Radioterapia Proteção Radiológica Técnico Técnicos Técnica Técnicas Tecnólogo Tecnólogos Tecnóloga Tecnólogas Estudante Estudantes Raio Raios Censo Termo Responsabilidade Plano Radioproteção Saúde Ministério Trabalho Você Vocês Na No Nas Nos Em O A Os As Um Uma Seu Sua Sim Não Consulta Pergunta Oficial'.split(' '));
/* Comentário no dossiê: cobre o que pode dizer quem escreveu ou de quem se fala (@, link, e-mail, números longos e nomes próprios).
   Erra para o lado de cobrir demais. O fundador ainda lê e escolhe um por um antes de entrar */
export function dossieLimpa(v) {
  const H = '[oculto]', NOME = '(?:\\s+(?:de|da|do|dos|das|e))?\\s+\\p{Lu}[\\p{L}\\d]*';
  const ANTES = '[Dd]ra?|[Ss]rª|[Ss]ra?|[Dd]outora?|[Dd]ona|[Ss]eu|[Pp]residenta?|[Pp]residente|[Dd]iretora?|[Cc]oordenadora?|[Cc]hefe|[Hh]ospital|[Cc]línica|[Ll]aboratório|[Mm]aternidade|UPA|UBS|[Ii]nstituto|[Ff]aculdade|[Uu]niversidade|[Ee]scola|[Ee]mpresa|[Cc]ooperativa|[Gg]rupo|[Rr]ede';
  let t = String(v || '').replace(/\s+/g, ' ').trim().replace(/\S*@\S+|(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|br|org|net)\b\S*/gi, H).replace(/\d[\d\s().-]{3,}\d/g, H);
  t = t.replace(new RegExp(`((?:^|[^\\p{L}])(?:${ANTES})\\.?)(?:${NOME})+`, 'gu'), `$1 ${H}`);
  /* palavra com maiúscula no meio da frase que não é do vocabulário da profissão; siglas (CRTR, CONTER) ficam */
  t = t.replace(/(^|[.!?…:]\s+|["“(]|\s)(\p{Lu}\p{Ll}+)/gu, (x, a, w, i) => (PROP_COMUM.has(w) || (/[.!?…:]\s+$/.test(a) || i === 0) ? x : `${a}${H}`));
  t = t.replace(/(^|[.!?…:]\s+)(\p{Lu}\p{Ll}+)(?=\s+\[oculto\])/gu, (x, a, w) => (PROP_COMUM.has(w) ? x : a + H)); /* nome que abre a frase, seguido do sobrenome já coberto */
  return t.replace(/\[oculto\](?:\s+(?:(?:de|da|do|dos|das|e)\s+)?\[oculto\])+/g, H);
}
export function propConfere(v) {
  const t = String(v || ''), s = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), N = '(?:\\s+(?:de|da|do|das|dos|e|o|a|sao|santa|santo))*\\s+', prop = (x) => x && /^\p{Lu}/u.test(x) && !PROP_COMUM.has(x);
  if (/r\$|\d\s*reais\b|\d\s*%|por cento/.test(s)) return 'Não use valores nem porcentagens. Pergunte sem números.';
  if (/@|https?:|www\.|\.(com|br|org|net)\b|\d[\d\s().-]{7,}\d/.test(s)) return 'Não use link, telefone, e-mail nem @.';
  if (/\b(ilegal|ilegais|ilicit[oa]s?|irregular(es)?|crime|criminos[oa]s?|proibid[oa]s?|fora da lei|por lei|e lei|a lei (diz|garante|manda|obriga|preve|proibe)|(e|sao|esta|estao) lega(l|is)|(e|sao) obrigatori[oa]s?|(temos|tem|e) direito)\b/.test(s)) return 'Não afirme o que é ou não é lei. Pergunte, ou peça uma consulta ao conselho.';
  if (/\bpiso\b(?: \w+){0,4} (e|foi|vale|subiu|esta|deve ser|tem que ser) (de|em|baix|ilegal|o|um|menor|maior|\d)/.test(s)) return 'Não afirme qual é o piso. Pergunte, ou peça uma consulta ao conselho.';
  const inst = new RegExp(`(?:hospital|hospitais|clínica|laboratório|policlínica|maternidade|pronto[- ]socorro|upa|ubs|instituto|faculdade|universidade|escola|colégio|empresa|cooperativa|grupo|rede|prefeitura|secretaria)${N}([\\p{L}]+)`, 'giu');
  for (const m of t.matchAll(inst)) if (prop(m[1])) return 'Não cite nome de hospital, empresa ou escola.';
  if (/\b(santa casa|ltda|cnpj|s\/a)\b/.test(s)) return 'Não cite nome de hospital, empresa ou escola.';
  for (const m of t.matchAll(/(?:^|[^\p{L}])(?:dra?|srª|sra?|doutora?|presidente|presidenta|diretora?|prefeit[oa]|governadora?|deputad[oa]|vereadora?|senadora?|secretári[oa]|coordenadora?|chefe)\.?\s+(\p{L}+)/giu)) if (prop(m[1])) return 'Não cite nome de pessoa.';
  for (const m of t.matchAll(/(\p{Lu}\p{Ll}+)\s+(?:(?:de|da|do|dos|das|e)\s+)?(?=(\p{Lu}\p{Ll}+))/gu)) if (prop(m[1]) && prop(m[2])) return `"${m[1]} ${m[2]}" parece nome próprio. Não cite pessoa, hospital nem empresa.`;
  return '';
}
