/* Figurinhas no chat e nos comentários (as mesmas do status). 6 grátis para todo mundo; as outras 14 da radiologia
   pedem o plano Básico e as 10 extras pedem o Plus. A checagem é sempre aqui no servidor (temPlano de selo.js). */
export const FIG_NOMES = {
  plantao: 'Plantão', raiox: 'Raio-X', tomografia: 'Dia de tomografia', ressonancia: 'Ressonância', unida: 'Radiologia unida',
  piso: 'Piso já!', protecao: 'Proteção radiológica', tecnico: 'Técnico em ação', cafe: 'Café e contraste', naosemexa: 'Paciente, não se mexa!',
  respira: 'Respira e segura', dosimetro: 'Dosímetro em dia', sobrevivi: 'Sobrevivi ao plantão', posicionamento: 'Posicionamento perfeito',
  sextou: 'Sextou na radiologia', orgulho: 'Orgulho da radiologia', folga: 'Hoje tô de folga', laudo: 'Cadê o laudo?', bora: 'Bora, equipe!',
  segunda: 'Socorro, é segunda!',
  chassi: 'Chassi na mão', kvmas: 'kV e mAs no ponto', rosa: 'Outubro Rosa', avental: 'Avental é estilo', fratura: 'Achei a fratura',
  repete: 'Repetir? Nem pensar', noturno: 'Plantão noturno', colega: 'Boa, colega!', marcador: 'Marcador sempre', nota10: 'Técnico nota 10'
};
export const FIG_GRATIS = ['plantao', 'raiox', 'tomografia', 'ressonancia', 'unida', 'cafe'];
export const FIG_PLUS = ['chassi', 'kvmas', 'rosa', 'avental', 'fratura', 'repete', 'noturno', 'colega', 'marcador', 'nota10'];
/* comentário com figurinha: guardado no próprio texto do comentário como [fig:chave] (sem coluna nova no banco) */
export const FIG_MARCA = /^\[fig:([a-z0-9]{2,20})\]$/;
export const figDoTexto = (t) => { const m = FIG_MARCA.exec(String(t || '')); return m && FIG_NOMES[m[1]] ? m[1] : ''; };
export const figSnippet = (k) => 'Figurinha: ' + (FIG_NOMES[k] || '');
/* '' = pode usar; senão, o motivo */
export function figErro(user, k, temPlano) {
  if (typeof k !== 'string' || !Object.prototype.hasOwnProperty.call(FIG_NOMES, k)) return 'Figurinha inválida.';
  if (FIG_GRATIS.includes(k)) return '';
  if (FIG_PLUS.includes(k)) return temPlano(user, 'plus') ? '' : 'Estas figurinhas são do plano Plus.';
  return temPlano(user, 'basico') ? '' : 'Esta figurinha é um benefício dos planos do UniRad.';
}
