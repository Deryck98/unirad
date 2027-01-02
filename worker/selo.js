/* Selo verde (planos Básico e Plus), Cortesia UniRad e vencimento. Nesta etapa NÃO há cobrança:
   não existe tela de compra; pedidos só entram pelo Painel (ou, no futuro, pela tela de assinar).
   Cores dos selos: azul = CRTR conferido pelo fundador; verde = plano pago ou Cortesia (e a conta oficial);
   amarelo = estudante. Anônimo nunca mostra selo. O verde só vale para quem tem o azul. */
import { ehOculto } from './anonimo.js';
import { notify } from './notify.js';
import { hasCursos, precoDestaque, destaquePago, destaqueDe, precoComPlus, avisaPedidoDestaque, SEM_CURSO } from './cursos.js';
/* pedidos.cheio (migração 0057): o preço cheio do Destaque quando o pedido teve o desconto do Plus. Antes dela, o desconto não é dado. */
let pedCheio = null;
const hasPedCheio = async (env) => { if (pedCheio === null) { try { await env.DB.prepare('SELECT cheio FROM pedidos LIMIT 0').all(); pedCheio = true; } catch { pedCheio = false; } } return pedCheio; };
import { hasCv } from './cv.js';

const DAY = 86400000;
const PRAZO = 30 * DAY;
const ROLE_EST = 'Estudante de Radiologia';
/* chave Pix do UniRad: o fundador cadastra no Painel (nunca fica no código). Só chave aleatória (formato da chave EVP do Pix), nunca CPF, telefone ou e-mail. */
const CFG_PIX = 'pix:chave';
const PIX_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function chavePix(env) { const r = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(CFG_PIX).first(); return r && PIX_RE.test(r.v) ? r.v.toLowerCase() : null; }
const BRT = -3 * 3600000; /* dia do vencimento contado no horário de Brasília */

/* Catálogo. Preço em centavos só para constar: nada é exibido nem cobrado agora.
   aberto: false = ninguém consegue pedir (o Básico abre quando suporte direto e agendar posts existirem;
   o Plus, quando houver benefício pronto). O vendedor de curso entra depois aqui, com produto 'curso'. */
export const PLANOS = {
  basico: { produto: 'selo', nome: 'Básico', centavos: 990, aberto: true }, /* Pix manual: o membro paga, toca em "Já paguei" e o fundador confere */
  plus: { produto: 'selo', nome: 'Plus', centavos: 1990, aberto: false, fechado: true } /* INTERRUPTOR DO PLUS: fechado pelo fundador. Na tela de planos ele aparece "Em breve", sem botão de assinar. Para abrir a venda: tirar fechado (só com aprovação do dono) */
};

let seloCols = false;
/* a migração 0038 já foi aplicada? (antes dela, tudo funciona como hoje, sem selo verde) */
export async function hasSelo(env) {
  if (!seloCols) { try { await env.DB.prepare('SELECT u.selo_ate, u.selo_plano, u.cortesia, (SELECT 1 FROM assinaturas LIMIT 0), (SELECT 1 FROM pedidos LIMIT 0) FROM users u LIMIT 0').all(); seloCols = true; } catch { /* ainda sem a migração */ } } return seloCols;
}
export const seloReady = () => seloCols;
/* coluna "verde" (0 ou 1) para as consultas que já leem o usuário: sem ler outra tabela.
   O selo some sozinho na hora do vencimento, porque a conta é feita na leitura. */
/* Valor do selo verde: "plano:letra" (ex.: "basico:T", "plus:N", "cortesia:T"; T técnico, N tecnólogo) ou vazio.
   O app mostra o selo verde NO LUGAR do azul e, ao tocar, explica o plano e que a pessoa é verificada. */
const ROLE_N = 'Tecnólogo em Radiologia';

/* Fundador UniRad: nível acima de todos os planos, só para UMA conta, a do fundador.
   Regra (a mesma da agenda de posts oficiais): o administrador mais antigo e não suspenso. Não existe botão, pedido,
   compra nem preço: o nível nunca é gravado em lugar nenhum, só é deduzido desta regra. Outro administrador não ganha.
   Guardado por 1 minuto em memória (1 leitura por minuto, no máximo, em cada instância do servidor). */
