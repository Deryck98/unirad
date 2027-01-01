/* PATROCINADO: anúncio no Início (publicação, curso ou produto da Loja) e no status, Painel do anunciante, conferência do
   UniRad e o endereço do botão do status.
   - UM anúncio só: um conteúdo, um botão, uma conferência. Ele mesmo aparece no Início e no status (o status é montado na hora, a
     partir do anúncio: não existe linha em `stories`, por isso não vence em 24 h nem se repete). Vídeo aparece só no status.
   - Sem tabela nem coluna nova. `onde` guarda a região e, depois de "|", o lugar: "|i" só Início, "|s" só status, nada = os dois
     (é o caso dos anúncios criados antes). Vídeo: tipo 'video', alvo "vídeo|capa|segundos"; na Loja, destino "loja:<produto>".
     Em anuncio_dias, "<id>" soma o Início e "<id>:s" soma o status.
   - Nada entra no ar sem o UniRad aprovar. Editou a publicação ou mudou o destino: volta para a fila.
   - Cada pessoa: até 5 aparições de anúncio por dia, somando Início e status, e nunca o que ocultou. Só viu: o mesmo anunciante
     uma vez por dia no Início e uma no status, contados em separado. Curtiu, comentou, abriu ou tocou no botão: aquele anúncio pode aparecer até 3 vezes no dia, somando os dois.
   - Só conta quem viu de verdade (medido no aparelho, app.js): metade do cartão na tela por 1 s no Início; 2,5 s no status.
   - Quem anuncia também vê o próprio anúncio, no mesmo sorteio (a conta UniRad, atuando como UniRad, também). O que o dono vê ou toca
     não soma em anuncio_dias: o painel só conta gente de fora.
   - Status com botão feito no editor: soma nas 5, mas segue a regra da fileira (até 5 anunciantes por vez, anuncio.js), não some por causa delas.
   - Sorteio: atividade, região e denúncias mudam um pouco a chance; com 3 anunciantes ou mais, ninguém passa de 4 em cada 10
     aparições; 1 em cada 5 vagas é de quem apareceu menos hoje. A conta oficial entra nas mesmas regras.
   - Alcance (pessoas diferentes): na linha da própria pessoa, junto de `ocultos`, "a:anúncio:último dia:primeiro dia:vezes", por 30 dias.
     Vai na mesma gravação da aparição. O painel só recebe a soma.
   - Quem anuncia vê só totais. O que a pessoa publica como anônima não entra em conta nenhuma.
   Custo no D1: a lista de anúncios no ar (idx_anuncios_estado) fica 3 minutos na memória. Por abertura do feed: 1 linha da pessoa,
   os bloqueios e os cartões (tudo pela chave); a fileira de status faz a mesma conta. Painel do anunciante: uma leitura de anuncio_pessoas
   (1 linha por pessoa que já viu anúncio) serve a todos e fica até 15 minutos na memória. Cada anúncio visto: 2 gravações (a linha da pessoa e o total do dia); toque: 2; curtir, comentar ou abrir: 1, só na primeira vez. */
import { VENDA_TEXTOS, VENDA_DIA_MAX, linkCurto, zapVenda, zapLink, botaoAnuncio } from '../limites.js';
import { SELO_COL, seloDe } from './selo.js';
import { notify } from './notify.js';
import { videoDoStatus, guardaVideo, tiraVideo } from './statusvideo.js';
const DAY = 86400000, OFC = 'unirad', ID = /^[0-9a-f-]{36}$/, POR_DIA = 5, VEZES = 3, POUCOS = 5, DEN_MAX = 3, CACHE = 180000, MEUS_MAX = 20;
const ESTUDANTE = 'Estudante de Radiologia', NA_LOJA = 'Ver na Loja', STATUS = 86400000, VAGAS = 5;
export const diaDe = (t = Date.now()) => Math.floor((t - 3 * 3600000) / DAY); /* o dia vira à meia-noite de Brasília */

/* região e lugar do anúncio (os dois moram em `onde`) */
const reg = (a) => String(a.onde).split('|')[0], lugar = (a) => (a.tipo === 'video' ? 's' : String(a.onde).split('|')[1] || 'is');
const noInicio = (a) => lugar(a).includes('i'), noStatus = (a) => lugar(a).includes('s');
const video = (a) => { const [key, capa, seg] = a.alvo.split('|'); return { key, capa, seg: Number(seg) || 1 }; };
const daLoja = (a) => (a.tipo === 'loja' ? a.alvo : a.tipo === 'video' && String(a.destino).startsWith('loja:') ? a.destino.slice(5) : null);
const PRODUTO = "CASE a.tipo WHEN 'loja' THEN a.alvo WHEN 'video' THEN CASE WHEN a.destino LIKE 'loja:%' THEN substr(a.destino, 6) END END";
const DIAS_DE = "SELECT a.id || j.value FROM anuncios a, json_each('[\"\",\":s\"]') j WHERE"; /* as duas somas do anúncio: Início e status */

let pronto = false;
export async function hasAnuncios(env) {
  if (!pronto) { try { await env.DB.batch(['anuncios', 'anuncio_dias', 'anuncio_pessoas', 'anuncio_denuncias'].map((t) => env.DB.prepare(`SELECT 1 FROM ${t} LIMIT 0`))); pronto = true; } catch { /* migração 0076 ainda não aplicada */ } }
  return pronto;
}
const ler = (s) => { try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch { return []; } };
/* o que esta pessoa já viu hoje. vistos: f:conta:anúncio (Início), s:conta:anúncio (status; sem o anúncio = status feito no editor), t:anúncio (já contei o toque de hoje) e i:anúncio:N (curtiu,
   comentou, abriu ou tocou; N = quantas vezes ele já apareceu) */
