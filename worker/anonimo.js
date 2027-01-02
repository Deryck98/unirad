/* ANÔNIMO É ANÔNIMO PARA TODOS, também no Painel do fundador: quem escreveu nunca sai do servidor. O Painel decide pelo texto e age pela
   referência interna (o código da publicação ou da denúncia). */
export const OCULTO = 'Autor oculto (anônimo)';
/* denúncias guardadas (msg_reports): a linha "Autor:" do cabeçalho diz se era anônimo (vale para os dois formatos de texto) */
const AUTOR = /^Autor: (.*)$/m;
export const snapAnon = (mid, t) => { const m = /^(post|comentario):/.test(mid) && AUTOR.exec(t); return !!m && (m[1] === OCULTO || m[1].startsWith('Profissional anônimo (conta: ')); };
export const snapTexto = (t) => semConta(t.replace(AUTOR, `Autor: ${OCULTO}`));
/* "junto com a conta" ligaria o texto a quem acabou de sair do UniRad */
export const semConta = (t) => t.replace(/ junto com a conta( do autor)?(?=\]|$)/m, '');
/* contas de "já foi denunciado N vezes": denúncia de texto anônimo não entra, senão o número entregaria a pessoa */
export const SO_COM_NOME = (z) => `instr(${z}.text_snapshot, char(10) || 'Autor: ${OCULTO}') = 0 AND instr(${z}.text_snapshot, char(10) || 'Autor: Profissional anônimo (conta: ') = 0`;

/* SUSPENSÃO SEM NOME: quem foi suspenso por um texto anônimo fica marcado em config (tabela que já existe) com uma referência sorteada.
   No Painel a pessoa não aparece como suspensa; em Usuários › Suspensos há só "Autor oculto (anônimo)", com Reativar pela referência. */
const K = 'susp_anon:', FAIXA = `k >= '${K}' AND k < 'susp_anon;'`;
export const ehOculto = (id) => `EXISTS (SELECT 1 FROM config WHERE k = '${K}' || ${id})`;
/* "conta ativa" para as listas do Painel: a marcada conta como ativa, para o sumiço dela não entregar quem foi */
export const ATIVA = `(suspended = 0 OR ${ehOculto('users.id')})`;
export const tiraMarca = (env, id) => env.DB.prepare('DELETE FROM config WHERE k = ?').bind(K + id);
export const marcada = async (env, id) => !!(await env.DB.prepare('SELECT 1 AS x FROM config WHERE k = ?').bind(K + id).first());
/* devolve false quando não dá (conta apagada ou de administrador), sem dizer qual dos casos foi */
export async function suspendeOculto(env, admin, id) {
  const t = await env.DB.prepare('SELECT is_admin, suspended FROM users WHERE id = ?').bind(id).first();
  if (!t || t.is_admin || id === admin.id) return false;
  if (!t.suspended) await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO config (k, v) VALUES (?, ?)').bind(K + id, crypto.randomUUID()),
    env.DB.prepare('UPDATE users SET suspended = 1 WHERE id = ?').bind(id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id)
  ]);
  return true;
}
export const ocultosSuspensos = async (env) => (await env.DB.prepare(`SELECT c.v FROM config c JOIN users u ON u.id = substr(c.k, ${K.length + 1}) WHERE c.${FAIXA.replace(' AND k', ' AND c.k')} AND u.suspended = 1 ORDER BY c.v`).all()).results.map((x) => x.v); /* ordem da referência sorteada: não diz quem é mais antigo */
export async function reativaOculto(env, ref) {
  const r = await env.DB.prepare(`SELECT k FROM config WHERE ${FAIXA} AND v = ?`).bind(ref).first(); if (!r) return false;
  const id = r.k.slice(K.length); await env.DB.batch([env.DB.prepare('UPDATE users SET suspended = 0 WHERE id = ?').bind(id), tiraMarca(env, id)]); return true;
}

/* ALCANCE ABERTO (Brasil todo ou comunidade): o anônimo é só "Anônimo", sem região e sem profissional/estudante, e nada disso sai do servidor.
   Só na publicação da própria região o tipo e a região continuam. Vale para a publicação e para os comentários dela. */
export const amplo = (p) => p.scope !== 'regiao' || !!p.community_id;
export const nomeAnon = (p, est) => (amplo(p) ? 'Anônimo' : est ? 'Estudante anônimo' : 'Profissional anônimo');
/* no feed de uma região, a publicação anônima para o Brasil todo só entra para quem a escreveu: a lista da região contaria de onde ela é */
export const SEM_PISTA = "(p.anon = 0 OR p.scope = 'regiao' OR p.user_id = ?)";
