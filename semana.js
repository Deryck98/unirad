/* PLANTÃO e DESAFIO DA SEMANA: o que o app e o servidor usam igual (sem banco).
   Desafio: uma pergunta de opinião por semana, sem certo nem errado. Vai de segunda a domingo, no horário de Manaus, e troca
   sozinha. As respostas são status da corrente "Sua vez" com o id da semana. Se o UniRad fixar uma "Sua vez da semana",
   ela fica no lugar da pergunta desta lista por 7 dias.
   Para acrescentar perguntas: só no FIM da lista (até 80 letras), senão as semanas já passadas trocam de lugar. */
export const DESAFIOS = [
  'Qual posição de exame você acerta de olhos fechados?',
  'Qual exame você mais gosta de fazer?',
  'O que não pode faltar na sua mochila de plantão?',
  'Raio-X, tomografia ou ressonância: qual é a sua praia?',
  'Qual foi a melhor dica que um colega já te deu?',
  'O que te fez escolher a radiologia?',
  'Qual música combina com o seu plantão?',
  'Qual posicionamento mais te deu trabalho para aprender?',
  'Manhã, tarde ou madrugada: qual é o seu melhor turno?',
  'Qual frase você mais repete durante um exame?',
  'O que mais mudou na radiologia desde que você começou?',
  'Que conselho você daria para quem está começando agora?',
  'Qual lanche salva o seu plantão?',
  'Se você criasse um aparelho novo, o que ele faria?',
  'Qual matéria do curso você mais usa até hoje?',
  'Como você explica a sua profissão para uma criança?',
  'O que você faz primeiro quando chega da jornada?',
  'Qual foi a sua maior conquista na profissão?',
  'Café, chá ou água: o que te mantém de pé?',
  'O que todo mundo deveria saber sobre a radiologia?',
  'Qual área da radiologia você ainda quer conhecer?',
  'Que apelido você daria para o seu aparelho preferido?',
  'O que deixa um plantão mais leve?',
  'Qual cuidado de proteção você nunca esquece?',
  'Qual curso você faria se tivesse tempo agora?',
  'Descreva o seu dia de trabalho em três palavras.',
];
const DIA = 864e5, FUSO = 4 * 36e5, SEG0 = Date.UTC(2026, 11, 28); /* segunda-feira, 28/12/2026: a primeira pergunta */
const NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/* { id, q, fim }: id fixo da semana (o mesmo em todos os aparelhos e no servidor); fim = meia-noite de domingo para segunda */
export function desafioDe(t = Date.now()) {
  const d = Math.floor((t - FUSO) / DIA) * DIA, seg = d - ((new Date(d).getUTCDay() + 6) % 7) * DIA, n = Math.round((seg - SEG0) / (7 * DIA)), L = DESAFIOS.length;
  return { id: 'de5af100-0000-4000-8000-0000' + new Date(seg).toISOString().slice(0, 10).replace(/-/g, ''), q: DESAFIOS[((n % L) + L) % L], fim: seg + 7 * DIA + FUSO };
}
/* "Termina domingo", "Termina hoje" */
export function terminaEm(fim, t = Date.now()) {
  const dia = (x) => Math.floor((x - FUSO) / DIA), u = fim - 1;
  return dia(u) <= dia(t) ? 'Termina hoje' : 'Termina ' + (dia(u) - dia(t) === 7 ? 'em 7 dias' : NOMES[new Date(u - FUSO).getUTCDay()]);
}
/* Plantão: as 4 opções prontas. lua: mostra a luazinha na foto, na fileira de status */
export const PLANTAO = {
  hoje: { fig: 'plhoje', t: 'No plantão hoje', e: '🌙', lua: true },
  noite: { fig: 'plnoite', t: 'Plantão noturno', e: '🌙', lua: true },
  folga: { fig: 'plfolga', t: 'Hoje tô de folga', e: '🌴' },
  vivi: { fig: 'plvivi', t: 'Sobrevivi ao plantão', e: '💪' },
};
export const PLANTAO_BG = 3;