const viu = (p, conta, L) => p.vistos.some((x) => x === L + conta || x.startsWith(`${L}${conta}:`)); /* L: 'f:' Início, 's:' status */
const lugares = (p, id) => p.vistos.filter((x) => /^[fs]:/.test(x) && x.endsWith(':' + id.slice(0, 8))).length; /* em quantos dos dois lugares foi ESTE anúncio */
const vezes = (p, id) => { const m = p.vistos.find((x) => x.startsWith(`i:${id}:`)); return m ? Number(m.slice(39)) || 1 : p.vistos.includes('t:' + id) ? 1 : 0; }; /* 0 = não interagiu */
const poeVezes = (p, id, n) => { p.vistos = [...p.vistos.filter((x) => !x.startsWith(`i:${id}:`)), `i:${id}:${n}`]; };
/* uma por marca de lugar, mais as voltas de quem interagiu (o que passa das marcas daquele anúncio) */
const aparicoes = (p) => p.vistos.reduce((s, x) => s + (/^[fs]:/.test(x) ? 1 : x.startsWith('i:') ? Math.max(0, (Number(x.slice(39)) || 1) - Math.max(1, lugares(p, x.slice(2, 38)))) : 0), 0);
const podeVoltar = (p, a, L) => { const n = vezes(p, a.id); return n ? n < VEZES : !viu(p, a.user_id, L); };
/* soma uma aparição: a marca do lugar e, para quem interagiu, o total do anúncio (interagiu antes de contar a 1ª: continua 1) */
const aparece = (p, a, L) => { const n = vezes(p, a.id), antes = lugares(p, a.id), novo = !viu(p, a.user_id, L); if (novo) p.vistos.push(`${L}${a.user_id}:${a.id.slice(0, 8)}`); if (n) poeVezes(p, a.id, novo && !antes && n === 1 ? 1 : n + 1); };
const interage = (p, id) => poeVezes(p, id, Math.max(1, lugares(p, id)));
/* passou de 60: os toques saem primeiro (só evitam contar duas vezes), depois o mais antigo */
const cabe = (v) => { let sobra = v.length - 60; if (sobra > 0) v = v.filter((x) => !(sobra > 0 && x.startsWith('t:') && sobra--)); return v.slice(-60); };
async function pessoa(env, uid) {
  const r = await env.DB.prepare('SELECT dia, vistos, ocultos FROM anuncio_pessoas WHERE user_id = ?').bind(uid).first(), hoje = diaDe();
  const o = r ? ler(r.ocultos) : [], alc = (x) => x.startsWith('a:');
  return { vistos: r && r.dia === hoje ? ler(r.vistos) : [], ocultos: o.filter((x) => !alc(x)), alc: o.filter(alc) };
}
const guarda = (env, uid, p) => env.DB.prepare('INSERT INTO anuncio_pessoas (user_id, dia, vistos, ocultos) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET dia = excluded.dia, vistos = excluded.vistos, ocultos = excluded.ocultos')
  .bind(uid, diaDe(), JSON.stringify(cabe(p.vistos)), JSON.stringify([...p.ocultos.slice(-60), ...p.alc.slice(-60)]));
/* alcance: esta pessoa viu este anúncio hoje (só quando a aparição entra nos números). Os dias têm 5 dígitos; o que passou de 30 dias sai */
const marca = (p, id) => {
  const k = `a:${id.slice(0, 8)}:`, hoje = diaDe(), vale = p.alc.filter((x) => Number(x.slice(11, 16)) > hoje - 30), m = vale.find((x) => x.startsWith(k));
  p.alc = [...vale.filter((x) => x !== m), `${k}${hoje}:${m ? m.slice(17, 22) : hoje}:${m ? (Number(m.slice(23)) || 0) + 1 : 1}`];
};
/* pessoas diferentes de cada anúncio nos últimos 7 dias: uma leitura para todos os anunciantes. Pouca gente ainda: memória de 1 minuto */
let alcC = null, alcT = 0;
async function alcances(env) {
  if (alcC && Date.now() < alcT) return alcC;
  /* soma aqui, e não com json_each no banco: assim é 1 leitura por pessoa, e não uma por marca */
  const ult = diaDe() - 7, r = await env.DB.prepare(`SELECT ocultos FROM anuncio_pessoas WHERE dia > ? AND ocultos LIKE '%"a:%'`).bind(ult).all(), m = new Map();
  for (const l of r.results) for (const x of ler(l.ocultos)) {
    if (!x.startsWith('a:')) continue; const id = x.slice(2, 10), de = Number(x.slice(17, 22)), t = m.get(id) || { alc: 0, de, n: 0 };
    if (Number(x.slice(11, 16)) > ult) { t.alc++; t.n += Number(x.slice(23)) || 0; t.de = Math.min(t.de, de); } m.set(id, t);
  }
  alcC = m; alcT = Date.now() + (((r.meta && r.meta.rows_read) || 0) > 2000 ? 900000 : 60000); return alcC;
}
/* alcance e frequência para o painel. Anúncio mais antigo que a contagem: a frequência usa só as aparições contadas, e vai junto o dia em que começou */
function alcanceDe(A, a, vistas) {
  const x = A.get(a.id.slice(0, 8)); if (!x || !x.alc) return { alc: 0, freq: 0 };
  const meio = x.de > diaDe() - 7 && diaDe(a.criado_em) < x.de && x.n < vistas;
  return { alc: x.alc, freq: Math.round((meio ? x.n : Math.max(vistas, x.alc)) * 10 / x.alc) / 10, ...(meio ? { desde: new Date(x.de * DAY).toISOString().slice(5, 10).split('-').reverse().join('/') } : {}) };
}
const soma = (env, id, v, t) => env.DB.prepare('INSERT INTO anuncio_dias (anuncio_id, dia, vistas, toques) VALUES (?, ?, ?, ?) ON CONFLICT (anuncio_id, dia) DO UPDATE SET vistas = vistas + excluded.vistas, toques = toques + excluded.toques').bind(id, diaDe(), v, t);
const compras = async (env, uid) => new Set((await env.DB.prepare('SELECT c.produto_id AS id, p.upgrade_de AS up FROM loja_compras c LEFT JOIN loja_produtos p ON p.id = c.produto_id WHERE c.user_id = ?').bind(uid).all()).results.flatMap((x) => [x.id, x.up]).filter(Boolean)); /* quem tem a Completa também não vê a Essencial */

/* ---------- anúncios no ar (memória por 3 minutos) ---------- */
let cache = null, cacheT = 0;
const limpa = () => { cache = null; };
async function noAr(env) {
  const now = Date.now(); if (cache && now - cacheT < CACHE) return cache;
  const r = await env.DB.prepare(`SELECT a.*, u.name, u.avatar, u.region, u.role, u.is_private, ${SELO_COL('u')} AS sel, (SELECT COALESCE(SUM(d.vistas), 0) FROM anuncio_dias d WHERE d.anuncio_id IN (a.id, a.id || ':s') AND d.dia = ?) AS hoje,
      (SELECT COUNT(*) FROM anuncio_denuncias n WHERE n.anuncio_id = a.id AND n.criado_em > COALESCE(a.decidido_em, 0)) AS den,
      (SELECT p.created_at FROM posts p WHERE p.user_id = a.user_id AND p.anon = 0 AND p.official = 0 ORDER BY p.created_at DESC LIMIT 1) AS ativo,
      c.slug, c.titulo, c.descricao, c.modalidade, c.imagem, lp.nome AS produto, lp.descricao AS pdesc, q.text AS ptexto, q.image AS pimg
    FROM anuncios a LEFT JOIN users u ON u.id = a.user_id LEFT JOIN vendedores v ON v.user_id = a.user_id
      LEFT JOIN cursos c ON a.tipo = 'curso' AND c.id = a.alvo AND c.estado = 'aprovado' LEFT JOIN loja_produtos lp ON lp.id = ${PRODUTO} AND lp.ativo = 1
      LEFT JOIN posts q ON a.tipo = 'post' AND q.id = a.alvo AND q.anon = 0 AND q.community_id IS NULL
    WHERE a.estado = 'ar' AND a.tipo <> 'link' AND (CASE WHEN a.user_id = '${OFC}' THEN lp.id IS NOT NULL OR (a.tipo = 'post' AND q.official = 1) OR (a.tipo = 'video' AND a.destino NOT LIKE 'loja:%')
      ELSE u.suspended = 0 AND v.destaque_ate > ? AND v.botao_off = 0 AND (CASE a.tipo WHEN 'curso' THEN c.id IS NOT NULL WHEN 'video' THEN u.is_private = 0 ELSE q.id IS NOT NULL AND u.is_private = 0 END) END)
    ORDER BY a.criado_em LIMIT 300`).bind(diaDe(), now).all();
  cache = r.results; cacheT = now; return cache;
}
const poucos = async (env) => new Set((await noAr(env)).map((x) => x.user_id)).size < POUCOS;