let fund = null, fundT = 0;
export async function carregaFundador(env, force = false) {
  if (!force && Date.now() - fundT < 60000) return fund;
  try {
    const r = await env.DB.prepare('SELECT id, role FROM users WHERE is_admin = 1 AND suspended = 0 ORDER BY created_at ASC LIMIT 1').first();
    fund = r ? { id: r.id, l: r.role === ROLE_N ? 'N' : 'T' } : null; fundT = Date.now();
  } catch { /* sem banco: fica o que já sabia */ }
  return fund;
}
export const ehFundador = (u) => !!(u && fund && (u.id || u.user_id) === fund.id);
export const idFundador = () => (fund ? fund.id : null);
const fundSql = (a) => (fund ? `WHEN ${a}.id = '${String(fund.id).replace(/'/g, "''")}' THEN 'fundador:${fund.l}' ` : '');
export const VERDE = (a) => {
  if (!seloCols) return 'NULL';
  const n = Date.now();
  if (fund) return `(CASE ${fundSql(a)}ELSE ${VERDE0(a, n)} END)`;
  return VERDE0(a, n);
};
const VERDE0 = (a, n) => {
  return `(CASE WHEN ${a}.verified = 1 AND (${a}.cortesia = 2 OR ${a}.selo_ate > ${n}) THEN (CASE WHEN ${a}.selo_ate > ${n} THEN ${a}.selo_plano ELSE 'cortesia' END) || ':' || (CASE WHEN ${a}.role = '${ROLE_N}' THEN 'N' ELSE 'T' END) END)`;
};
export const verdeDe = (u) => (seloCols && ehFundador(u) ? `fundador:${fund.l}` : verdeDe0(u));
const verdeDe0 = (u) => (u && u.verified && (u.cortesia === 2 || (u.selo_ate || 0) > Date.now()) ? `${(u.selo_ate || 0) > Date.now() ? u.selo_plano : 'cortesia'}:${u.role === ROLE_N ? 'N' : 'T'}` : null);
/* SELO EM TODO LUGAR (22/12/2026): uma só coluna com os três selos, lida na MESMA linha do usuário que a consulta já lê
   (junto do nome): "verificado|estudante|verde". Sem consulta extra por pessoa. seloDe() devolve só os campos que existem
   (verified, student, verde), no mesmo formato que o app já usa. Quem chama não usa em anônimo nem na conta oficial. */
export const SELO_COL = (a) => `(COALESCE(${a}.verified, 0) || '|' || (${a}.role = '${ROLE_EST}') || '|' || COALESCE(${VERDE(a)}, ''))`;
export const seloDe = (s) => { const [v, e, g] = String(s || '').split('|'); return { ...(v === '1' ? { verified: true } : {}), ...(e === '1' ? { student: true } : {}), ...(g && v === '1' ? { verde: g } : {}) }; };
/* autor do post mostrado no cartão do status (consulta com "s" = stories). Post anônimo: só o rótulo genérico, o mesmo do feed
   (Estudante/Profissional anônimo na própria região; só "Anônimo" no Brasil todo), e nunca a foto. Buscas pela chave primária de posts e users. */
export const P_AUTOR = `(SELECT CASE WHEN p.official = 1 THEN 'UniRad' WHEN p.anon = 1 THEN CASE WHEN p.scope <> 'regiao' OR p.community_id IS NOT NULL THEN 'Anônimo' WHEN EXISTS (SELECT 1 FROM users pu WHERE pu.id = p.user_id AND pu.role = '${ROLE_EST}') THEN 'Estudante anônimo' ELSE 'Profissional anônimo' END ELSE p.author_name END FROM posts p WHERE p.id = s.post_id)`;
export const P_AVATAR = '(SELECT CASE WHEN p.official = 1 OR p.anon = 1 THEN NULL ELSE pu.avatar END FROM posts p JOIN users pu ON pu.id = p.user_id WHERE p.id = s.post_id)';
/* opções da enquete do post, para o cartão do status (até 4, só o texto; sem votos) */
export const enqDe = (v) => { try { const o = v ? JSON.parse(v) : null; return Array.isArray(o) ? o.slice(0, 4).map((y) => String(y).slice(0, 40)) : null; } catch { return null; } };
/* só acrescenta o campo quando é verde: para quem não tem, a resposta fica igual à de antes */
export const comVerde = (o, v) => (v ? { ...o, verde: v } : o);
/* selo verde de quem comentou: lê só quem tem assinatura (poucas linhas), não todo autor de comentário */
export async function verdesDe(env, ids) {
  const out = new Map(), list = [...new Set(ids)].filter(Boolean).slice(0, 200);
  if (!seloCols || !list.length) return out;
  if (fund && list.includes(fund.id)) out.set(fund.id, `fundador:${fund.l}`); /* o fundador não tem assinatura: vem da regra */
  try {
    const r = await env.DB.prepare(`SELECT u.id, ${VERDE('u')} AS v FROM assinaturas a JOIN users u ON u.id = a.user_id WHERE a.produto = 'selo' AND a.user_id IN (${list.map(() => '?').join(',')})`).bind(...list).all();
    for (const x of r.results) if (x.v) out.set(x.id, x.v);
  } catch { /* sem o selo: comentário como hoje */ }
  return out;
}
/* plano que vale agora: o pago enquanto não vence; depois, a Cortesia (Básico, sem data) se a pessoa tiver.
   O fundador está sempre no nível 'fundador', acima de todos. */
export const planoAtual = (u) => (ehFundador(u) ? 'fundador' : planoAtual0(u));
const planoAtual0 = (u) => (!u || !u.verified ? null : (u.selo_ate || 0) > Date.now() ? u.selo_plano : u.cortesia === 2 ? 'basico' : null);
/* ORDEM dos níveis. Todo benefício de plano deve ser liberado SÓ por temPlano(u, 'plano mínimo'), nunca comparando
   o nome do plano direto: assim o fundador (acima de todos) já recebe qualquer benefício novo, de qualquer plano
   (inclusive dos que ainda vão existir), sem mexer de novo. Plano novo: acrescente aqui e em PLANOS. */
