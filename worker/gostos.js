/* Hobbies e gostos + "Pessoas em comum" (migração 0040, só acrescenta).
   Regras aprovadas pelo dono (dez/2026):
   - Lista fechada de itens (ninguém digita texto); no máximo 5 por grupo (hobbies, música, séries e filmes).
   - Chave "Mostrar meus hobbies no perfil" (gostos_mostrar): desligada, quem vê o perfil só enxerga o que tem em comum.
   - Chave "Aparecer em Pessoas em comum" (gostos_sugerir): desligada, a pessoa não entra nas sugestões de ninguém.
   - Pontos: mesma região +3; hobby em comum +3; música, série ou filme em comum +2; mesma função (técnico ou tecnólogo) +2.
     Só entra quem tem pelo menos 1 gosto em comum. Até 10 sugestões, guardadas por 12 horas
     (salvar os gostos apaga o que estava guardado).
   - Fica de fora: a própria pessoa, quem ela já segue (ou pediu para seguir), quem está bloqueado nos dois sentidos,
     conta suspensa, perfil privado e quem desligou "Aparecer em Pessoas em comum". A conta oficial não está em users.
   - Conta barata: lê todos da MESMA região que têm o mesmo gosto e no máximo 40 de outras regiões por gosto
     (índice idx_gostos_item: item, region, user_id). Nada disso usa posts: anônimo nunca é revelado.
   Antes da migração, tudo responde "não disponível" e o app esconde as partes novas. */

export const GOSTOS = {
  hobby: ['futebol', 'academia', 'corrida', 'bike', 'guitarra', 'bateria', 'teclado', 'canto', 'games', 'moto', 'carro', 'pesca', 'viagem', 'leitura', 'familia', 'pets', 'concurso', 'danca', 'culinaria'],
  musica: ['sertanejo', 'pagode', 'forro', 'rock', 'mpb', 'funk', 'eletronico', 'rap', 'brega', 'antigas', 'internacional'],
  tela: ['acao', 'comedia', 'terror', 'romance', 'dorama', 'anime', 'documentario', 'ficcao', 'drama', 'suspense', 'desenho', 'novela']
};
const GRUPO = {};
for (const g of Object.keys(GOSTOS)) for (const id of GOSTOS[g]) GRUPO[id] = g;
export const POR_GRUPO = 5;
export const SUG_MAX = 10;
export const SUG_VALE = 12 * 3600000; /* 12 horas */
const OUTRAS_REG = 20;                 /* de cada lado (regiões menores e maiores): 40 por gosto */
const LOTE = 20;                       /* quantas pessoas são conferidas por vez */
const FUNCOES = ['Técnico em Radiologia', 'Tecnólogo em Radiologia'];
const peso = (id) => (GRUPO[id] === 'hobby' ? 3 : 2);

let pronto = false, olhou = 0;
export async function gostosReady(env) {
  if (pronto) return true;
  const now = Date.now();
  if (now - olhou < 60000) return false;
  olhou = now;
  try {
    await env.DB.prepare('SELECT u.gostos_mostrar, u.gostos_sugerir, (SELECT 1 FROM gostos LIMIT 0), (SELECT 1 FROM gostos_sugestoes LIMIT 0) FROM users u LIMIT 0').all();
    pronto = true;
  } catch { pronto = false; }
  return pronto;
}
const ordena = (l) => l.slice().sort((a, b) => Object.keys(GRUPO).indexOf(a) - Object.keys(GRUPO).indexOf(b));

/* meus gostos (até 15 linhas, pela chave da tabela) */
export async function meusGostos(env, user) {
  const r = await env.DB.prepare('SELECT item FROM gostos WHERE user_id = ?').bind(user.id).all();
  return { itens: ordena(r.results.map((x) => x.item).filter((i) => GRUPO[i])), mostrar: user.gostos_mostrar !== 0, sugerir: user.gostos_sugerir !== 0 };
}

/* confere a lista enviada pelo app: só itens da lista fechada, sem repetir, até 5 por grupo */
export function limpaItens(itens) {
  if (!Array.isArray(itens)) return { erro: 'Requisição inválida.' };
  const s = [...new Set(itens.map(String))];
  if (s.some((i) => !GRUPO[i])) return { erro: 'Item inválido.' };
  for (const g of Object.keys(GOSTOS)) if (s.filter((i) => GRUPO[i] === g).length > POR_GRUPO) return { erro: `Escolha até ${POR_GRUPO} em cada grupo.` };
  return { itens: ordena(s) };
}

