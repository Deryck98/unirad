/* Figurinhas no chat e nos comentários (as mesmas do status). 6 grátis para todo mundo; as outras 14 da radiologia
   pedem o plano Básico e as 10 extras pedem o Plus. A checagem é sempre aqui no servidor (temPlano de selo.js). */
export const FIG_NOMES = {
  plantao: 'Plantão', raiox: 'Raio-X', tomografia: 'Dia de tomografia', ressonancia: 'Ressonância', unida: 'Radiologia unida',
  piso: 'Piso já!', protecao: 'Proteção radiológica', tecnico: 'Técnico em ação', cafe: 'Café e contraste', naosemexa: 'Paciente, não se mexa!',
  respira: 'Respira e segura', dosimetro: 'Dosímetro em dia', sobrevivi: 'Sobrevivi ao plantão', posicionamento: 'Posicionamento perfeito',
  sextou: 'Sextou na radiologia', orgulho: 'Orgulho da radiologia', folga: 'Hoje tô de folga', laudo: 'Cadê o laudo?', bora: 'Bora, equipe!',
  segunda: 'Socorro, é segunda!',
  chassi: 'Chassi na mão', kvmas: 'kV e mAs no ponto', rosa: 'Outubro Rosa', avental: 'Avental é estilo', fratura: 'Achei a fratura',
  repete: 'Repetir? Nem pensar', noturno: 'Plantão noturno', colega: 'Boa, colega!', marcador: 'Marcador sempre', nota10: 'Técnico nota 10',
  anfeliz: 'Feliz 2027',
  anchapa: 'Raio-X de 2027',
  anfogos: 'Fogos de 2027',
  anmeia: 'Meia-noite',
  anbrinde: 'Um brinde',
  anvirada: 'Plantão na virada',
  cvchapa: 'Raio-X do Carnaval',
  cvbloco: 'Bloco do raio-X',
  cvpula: 'Inspira, segura e pula',
  cvavental: 'Fantasia do dia: avental',
  cvconfete: 'É confete, não artefato',
  cvplantao: 'Plantão de Carnaval',
  cvfolga: 'Folga de Carnaval',
  cvquarta: 'Quarta-feira: cadê o café?',
  anpiso: 'Meta 2027: piso justo',
  anvida: 'Ano novo, vida nova',
  anconta: '3, 2, 1…',
  anestrela: 'Faça um pedido',
  anprimeiro: 'Primeiro plantão de 2027',
  anpaz: 'Paz e conquistas para toda a radiologia',
  anrespira: 'Respira, 2027 chegou',
  anfolga: 'Virada de folga',
  plhoje: 'No plantão hoje', plnoite: 'Plantão noturno (coruja)', plfolga: 'Folga: avental descansando', plvivi: 'Sobrevivi ao plantão (bateria)', /* pacote Plantão */
  bicafe: 'O café esfriou', bichassi: 'Chassi sumiu', bilaudo: 'Cadê o laudo? (esperando)', biextra: 'Plantão extra', biposic: 'Posição perfeita de primeira', bicolega: 'Colega salvou o dia', /* pacote Bingo do plantão */
};
export const FIG_GRATIS = ['cvchapa', 'cvbloco', 'cvpula', 'cvavental', 'cvconfete', 'cvplantao', 'cvfolga', 'cvquarta', 'plantao', 'raiox', 'tomografia', 'ressonancia', 'unida', 'cafe', 'anfeliz', 'anchapa', 'anfogos', 'anmeia', 'anbrinde', 'anvirada', 'anpiso', 'anvida', 'anconta', 'anestrela', 'anprimeiro', 'anpaz', 'anrespira', 'anfolga', 'plhoje', 'plnoite', 'plfolga', 'plvivi', 'bicafe', 'bichassi', 'bilaudo', 'biextra', 'biposic', 'bicolega'];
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
