/* CONTA APAGADA: o que ainda guardava a pessoa fora da lista principal (deleteAccount, em index.js). Só linhas dela; as de outras pessoas e as somas
   sem nome (Censo, ofícios, Termômetro) ficam. Os pedidos de Pix (tabela pedidos) também ficam: são registro de pagamento.
   Custo: só ao apagar a conta. Pela chave ou índice, menos place_requests, cv_interesses (de quem escreveu), post_vistas, places e companies, que são lidas inteiras. */
const RESTOS = [
  'DELETE FROM quiz_respostas WHERE user_id = ?1', 'DELETE FROM quiz_placar WHERE user_id = ?1',
  /* desafios que ela criou: sem mais ninguém, somem; com outras pessoas, ficam os pontos delas, sem dizer quem criou */
  'DELETE FROM quiz_desafios WHERE dono_id = ?1 AND NOT EXISTS (SELECT 1 FROM quiz_desafio_jog j WHERE j.desafio_id = quiz_desafios.id)', "UPDATE quiz_desafios SET dono_id = '' WHERE dono_id = ?1",
  'DELETE FROM council_reports WHERE user_id = ?1', 'DELETE FROM correcoes WHERE user_id = ?1', 'DELETE FROM place_requests WHERE user_id = ?1',
  'DELETE FROM cv_interesses WHERE dono_id = ?1 OR de_user_id = ?1', /* nome, contato e mensagem: os que recebeu e os que escreveu */
  'DELETE FROM assinaturas WHERE user_id = ?1', 'DELETE FROM post_vistas WHERE user_id = ?1',
  /* locais e empresas que ela sugeriu continuam na lista de todos, sem dizer quem sugeriu */
  "UPDATE places SET user_id = '' WHERE user_id = ?1", "UPDATE companies SET user_id = '' WHERE user_id = ?1"
];
export async function apagaRestos(env, id) {
  for (const q of RESTOS) { try { await env.DB.prepare(q).bind(id).run(); } catch (e) { if (!/no such (table|column)/i.test(String(e && e.message))) throw e; } } /* só perdoa tabela que ainda não existe */
}