/* salvar: grava só o que mudou (normalmente 4 a 6 gravações) e apaga as sugestões guardadas */
export async function salvarGostos(env, user, itens, mostrar, sugerir) {
  const antes = new Set((await env.DB.prepare('SELECT item FROM gostos WHERE user_id = ?').bind(user.id).all()).results.map((x) => x.item));
  const novos = new Set(itens);
  const sai = [...antes].filter((i) => !novos.has(i)), entra = itens.filter((i) => !antes.has(i));
  const st = [];
  if (sai.length) st.push(env.DB.prepare(`DELETE FROM gostos WHERE user_id = ? AND item IN (${sai.map(() => '?').join(',')})`).bind(user.id, ...sai));
  for (const i of entra) st.push(env.DB.prepare('INSERT OR IGNORE INTO gostos (user_id, item, region) VALUES (?, ?, ?)').bind(user.id, i, Number(user.region) || 0));
  const m = mostrar ? 1 : 0, s = sugerir ? 1 : 0;
  if (m !== (user.gostos_mostrar !== 0 ? 1 : 0) || s !== (user.gostos_sugerir !== 0 ? 1 : 0)) st.push(env.DB.prepare('UPDATE users SET gostos_mostrar = ?, gostos_sugerir = ? WHERE id = ?').bind(m, s, user.id));
  if (sai.length || entra.length) st.push(env.DB.prepare('DELETE FROM gostos_sugestoes WHERE user_id = ?').bind(user.id));
  if (st.length) await env.DB.batch(st);
  return { itens, mostrar: !!m, sugerir: !!s };
}

/* perfil de outra pessoa: o que aparece e o que é em comum (até 30 linhas lidas, pela chave) */
export async function perfilGostos(env, viewerId, alvoId, mostrar) {
  const r = await env.DB.prepare('SELECT user_id, item FROM gostos WHERE user_id IN (?, ?)').bind(viewerId, alvoId).all();
  const meus = new Set(r.results.filter((x) => x.user_id === viewerId).map((x) => x.item));
  const dele = ordena(r.results.filter((x) => x.user_id === alvoId).map((x) => x.item).filter((i) => GRUPO[i]));
  const comum = viewerId === alvoId ? [] : dele.filter((i) => meus.has(i));
  return { itens: viewerId === alvoId || mostrar ? dele : comum, comum, mostrar: !!mostrar };
}

/* trocar de região (ou estudante que vira CRTR): as linhas de gostos acompanham (até 15 gravações, no máx. 1 vez a cada 30 dias) */
export async function regiaoGostos(env, userId, region) {
  if (!(await gostosReady(env))) return;
  await env.DB.batch([
    env.DB.prepare('UPDATE gostos SET region = ? WHERE user_id = ?').bind(Number(region) || 0, userId),
    env.DB.prepare('DELETE FROM gostos_sugestoes WHERE user_id = ?').bind(userId)
  ]);
}
export async function apagarGostos(env, userId) {
  if (!(await gostosReady(env))) return;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM gostos WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM gostos_sugestoes WHERE user_id = ?').bind(userId)
  ]);
}

const marcas = (n) => Array.from({ length: n }, () => '?').join(',');
/* quem pode aparecer, entre os ids: confere a conta, se já sigo e bloqueio nos dois sentidos (tudo pela chave) */
async function filtra(env, user, ids, cols) {
  if (!ids.length) return new Map();
  /* o banco aceita no máximo 100 valores por consulta. Com os ids numerados, a de bloqueio usa a mesma lista nos dois sentidos
     (até 61 valores); repetindo a lista, passava de 100 a partir de 50 pessoas parecidas e a tela inteira falhava */
  const q = marcas(ids.length), qn = ids.map((_, i) => '?' + (i + 2)).join(',');
  const [us, fs, bs] = await env.DB.batch([
    env.DB.prepare(`SELECT id, role, is_private, suspended, gostos_sugerir${cols ? ', ' + cols : ''} FROM users WHERE id IN (${q})`).bind(...ids),
    env.DB.prepare(`SELECT followee_id AS id FROM follows WHERE follower_id = ? AND followee_id IN (${q})`).bind(user.id, ...ids),
    env.DB.prepare(`SELECT blocker_id, blocked_id FROM blocks WHERE (blocker_id = ?1 AND blocked_id IN (${qn})) OR (blocked_id = ?1 AND blocker_id IN (${qn}))`).bind(user.id, ...ids)
  ]);
  const fora = new Set(fs.results.map((x) => x.id));
  for (const b of bs.results) fora.add(b.blocker_id === user.id ? b.blocked_id : b.blocker_id);
  const ok = new Map();
  for (const u of us.results) if (!fora.has(u.id) && u.id !== user.id && !u.suspended && !u.is_private && u.gostos_sugerir !== 0) ok.set(u.id, u);
  return ok;
}

