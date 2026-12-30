/* PRÉVIA (não faz parte do app): a lista de temporadas e a conta de qual fase vale agora. Tudo no aparelho, sem banco.
   Datas no horário de Manaus. "dia" é o dia principal e pode ser:
     '12-31'                 todo ano na mesma data
     { pascoa: -47 }         dias antes ou depois da Páscoa (Carnaval, Páscoa)
     { mes: 5, domingo: 2 }  2º domingo de maio (Dia das Mães, Dia dos Pais)
   "de" e "ate" são datas fixas ou quantos dias antes/depois do dia principal. "meio": quantos dias antes começa a contagem. */
const TEMPORADAS = [
  { id: 'ano-novo', nome: 'Ano Novo', dia: '12-31', picos: 2, de: '12-29', ate: 2, meio: 1, topo: 'Feliz {ano+1}', frase: 'Um ano de paz e conquistas para toda a radiologia.', efeito: 'fogos', cores: ['#f5b301', '#ffffff', '#5aa2ff'], zero: 1 },
  { id: 'natal', nome: 'Natal', dia: '12-25', de: '12-01', ate: 2, meio: 7, topo: 'Feliz Natal', efeito: 'neve', cores: ['#ffffff', '#d7263d', '#2e9e5b'] },
  { id: 'junina', nome: 'Festa junina', dia: '06-24', de: '06-01', ate: '06-30', meio: 7, topo: 'Arraiá do UniRad', efeito: 'bandeirinhas', cores: ['#f5b301', '#e2553d', '#2e9e5b'] },
  { id: 'halloween', nome: 'Halloween', dia: '10-31', de: '10-01', ate: 1, meio: 7, topo: 'Halloween', efeito: 'confete', cores: ['#f58220', '#7a3fb8', '#ffffff'] },
  { id: 'carnaval', nome: 'Carnaval', dia: { pascoa: -47 }, picos: 1, de: 10, ate: 1, meio: 4, topo: 'Bom Carnaval', efeito: 'confete', cores: ['#f5b301', '#d9308a', '#22a6d9'] },
  { id: 'maes', nome: 'Dia das Mães', dia: { mes: 5, domingo: 2 }, de: 7, ate: 1, meio: 3, topo: 'Feliz Dia das Mães', efeito: 'coracoes', cores: ['#d9308a', '#ffffff', '#f5b301'] },
  { id: 'radiologia', nome: 'Dia da Radiologia', dia: '11-08', de: 7, ate: 1, meio: 3, topo: 'Dia da Radiologia', efeito: 'raios', cores: ['#f5b301', '#1f6feb', '#ffffff'] },
];
const T_DIA = 864e5, T_FUSO = 4 * 36e5; /* Manaus = 4 horas antes do horário universal */
const pascoa = (a) => { const b = a % 19, c = a / 100 | 0, d = a % 100, h = (19 * b + c - (c >> 2) - ((c - ((c + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, l = (32 + 2 * (c % 4) + 2 * (d >> 2) - h - d % 4) % 7, m = (b + 11 * h + 22 * l) / 451 | 0, n = h + l - 7 * m + 114; return Date.UTC(a, (n / 31 | 0) - 1, n % 31 + 1); };
const diaDe = (r, a) => typeof r === 'string' ? Date.UTC(a, +r.slice(0, 2) - 1, +r.slice(3)) : 'pascoa' in r ? pascoa(a) + r.pascoa * T_DIA : Date.UTC(a, r.mes - 1, 1 + (7 - new Date(Date.UTC(a, r.mes - 1, 1)).getUTCDay()) % 7 + 7 * (r.domingo - 1));
/* devolve a temporada de agora e a fase (1 começo, 2 contagem, 3 dia principal, 4 despedida), ou null */
function temporadaDe(agora) {
  for (const a of [0, -1]) for (const t of TEMPORADAS) {
    if (t.desligada) continue;
    const ano = new Date(agora - T_FUSO).getUTCFullYear() + a, dia = diaDe(t.dia, ano), lim = (x, s) => (typeof x === 'string' ? diaDe(x, ano) : dia + s * x * T_DIA);
    const de = lim(t.de, -1) + T_FUSO, fim = lim(t.ate, 1) + T_DIA + T_FUSO, d0 = dia + T_FUSO, d1 = d0 + (t.picos || 1) * T_DIA; if (agora < de || agora >= fim) continue;
    return { ...t, ano, topo: t.topo.replace('{ano+1}', ano + 1), fase: agora >= d1 ? 4 : agora >= d0 ? 3 : agora >= d0 - t.meio * T_DIA ? 2 : 1, alvo: d0 + (t.zero || 0) * T_DIA, de, fim };
  }
  return null;
}
if (typeof module !== 'undefined') module.exports = { TEMPORADAS, temporadaDe, diaDe };