/* peso de cada anunciante no sorteio. Hoje todos investem o mesmo (só o plano Destaque), então isso não muda nada */
export function peso(a, region, now = Date.now()) {
  const dias = a.user_id === OFC || !a.ativo ? 30 : (now - a.ativo) / DAY;
  const atividade = a.user_id === OFC ? 1 : dias <= 3 ? 1.25 : dias <= 7 ? 1 : dias <= 14 ? 0.9 : 0.8;
  const perto = reg(a) !== 'BR' || a.region === region ? 1.5 : 1;
  return atividade * perto * (a.den >= 2 ? 0.3 : a.den === 1 ? 0.6 : 1);
}
/* sorteia até n anúncios, um por anunciante */
export function sorteia(lista, n, region, sorte = Math.random) {
  const gente = new Map(); for (const a of lista) (gente.get(a.user_id) || gente.set(a.user_id, []).get(a.user_id)).push(a);
  const total = lista.reduce((s, a) => s + a.hoje, 0), muitos = gente.size >= 3;
  let g = [...gente.values()].map((l) => { const menos = [...l].sort((x, y) => x.hoje - y.hoje || sorte() - 0.5)[0]; return { a: menos, hoje: l.reduce((s, x) => s + x.hoje, 0), p: peso(menos, region) }; });
  if (muitos && total >= 20) { const cabe = g.filter((x) => x.hoje / total < 0.4); if (cabe.length) g = cabe; }
  const out = [];
  while (g.length && out.length < n) {
    let k = 0;
    if (sorte() < 0.2) g.forEach((x, i) => { if (x.hoje < g[k].hoje) k = i; });
    else { let r = sorte() * g.reduce((s, x) => s + x.p, 0); k = g.findIndex((x) => (r -= x.p) < 0); if (k < 0) k = g.length - 1; }
    out.push(g[k].a); g.splice(k, 1);
  }
  return out;
}
const autor = (a) => (a.user_id === OFC ? { author: 'UniRad', official: true } : { author: a.name, authorId: a.user_id, ...(a.avatar && !a.is_private ? { avatar: a.avatar } : {}), ...seloDe(a.sel) });
const porque = (a) => ({ br: reg(a) === 'BR' });
/* quem está olhando: a pessoa ou, atuando como UniRad, a conta UniRad (com a própria linha em anuncio_pessoas) */
const quem = (user) => (user.rxId === OFC ? OFC : user.id);
/* anúncios no ar que ESTA pessoa pode ver agora (o dela também): não ocultou, não viu este anunciante hoje neste lugar (ou interagiu com este anúncio e
   ele ainda pode voltar), vale para a região dela, não tem o produto e ninguém bloqueou ninguém */
async function podeVer(env, user, p, l, L) {
  const eu = quem(user); l = l.filter((a) => !p.ocultos.includes(a.id) && podeVoltar(p, a, L) && (reg(a) === 'BR' || a.onde.includes(`,${Number(user.region)},`)));
  if (l.some(daLoja)) { const c = await compras(env, eu); l = l.filter((a) => !c.has(daLoja(a))); }
  if (!l.length) return [];
  /* só os anunciantes da vez, pela chave da tabela: `blocks` não tem índice por blocked_id e seria lida inteira */
  const bl = new Set((await env.DB.prepare('SELECT j.value AS x FROM json_each(?2) j WHERE EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?1 AND blocked_id = j.value) OR EXISTS (SELECT 1 FROM blocks WHERE blocker_id = j.value AND blocked_id = ?1)').bind(eu, JSON.stringify([...new Set(l.map((a) => a.user_id))])).all()).results.map((x) => x.x));
  return l.filter((a) => !bl.has(a.user_id));
}
/* a memória pode estar 3 minutos atrás: confere na hora quais ainda estão no ar e com o plano valendo */
const aindaNoAr = async (env, l) => new Set((await env.DB.prepare("SELECT a.id FROM anuncios a LEFT JOIN vendedores v ON v.user_id = a.user_id WHERE a.id IN (SELECT value FROM json_each(?)) AND a.estado = 'ar' AND (a.user_id = 'unirad' OR (v.destaque_ate > ? AND v.botao_off = 0))").bind(JSON.stringify(l.map((a) => a.id)), Date.now()).all()).results.map((x) => x.id));

async function vez(env, user, h) {
  const todos = (await noAr(env)).filter(noInicio); if (!todos.length) return [];
  const eu = quem(user), p = await pessoa(env, eu), falta = POR_DIA - aparicoes(p); if (falta <= 0) return [];
  const l = sorteia(await podeVer(env, user, p, todos, 'f:'), falta, user.region); if (!l.length) return [];
  const out = [];
  const vale = await aindaNoAr(env, l);
  for (const a of l.sort((x, y) => viu(p, x.user_id, 'f:') - viu(p, y.user_id, 'f:'))) { /* os que voltam vão depois dos novos */
    if (!vale.has(a.id)) continue;
    const base = { id: a.id, dono: a.user_id, ...(a.user_id === eu ? { meu: true } : {}), ...(viu(p, a.user_id, 'f:') ? { volta: true } : {}), tipo: a.tipo, t: botaoAnuncio(a.tipo, a.botao), ...porque(a), ...(a.destino ? { u: a.destino } : {}) };
    if (a.tipo === 'post') { const post = await h.umPost(a.alvo); if (post) out.push({ ...base, post }); }
    else if (a.tipo === 'curso') out.push({ ...base, slug: a.slug, titulo: a.titulo, texto: a.descricao, ...(a.imagem ? { imagem: a.imagem } : {}), ...autor(a) });
    else out.push({ ...base, produto: a.alvo, titulo: a.produto, texto: String(a.pdesc || '').split('\n')[0], ...autor(a) });
  }
  return out;
}

