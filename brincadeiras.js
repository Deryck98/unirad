/* BINGO DO PLANTÃO e RAIO-X DO MEU DIA (v372). O app e o servidor usam as mesmas regras daqui; nada fica guardado no banco
   além do próprio status, que some em 24 horas. O bingo guarda só o dia e o que foi marcado; o Raio-X, só os 4 números */
const DIA = 864e5, FUSO = 4 * 36e5; /* o dia vira à meia-noite de Manaus, como no Desafio da semana */
export const bingoDia = (t = Date.now()) => Math.floor((t - FUSO) / DIA);
/* as 9 situações: [figurinha ou emoji, texto] */
export const BINGO = [['bicafe', 'O café esfriou'], ['bichassi', 'Chassi sumiu'], ['bilaudo', '“Cadê o laudo?”'], ['📞', 'Telefone na hora do exame'], ['biextra', 'Plantão extra'], ['🖨️', 'Impressora travou'], ['biposic', 'Posição perfeita de primeira'], ['🔁', 'Mudaram a escala'], ['bicolega', 'Colega salvou o dia']];
export const BINGO_LINHAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/* cartela do dia: as 9 situações embaralhadas; no mesmo dia é sempre a mesma, sem gravar nada. Devolve os índices de BINGO */
export function bingoCartela(d) {
  let s = (Math.imul(d + 1, 2654435761) ^ 0x5bd1e995) >>> 0; const sorte = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const l = BINGO.map((_, i) => i); for (let i = 8; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l;
}
/* m: casas marcadas (um bit por casa, 0 a 511) */
export const bingoTem = (m, i) => ((m >> i) & 1) === 1;
export const bingoFeitas = (m) => BINGO_LINHAS.filter((l) => l.every((i) => bingoTem(m, i)));
export const bingoFalta = (m) => Math.min(...BINGO_LINHAS.map((l) => l.filter((i) => !bingoTem(m, i)).length));
/* o que veio do aparelho: só vale com uma linha fechada, na cartela de hoje (ou de ontem: virou a noite com a tela aberta) */
export function bingoDe(x, t = Date.now()) {
  if (!x || typeof x !== 'object' || !Number.isInteger(x.d) || !Number.isInteger(x.m) || x.m < 0 || x.m > 511) return null; const h = bingoDia(t);
  return x.d <= h && x.d >= h - 1 && bingoFeitas(x.m).length ? { d: x.d, m: x.m } : null;
}
export const bingoTexto = ({ d, m }) => { const c = bingoCartela(d), l = bingoFeitas(m)[0].map((i) => BINGO[c[i]][1]); return `Bingo do plantão! ${l[0]}, ${l[1]} e ${l[2]}.`; };
/* ---------- Raio-X do meu dia ---------- */
export const DIA_BARRAS = ['Café', 'Sono', 'Paciência', 'Vontade de folga'], DIA_INICIO = [95, 12, 61, 100], DIA_LAUDOS = 9;
/* por barra: [pouco, no meio, muito], 3 jeitos de dizer cada um */
const ACHADOS = [
  [['café em falta', 'ausência de café na imagem', 'sem sinais de café recente'], ['café em quantidade habitual', 'café preservado', 'café bem distribuído'], ['café acima do normal', 'excesso de café em todo o campo', 'café de alta densidade']],
  [['Sono não visualizado', 'Sono abaixo do limite de leitura', 'Sono visto só de relance'], ['Sono em nível aceitável', 'Sono parcialmente visualizado', 'Sono dentro do possível'], ['Sono em dia, achado raro', 'Sono preservado', 'Sono bem definido, sem interrupções']],
  [['Paciência em nível mínimo', 'Paciência fora do campo', 'Paciência com baixa penetração'], ['Paciência estável', 'Paciência dentro do limite', 'Paciência bem centralizada'], ['Paciência acima da média', 'Paciência de exame longo', 'Paciência sem alterações']],
  [['Sem sinais de vontade de folga', 'Vontade de folga ausente, achado incomum', 'Vontade de folga não caracterizada'], ['Vontade de folga discreta', 'Vontade de folga em observação', 'Vontade de folga compatível com a semana'], ['Folga não visualizada', 'Vontade de folga difusa', 'Folga vista só no calendário']],
];
const CONDUTAS = [
  ['repetir a dose de café', 'manter o café e beber água', 'trocar uma xícara por um copo de água'],
  ['cochilo em decúbito dorsal', 'cama sem hora para acordar', 'silenciar o despertador na folga'],
  ['respirar fundo, sem prender', 'pausa de cinco minutos', 'conversar com um colega legal'],
  ['repetir o fim de semana', 'folga em duas incidências', 'controle na próxima folga'],
];
const faixa = (v) => (v <= 30 ? 0 : v >= 70 ? 2 : 1);
/* muda sozinho com as barras; n (0 a 8) é o "Outro laudo": troca as palavras e o segundo achado */
export function diaLaudo(v, n = 0) {
  const j = n % 3, fora = [1, 2, 3].map((i) => [i, Math.abs(v[i] - 50)]).sort((a, b) => b[1] - a[1] || b[0] - a[0]), i = fora[Math.floor(n / 3) % 3][0];
  return { a: ACHADOS[0][faixa(v[0])][j], b: ACHADOS[i][faixa(v[i])][j], c: CONDUTAS[i][j] };
}
export const diaFrase = (v, n) => { const l = diaLaudo(v, n); return `${l.a}. ${l.b}. Conduta: ${l.c}.`; };
export function diaDe(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.v) || x.v.length !== 4 || !x.v.every((y) => Number.isInteger(y) && y >= 0 && y <= 100) || !Number.isInteger(x.n) || x.n < 0 || x.n >= DIA_LAUDOS) return null;
  return { v: [...x.v], n: x.n };
}
export const diaTexto = ({ v, n }) => `Raio-X do meu dia. Laudo: ${diaFrase(v, n)}`;
export const BRINCA_BG = { bingo: 3, dia: 0 };