const NIVEL = { basico: 1, plus: 2 };
/* o Plus só abre com os três benefícios funcionando: prioridade na busca (sempre), currículo e contador (migração 0048) */
export async function planoAberto(env, k) { return !!PLANOS[k] && !PLANOS[k].fechado && (PLANOS[k].aberto || (k === 'plus' && (await hasCv(env)))); }
/* busca de pessoas: quem tem o Plus (e o Fundador, pela regra de sempre) vem primeiro; ninguém é escondido */
export const PLUS_SQL = (a) => {
  if (!seloCols) return '0';
  return `(CASE ${fund ? `WHEN ${a}.id = '${String(fund.id).replace(/'/g, "''")}' THEN 1 ` : ''}WHEN ${a}.verified = 1 AND ${a}.selo_plano = 'plus' AND ${a}.selo_ate > ${Date.now()} THEN 1 ELSE 0 END)`;
};
export const temPlano = (u, minimo) => ehFundador(u) || (NIVEL[planoAtual(u)] || 0) >= (NIVEL[minimo] || Infinity);
/* o que a própria pessoa vê sobre o selo dela (no /api/me) */
export function meuSelo(u) {
  if (!seloCols || !u) return undefined;
  if (ehFundador(u)) return { verde: true, plano: 'fundador', ate: null, fundador: true }; /* para sempre: sem data, aviso, pedido nem preço */
  const pago = (u.selo_ate || 0) > Date.now();
  if (!u.verified || (!pago && !u.cortesia)) return undefined;
  return { verde: !!verdeDe(u), plano: planoAtual(u), ate: pago ? u.selo_ate : null, cortesia: u.cortesia === 2, convite: u.cortesia === 1 };
}

/* soma 1 mês de calendário (31/01 vira 28 ou 29/02) */
export function addMonth(ms, n = 1) {
  const d = new Date(ms), day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}
/* código curto do pedido para a descrição do Pix: UR- e 4 letras ou números, sem os que se confundem (0, O, 1, I) */
const ALF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/* código que a pessoa vê ANTES de pagar (para pôr na descrição do Pix) e que vira o id do pedido em "Já paguei":
   sai da conta da pessoa + quantos pedidos ela já tem, então é o mesmo nas duas telas e muda a cada pedido novo.
   Sem coluna nova. Se por acaso já existir (outra pessoa), o pedido ganha um código sorteado e a tela mostra o novo. */
export async function codigoDe(uid, n) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`unirad-pedido:${uid}:${n}`)));
  return 'UR-' + [...h.slice(0, 4)].map((b) => ALF[b & 31]).join('');
}
export const novoCodigo = () => 'UR-' + [...crypto.getRandomValues(new Uint8Array(4))].map((b) => ALF[b & 31]).join('');
const dataBR = (ms) => new Date(ms + BRT).toISOString().slice(0, 10).split('-').reverse().slice(0, 2).join('/');

/* Subir do Básico para o Plus (decisão do dono, opção a): os dias que faltam do Básico PAGO viram dias de Plus, na
   proporção do preço (9,90 / 19,90). Os dias do mês grátis não convertem: o Plus começa no dia da confirmação, mais os
   dias convertidos. Ex.: faltam 20 dias de Básico pago → viram 9 dias de Plus (20 × 9,90 ÷ 19,90 = 9,9, para baixo). */
export function trocaPlus(u, gratisEm, now = Date.now()) {
  if (u.selo_plano !== 'basico' || !((u.selo_ate || 0) > now)) return null;
  const fimGratis = gratisEm ? gratisEm + PRAZO : 0, desde = Math.max(now, fimGratis);
  const diasBasico = Math.floor((u.selo_ate - now) / DAY), diasPagos = Math.max(0, Math.floor((u.selo_ate - desde) / DAY));
  return { diasBasico, diasPagos, diasGratis: Math.max(0, diasBasico - diasPagos), diasPlus: Math.floor((diasPagos * PLANOS.basico.centavos) / PLANOS.plus.centavos) };
}

/* Ativar ou renovar um plano pago: soma meses a partir do fim do prazo atual (se ainda não venceu) ou de hoje.
   Grava tudo junto (assinatura, cópia no usuário e o pedido): ou tudo, ou nada. */