/* ---------- o mesmo anúncio na fileira de status: montado na hora, com a mesma imagem (ou o vídeo) e o mesmo botão ----------
   ja: anunciantes que já têm um status com botão na lista (feito no editor): não ganham outro. Até 5 anunciantes na fileira. */
const curto = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
function comoStatus(a) {
  const st = { id: a.id, an: true, tipo: a.tipo, ...porque(a), text: '', bg: 0, image: null, t: Date.now(), seen: false, zapped: false, zrx: null, mine: false, anon: false, postId: null, caption: '', stickers: null }, pr = daLoja(a), t = botaoAnuncio(a.tipo, a.botao);
  st.venda = pr ? { t, d: 'loja', p: pr } : a.tipo === 'curso' ? { t, d: 'curso', c: a.slug } : { t, d: String(a.destino).startsWith('https://wa.me/') ? 'zap' : 'link', u: a.destino };
  if (a.tipo === 'video') { const v = video(a); Object.assign(st, { image: v.capa, video: v.key, vseg: v.seg }); }
  else if (a.tipo === 'loja') st.loja = a.produto;
  else { const im = a.tipo === 'curso' ? a.imagem : a.pimg, tx = a.tipo === 'curso' ? a.titulo : a.ptexto; if (im) Object.assign(st, { image: im, caption: curto(tx, 140) }); else st.text = curto(tx, 200); }
  return st;
}
/* o sorteio do status não muda a cada abertura: vale para a pessoa durante o dia */
const sorteFixa = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
export async function daFileira(env, user, ja) {
  if (!(await hasAnuncios(env))) return [];
  const eu = quem(user), vagas = VAGAS - ja.size, todos = (await noAr(env)).filter((a) => noStatus(a) && !ja.has(a.user_id)); if (vagas <= 0 || !todos.length) return [];
  const p = await pessoa(env, eu), n = Math.min(vagas, POR_DIA - aparicoes(p)); if (n <= 0) return [];
  const l = sorteia(await podeVer(env, user, p, todos, 's:'), n, user.region, sorteFixa(eu + diaDe())); if (!l.length) return [];
  const vale = await aindaNoAr(env, l);
  return l.filter((a) => vale.has(a.id)).map((a) => ({ userId: a.user_id, name: a.user_id === OFC ? 'UniRad' : a.name, avatar: a.user_id === OFC || a.is_private ? null : a.avatar || null, official: a.user_id === OFC, ...(a.user_id === OFC ? {} : seloDe(a.sel)), story: { ...comoStatus(a), ...(a.user_id === eu ? { meu: true } : {}), ...(viu(p, a.user_id, 's:') ? { volta: true } : {}) } }));
}

