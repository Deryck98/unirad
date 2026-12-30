/* VOCÊ SABIA?: uma curiosidade por dia no Início, sem banco. O dia segue o horário de Manaus.
   PARA EDITAR: um texto por linha, entre crases (`). O que vem depois é só o desenho ao lado.
   Todo texto passa antes pela aprovação do fundador: não reescrever nem acrescentar fatos. */
export const CURIOSIDADES = [
  [`Em 8 de novembro de 1895, Wilhelm Röntgen descobriu os raios X.`, '🩻'],
  [`A primeira radiografia de uma pessoa mostrou a mão da esposa de Röntgen, com a aliança.`, '💍'],
  [`Röntgen recebeu o primeiro Prêmio Nobel de Física, em 1901.`, '🏅'],
  [`O "X" de raios X vem de incógnita: Röntgen ainda não sabia o que eram esses raios.`, '❓'],
  [`O Dia Internacional da Radiologia é comemorado em 8 de novembro.`, '📅'],
  [`Na Primeira Guerra Mundial, Marie Curie ajudou a levar aparelhos de raio X para perto dos soldados feridos.`, '🚑'],
  [`O raio X é da mesma família da luz, mas com muito mais energia.`, '💡'],
  [`Os ossos aparecem brancos na chapa porque absorvem mais raios X do que os tecidos moles.`, '🦴'],
  [`O chumbo está nos aventais porque bloqueia muito bem a radiação.`, '🛡️'],
  [`A tomografia computadorizada rendeu o Nobel de Medicina de 1979 a Allan Cormack e Godfrey Hounsfield.`, '🏅'],
  [`ALARA é o princípio de usar a menor dose de radiação que seja razoavelmente possível.`, '☢️'],
  [`O marcador D ou E no exame existe para ninguém confundir o lado do paciente.`, '↔️'],
];
/* número do dia em Manaus (UTC-4, sem horário de verão): muda à meia-noite de lá */
export const diaManaus = (agora = Date.now()) => Math.floor((agora - 4 * 36e5) / 864e5);
/* a do dia: segue a ordem da lista e recomeça */
export function curiosidade(agora = Date.now(), lista = CURIOSIDADES) {
  const dia = diaManaus(agora), [texto, desenho] = lista[dia % lista.length]; return { dia, texto, desenho };
}
