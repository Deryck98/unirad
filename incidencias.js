/* INCIDÊNCIAS para escolher no "Sua vez" do Desafio da semana. É só uma lista de nomes: não é guia de posicionamento
   (nada de explicação, kV, mAs nem valores).
   Rotina (AP ou PA + perfil) fica numa linha só, para a lista não ocupar espaço.
   Para ampliar: acrescente o nome no grupo, ou um grupo novo, só aqui. O app e o servidor leem esta mesma lista.
   g: código curto do grupo (não troque o de um grupo que já existe); nome: título na janela; tipo: a palavra pequena que
   vai junto na etiqueta (separa, por exemplo, o Crânio da TC do Crânio da RM). */
export const INCIDENCIAS = [
  { g: 'cranio', nome: 'Raio-X, crânio e face', tipo: 'Raio-X', itens: ['Crânio AP/PA e perfil', 'Towne', 'Caldwell', 'Waters', 'Hirtz', 'Seios da face perfil', 'Ossos nasais perfil', 'Mandíbula PA', 'Mandíbula oblíqua', 'ATM'] },
  { g: 'coluna', nome: 'Raio-X, coluna', tipo: 'Raio-X', itens: ['Cervical AP e perfil', 'Cervical oblíquas', 'Transoral (odontoide)', 'Dorsal AP e perfil', 'Lombar AP e perfil', 'Lombar oblíquas', 'L5-S1 localizada', 'Sacro e cóccix', 'Escoliose (coluna total)'] },
  { g: 'torax', nome: 'Raio-X, tórax', tipo: 'Raio-X', itens: ['Tórax PA e perfil', 'Tórax AP no leito', 'Tórax apicolordótica', 'Costelas', 'Esterno', 'Clavícula'] },
  { g: 'abdome', nome: 'Raio-X, abdome', tipo: 'Raio-X', itens: ['Abdome AP deitado', 'Abdome AP em pé', 'Abdome em decúbito lateral com raio horizontal'] },
  { g: 'superior', nome: 'Raio-X, membro superior', tipo: 'Raio-X', itens: ['Ombro AP', 'Ombro perfil de escápula (Y)', 'Ombro axilar', 'Escápula', 'Úmero AP e perfil', 'Cotovelo AP e perfil', 'Antebraço AP e perfil', 'Punho PA e perfil', 'Punho oblíqua', 'Escafoide (desvio ulnar)', 'Mão PA', 'Mão oblíqua', 'Dedos', 'Polegar'] },
  { g: 'inferior', nome: 'Raio-X, pelve e membro inferior', tipo: 'Raio-X', itens: ['Bacia AP', 'Quadril AP e perfil (Lauenstein)', 'Fêmur AP e perfil', 'Joelho AP e perfil', 'Joelho Rosenberg', 'Patela axial (Merchant)', 'Perna AP e perfil', 'Tornozelo AP e perfil', 'Tornozelo mortise', 'Pé AP', 'Pé oblíqua', 'Pé perfil em carga', 'Calcâneo axial', 'Calcâneo perfil', 'Panorâmica de membros inferiores'] },
  { g: 'contraste', nome: 'Raio-X com contraste', tipo: 'Com contraste', itens: ['Esofagograma', 'Seriografia (esôfago, estômago e duodeno)', 'Trânsito intestinal', 'Enema opaco', 'Urografia excretora', 'Uretrocistografia', 'Histerossalpingografia'] },
  { g: 'mamo', nome: 'Mamografia', tipo: 'Mamografia', itens: ['Craniocaudal (CC)', 'Médio-lateral oblíqua (MLO)', 'Perfil (ML)', 'Ampliação'] },
  { g: 'odonto', nome: 'Odontologia', tipo: 'Odontologia', itens: ['Periapical', 'Interproximal (bite-wing)', 'Oclusal', 'Panorâmica', 'Telerradiografia'] },
  { g: 'tc', nome: 'Tomografia (TC)', tipo: 'TC', itens: ['Crânio', 'Seios da face', 'Face', 'Pescoço', 'Tórax', 'Angio-TC de tórax (TEP)', 'Abdome total', 'Pelve', 'Coluna cervical', 'Coluna dorsal', 'Coluna lombar', 'Urotomografia', 'Entero-TC', 'Angio-TC', 'Cardíaca (escore de cálcio)', 'Membros'] },
  { g: 'rm', nome: 'Ressonância (RM)', tipo: 'RM', itens: ['Crânio', 'Hipófise', 'Coluna cervical', 'Coluna dorsal', 'Coluna lombar', 'Ombro', 'Joelho', 'Quadril', 'Tornozelo', 'Punho', 'Abdome superior', 'Colangio-RM', 'Pelve', 'Próstata', 'Mama', 'Angio-RM', 'Cardíaca'] },
  { g: 'outros', nome: 'Outros', tipo: '', itens: ['Densitometria óssea', 'Fluoroscopia', 'Hemodinâmica', 'Radiografia portátil (no leito)', 'Medicina nuclear (cintilografia)'] },
];
/* { g, n, tipo } de uma escolha; null se não estiver na lista */
export function incidenciaDe(v) {
  const o = v && typeof v === 'object' ? INCIDENCIAS.find((x) => x.g === v.g) : null;
  return o && o.itens.includes(v.n) ? { g: o.g, n: v.n, tipo: o.tipo } : null;
}
/* o texto do status quando a pessoa só escolheu, sem escrever nada (é o que aparece no chat e em aparelhos sem atualizar) */
export const incidenciaTexto = (i) => i.n + (i.tipo ? ' · ' + i.tipo : '');