/* ---------- status: o endereço do botão é conferido uma vez; a aprovação vale só para ele ---------- */
const itemDe = (s) => { if (!s || !s.includes('"venda"')) return null; try { return (JSON.parse(s).items || []).find((x) => x.k === 'venda') || null; } catch { return null; } };
const avisaFundador = async (env, snippet) => { for (const a of (await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1 AND suspended = 0').all()).results) await notify(env, { to: a.id, type: 'notice', snippet }).catch(() => {}); };
/* v = { item, onde } do botão já conferido. Endereço aprovado: entra como anúncio. Senão: o status sai comum e o endereço vai para a fila */
export async function linkDoStatus(env, user, v) {
  const it = v.item, now = Date.now();
  if (it.d === 'curso') { const a = await env.DB.prepare("SELECT a.id FROM anuncios a JOIN cursos c ON c.id = a.alvo WHERE a.user_id = ? AND a.tipo = 'curso' AND c.slug = ? LIMIT 1").bind(user.id, it.c).first(); return { ...v, item: { ...it, ...(a ? { a: a.id } : {}) } }; }
  const a = await env.DB.prepare("SELECT id, estado FROM anuncios WHERE user_id = ? AND tipo = 'link' AND alvo = ? LIMIT 1").bind(user.id, it.u).first(), id = a ? a.id : crypto.randomUUID(), item = { ...it, a: id, o: v.onde };
  if (a && a.estado === 'ar') return { item, onde: v.onde };
  return { item, onde: null, espera: async () => {
    if (a && a.estado === 'fila') return;
    if (a) await env.DB.prepare("UPDATE anuncios SET estado = 'fila', motivo = NULL, criado_em = ? WHERE id = ?").bind(now, id).run();
    else await env.DB.prepare("INSERT INTO anuncios (id, user_id, tipo, alvo, botao, destino, onde, estado, criado_em) VALUES (?, ?, 'link', ?, ?, ?, ?, 'fila', ?)").bind(id, user.id, it.u, VENDA_TEXTOS[it.t], it.d === 'zap' ? zapLink(it.u) : it.u, v.onde, now).run();
    await avisaFundador(env, 'Um botão de status espera conferência em Painel › Cursos.');
  } };
}
/* status da conta oficial com um produto da Loja que já está aprovado como anúncio */
export async function lojaDoStatus(env, b, { bad, HttpError }) {
  if (!(await hasAnuncios(env))) throw new HttpError(409, 'O anúncio da Loja chega em breve.');
  const a = await env.DB.prepare(`SELECT a.id, a.alvo, a.estado FROM anuncios a JOIN loja_produtos p ON p.id = a.alvo AND p.ativo = 1 WHERE a.user_id = '${OFC}' AND a.tipo = 'loja' AND a.alvo = ? LIMIT 1`).bind(String(b.p || '')).first();
  if (!a || a.estado !== 'ar') throw bad('Primeiro o anúncio deste produto precisa estar no ar.');
  return { item: { k: 'venda', t: 0, d: 'loja', p: a.alvo, a: a.id }, onde: 'BR' };
}
/* status de anúncio que esta pessoa não deve ver: Loja que já comprou ou ocultou, e anunciante já visto no status hoje */
export async function filtroStatus(env, user, linhas) {
  if (!(await hasAnuncios(env)) || user.rxId === OFC) return () => false;
  const ads = linhas.filter((r) => r.adok && r.user_id !== user.id); if (!ads.length) return () => false;
  const loja = ads.some((r) => r.user_id === OFC), p = await pessoa(env, user.id), c = loja ? await compras(env, user.id) : null;
  const vez = new Map(); /* um status novo de cada anunciante por dia, já descontando o que a pessoa viu no status */
  const some = (r) => {
    if (!r.adok || r.user_id === user.id) return false; const it = itemDe(r.stickers); if (!it) return false;
    if (it.d === 'loja' && c && c.has(it.p)) return true;
    if (it.a && p.ocultos.includes(it.a)) return true;
    if (r.seen || (r.pri === 1 && r.user_id !== OFC)) return false; /* quem eu sigo nunca some por causa do limite */
    if (viu(p, r.user_id, 's:')) return true;
    if (!vez.has(r.user_id)) vez.set(r.user_id, r.id);
    return vez.get(r.user_id) !== r.id;
  };
  const fora = new Set([...linhas].sort((x, y) => y.created_at - x.created_at).filter(some).map((r) => r.id)); /* do mais novo para o mais antigo */
  return (r) => fora.has(r.id);
}
export async function statusVisto(env, user, st) {
  const it = st.anuncio_onde ? itemDe(st.stickers) : null; if (!it || !(await hasAnuncios(env)) || user.rxId === OFC) return;
  const p = await pessoa(env, user.id), k = 's:' + st.user_id, job = [];
  const ja = viu(p, st.user_id, 's:'); if (!ja || it.a) { if (!ja) p.vistos.push(k); if (it.a) marca(p, it.a); job.push(guarda(env, user.id, p)); }
  if (it.a) job.push(soma(env, it.a + ':s', 1, 0));
  if (job.length) await env.DB.batch(job);
}
export async function statusTocado(env, st) { const it = itemDe(st.stickers); if (it && it.a && (await hasAnuncios(env))) await soma(env, it.a + ':s', 0, 1).run(); }
const vivos = async (env, uid, u) => (await env.DB.prepare('SELECT id, stickers, anuncio_onde FROM stories WHERE user_id = ? AND created_at > ? AND anon = 0').bind(uid, Date.now() - STATUS).all()).results.map((s) => ({ ...s, it: itemDe(s.stickers) })).filter((s) => s.it && s.it.u === u);
const soltaLink = async (env, a, ligar) => { const l = await vivos(env, a.user_id, a.alvo); if (l.length) await env.DB.batch(l.map((s) => env.DB.prepare('UPDATE stories SET anuncio_onde = ? WHERE id = ?').bind(ligar ? s.it.o || a.onde : null, s.id))); };
/* qualquer denúncia de um status com link ou WhatsApp cancela a aprovação daquele endereço */
export async function statusDenunciado(env, user, st) {
  const it = itemDe(st.stickers); if (!it || !it.a || (it.d !== 'link' && it.d !== 'zap') || !(await hasAnuncios(env))) return false;
  const a = await env.DB.prepare("SELECT id, user_id, alvo, onde FROM anuncios WHERE id = ? AND tipo = 'link' AND estado = 'ar'").bind(it.a).first(); if (!a) return false;
  const r = await env.DB.prepare('INSERT OR IGNORE INTO anuncio_denuncias (anuncio_id, user_id, criado_em) VALUES (?, ?, ?)').bind(a.id, user.id, Date.now()).run(); if (!(r.meta && r.meta.changes)) return false; /* a mesma pessoa não cancela de novo depois que o UniRad reaprovou */
  await env.DB.prepare("UPDATE anuncios SET estado = 'fila', criado_em = ? WHERE id = ?").bind(Date.now(), a.id).run(); await soltaLink(env, a, false);
  await avisaFundador(env, 'Um status com botão foi denunciado: a aprovação do endereço foi cancelada e ele voltou para a fila em Painel › Cursos.');
  return true;
}

/* ---------- a publicação mudou, foi apagada, ou a conta saiu ---------- */
export async function postEditado(env, postId, uid) {
  if (!(await hasAnuncios(env))) return;
  const r = await env.DB.prepare("UPDATE anuncios SET estado = 'fila', criado_em = ? WHERE user_id IN (?, 'unirad') AND tipo = 'post' AND alvo = ? AND estado IN ('ar', 'pausado')").bind(Date.now(), uid, postId).run();
  if (r.meta && r.meta.changes) { limpa(); await avisaFundador(env, 'Um anúncio foi editado e voltou para a conferência em Painel › Cursos.'); }
}
export const postSai = (env, P, a) => (!pronto ? [] : [
  ...['anuncio_dias', 'anuncio_denuncias'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE anuncio_id IN (${DIAS_DE} a.tipo = 'post' AND a.alvo IN ${P})`).bind(...a)),
  env.DB.prepare(`DELETE FROM anuncios WHERE tipo = 'post' AND alvo IN ${P}`).bind(...a)]);
export async function contaSai(env, id) {
  if (!(await hasAnuncios(env))) return;
  for (const a of (await env.DB.prepare("SELECT alvo FROM anuncios WHERE user_id = ? AND tipo = 'video'").bind(id).all()).results) await tiraVideo(env, video(a).key);
  await env.DB.batch([...['anuncio_dias', 'anuncio_denuncias'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE anuncio_id IN (${DIAS_DE} a.user_id = ?)`).bind(id)),
    env.DB.prepare('DELETE FROM anuncios WHERE user_id = ?').bind(id), env.DB.prepare('DELETE FROM anuncio_pessoas WHERE user_id = ?').bind(id), env.DB.prepare('DELETE FROM anuncio_denuncias WHERE user_id = ?').bind(id)]);
  limpa();
}

/* ---------- caminhos ---------- */
const semZap = (u) => String(u || '').split('?')[0];
const mesmoDestino = (a, b) => (/^https:\/\/wa\.me\/\d+/.test(a || '') && /^https:\/\/wa\.me\/\d+/.test(b || '') ? semZap(a) === semZap(b) : (a || '') === (b || '')); /* no WhatsApp, vale o número: a frase pode mudar */
export async function anunciosApi(req, env, user, p, m, h) {
  if (p !== '/api/anuncios' && !p.startsWith('/api/anuncios/')) return null;
  const { json, bad, HttpError, readJson } = h;
  if (!(await hasAnuncios(env))) { if (p === '/api/anuncios' && m === 'GET') return json({ anuncios: [] }); throw new HttpError(409, 'Os anúncios chegam em breve.'); }
  const now = Date.now(), ofc = await h.acting(), dono = ofc ? OFC : user.id;
  if (p === '/api/anuncios' && m === 'GET') return json({ anuncios: await vez(env, user, h) });

  if (p === '/api/anuncios/vistos' && m === 'POST') {
    const b = await readJson(req), ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).filter((x) => ID.test(String(x))))].slice(0, POR_DIA);
    const st = b.l === 's', L = st ? 's:' : 'f:'; /* onde apareceu: status ou Início */
    if (!ids.length) return json({ n: 0 });
    const r = await env.DB.prepare("SELECT id, user_id FROM anuncios WHERE id IN (SELECT value FROM json_each(?)) AND estado = 'ar' AND tipo <> 'link'").bind(JSON.stringify(ids)).all(), q = await pessoa(env, dono), job = []; let n = 0;
    for (const a of r.results) {
      if (aparicoes(q) >= POR_DIA || !podeVoltar(q, a, L)) continue; /* somando os dois lugares */
      aparece(q, a, L);
      n++; if (a.user_id !== dono && !ofc) marca(q, a.id), job.push(soma(env, a.id + (st ? ':s' : ''), 1, 0)); /* o dono e a conta UniRad não entram nos números */
    }
    if (n) await env.DB.batch([...job, guarda(env, dono, q)]);
    return json({ n, resta: Math.max(0, POR_DIA - aparicoes(q)) });
  }

  if (p === '/api/anuncios/meus' && m === 'GET') {
    const r = await env.DB.prepare(`SELECT a.*, p.text AS ptexto, p.image AS pimg, c.titulo, c.estado AS cest, c.imagem AS cimg, lp.nome,
        (SELECT COALESCE(SUM(d.vistas), 0) || ',' || COALESCE(SUM(d.toques), 0) FROM anuncio_dias d WHERE d.anuncio_id = a.id AND d.dia > ?1) AS n,
        (SELECT COALESCE(SUM(d.vistas), 0) || ',' || COALESCE(SUM(d.toques), 0) FROM anuncio_dias d WHERE d.anuncio_id = a.id || ':s' AND d.dia > ?1) AS ns
      FROM anuncios a LEFT JOIN posts p ON a.tipo = 'post' AND p.id = a.alvo LEFT JOIN cursos c ON a.tipo = 'curso' AND c.id = a.alvo LEFT JOIN loja_produtos lp ON lp.id = ${PRODUTO}
      WHERE a.user_id = ?2 ORDER BY a.criado_em DESC LIMIT 50`).bind(diaDe() - 7, dono).all();
    const v = ofc ? null : await env.DB.prepare('SELECT destaque_ate, botao_off FROM vendedores WHERE user_id = ?').bind(user.id).first(), A = r.results.length ? await alcances(env) : null;
    return json({ oficial: ofc, destaque: ofc || !!(v && v.destaque_ate > now), ...(v && v.botao_off ? { desligado: true } : {}), poucos: await poucos(env), estudante: !ofc && user.role === ESTUDANTE,
      anuncios: r.results.map((a) => {
        const [vi, to] = String(a.n || '0,0').split(',').map(Number), [vs, ts] = String(a.ns || '0,0').split(',').map(Number), lk = a.tipo === 'link', pr = daLoja(a), v = a.tipo === 'video' ? video(a) : null, img = v ? v.capa : a.pimg || a.cimg;
        return { id: a.id, tipo: a.tipo, alvo: a.alvo, titulo: lk ? a.alvo : v ? `Vídeo${pr ? `: ${a.nome || 'Loja'}` : ''}` : a.ptexto || a.titulo || a.nome || 'Anúncio', botao: botaoAnuncio(a.tipo, a.botao), ...(a.destino && !(v && pr) ? { u: a.destino } : {}), ...(pr ? { loja: pr } : {}), br: reg(a) === 'BR', estado: a.estado, ...(a.motivo ? { motivo: a.motivo } : {}), ...(img ? { imagem: img } : {}),
          vistas: vi + vs, toques: to + ts, ...alcanceDe(A, a, vi + vs), ...(lk ? {} : { inicio: noInicio(a), status: noStatus(a), ni: [vi, to], ns: [vs, ts] }), ...(a.tipo === 'curso' && a.cest !== 'aprovado' ? { cursoFora: true } : {}) };
      }) });
  }
  /* o que dá para anunciar: publicações com o meu nome, cursos aprovados ou, na conta oficial, os produtos à venda */
  if (p === '/api/anuncios/opcoes' && m === 'GET') {
    const doPost = (x) => ({ id: x.id, titulo: String(x.text).slice(0, 90), t: x.created_at, ...(x.image ? { imagem: x.image } : {}) });
    if (ofc) {
      const [a, b] = await env.DB.batch([env.DB.prepare('SELECT id, nome FROM loja_produtos WHERE ativo = 1 ORDER BY ordem LIMIT 20'), env.DB.prepare('SELECT id, text, image, created_at FROM posts WHERE user_id = ? AND official = 1 AND anon = 0 AND community_id IS NULL ORDER BY created_at DESC LIMIT 15').bind(user.id)]);
      return json({ produtos: a.results, posts: b.results.map(doPost) });
    }
    const [a, b] = await env.DB.batch([
      env.DB.prepare('SELECT id, text, image, created_at FROM posts WHERE user_id = ? AND anon = 0 AND official = 0 AND community_id IS NULL ORDER BY created_at DESC LIMIT 15').bind(user.id),
      env.DB.prepare("SELECT id, titulo, modalidade, imagem FROM cursos WHERE user_id = ? AND estado = 'aprovado' ORDER BY updated_at DESC LIMIT 20").bind(user.id)]);
    return json({ privado: !!user.is_private, posts: a.results.map(doPost), cursos: b.results.map((x) => ({ id: x.id, titulo: x.titulo, modalidade: x.modalidade, ...(x.imagem ? { imagem: x.imagem } : {}) })) });
  }

  if (p === '/api/anuncios' && m === 'POST') {
    const b = await readJson(req);
    /* id: mudar um anúncio que já existe (botão, destino, onde aparece). O conteúdo não muda: conteúdo novo é anúncio novo */
    const ed = b.id != null ? (ID.test(String(b.id)) && (await env.DB.prepare("SELECT * FROM anuncios WHERE id = ? AND user_id = ? AND tipo <> 'link'").bind(b.id, dono).first())) || null : null;
    if (b.id != null && !ed) throw new HttpError(404, 'Este anúncio não existe mais.');
    const produto = ed ? daLoja(ed) : ofc && (b.tipo === 'loja' ? String(b.alvo || '') : b.tipo === 'video' && b.produto ? String(b.produto) : null), tipo = ed ? ed.tipo : b.tipo;
    let alvo = ed ? ed.alvo : tipo === 'video' ? '' : String(b.alvo || ''), botao = NA_LOJA, destino = tipo === 'video' && produto ? 'loja:' + produto : null, onde = 'BR';
    if (!['post', 'curso', 'video', ...(ofc ? ['loja'] : [])].includes(tipo) || (ofc && tipo === 'curso')) throw bad('Escolha o que anunciar.');
    /* onde aparece: Início, status ou os dois. App antigo não manda nada: vale nos dois */
    const L = b.lugares === undefined ? (ed ? lugar(ed) : 'is') : Array.isArray(b.lugares) ? (b.lugares.includes('inicio') ? 'i' : '') + (b.lugares.includes('status') ? 's' : '') : '';
    if (!L) throw bad('Marque Início, Status ou os dois.');
    if (tipo === 'video' && b.lugares !== undefined && L !== 's') throw bad('Vídeo aparece só no status.');
    if (!ofc) {
      const v = await env.DB.prepare('SELECT destaque_ate, botao_off FROM vendedores WHERE user_id = ?').bind(user.id).first();
      if (user.role === ESTUDANTE || !v || !(v.destaque_ate > now)) throw new HttpError(403, 'Anunciar é de quem tem o plano Destaque dos cursos.');
      if (v.botao_off) throw new HttpError(403, 'Seus anúncios foram desligados pelo UniRad.');
    }
    if (produto) {
      if (!(await env.DB.prepare('SELECT 1 AS x FROM loja_produtos WHERE id = ? AND ativo = 1').bind(produto).first())) throw bad('Escolha um produto que está à venda na Loja.');
    } else {
      if (tipo === 'loja' || (tipo !== 'video' && !ID.test(alvo))) throw bad('Escolha o que anunciar.');
      const t = VENDA_TEXTOS.indexOf(b.botao); if (t < 0) throw bad('Escolha o texto do botão.');
      const zap = t === VENDA_TEXTOS.length - 1; botao = VENDA_TEXTOS[t]; onde = ofc || b.onde === 'br' ? 'BR' : `,${Number(user.region)},`;
      if (tipo === 'post') {
        const x = await env.DB.prepare('SELECT anon, community_id, official FROM posts WHERE id = ? AND user_id = ?').bind(alvo, user.id).first();
        if (!x || x.community_id || !!x.official !== ofc) throw bad('Escolha uma publicação sua.');
        if (x.anon) throw bad('Publicação anônima nunca vira anúncio.');
      } else if (tipo === 'curso') { if (zap) throw bad('O botão do curso abre a página do curso no UniRad.'); if (!(await env.DB.prepare("SELECT 1 AS x FROM cursos WHERE id = ? AND user_id = ? AND estado = 'aprovado'").bind(alvo, user.id).first())) throw bad('Escolha um curso seu que já esteja na vitrine.'); }
      if (tipo !== 'curso' && !ofc && user.is_private) throw bad(`Seu perfil é privado. Para anunciar ${tipo === 'post' ? 'uma publicação' : 'um vídeo'}, deixe o perfil público.`);
      if (zap) { const n = zapVenda(b.destino); if (!n) throw bad('Número inválido'); destino = zapLink(n); }
      else if (tipo !== 'curso') { destino = h.linkSeguro(b.destino); if (!destino) throw bad('O link precisa começar com https://'); if (linkCurto(destino)) throw bad('Link encurtado não vai no botão. Cole o endereço completo.'); }
    }
    if (tipo !== 'video' && L !== 'is') onde += '|' + L;
    const meus = (await env.DB.prepare("SELECT id, tipo, alvo, destino, estado FROM anuncios WHERE user_id = ? AND tipo <> 'link' LIMIT 60").bind(dono).all()).results, ja = ed || meus.find((x) => x.tipo === tipo && x.alvo === alvo);
    if (!ja && meus.length >= MEUS_MAX) throw bad(`Você já tem ${MEUS_MAX} anúncios. Exclua um para criar outro.`);
    /* o mesmo anúncio de novo: o destino já conferido continua valendo; destino novo volta para a fila */
    const fica = ja && (ja.estado === 'ar' || ja.estado === 'pausado') && mesmoDestino(ja.destino, destino);
    let vd = null;
    if (tipo === 'video' && !ja) {
      const capa = String(b.capa || ''); await h.ownUpload(env, user, capa);
      vd = await videoDoStatus(env, user, dono, b.video, HttpError); vd.capa = capa; /* mesmo limite por dia do status com vídeo, 30 s e 15 MB */
    }
    if (!fica && !(await h.pwAllow(env, 'anuncio:' + dono, 10, DAY))) throw new HttpError(429, 'Muitos anúncios enviados hoje. Tente de novo amanhã.');
    if (!ja && L.includes('s') && !(await h.pwAllow(env, 'svenda:' + dono, VENDA_DIA_MAX, DAY))) throw new HttpError(429, tipo === 'video' ? `Você já fez ${VENDA_DIA_MAX} status com botão hoje. Tente de novo amanhã.` : `Você já fez ${VENDA_DIA_MAX} status com botão hoje. Desmarque "Status" ou tente de novo amanhã.`);
    if (vd) alvo = `${await guardaVideo(env, vd.key, HttpError)}|${vd.capa}|${vd.seg}`;
    const id = ja ? ja.id : crypto.randomUUID();
    if (fica) await env.DB.prepare('UPDATE anuncios SET botao = ?, destino = ?, onde = ? WHERE id = ?').bind(botao, destino, onde, id).run();
    else if (ja) await env.DB.prepare("UPDATE anuncios SET botao = ?, destino = ?, onde = ?, estado = 'fila', motivo = NULL, criado_em = ? WHERE id = ?").bind(botao, destino, onde, now, id).run();
    else await env.DB.prepare("INSERT INTO anuncios (id, user_id, tipo, alvo, botao, destino, onde, estado, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, 'fila', ?)").bind(id, dono, tipo, alvo, botao, destino, onde, now).run().catch(async (e) => { if (vd) await tiraVideo(env, alvo.split('|')[0]); throw e; });
    limpa(); if (!fica && !(ja && ja.estado === 'fila')) await avisaFundador(env, 'Um anúncio novo espera conferência em Painel › Cursos.');
    return json({ ok: true, id, estado: fica ? ja.estado : 'fila' }, 201);
  }

  if (p === '/api/anuncios/admin' && m === 'GET') {
    if (!user.is_admin) throw new HttpError(403, 'Só o fundador confere anúncios.');
    const Q = (e, ord, n) => env.DB.prepare(`SELECT a.*, u.name, p.text AS ptexto, p.image AS pimg, p.edited_at, c.titulo, c.descricao, c.link AS clink, c.imagem AS cimg, lp.nome,
        (SELECT COUNT(*) FROM anuncio_denuncias d WHERE d.anuncio_id = a.id) AS den
      FROM anuncios a LEFT JOIN users u ON u.id = a.user_id LEFT JOIN posts p ON a.tipo = 'post' AND p.id = a.alvo LEFT JOIN cursos c ON a.tipo = 'curso' AND c.id = a.alvo LEFT JOIN loja_produtos lp ON lp.id = ${PRODUTO}
      WHERE a.estado = '${e}' ORDER BY a.criado_em ${ord} LIMIT ${n}`);
    const [f, ar] = await env.DB.batch([Q('fila', 'ASC', 50), Q('ar', 'DESC', 100)]);
    const o = (a) => {
      const v = a.tipo === 'video' ? video(a) : null, pr = daLoja(a), img = v ? v.capa : a.pimg || a.cimg, u = v && pr ? null : a.destino || a.clink;
      return { id: a.id, tipo: a.tipo, alvo: a.alvo, autor: a.user_id === OFC ? 'UniRad' : a.name || 'Conta removida', titulo: a.tipo === 'link' ? 'Endereço do botão do status' : v ? `Vídeo${pr ? `: ${a.nome || 'Loja'}` : ''}` : a.titulo || a.nome || '', texto: a.ptexto || a.descricao || '', ...(img ? { imagem: img } : {}), ...(v ? { video: v.key } : {}), ...(a.tipo === 'link' ? {} : { inicio: noInicio(a), status: noStatus(a) }), botao: a.botao, ...(u ? { u } : {}), br: reg(a) === 'BR', t: a.criado_em, den: a.den, v: `${a.criado_em}:${a.edited_at || 0}` };
    };
    return json({ fila: f.results.map(o), ar: ar.results.map(o) });
  }

  const am = p.match(/^\/api\/anuncios\/([0-9a-f-]{36})(?:\/(toque|interagiu|ocultar|denunciar|pausa|decisao))?$/); if (!am) throw new HttpError(404, 'Não encontrado.');
  const id = am[1], acao = am[2] || '', a = await env.DB.prepare('SELECT * FROM anuncios WHERE id = ?').bind(id).first(); if (!a) throw new HttpError(404, 'Este anúncio não existe mais.');

  if (acao === 'toque' && m === 'POST') {
    if (a.estado !== 'ar') return json({ ok: true });
    const b = await readJson(req).catch(() => ({})), q = await pessoa(env, dono), k = 't:' + id, conta = a.user_id !== dono && !ofc;
    if (!q.vistos.includes(k)) { if (!vezes(q, id)) interage(q, id); q.vistos.push(k); await env.DB.batch([guarda(env, dono, q), ...(conta ? [soma(env, id + (b && b.l === 's' ? ':s' : ''), 0, 1)] : [])]); }
    return json({ ok: true });
  }
  /* curtiu, comentou ou abriu: este anúncio pode voltar hoje. Não entra em número nenhum do painel */
  if (acao === 'interagiu' && m === 'POST') {
    if (a.estado !== 'ar' || a.tipo === 'link') return json({ ok: true });
    const q = await pessoa(env, dono); if (!vezes(q, id)) { interage(q, id); await guarda(env, dono, q).run(); }
    return json({ ok: true });
  }
  if (acao === 'ocultar' && m === 'POST') {
    const b = await readJson(req), q = await pessoa(env, dono); q.ocultos = q.ocultos.filter((x) => x !== id); if (b.v !== false) q.ocultos.push(id);
    await guarda(env, dono, q).run(); return json({ ok: true });
  }
  if (acao === 'denunciar' && m === 'POST') {
    if (a.user_id === dono) throw new HttpError(403, 'Você não denuncia o próprio anúncio.');
    const b = await readJson(req); await h.denuncia(b.motivo, `Anúncio denunciado (%s): anúncio ${id}`);
    const q = await pessoa(env, dono); if (!q.ocultos.includes(id)) q.ocultos.push(id);
    await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO anuncio_denuncias (anuncio_id, user_id, criado_em) VALUES (?, ?, ?)').bind(id, user.id, now), guarda(env, dono, q)]);
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM anuncio_denuncias WHERE anuncio_id = ? AND criado_em > ?').bind(id, a.decidido_em || 0).first()).n;
    if (n >= DEN_MAX && a.estado === 'ar') { await env.DB.prepare("UPDATE anuncios SET estado = 'fila', criado_em = ? WHERE id = ?").bind(now, id).run(); limpa(); await avisaFundador(env, `Um anúncio saiu do ar: ${DEN_MAX} pessoas denunciaram. Confira em Painel › Cursos.`); }
    return json({ ok: true });
  }
  if (acao === 'decisao' && m === 'POST') {
    if (!user.is_admin) throw new HttpError(403, 'Só o fundador confere anúncios.');
    const b = await readJson(req), sim = b.acao === 'aprovar', motivo = String(b.motivo || '').trim().slice(0, 200);
    if (!sim && b.acao !== 'recusar') throw bad('Escolha: aprovar ou recusar.');
    if (!sim && motivo.length < 3) throw bad('Escreva o motivo.');
    const po = a.tipo === 'post' ? await env.DB.prepare('SELECT edited_at, anon FROM posts WHERE id = ?').bind(a.alvo).first() : null;
    if (a.tipo === 'post' && (!po || po.anon)) throw bad('A publicação deste anúncio não existe mais.');
    if (sim && b.v !== `${a.criado_em}:${(po && po.edited_at) || 0}`) throw new HttpError(409, 'O anúncio mudou enquanto você conferia. Olhe de novo.');
    await env.DB.prepare('UPDATE anuncios SET estado = ?, motivo = ?, decidido_em = ? WHERE id = ?').bind(sim ? 'ar' : 'recusado', sim ? null : motivo, now, id).run(); limpa();
    if (a.tipo === 'link') await soltaLink(env, a, sim);
    if (a.user_id !== OFC) await notify(env, { to: a.user_id, type: 'notice', go: 'meuscursos', snippet: a.tipo === 'link' ? (sim ? 'O endereço do botão do seu status foi aprovado: o botão já aparece.' : `O endereço do botão do seu status não foi aprovado. Motivo: ${motivo}`) : sim ? 'Seu anúncio foi aprovado e está no ar.' : `Seu anúncio não está no ar. Motivo: ${motivo}` }).catch(() => {});
    return json({ ok: true });
  }
  if (a.user_id !== dono) throw new HttpError(404, 'Este anúncio não existe mais.');
  if (acao === 'pausa' && m === 'POST') {
    const b = await readJson(req), de = b.pausar ? 'ar' : 'pausado', para = b.pausar ? 'pausado' : 'ar';
    if (a.tipo === 'link') throw bad('O botão do status sai junto com o status, em 24 horas.');
    if (a.estado !== de) { if (a.estado === para) return json({ ok: true, estado: para }); throw bad('Este anúncio não está no ar.'); }
    await env.DB.prepare('UPDATE anuncios SET estado = ? WHERE id = ? AND estado = ?').bind(para, id, de).run(); limpa(); return json({ ok: true, estado: para });
  }
  if (!acao && m === 'DELETE') {
    if (a.tipo === 'link') await soltaLink(env, a, false);
    if (a.tipo === 'video') { const v = video(a); await tiraVideo(env, v.key); await h.soltaFoto(v.capa); }
    await env.DB.batch([env.DB.prepare('DELETE FROM anuncio_dias WHERE anuncio_id IN (?, ?)').bind(id, id + ':s'), env.DB.prepare('DELETE FROM anuncio_denuncias WHERE anuncio_id = ?').bind(id), env.DB.prepare('DELETE FROM anuncios WHERE id = ?').bind(id)]); limpa();
    return json({ ok: true });
  }
  throw new HttpError(404, 'Não encontrado.');
}