async function ativar(env, H, uid, plano, { meses = 1, gratis = false, pedido = null } = {}) {
  if (!PLANOS[plano] || PLANOS[plano].produto !== 'selo') throw H.bad('Plano desconhecido.');
  if (ehFundador({ id: uid })) throw new H.HttpError(409, FUND_TEM);
  const u = await env.DB.prepare('SELECT verified, role, suspended, selo_ate, selo_plano, cortesia FROM users WHERE id = ?').bind(uid).first();
  if (!u) throw new H.HttpError(404, 'Conta não encontrada.');
  if (!u.verified) throw new H.HttpError(409, 'O selo verde só pode ser dado para quem já tem o selo azul.');
  const a = await env.DB.prepare("SELECT gratis_em FROM assinaturas WHERE user_id = ? AND produto = 'selo'").bind(uid).first();
  if (gratis && a && a.gratis_em) throw new H.HttpError(409, 'Esta pessoa já usou o mês grátis.');
  const now = Date.now(), tr = plano === 'plus' && !gratis ? trocaPlus(u, a && a.gratis_em, now) : null;
  /* 30 dias por mês pago (ou o grátis), a partir do fim do prazo atual; do Básico para o Plus, a partir de hoje + dias convertidos */
  const ate = (tr ? now + tr.diasPlus * DAY : Math.max(now, u.selo_ate || 0)) + PRAZO * meses;
  const base = u.cortesia === 2 ? 'cortesia' : null;
  const st = [
    env.DB.prepare(`INSERT INTO assinaturas (user_id, produto, plano, vence_em, base, gratis_em, avisado, criado_em, atualizado_em) VALUES (?, 'selo', ?, ?, ?, ?, NULL, ?, ?)
      ON CONFLICT (user_id, produto) DO UPDATE SET plano = excluded.plano, vence_em = excluded.vence_em, base = excluded.base, gratis_em = COALESCE(assinaturas.gratis_em, excluded.gratis_em), avisado = NULL, atualizado_em = excluded.atualizado_em`)
      .bind(uid, plano, ate, base, gratis ? now : null, now, now),
    env.DB.prepare('UPDATE users SET selo_ate = ?, selo_plano = ? WHERE id = ?').bind(ate, plano, uid)
  ];
  if (pedido) st.push(pedido);
  await env.DB.batch(st);
  return tr ? Object.assign(new Number(ate), { troca: tr }) : ate;
}

/* pedido criado pelo fundador (Renovar no Painel: por exemplo, quem pagou fora do app). Fica registrado como ativado. */
async function pedidoNovo(env, uid, plano, by, { gratis = false, situacao = 'aguardando' } = {}) {
  for (let i = 0; i < 5; i++) {
    const id = novoCodigo();
    if (await env.DB.prepare('SELECT 1 AS x FROM pedidos WHERE id = ?').bind(id).first()) continue;
    const now = Date.now(), done = situacao !== 'aguardando';
    return { id, st: env.DB.prepare('INSERT INTO pedidos (id, user_id, produto, plano, meses, centavos, gratis, situacao, criado_em, resolvido_em, resolvido_por) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)')
      .bind(id, uid, PLANOS[plano].produto, plano, gratis ? 0 : PLANOS[plano].centavos, gratis ? 1 : 0, situacao, now, done ? now : null, done ? by : null) };
  }
  throw new Error('código de pedido');
}

const AVISO = {
  v5: (plus) => (plus ? 'Seu Plus vence em 5 dias. O selo verde da sua Cortesia continua.' : 'Seu selo verde vence em 5 dias.'),
  v0: (plus) => (plus ? 'Seu Plus vence hoje. O selo verde da sua Cortesia continua.' : 'Seu selo verde vence hoje.'),
  vx: (plus) => (plus ? 'Seu Plus venceu. Você continua com o selo verde da Cortesia.' : 'Seu selo verde venceu e saiu do seu perfil.')
};
const ORDEM = { v5: 1, v0: 2, vx: 3 };

/* Avisos de vencimento no sino (1 vez por dia, junto da pergunta do dia): 5 dias antes, no dia e depois de vencer.
   Só para plano pago. Cortesia não vence e não recebe aviso. Lê só as assinaturas perto do vencimento (pelo índice). */
export async function avisosSelo(env, now = Date.now()) {
  if (!(await hasSelo(env))) return 0;
  const rows = await env.DB.prepare("SELECT a.user_id, a.plano, a.vence_em, a.base, a.avisado, u.verified, u.suspended FROM assinaturas a JOIN users u ON u.id = a.user_id WHERE a.produto = 'selo' AND a.vence_em BETWEEN ? AND ? AND COALESCE(a.avisado, '') <> 'vx'")
    .bind(now - 40 * DAY, now + 5 * DAY).all();
  const fimHoje = Math.floor((now + BRT) / DAY) * DAY + DAY - BRT;
  let n = 0;
  for (const r of rows.results) {
    if (r.suspended || ehFundador(r)) continue; /* o fundador nunca recebe aviso de vencimento */
    const st = r.vence_em <= now ? 'vx' : r.vence_em < fimHoje ? 'v0' : 'v5';
    if ((ORDEM[r.avisado] || 0) >= ORDEM[st]) continue;
    const plus = r.base === 'cortesia';
    await env.DB.prepare("UPDATE assinaturas SET avisado = ? WHERE user_id = ? AND produto = 'selo'").bind(st, r.user_id).run();
    await notify(env, { to: r.user_id, type: 'selo' + st.slice(1), snippet: AVISO[st](plus) }).catch(() => {});
    n++;
  }
  return n;
}

/* quem pode comprar o selo: só quem já tem o selo azul (técnico ou tecnólogo conferido). Estudante, conta não conferida,
   o fundador (já tem tudo) e a conta oficial (não é uma pessoa: nunca chega aqui) não compram. Devolve o motivo, ou null. */