/* a conta (só quando o guardado venceu ou não existe) */
async function calcula(env, user, meus, cols) {
  const reg = Number(user.region) || 0, st = [];
  for (const it of meus) {
    st.push(env.DB.prepare('SELECT user_id FROM gostos WHERE item = ? AND region = ?').bind(it, reg));
    st.push(env.DB.prepare('SELECT user_id FROM gostos WHERE item = ? AND region < ? ORDER BY region DESC LIMIT ?').bind(it, reg, OUTRAS_REG));
    st.push(env.DB.prepare('SELECT user_id FROM gostos WHERE item = ? AND region > ? ORDER BY region ASC LIMIT ?').bind(it, reg, OUTRAS_REG));
  }
  const res = await env.DB.batch(st);
  const c = new Map();
  meus.forEach((it, i) => {
    for (let k = 0; k < 3; k++) for (const r of res[i * 3 + k].results) {
      if (r.user_id === user.id) continue;
      const x = c.get(r.user_id) || { id: r.user_id, p: 0, m: [], r: k === 0 ? 1 : 0 };
      if (!x.m.includes(it)) { x.m.push(it); x.p += peso(it); }
      c.set(r.user_id, x);
    }
  });
  /* até 60 pessoas vão para a conferência (conta, seguir, bloqueio), 20 por vez: para quando ninguém de trás alcança mais as 10 primeiras */
  const top = [...c.values()].map((x) => ({ ...x, p: x.p + (x.r ? 3 : 0) })).sort((a, b) => b.p - a.p || b.m.length - a.m.length).slice(0, 60);
  const fun = FUNCOES.includes(user.role) ? user.role : null, extra = fun ? 2 : 0, ok = new Map();
  let lista = [];
  for (let n = 0; n < top.length;) {
    const lote = top.slice(n, n + LOTE); n += lote.length;
    for (const [id, u] of await filtra(env, user, lote.map((x) => x.id), cols)) ok.set(id, u);
    lista = top.slice(0, n).filter((x) => ok.has(x.id)).map((x) => ({ ...x, p: x.p + (fun && ok.get(x.id).role === fun ? extra : 0) }))
      .sort((a, b) => b.p - a.p || b.m.length - a.m.length).slice(0, SUG_MAX);
    const y = top[n], z = lista[SUG_MAX - 1];
    if (y && z && (z.p > y.p + extra || (z.p === y.p + extra && z.m.length >= y.m.length))) break;
  }
  for (const x of lista) x.m.sort((a, b) => peso(b) - peso(a));
  await env.DB.prepare('INSERT INTO gostos_sugestoes (user_id, lista, feito_em) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET lista = excluded.lista, feito_em = excluded.feito_em')
    .bind(user.id, JSON.stringify(lista), Date.now()).run();
  return { lista, ok };
}

/* Início: lê só o guardado (1 linha) + confere as até 10 pessoas; refaz a conta se passou de 12 horas */
export async function sugestoes(env, user, verdeCol) {
  const g = await env.DB.prepare('SELECT lista, feito_em FROM gostos_sugestoes WHERE user_id = ?').bind(user.id).first();
  const cols = `name, avatar, verified, ${verdeCol} AS verde`;
  let lista = null, ok = null;
  if (g && Date.now() - g.feito_em < SUG_VALE) { try { lista = JSON.parse(g.lista); } catch { lista = null; } }
  if (!lista) {
    const meus = (await env.DB.prepare('SELECT item FROM gostos WHERE user_id = ?').bind(user.id).all()).results.map((x) => x.item).filter((i) => GRUPO[i]);
    if (!meus.length) return { sem: true, people: [] };
    ({ lista, ok } = await calcula(env, user, meus, cols)); /* acabou de conferir: não confere de novo */
  }
  if (!lista.length) return { people: [] };
  /* veio do guardado: confere de novo, porque pode ter seguido, bloqueado ou fechado o perfil depois da conta */
  if (!ok) ok = await filtra(env, user, lista.map((x) => x.id), cols);
  const ppl = { people: lista.filter((x) => ok.has(x.id)).map((x) => { const u = ok.get(x.id); return { id: x.id, name: u.name, role: u.role, avatar: u.avatar || '', verified: !!u.verified, verde: u.verde || undefined, motivo: x.m.slice(0, x.r ? 2 : 3), regiao: !!x.r }; }) };
  ppl.people.sort((a, b) => (b.verde ? 1 : 0) - (a.verde ? 1 : 0)); /* quem tem plano primeiro (ordem estável: depois, a regra de hoje) */
  return ppl;
}