const podeSelo = (u) => (ehFundador(u) ? FUND_TEM : u.role === ROLE_EST ? 'O selo verde é para técnicos e tecnólogos com o CRTR conferido.' : !u.verified ? 'O selo verde é para quem já tem o selo azul. Ele chega depois que a equipe do UniRad confere o seu CRTR.' : u.suspended ? 'Conta suspensa.' : null);
const FUND_TEM = 'A conta do fundador já tem todos os benefícios, para sempre. Não precisa de plano nem de Cortesia.';
/* rotas do Painel (só o fundador) e da própria pessoa */
export async function seloApi(req, env, user, p, m, H) {
  if (!p.startsWith('/api/selo') && !p.startsWith('/api/admin/selos')) return null;
  if (!(await hasSelo(env))) throw H.bad('Os selos ainda não estão ligados. Falta aplicar a migração 0038.');
  const now = Date.now();

  /* Cortesia UniRad: a própria pessoa resgata, depois que o fundador marcou a conta */
  if (p === '/api/selo/cortesia' && m === 'POST') {
    if (ehFundador(user)) throw new H.HttpError(409, FUND_TEM);
    const u = await env.DB.prepare('SELECT verified, cortesia, selo_ate FROM users WHERE id = ?').bind(user.id).first();
    if (!u || u.cortesia !== 1) throw new H.HttpError(403, u && u.cortesia === 2 ? 'Você já resgatou a sua Cortesia.' : 'Esta conta não tem Cortesia para resgatar.');
    if (!u.verified) throw new H.HttpError(409, 'A Cortesia fica disponível depois que o seu CRTR for conferido.');
    const pago = (u.selo_ate || 0) > now;
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET cortesia = 2 WHERE id = ? AND cortesia = 1').bind(user.id),
      pago
        ? env.DB.prepare("UPDATE assinaturas SET base = 'cortesia', atualizado_em = ? WHERE user_id = ? AND produto = 'selo'").bind(now, user.id)
        : env.DB.prepare(`INSERT INTO assinaturas (user_id, produto, plano, vence_em, base, avisado, criado_em, atualizado_em) VALUES (?, 'selo', 'cortesia', NULL, NULL, NULL, ?, ?)
            ON CONFLICT (user_id, produto) DO UPDATE SET plano = 'cortesia', vence_em = NULL, base = NULL, avisado = NULL, atualizado_em = excluded.atualizado_em`).bind(user.id, now, now)
    ]);
    return H.json({ ok: true });
  }
  /* Tela de compra (Perfil › Selo Básico; Meus cursos › Destaque): o que a pessoa pode fazer agora */
  if (p === '/api/selo/compra' && m === 'GET') {
    const [a, pe, pe2] = await env.DB.batch([
      env.DB.prepare("SELECT gratis_em FROM assinaturas WHERE user_id = ? AND produto = 'selo'").bind(user.id),
      env.DB.prepare("SELECT id, produto, plano, centavos, criado_em FROM pedidos WHERE user_id = ? AND situacao = 'aguardando' AND produto <> 'loja' ORDER BY criado_em DESC LIMIT 1").bind(user.id),
      env.DB.prepare('SELECT COUNT(*) AS n FROM pedidos WHERE user_id = ?').bind(user.id) /* índice idx_pedidos_user */
    ]);
    const cur = (await hasCursos(env)) && user.role !== ROLE_EST;
    const ped = pe.results[0];
    return H.json({
      chave: await chavePix(env), pode: podeSelo(user), gratis: !a.results.length, plano: planoAtual(user), ate: (user.selo_ate || 0) > now ? user.selo_ate : null, cortesia: user.cortesia === 2,
      planos: Object.fromEntries((await Promise.all(Object.entries(PLANOS).map(async ([k, x]) => [k, x, await planoAberto(env, k)]))).filter((e) => e[2]).map(([k, x]) => [k, { nome: x.nome, centavos: x.centavos }])),
      /* vitrine: todos os planos, para a pessoa conhecer (o fechado aparece "Em breve", sem nenhum caminho de compra) */
      vitrine: await Promise.all(Object.entries(PLANOS).map(async ([k, x]) => ({ k, nome: x.nome, centavos: x.centavos, aberto: await planoAberto(env, k) }))),
      codigo: await codigoDe(user.id, (pe2.results[0] || {}).n || 0),
      pedido: ped ? { id: ped.id, produto: ped.produto, plano: ped.plano, centavos: ped.centavos, t: ped.criado_em } : null,
      ...(trocaPlus(user, a.results[0] && a.results[0].gratis_em, now) ? { troca: trocaPlus(user, a.results[0] && a.results[0].gratis_em, now) } : {}),
      ...(cur ? { destaque: await (async () => { const c = await precoDestaque(env), plus = temPlano(user, 'plus') && c != null && (await hasPedCheio(env)); return { centavos: plus ? precoComPlus(c) : c, ...(plus ? { cheio: c, descontoPlus: true } : { convitePlus: c != null && precoComPlus(c) }), ...(await destaqueDe(env, user.id)) }; })() } : {})
    });
  }
  /* 1 mês grátis do Básico: uma única vez por pessoa, na primeira ativação (quem já teve qualquer plano não ganha) */
  if (p === '/api/selo/gratis' && m === 'POST') {
    const nao = podeSelo(user); if (nao) throw new H.HttpError(403, nao);
    if (await env.DB.prepare("SELECT 1 AS x FROM assinaturas WHERE user_id = ? AND produto = 'selo'").bind(user.id).first()) throw new H.HttpError(409, 'Você já usou o mês grátis.');
    const pe = await pedidoNovo(env, user.id, 'basico', user.id, { gratis: true, situacao: 'ativado' });
    const ate = await ativar(env, H, user.id, 'basico', { gratis: true, pedido: pe.st });
    await notify(env, { to: user.id, type: 'selook', snippet: `Seu mês grátis do selo Básico está ativo até ${dataBR(ate)}.` }).catch(() => {});
    return H.json({ ok: true, ate });
  }
  /* "Já paguei": cria o pedido aguardando a conferência do fundador. Um pedido aberto por pessoa de cada vez. */
  if (p === '/api/selo/pedido' && m === 'POST') {
    const b = await H.readJson(req), plano = String(b.plano || '');
    const pagador = String(b.pagador || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    let centavos, produto, cheio = null;
    if (plano === 'destaque') {
      if (user.role === ROLE_EST) throw new H.HttpError(403, 'Estudante não vende cursos.');
      if (!(await hasCursos(env))) throw new H.HttpError(409, 'Em breve.');
      centavos = await precoDestaque(env); produto = 'curso';
      if (centavos == null) throw new H.HttpError(409, 'O preço do Destaque ainda não foi definido. Em breve.');
      /* Plus ativo no momento do pedido: metade do preço do Painel. A renovação depois do Plus vencer volta ao preço cheio. */
      if (temPlano(user, 'plus') && (await hasPedCheio(env))) { cheio = centavos; centavos = precoComPlus(centavos); }
      const dd = await destaqueDe(env, user.id); if (dd.semCurso) throw new H.HttpError(409, SEM_CURSO);
      if (!dd.gratisUsado) throw new H.HttpError(409, 'Seu primeiro mês de Destaque é grátis: toque em "Quero o mês grátis".');
    } else {
      const pl = PLANOS[plano];
      if (!pl || !(await planoAberto(env, plano))) throw new H.HttpError(403, 'Este plano ainda não está aberto. Em breve.');
      const nao = podeSelo(user); if (nao) throw new H.HttpError(403, nao);
      if (plano === 'basico' && user.cortesia === 2) throw new H.HttpError(409, 'Você já tem o Básico para sempre, pela Cortesia UniRad.');
      if (!(await env.DB.prepare("SELECT 1 AS x FROM assinaturas WHERE user_id = ? AND produto = 'selo'").bind(user.id).first())) throw new H.HttpError(409, 'Você ainda tem 1 mês grátis: toque em "Começar 1 mês grátis".');
      centavos = pl.centavos; produto = pl.produto;
    }
    if (!(await chavePix(env))) throw new H.HttpError(409, 'O pagamento por Pix ainda não está aberto. Em breve.');
    if (pagador && pagador.length < 3) throw H.bad('Escreva o nome como aparece no Pix, ou deixe em branco.'); /* nome opcional */
    if (await env.DB.prepare("SELECT 1 AS x FROM pedidos WHERE user_id = ? AND situacao = 'aguardando' AND produto <> 'loja' LIMIT 1").bind(user.id).first()) throw new H.HttpError(409, 'Você já tem um pagamento aguardando a conferência. Assim que ele for conferido, você recebe um aviso.');
    const nPed = await env.DB.prepare('SELECT COUNT(*) AS n FROM pedidos WHERE user_id = ?').bind(user.id).first(); /* índice idx_pedidos_user */
    for (let i = 0; i < 5; i++) {
      const id = i === 0 ? await codigoDe(user.id, (nPed && nPed.n) || 0) : novoCodigo(); /* o mesmo código que a tela do Pix mostrou */
      if (await env.DB.prepare('SELECT 1 AS x FROM pedidos WHERE id = ?').bind(id).first()) continue;
      if (cheio != null) await env.DB.prepare("INSERT INTO pedidos (id, user_id, produto, plano, meses, centavos, gratis, pagador, situacao, criado_em, cheio) VALUES (?, ?, ?, ?, 1, ?, 0, ?, 'aguardando', ?, ?)").bind(id, user.id, produto, plano, centavos, pagador, now, cheio).run();
      else await env.DB.prepare("INSERT INTO pedidos (id, user_id, produto, plano, meses, centavos, gratis, pagador, situacao, criado_em) VALUES (?, ?, ?, ?, 1, ?, 0, ?, 'aguardando', ?)").bind(id, user.id, produto, plano, centavos, pagador, now).run();
      if (produto === 'curso') await avisaPedidoDestaque(env, user.id);
      return H.json({ ok: true, pedido: { id, produto, plano, centavos, ...(cheio != null ? { cheio } : {}), t: now } }, 201);
    }
    throw new Error('código de pedido');
  }

  if (!p.startsWith('/api/admin/selos')) return null;
  if (!user.is_admin) throw new H.HttpError(403, 'Só o fundador mexe nos selos.');

  /* aba Selos do Painel: pedidos aguardando, quem tem selo (e quando vence), vencidos e Cortesias marcadas */
  if (p === '/api/admin/selos' && m === 'GET') {
    const [ped, as, marc] = await env.DB.batch([
      env.DB.prepare(`SELECT p.id, p.user_id, p.produto, p.plano, p.centavos, ${(await hasPedCheio(env)) ? 'p.cheio' : 'NULL AS cheio'}, p.gratis, p.pagador, p.criado_em, u.name, u.avatar, u.verified FROM pedidos p JOIN users u ON u.id = p.user_id WHERE p.situacao = 'aguardando' AND p.produto <> 'loja' ORDER BY p.criado_em LIMIT 100`),
      env.DB.prepare("SELECT a.user_id, a.plano, a.vence_em, a.base, a.gratis_em, a.avisado, u.name, u.avatar, u.verified, u.role, u.selo_plano, u.cortesia, u.selo_ate, (u.suspended = 1 AND NOT " + ehOculto('u.id') + ") AS suspended FROM assinaturas a JOIN users u ON u.id = a.user_id WHERE a.produto = 'selo' ORDER BY a.vence_em IS NOT NULL, a.vence_em LIMIT 500"),
      env.DB.prepare('SELECT id, name, avatar, verified FROM users WHERE cortesia = 1 ORDER BY name LIMIT 50')
    ]);
    const com = [], vencidos = [];
    for (const r of as.results) {
      const cort = r.cortesia === 2, pago = (r.selo_ate || 0) > now;
      const it = { id: r.user_id, name: r.name, avatar: r.avatar || '', blue: !!r.verified, verde: verdeDe(r), plano: pago ? r.plano : cort ? 'cortesia' : r.plano, ate: pago ? r.selo_ate : null, cortesia: cort, gratis: !!r.gratis_em, suspenso: !!r.suspended };
      if (cort || pago) com.push(it); else if (r.vence_em && r.vence_em > now - 60 * DAY) vencidos.push({ ...it, ate: r.vence_em });
    }
    com.sort((a, b) => (a.ate || Infinity) - (b.ate || Infinity));
    vencidos.sort((a, b) => b.ate - a.ate);
    return H.json({
      chave: await chavePix(env),
      pedidos: ped.results.map((r) => ({ id: r.id, user: r.user_id, name: r.name, avatar: r.avatar || '', blue: !!r.verified, produto: r.produto, plano: r.plano, centavos: r.centavos, ...(r.cheio ? { cheio: r.cheio, descontoPlus: true } : {}), gratis: !!r.gratis, pagador: r.pagador || '', t: r.criado_em })),
      com, vencidos, marcadas: marc.results.map((r) => ({ id: r.id, name: r.name, avatar: r.avatar || '', blue: !!r.verified })),
      vence7: com.filter((x) => x.ate && x.ate - now <= 7 * DAY).length
    });
  }
  /* chave Pix do UniRad (só chave aleatória). Vazia: a compra mostra "Em breve". */
  if (p === '/api/admin/selos/pix' && m === 'PUT') {
    const c = String((await H.readJson(req)).chave || '').trim();
    if (!c) { await env.DB.prepare('DELETE FROM config WHERE k = ?').bind(CFG_PIX).run(); return H.json({ ok: true, chave: null }); }
    if (!PIX_RE.test(c)) throw H.bad('Use a chave aleatória do Pix (32 letras e números, com 4 tracinhos). Não use CPF, telefone nem e-mail.');
    await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(CFG_PIX, c.toLowerCase()).run();
    return H.json({ ok: true, chave: c.toLowerCase() });
  }
  const b = m === 'POST' ? await H.readJson(req) : {};
  const uid = String(b.id || '');
  /* Ativar ou Recusar um pedido */
  if (p === '/api/admin/selos/pedido' && m === 'POST') {
    const pe = await env.DB.prepare('SELECT id, user_id, produto, plano, meses, centavos, gratis, situacao FROM pedidos WHERE id = ?').bind(uid).first();
    if (!pe || pe.produto === 'loja') throw new H.HttpError(404, 'Pedido não encontrado.');
    if (pe.situacao !== 'aguardando') throw new H.HttpError(409, 'Este pedido já foi resolvido.');
    const nomeP = pe.produto === 'curso' ? 'Destaque' : (PLANOS[pe.plano] || {}).nome || pe.plano;
    if (b.acao === 'recusar') {
      const motivo = String(b.motivo || '').replace(/\s+/g, ' ').trim().slice(0, 140);
      if (motivo.length < 3) throw H.bad('Escreva o motivo, em poucas palavras.');
      await env.DB.prepare("UPDATE pedidos SET situacao = 'recusado', resolvido_em = ?, resolvido_por = ? WHERE id = ? AND situacao = 'aguardando'").bind(now, user.id, pe.id).run();
      await notify(env, { to: pe.user_id, type: pe.produto === 'curso' ? 'notice' : 'selorec', snippet: `Seu pagamento do ${nomeP} (${pe.id}) não foi confirmado: ${motivo}` }).catch(() => {});
      return H.json({ ok: true });
    }
    if (b.acao !== 'ativar') throw H.bad('Ação desconhecida.');
    const pago = env.DB.prepare("UPDATE pedidos SET situacao = 'ativado', resolvido_em = ?, resolvido_por = ? WHERE id = ?").bind(now, user.id, pe.id);
    if (pe.produto === 'curso') {
      const ate = await destaquePago(env, pe.user_id, pago);
      await notify(env, { to: pe.user_id, type: 'notice', snippet: `Pagamento confirmado: seus cursos ficam em Destaque até ${dataBR(ate)}.` }).catch(() => {});
      return H.json({ ok: true, ate });
    }
    const r = await ativar(env, H, pe.user_id, pe.plano, { meses: pe.meses || 1, gratis: !!pe.gratis, pedido: pago }), ate = Number(r), tr = r.troca;
    const extra = tr && tr.diasPlus ? ` (inclui ${tr.diasPlus} ${tr.diasPlus === 1 ? 'dia' : 'dias'} que vieram do seu Básico)` : '';
    await notify(env, { to: pe.user_id, type: 'selook', snippet: `Pagamento confirmado: seu ${nomeP} está ativo até ${dataBR(ate)}${extra}.` }).catch(() => {});
    return H.json({ ok: true, ate, ...(tr ? { troca: tr } : {}) });
  }
  if (!uid) throw H.bad('Escolha a pessoa.');
  if (ehFundador({ id: uid })) throw new H.HttpError(409, FUND_TEM); /* renovar, lembrar, tirar ou marcar Cortesia: nada se aplica */
  /* Renovar 1 mês (por exemplo, quem pagou fora do app). Cortesia não renova: não vence. */
  if (p === '/api/admin/selos/renovar' && m === 'POST') {
    const u = await env.DB.prepare('SELECT selo_plano, selo_ate, cortesia FROM users WHERE id = ?').bind(uid).first();
    if (!u) throw new H.HttpError(404, 'Conta não encontrada.');
    const plano = PLANOS[b.plano] ? b.plano : PLANOS[u.selo_plano] ? u.selo_plano : 'basico';
    if (u.cortesia === 2 && plano === 'basico') throw new H.HttpError(409, 'Quem tem Cortesia já tem o Básico para sempre. Não precisa renovar.');
    /* ate: o vencimento que o Painel mostrava. Se já mudou, este mês já foi dado (tentar de novo não dá dois meses) */
    if (b.ate && u.selo_ate > now && u.selo_ate !== b.ate) return H.json({ ok: true, ate: u.selo_ate, dup: true });
    const pe = await pedidoNovo(env, uid, plano, user.id, { situacao: 'ativado' });
    const ate = await ativar(env, H, uid, plano, { pedido: pe.st });
    await notify(env, { to: uid, type: 'selook', snippet: `Seu selo verde está ativo até ${dataBR(ate)}.` }).catch(() => {});
    return H.json({ ok: true, ate, pedido: pe.id });
  }
  /* Lembrar: manda um aviso no sino agora, com o botão Renovar */
  if (p === '/api/admin/selos/lembrar' && m === 'POST') {
    const u = await env.DB.prepare('SELECT selo_ate FROM users WHERE id = ?').bind(uid).first();
    if (!u || !u.selo_ate) throw new H.HttpError(409, 'Esta pessoa não tem plano pago com data para lembrar.');
    await notify(env, { to: uid, type: 'selolemb', snippet: u.selo_ate > now ? `Seu selo verde vence em ${dataBR(u.selo_ate)}.` : `Seu selo verde venceu em ${dataBR(u.selo_ate)}.` });
    return H.json({ ok: true });
  }
  /* Tirar selo: some na hora (plano pago e Cortesia). Os dados antigos (pedidos, mês grátis) ficam guardados. */
  if (p === '/api/admin/selos/tirar' && m === 'POST') {
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET selo_ate = NULL, selo_plano = NULL, cortesia = NULL WHERE id = ?').bind(uid),
      env.DB.prepare("UPDATE assinaturas SET vence_em = CASE WHEN vence_em IS NULL OR vence_em > ? THEN ? ELSE vence_em END, base = NULL, avisado = 'vx', atualizado_em = ? WHERE user_id = ? AND produto = 'selo'").bind(now, now, now, uid)
    ]);
    return H.json({ ok: true });
  }
  /* Cortesia UniRad: o fundador marca (a pessoa resgata sozinha pelo Perfil) ou desmarca antes do resgate */
  if (p === '/api/admin/selos/cortesia' && m === 'POST') {
    const u = await env.DB.prepare('SELECT verified, role, cortesia, is_admin FROM users WHERE id = ?').bind(uid).first();
    if (!u) throw new H.HttpError(404, 'Conta não encontrada.');
    if (b.on) {
      if (!u.verified) throw new H.HttpError(409, 'A Cortesia só pode ser marcada para quem já tem o selo azul.');
      if (u.cortesia) throw new H.HttpError(409, u.cortesia === 2 ? 'Esta pessoa já resgatou a Cortesia.' : 'Esta pessoa já está marcada.');
      await env.DB.prepare('UPDATE users SET cortesia = 1 WHERE id = ? AND cortesia IS NULL').bind(uid).run();
      await notify(env, { to: uid, type: 'cortesia', snippet: 'Você ganhou um presente do UniRad. Toque para ver.' }).catch(() => {});
    } else {
      if (u.cortesia === 2) throw new H.HttpError(409, 'Esta pessoa já resgatou. Para tirar, use "Tirar selo".');
      await env.DB.prepare('UPDATE users SET cortesia = NULL WHERE id = ? AND cortesia = 1').bind(uid).run();
    }
    return H.json({ ok: true });
  }
  return null;
}
