import { rxDe, rxNum, rxDoNum } from './reacoes.js';
import { presenceFor, presenceReady, SEEN_EVERY, presencaLista, perguntadaReady, ONLINE_MS, quando, tAnon } from './presence.js';
import { gostosReady, meusGostos, limpaItens, salvarGostos, perfilGostos, regiaoGostos, apagarGostos, sugestoes } from './gostos.js';
import { regionReady, regionBlock, REGION_EVERY, linksReady, cleanLinks, parseLinks, cleanBio, ofcProfile, saveOfcProfile, BIO_MAX } from './perfil.js';
import { notify, textFor, getVapid, poeFila, enviaFila, avisosSemana, limpaAvisos, quizTx } from './notify.js';
import { regHoje } from './regioes.js';
import { postarPerguntaDoDia, proximaPergunta } from './perguntas.js';
import { desafioDe, PLANTAO, PLANTAO_BG, usaLista } from '../semana.js';
import { BRINCA_BG, bingoDe, bingoTexto, diaDe, diaTexto } from '../brincadeiras.js';
import { incidenciaDe } from '../incidencias.js';
import { FIG_MARCA, figErro, figSnippet, figDoTexto } from './figs.js';
import { hasTermo, termoApi, apagaTermo } from './termometro.js';
import { propostasApi, propostasAdmin, apagaPropostas } from './propostas.js';
import { oficiosApi, oficiosAdmin, apagaOficios, mutiraoAviso } from './oficios.js';
import { censoApi, censoAdmin, censoNosPosts, censoInicio, ehVotacao, apagaVotacao, apagaCenso } from './censo.js';
import { curioApi, curioAdmin, curioUsaImagem } from './curiosidades.js';
import { niverDe, niverApi, niverCron, apagaNiver } from './aniversario.js';
import { hasTitulos, titulosApi, tituloEv, deMadrugada, ehTorax } from './titulos.js';
import { avisosDoComentario, avisoEditado, acertaAviso, avisosDaPublicacao, avisosDeSeguir, avisosDoStatus, avisosDaConta } from './avisos.js';
import { quizApi, quizAdmin, quizLembrete, quizUsaImagem, hasSemAviso, quizAvisoDe, quizAvisoMuda } from './quiz.js';
import { conferirLista, guardarLista, listarAgenda, lerItem, salvarItem, apagarItem, publicarAgenda } from './agenda.js';
import { chatApi, unreadDms } from './chat.js';
import { PAGINA, pontoDe, fatia } from './listas.js';
import { runBackup, BACKUP_KEEP } from './backup.js';
import { desafioApi, desafioPub, desafioCron, hasDesafio } from './desafio.js';
import { copiaNova, copiaTira, copiaParaLixeiraFundo, copiaRotina, copiaEstado } from './fotocopia.js';
import { corrReady, corrDoUser, corrVisto, corrFeita, corrPedir, corrLista, corrAcao, corrCron, limitada, rotaBloqueada, LIMITADA_MSG } from './correcao.js';
import { hasCursos, cursosApi, cursoPublico, cursoOut, avisosDestaque, hasCursoTurbo, pedeDestaque } from './cursos.js';
import { hasCv, cvApi, cvPublico, cvFoto, cvInteressePub } from './cv.js';
/* IP com hash (nunca guardado puro), para o limite contra spam do "Tenho interesse" sem conta */
const ipHash = async (req) => (await sha256('cvi|' + (req.headers.get('cf-connecting-ip') || 'x'))).slice(0, 24);
import { COMENTARIO_MAX, IDADE_MIN, FOTOS_MAX, VENDA_DIA_MAX, DEST_PEDIDO } from '../limites.js';
import { hasAnuncio, AD_OK, vendaDoStatus, vendaOut, anunciosDaVez, tocouVenda, numerosVenda, denunciaVenda } from './anuncio.js';
import { hasAnuncios, anunciosApi, linkDoStatus, lojaDoStatus, filtroStatus, daFileira, statusVisto, statusTocado, statusDenunciado, postEditado, postSai, contaSai as anunciosContaSai, hasAnCom, temTirado, anuncioSo, anuncioDoPost, abreAnuncio, marcaPosts, interagiuCom, totMuda, podeTirar, titulosDe, COM_DIA, inicioDoDia, FORA, SALVOS, salvoDe } from './anuncios.js';
import { hasVideo, videoRota, videoDoStatus, serveVideo, tiraVideo, videosDaConta, limpaVideos } from './statusvideo.js';
import { hasColab, colabsDos, ehColab, temColab, estadosDe, estadoDo, colabPurge, colabBloqueio, convidar, colabApi, colabPessoas } from './colab.js';
import { lojaApi, hasLoja, lojaAberta } from './loja.js';
import { hasBusca, semAcento, likeDe, achaPessoa, temPalavras, gravaPessoa, buscaDoPost, completaBusca } from './busca.js';
import { recebeFalhas, listaFalhas, limpaFalhas } from './falhas.js';
import { OCULTO, snapAnon, snapTexto, semConta, SO_COM_NOME, ehOculto, ATIVA, tiraMarca, marcada, suspendeOculto, ocultosSuspensos, reativaOculto, amplo, nomeAnon, SEM_PISTA } from './anonimo.js';
import { apagaRestos } from './restos.js';
import { hasEmailOk, emailDoCadastro, reenviaEmail, confirmaEmail, limpaEmailLinks } from './email.js';
import { hasSelo, seloReady, VERDE, SELO_COL, seloDe, comVerde, verdeDe, verdesDe, meuSelo, seloApi, avisosSelo, carregaFundador, ehFundador, temPlano, PLUS_SQL, planoAberto, P_AUTOR, P_AVATAR, enqDe } from './selo.js';
const PAY = ['piso', 'jornada', 'pagamento'];
/* UniRad - API (Cloudflare Worker + D1). Sem dependências. */

const DAY = 86400000;
const SESSION_DAYS = 30;
const ROLES = ['Técnico em Radiologia', 'Tecnólogo em Radiologia'];
/* Estudante: quem entra sem CRTR, pelo número da matrícula (selo amarelo). Mora no campo role; nada muda para quem tem CRTR. */
const ROLE_EST = 'Estudante de Radiologia';
/* Travas da matrícula de estudante (cadastro novo e correção no perfil). Só confere: nunca grava nada.
   Também serve para a lista "Suspeitos" do Painel, que é calculada na hora. */
const MAT_FALSAS = ['TESTE', 'TEST', 'FAKE', 'FALSO', 'FALSA', 'BORING', 'QWERTY', 'ASDF', 'XXXX', 'EXEMPLO', 'NAOTENHO', 'NAOTEM', 'NENHUM', 'SEMMATRICULA', 'MATRICULA'];
const MAT_SEQ = ['0123456789', '9876543210', 'ABC123', 'ABCD1234', 'A1B2C3'];
function matNorm(v) { return String(v == null ? '' : v).toUpperCase().replace(/[\s.\-\/]/g, '').slice(0, 30); }
function matErro(raw) {
  const mat = matNorm(raw);
  if (!/^[A-Z0-9]{4,20}$/.test(mat)) return 'Digite o número da matrícula (de 4 a 20 letras ou números).';
  if (!/\d/.test(mat)) return 'A matrícula precisa ter pelo menos um número.';
  if (/^(.)\1+$/.test(mat) || /^(..)\1+$/.test(mat) || (mat.length >= 6 && Math.max(...[...mat].map((c) => mat.split(c).length - 1)) >= mat.length - 1)) return 'Essa matrícula parece inventada. Digite a da sua escola.';
  if (/^SEM\d*$/.test(mat) || MAT_FALSAS.some((w) => mat.includes(w)) || MAT_SEQ.some((q) => q.includes(mat))) return 'Essa matrícula parece de teste. Digite a da sua escola.';
  return '';
}
const EST_ONLY = 'Disponível para quem tem CRTR. Como estudante, você pode ler, publicar, comentar e conversar.';
/* enquete de salário e de escala (inclui a Pergunta do dia sobre plantão, piso, horas, folga...): só quem tem CRTR vota,
   para os números da categoria ficarem só com quem tem CRTR */
const PAY_POLL = /sal[aá]ri|piso|reajuste|pagamento|recebe|plant[aã]o|plant[oõ]es|escala|jornada|\bhoras?\b|folga|intervalo|hora extra|insalubridade|v[ií]nculo|contratad/i;
/* as colunas de estudante (migração 0037) já existem? Enquanto não, o resto do app e o Painel seguem como hoje.
   Consulta sem ler linhas (LIMIT 0); guarda só o "sim". */
let estCols = false;
let muralCols = false;
/* colunas do mural novo (migração 0045): sem elas, o mural continua como antes */
async function hasMural(env) { if (!muralCols) { try { await env.DB.prepare('SELECT place_id, company_id FROM delays LIMIT 0').all(); muralCols = true; } catch { /* ainda sem a migração */ } } return muralCols; }
async function hasEst(env) { if (!estCols) { try { await env.DB.prepare('SELECT est_mat, est_ok_at FROM users LIMIT 0').all(); estCols = true; } catch { /* ainda sem a migração */ } } return estCols; }
/* boas-vindas no sino para o estudante (quem tem CRTR recebe o texto de sempre) */
const WELCOME_EST = 'Que bom ter você aqui! O UniRad é a rede da radiologia do Brasil, e estudantes fazem parte dela. Seu selo amarelo mostra que você é estudante. Toque para ver o que você pode fazer no app.';
const noEst = (user) => { if (user.role === ROLE_EST) throw new HttpError(403, EST_ONLY); };
const DELAY_TYPES = ['Salário atrasado', 'Pagamento abaixo do piso', 'Hora extra / plantão sem pagar', 'Adicional não pago', 'Outro'];
const CURSO_POST_MSG = 'Para divulgar curso, cadastre na aba Cursos. Lá ele passa pela análise antes de aparecer.';
const CATS = ['geral', 'vagas', 'concursos', 'cursos', 'enquete', 'aviso', 'novidade', 'duvida']; /* duvida: Dúvida; novidade: só a conta oficial (Novidade do UniRad) */
const TOPICS = { estrutura: 'scale', protecao: 'scale', dosimetro: 'scale', ambiente: 'scale', piso: 'yn', jornada: 'yn', pagamento: 'yn', desconto: 'yn', exigiu: 'yn', cresp: 'scale', cfisc: 'scale', cconta: 'scale', cdef: 'scale', couve: 'scale' };
const COUNCIL = ['cresp', 'cfisc', 'cconta', 'cdef', 'couve'];
const COMP_ONLY = ['desconto', 'exigiu', 'vinculo'];
const KINDS = ['hospital', 'upa', 'clinica', 'outro'];
const MIN_RATES = 3;
const PAGE = 20;
const MAX_IMG = 1500000;
/* foto: id + (opcional) medidas no nome, ex. 0b1c…_1080x1350.jpg; a miniatura do feed fica em t/<nome> */
const KEY_RE = /^[0-9a-f-]{36}(_\d{2,5}x\d{2,5})?\.(jpg|png|webp)$/;
/* fotos extras do post (coluna fotos, migração 0064): lista de chaves, sem a capa */
const lerFotos = (s) => { if (!s) return []; try { const a = JSON.parse(s); return Array.isArray(a) ? a.filter((k) => typeof k === 'string' && KEY_RE.test(k)).slice(0, FOTOS_MAX - 1) : []; } catch { return []; } };
async function dropFotos(env, s) { for (const k of lerFotos(s)) await dropImage(env, k); }
const THUMB_MAX = 600 * 1024;
const REGION_MAX = 19;
const AVISO_DIAS = 30; /* por quantos dias o Aviso do UniRad aparece no feed de cada região (no Brasil todo fica sempre) */
const HIDE_AFTER_REPORTS = 3;
const CM_PAGINA = 30, CM_MAX = 100; /* post aberto: comentários por página (as respostas de cada um vêm junto) e o máximo por pedido */
const FEED_COMMENTS = 10; /* comentários de cada post que vão junto no feed; o resto vem quando abre os comentários */
const MIN_FOR_HOSPITAL = 3;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (m) => new HttpError(400, m);
/* post apagado e post anônimo de perfil privado (para quem não segue): a MESMA resposta, para não revelar nada do autor */
const semPost = () => new HttpError(404, 'Esta publicação não está disponível.');

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (h) => new Uint8Array(h.match(/.{2}/g).map((x) => parseInt(x, 16)));

async function sha256(text) { return toHex(await crypto.subtle.digest('SHA-256', enc.encode(text))); }
async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: 100000 }, key, 256);
  return toHex(bits);
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function getCookie(req, name) {
  const c = req.headers.get('cookie') || '';
  for (const part of c.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}
const sessionCookie = (token, maxAge) =>
  `unirad_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;

const ADMIN_SESSION_DAYS = 7;
const sessionDays = (u) => (u && u.is_admin ? ADMIN_SESSION_DAYS : SESSION_DAYS);
async function createSession(env, userId, days = SESSION_DAYS) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const expires = Date.now() + days * DAY;
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), userId, expires).run();
  return token;
}

const MANAUS = 4 * 3600000; /* UTC−4, sem horário de verão */
/* Alerta de vaga: no máximo 3 avisos no celular por pessoa por dia (mude aqui). As vagas além disso aparecem só no sino. */
const VAGA_AVISOS_DIA = 3;
let onlineCache = null;
async function contaOnline(env, now = Date.now()) {
  if (onlineCache && now - onlineCache.em < 60000) return onlineCache.r;
  const meiaNoite = Math.floor((now - MANAUS) / DAY) * DAY + MANAUS;
  const c = await env.DB.prepare('SELECT COALESCE(SUM(last_seen > ?1), 0) AS online, COALESCE(SUM(last_seen >= ?2), 0) AS hoje, COALESCE(SUM(last_seen > ?3), 0) AS h24, COUNT(*) AS todos FROM users WHERE suspended = 0')
    .bind(now - ONLINE_MS, meiaNoite, now - DAY).first();
  const r = { online: c.online, hoje: c.hoje, h24: c.h24, todos: c.todos, em: now };
  onlineCache = { em: now, r };
  return r;
}
/* A SESSÃO SE RENOVA COM O USO: quem abre o app não é desconectado; só cai quem fica 30 dias sem abrir (administrador: 7), sai, troca a senha
   ou é suspenso. No máximo 1 gravação por semana por aparelho (administrador: 1 por dia), pela chave da tabela. Se a sessão acabou de ser
   encerrada, a gravação não acha a linha e nada volta. Devolve o cabeçalho com o novo prazo do cookie. */
async function renovaSessao(req, env, user) {
  const dias = sessionDays(user), passo = user.is_admin ? 1 : 7, agora = Date.now();
  if (user.sess_ate > agora + (dias - passo) * DAY) return {};
  const token = getCookie(req, 'unirad_session');
  const r = await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ? AND expires_at > ?').bind(agora + dias * DAY, await sha256(token), agora).run();
  return r.meta.changes ? { 'set-cookie': sessionCookie(token, dias * 86400) } : {};
}
async function currentUser(req, env) {
  const token = getCookie(req, 'unirad_session');
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.name, u.role, u.region, u.anon_default, u.bio, u.trainings, u.experience, u.workplace, u.cover, u.avatar, u.is_private, u.is_admin, u.verified, u.created_at, u.last_seen, u.job_alert, s.expires_at AS sess_ate${(await presenceReady(env)) ? ', u.show_presence' : ''}${(await perguntadaReady(env)) ? ', u.presenca_perguntada' : ''}${(await hasTitulos(env)) ? ', u.titulo' : ''}${(await linksReady(env)) ? ', u.links' : ''}${(await regionReady(env)) ? ', u.region_changed_at' : ''}${seloReady() ? ', u.selo_ate, u.selo_plano, u.cortesia' : ''}${(await gostosReady(env)) ? ', u.gostos_mostrar, u.gostos_sugerir' : ''}${(await corrReady(env)) ? ', u.corr_ate' : ''}${(await hasEmailOk(env)) ? ', u.email_ok_at' : ''} FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.suspended = 0`
  ).bind(await sha256(token), Date.now()).first();
  /* último uso: no máximo 1 gravação a cada 5 min, aproveitando a chamada que o app já fez.
     Publicar (post, comentário, status) não conta aqui: só conta depois, se NÃO for anônimo (marcaUso). */
  /* vídeo de status: assistir nunca grava no banco, e enviar não marca presença (o status pode ser anônimo) */
  if (row) row.region = regHoje(row.region); /* 7ª e 18ª: a 8ª e a 9ª de hoje */
  if (row && !criaConteudo(req) && !new URL(req.url).pathname.startsWith('/api/status-video')) await marcaUso(env, row);
  return row || null;
}
const criaConteudo = (req) => { if (req.method !== 'POST') return false; const p = new URL(req.url).pathname; return p === '/api/posts' || p === '/api/stories' || /^\/api\/posts\/[^/]+\/comments$/.test(p); };
async function marcaUso(env, u) {
  if (!u || Date.now() - (u.last_seen || 0) <= SEEN_EVERY) return;
  u.last_seen = Date.now();
  await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(u.last_seen, u.id).run();
}
const publicUser = (u) => ({ id: u.id, name: u.name, role: u.role, region: u.region, anon: !!u.anon_default, bio: u.bio || '', trainings: u.trainings || '', experience: u.experience || '', workplace: u.workplace || '', cover: u.cover | 0, avatar: u.avatar || '', private: !!u.is_private, jobAlert: !!u.job_alert, admin: !!u.is_admin, verified: !!u.verified, student: u.role === ROLE_EST, presence: !!u.show_presence, presenceReady: 'show_presence' in u, ...('email_ok_at' in u ? { emailOk: !!u.email_ok_at } : {}), ...(verdeDe(u) ? { verde: verdeDe(u) } : {}), ...(meuSelo(u) ? { selo: meuSelo(u) } : {}), ...('titulo' in u ? { titulo: u.titulo || null } : {}) });

async function readJson(req) {
  const ct = req.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw bad('Requisição inválida.');
  try { return await req.json(); } catch { throw bad('Requisição inválida.'); }
}
const str = (v, max) => String(v ?? '').trim().slice(0, max);

const PUSH_HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com)$/i;
function pushHostOk(ep) { try { const u = new URL(ep); return u.protocol === 'https:' && !u.port && !u.username && PUSH_HOSTS.test(u.hostname); } catch { return false; } }
function checkOrigin(req, url) {
  const origin = req.headers.get('origin');
  if (!origin) return;
  let host = ''; try { host = new URL(origin).host; } catch { /* vazio */ }
  if (host !== url.host) throw new HttpError(403, 'Origem não permitida.');
}

function scopeClause(scope, eu0) {
  if (scope === 'brasil') return { sql: "p.community_id IS NULL AND p.scope = 'brasil'", args: [] };
  const r = regHoje(Number(scope));
  if (!Number.isInteger(r) || r < 1 || r > REGION_MAX) throw bad('Região inválida.');
  return { sql: `p.community_id IS NULL AND p.region = ? AND ${SEM_PISTA}`, args: [r, eu0], region: r };
}

/* Bloqueio: quem bloqueou e quem foi bloqueado não se veem. `col` é a coluna do outro usuário; liga com (eu, eu).
   Conteúdo anônimo e do UniRad não é filtrado: esconder revelaria quem é o autor anônimo. */
const NOBLK = (col) => `NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ? AND k.blocked_id = ${col}) OR (k.blocker_id = ${col} AND k.blocked_id = ?))`;
/* uma página de quem segue `uid` (followers) ou de quem `uid` segue (following), do mais novo para o mais antigo; o ponto é a linha em follows.
   followers: idx_follows_followee já vem nessa ordem, então lê só a página. following: chave de follows (follower_id), lê só quem a própria pessoa segue.
   O LIMIT -1 de dentro segura a ordem e faz o banco parar assim que a página enche. */
async function seguePag(env, user, uid, lado, status, url, extra = '') {
  const [quem, dono] = lado === 'followers' ? ['follower_id', 'followee_id'] : ['followee_id', 'follower_id'];
  const r = await env.DB.prepare(`SELECT x.k, u.id, u.name, u.role, u.avatar, u.verified, ${VERDE('u')} AS verde, ${SELO_COL('u')} AS sel
    FROM (SELECT f.rowid AS k, f.${quem} AS uid FROM follows f WHERE f.${dono} = ? AND f.status = ? AND f.rowid < ? ORDER BY f.rowid DESC LIMIT -1) x CROSS JOIN users u ON u.id = x.uid
    WHERE ${NOBLK('u.id')}${extra} LIMIT ${PAGINA + 1}`).bind(uid, status, pontoDe(url, 1)[0], user.id, user.id).all();
  return fatia(r.results, (x) => String(x.k));
}
async function blockedPair(env, a, b) {
  if (!a || !b || a === b) return false;
  return !!(await env.DB.prepare('SELECT 1 AS x FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)').bind(a, b, b, a).first());
}

/* ---------- rotas ---------- */
/* nomes que só a marca usa: ninguém se cadastra nem se renomeia assim */
/* Conta oficial do UniRad: não é uma linha em users. As publicações oficiais ficam em posts com official = 1;
   quem segue a conta oficial tem uma linha em follows com followee_id = 'unirad'. */
const OFC = 'unirad';
/* Atuar como UniRad: o fundador liga o modo no app (fica só no aparelho); cada pedido leva o cabeçalho X-Atuar: unirad.
   O servidor confere, a cada pedido, is_admin e a senha confirmada nas últimas 24 h: o cookie HttpOnly unirad_ofc
   guarda um código cuja impressão fica em sessions com user_id 'ofc:<id>' (não serve para entrar no app). */
const OFC_UNLOCK = DAY;
async function ofcUnlocked(req, env, user) {
  const t = getCookie(req, 'unirad_ofc');
  return !!(t && (await env.DB.prepare('SELECT 1 AS x FROM sessions WHERE token_hash = ? AND user_id = ? AND expires_at > ?').bind(await sha256(t), 'ofc:' + user.id, Date.now()).first()));
}
async function actingOfc(req, env, user) {
  if (req.headers.get('x-atuar') !== OFC) return false;
  if (!user.is_admin) throw new HttpError(403, 'Só o fundador atua como UniRad.');
  const ok = await ofcUnlocked(req, env, user);
  if (!ok) { const e = new HttpError(401, 'Confirme a sua senha para atuar como UniRad.'); e.ofc = true; throw e; }
  return true;
}
const OFC_BIO = 'Conta oficial do UniRad. Novidades do app, avisos importantes e notícias da radiologia.';
/* Notificação das publicações oficiais (sem push extra nem lista cheia):
   - "Novidade do UniRad" vai para TODOS os usuários ativos (inclusive quem publicou, para conferir);
   - os outros posts oficiais (notícia, posts programados) só para quem segue o UniRad;
   - no máximo 1 notificação oficial por pessoa a cada 24 h: se já houve uma, ela é atualizada
     ("O UniRad fez 2 novas publicações", volta a aparecer como nova) e não sai outro alerta no celular.
     A Novidade tem prioridade: um post comum depois dela só soma na contagem (o toque continua abrindo a Novidade).
   O aviso fixo do Início tem regra própria (sempre avisa todos). Status oficial não gera notificação. */
/* quem segue o UniRad (menos quem publica): a mesma lista para avisar e para contar antes de enviar */
const OFC_SEGUE = "FROM follows f JOIN users u ON u.id = f.follower_id WHERE f.followee_id = 'unirad' AND f.follower_id != ?1 AND u.suspended = 0";
/* avisos para muita gente: o primeiro grupo sai já; o resto, no agendamento de 10 em 10 minutos */
const mandaFila = (env) => { const job = enviaFila(env).catch(() => {}); if (env.ctx && env.ctx.waitUntil) env.ctx.waitUntil(job); else return job; };
async function notifyOfficial(env, postId, text, by) {
  const now = Date.now(), snip = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 140), day = now - DAY;
  const po = await env.DB.prepare('SELECT cat FROM posts WHERE id = ? AND official = 1').bind(postId).first();
  if (!po) return;
  const nov = po.cat === 'novidade', type = nov ? 'novidade' : 'official';
  const WHO = nov ? 'SELECT u.id FROM users u WHERE u.suspended = 0'
    : `SELECT f.follower_id ${OFC_SEGUE}`;
  /* o mesmo post nunca avisa duas vezes (ex.: publicar de novo pela agenda, editar o texto) */
  if (await env.DB.prepare("SELECT 1 AS x FROM notifications WHERE type IN ('official', 'novidade') AND ref = ? LIMIT 1").bind(postId).first()) return;
  const RECENT = "SELECT 1 FROM notifications n WHERE n.user_id = w.id AND n.type IN ('official', 'novidade') AND n.created_at > ?2";
  await env.DB.batch([
    /* quem já recebeu uma nas últimas 24 h: a mesma linha é atualizada (sem novo alerta no celular) */
    env.DB.prepare(`UPDATE notifications SET n = n + 1, ref = CASE WHEN ?3 = 'novidade' OR type = 'official' THEN ?4 ELSE ref END, snippet = CASE WHEN ?3 = 'novidade' OR type = 'official' THEN ?5 ELSE snippet END, type = CASE WHEN ?3 = 'novidade' THEN 'novidade' ELSE type END, created_at = ?6, read = 0 WHERE type IN ('official', 'novidade') AND created_at > ?2 AND user_id IN (${WHO})`).bind(by, day, type, postId, snip, now),
    env.DB.prepare(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) SELECT lower(hex(randomblob(16))), w.id, ?3, NULL, 'UniRad', ?4, ?5, 1, ?6, 0 FROM (${WHO.replace('SELECT u.id', 'SELECT u.id AS id').replace('SELECT f.follower_id', 'SELECT f.follower_id AS id')}) w WHERE NOT EXISTS (${RECENT})`).bind(by, day, type, postId, snip, now),
    poeFila(env, type, now, `/?go=post:${postId}`, snip)
  ]);
  await mandaFila(env);
}
/* Nomes que imitam a conta oficial ficam bloqueados no cadastro e na troca de nome:
   UniRad (também "Uni Rad", "U.N.I.R.A.D", letras parecidas de outros alfabetos), Oficial, Suporte e Admin. */
const LOOKALIKE = { 'а': 'a', 'е': 'e', 'і': 'i', 'ї': 'i', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'ı': 'i', 'ο': 'o', 'ι': 'i', 'α': 'a', 'ν': 'v', 'ρ': 'p', 'κ': 'k', 'ⅰ': 'i' };
const RESERVED_PARTS = ['unirad', 'oficial', 'official', 'suporte', 'support'];
const isReservedName = (n) => {
  const t = String(n).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/./gu, (c) => LOOKALIKE[c] || c);
  const words = t.split(/[^a-z]+/).filter(Boolean), flat = words.join('');
  return RESERVED_PARTS.some((w) => flat.includes(w) || flat.replace(/l/g, 'i').includes(w)) || words.some((w) => w.startsWith('admin'));
};
const RESERVED_MSG = 'Este nome não pode ser usado porque parece com a conta oficial do UniRad (UniRad, Oficial, Suporte, Admin). Use o seu nome.';
async function signup(req, env) {
  const b = await readJson(req);
  const name = str(b.name, 80);
  const email = str(b.email, 120).toLowerCase();
  const crtrRaw = str(b.crtr, 12).toUpperCase();
  const role = str(b.role, 40);
  const region = regHoje(Number(b.region));
  const password = String(b.password ?? '');
  const sip = req.headers.get('cf-connecting-ip') || 'x';
  /* anti-robô: campo-isca escondido (pessoa nunca preenche) e tempo mínimo de preenchimento */
  if (str(b.website, 50)) throw bad('Não foi possível concluir o cadastro.');
  const fill = Number(b.fill);
  if (!Number.isFinite(fill) || fill < 2500) throw bad('Preenchimento muito rápido. Confira os dados e toque em Criar conta de novo.');
  if (!(await pwAllow(env, 'su:' + sip, 15, 3600000))) throw new HttpError(429, 'Muitos cadastros deste aparelho/rede. Tente de novo mais tarde.');
  if (name.length < 5) throw bad('Digite seu nome completo.');
  if (/\d/.test(name)) throw bad('Digite seu nome completo, sem números (não pedimos CPF).');
  if (isReservedName(name)) throw bad(RESERVED_MSG);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw bad('Digite um e-mail válido.');
  /* idade mínima: a pessoa marca a caixinha "Tenho 16 anos ou mais..." (o aniversário é opcional, em Editar perfil: worker/aniversario.js) */
  if (b.idade !== true) throw bad(`Para criar a conta, confirme que você tem ${IDADE_MIN} anos ou mais.`);
  const est = b.kind === 'estudante';
  let crtr, mat = null, school = null, course = null;
  if (est) {
    if (!(await hasEst(env))) throw bad('O cadastro de estudante ainda não está aberto. Tente de novo em breve.');
    course = str(b.course, 40);
    if (!ROLES.includes(course)) throw bad('Escolha o seu curso.');
    mat = matNorm(str(b.mat, 30));
    const me = matErro(mat); if (me) throw bad(me);
    school = str(b.school, 80);
    if (school.length < 3) throw bad('Digite o nome da escola ou faculdade.');
    if (b.decl !== true) throw bad('Confirme que as informações são verdadeiras.');
    crtr = 'E-' + crypto.randomUUID().slice(0, 8); /* não é CRTR: só preenche a coluna obrigatória */
    if (!Number.isInteger(region) || region < 1 || region > REGION_MAX) throw bad('Escolha a região onde você estuda.');
  } else {
  if (!ROLES.includes(role)) throw bad('Escolha sua função.');
  const m = /^(\d{3,6})([TNA])$/.exec(crtrRaw);
  if (!m) throw bad('Digite o número do CRTR (só os números; a letra é automática).');
  if (m[2] !== (role.startsWith('Tecnólogo') ? 'N' : 'T')) throw bad('A letra do CRTR não combina com a função escolhida.');
  crtr = m[1].padStart(5, '0') + m[2];
  if (!Number.isInteger(region) || region < 1 || region > REGION_MAX) throw bad('Escolha a região do seu CRTR.');
  }
  if (password.length < 8 || password.length > 100) throw bad('A senha precisa ter de 8 a 100 caracteres.');

  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPassword(password, salt); /* antes da checagem: a resposta leva o mesmo tempo, exista a conta ou não */
  const dupe = await env.DB.prepare('SELECT email, crtr FROM users WHERE email = ? OR (region = ? AND crtr = ?)').bind(email, region, crtr).first();
  if (dupe) {
    /* não diz se foi o e-mail ou o CRTR, nem confirma de quem é a conta; tentativas repetidas ficam mais lentas */
    if (!(await pwAllow(env, 'sud:' + sip, 5, 3600000))) throw new HttpError(429, 'Muitas tentativas de cadastro. Tente de novo mais tarde.');
    throw new HttpError(409, 'Não foi possível criar a conta com esses dados. Se você já tem cadastro, use Entrar ou "Esqueci minha senha".');
  }

  const id = crypto.randomUUID();
  /* quem se cadastra já começa seguindo a conta oficial (pode deixar de seguir); vai no mesmo envio ao banco,
     para o cadastro novo não demorar mais que o repetido (a demora não pode denunciar se o dado existe) */
  await env.DB.batch([
    est ? env.DB.prepare('INSERT INTO users (id, name, email, crtr, role, region, anon_default, pass_hash, pass_salt, created_at, est_mat, est_school, est_course) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, name, email, crtr, ROLE_EST, region, b.anon === false ? 0 : 1, hash, salt, Date.now(), mat, school, course) :
    env.DB.prepare('INSERT INTO users (id, name, email, crtr, role, region, anon_default, pass_hash, pass_salt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, name, email, crtr, role, region, b.anon === false ? 0 : 1, hash, salt, Date.now()),
    env.DB.prepare("INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES (?, ?, ?, 'ok')").bind(id, OFC, Date.now()),
    /* conta nova: "Mostrar quando estou online" já começa ligada (e sem o convite) */
    ...((await presenceReady(env)) ? [env.DB.prepare(`UPDATE users SET show_presence = 1${(await perguntadaReady(env)) ? ', presenca_perguntada = 1' : ''} WHERE id = ?`).bind(id)] : []),
    ...((await hasBusca(env)) ? gravaPessoa(env, id, 'n', name) : [])
  ]);
  /* link de confirmação do e-mail: sai depois da resposta, para não atrasar nem derrubar o cadastro */
  { const envio = emailDoCadastro(env, id, email, emailD).catch(() => {}); if (env.ctx) env.ctx.waitUntil(envio); }
  /* avisa o(s) administrador(es) no sino e no celular; nunca derruba o cadastro */
  try { const adms = await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1 AND suspended = 0').all(); for (const a of adms.results) await notify(env, { to: a.id, type: 'newuser', actorId: id, actorName: name, ref: id }); } catch { /* aviso é opcional */ }
  /* boas-vindas guardadas no sino; nunca derruba o cadastro */
  try { await notify(env, { to: id, type: 'welcome', ref: 'guia', snippet: est ? WELCOME_EST : 'Esta é a rede dos técnicos e tecnólogos em radiologia do Brasil. Aqui a gente se une por piso salarial e jornada justa. Toque para ver como usar o app.' }); } catch { /* opcional */ }
  const token = await createSession(env, id);
  const user = await currentUserById(env, id);
  if (await hasEmailOk(env)) user.email_ok_at = null;
  return json({ user: { ...publicUser(user), posts: 0, raio: false } }, 201, { 'set-cookie': sessionCookie(token, SESSION_DAYS * 86400) });
}
/* Estudante que já tem CRTR vira técnico ou tecnólogo na própria conta (sem volta).
   Mesmas regras do cadastro: número com 3 a 6 dígitos, letra T (técnico) ou N (tecnólogo) que define a função,
   região da lista do CONTER, CRTR que já existe na região é recusado sem dizer de quem é. Limite por pessoa e por rede.
   Uma gravação na linha do próprio usuário (nenhuma linha nova): matrícula, escola e curso continuam guardados. */
const CRTR_DUP = 'Não foi possível usar esse CRTR. Confira o número, a letra e a região. Se acha que alguém usa o seu CRTR, fale com a equipe do UniRad.';
async function becomeCrtr(req, env, user) {
  if (user.role !== ROLE_EST) throw new HttpError(403, 'Esta opção é só para quem entrou como estudante.');
  const ip = req.headers.get('cf-connecting-ip') || 'x';
  if (!(await pwAllow(env, 'mc:' + user.id, 6, 3600000)) || !(await pwAllow(env, 'mci:' + ip, 15, 3600000))) throw new HttpError(429, 'Muitas tentativas. Tente de novo mais tarde.');
  const b = await readJson(req);
  const m = /^(\d{3,6})([TN])$/.exec(str(b.crtr, 12).toUpperCase().replace(/[\s.\-\/]/g, ''));
  if (!m) throw bad('Digite o número do CRTR (só os números) e escolha T (técnico) ou N (tecnólogo).');
  const region = regHoje(Number(b.region));
  if (!Number.isInteger(region) || region < 1 || region > REGION_MAX) throw bad('Escolha a região do seu CRTR.');
  const crtr = m[1].padStart(5, '0') + m[2], role = m[2] === 'N' ? 'Tecnólogo em Radiologia' : 'Técnico em Radiologia';
  if (await env.DB.prepare('SELECT 1 AS x FROM users WHERE region = ? AND crtr = ?').bind(region, crtr).first()) throw new HttpError(409, CRTR_DUP);
  let r;
  try { r = await env.DB.prepare('UPDATE users SET role = ?, crtr = ?, region = ?, verified = 0 WHERE id = ? AND role = ?').bind(role, crtr, region, user.id, ROLE_EST).run(); }
  catch (e) { if (/UNIQUE/i.test(String(e))) throw new HttpError(409, CRTR_DUP); throw e; }
  if (!r.meta.changes) throw new HttpError(409, 'Sua conta já tem CRTR.');
  await regiaoGostos(env, user.id, region); /* os gostos acompanham a região nova */
  /* o fundador recebe o aviso de CRTR novo para conferir, marcando que veio de estudante; nunca derruba a troca */
  try { const adms = await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1 AND suspended = 0').all(); for (const a of adms.results) await notify(env, { to: a.id, type: 'newcrtr', actorId: user.id, actorName: user.name, ref: user.id }); } catch { /* aviso é opcional */ }
  return json({ ok: true, role });
}
/* técnico/tecnólogo corrige o próprio CRTR: mesmas travas do cadastro; volta para "a conferir" (sem selo azul) e o fundador é avisado */
async function corrigeCrtr(req, env, user, m) {
  if (!ROLES.includes(user.role)) throw new HttpError(403, 'Esta opção é para quem tem CRTR.');
  const atual = await env.DB.prepare('SELECT crtr, region, role, is_admin FROM users WHERE id = ?').bind(user.id).first();
  if (!atual || atual.is_admin) throw new HttpError(403, 'Conta de administrador: corrija pelo Painel.');
  if (m === 'GET') return json({ crtr: String(atual.crtr || '').replace(/[TN]$/, '').replace(/^0+(?=\d{3})/, ''), region: atual.region, role: atual.role });
  if (m !== 'POST') throw new HttpError(405, 'Método não permitido.');
  const ip = req.headers.get('cf-connecting-ip') || 'x';
  if (!(await pwAllow(env, 'cft:' + user.id, 10, 3600000)) || !(await pwAllow(env, 'cfti:' + ip, 20, 3600000))) throw new HttpError(429, 'Muitas tentativas. Tente de novo mais tarde.');
  const b = await readJson(req);
  const mm = /^(\d{3,6})([TN])$/.exec(str(b.crtr, 12).toUpperCase().replace(/[\s.\-\/]/g, ''));
  if (!mm) throw bad('Digite o número do CRTR (só os números) e escolha a função.');
  const region = regHoje(Number(b.region));
  if (!Number.isInteger(region) || region < 1 || region > REGION_MAX) throw bad('Escolha a região do seu CRTR.');
  const crtr = mm[1].padStart(5, '0') + mm[2], role = mm[2] === 'N' ? 'Tecnólogo em Radiologia' : 'Técnico em Radiologia';
  if (crtr === atual.crtr && region === atual.region) throw bad('Esse já é o CRTR da sua conta.');
  if (await env.DB.prepare('SELECT 1 AS x FROM users WHERE region = ? AND crtr = ? AND id <> ?').bind(region, crtr, user.id).first()) throw new HttpError(409, CRTR_DUP);
  /* no máximo 3 correções por dia (conta só as que valeram) */
  const dia = Date.now() - DAY;
  if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM pw_log WHERE k = ? AND t > ?').bind('crtrfix:' + user.id, dia).first()).n >= 3) throw new HttpError(429, 'Você já corrigiu o CRTR 3 vezes hoje. Tente de novo amanhã.');
  try { await env.DB.prepare('UPDATE users SET role = ?, crtr = ?, region = ?, verified = 0 WHERE id = ?').bind(role, crtr, region, user.id).run(); }
  catch (e) { if (/UNIQUE/i.test(String(e))) throw new HttpError(409, CRTR_DUP); throw e; }
  await env.DB.prepare('INSERT INTO pw_log (k, t) VALUES (?, ?)').bind('crtrfix:' + user.id, Date.now()).run();
  if (region !== atual.region) await regiaoGostos(env, user.id, region);
  if (await corrFeita(env, user, { notify }).catch(() => false)) return json({ ok: true, role });
  try { const adms = await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1 AND suspended = 0').all(); for (const a of adms.results) await notify(env, { to: a.id, type: 'crtrfix', actorId: user.id, actorName: user.name, ref: user.id }); } catch { /* aviso é opcional */ }
  return json({ ok: true, role });
}
const currentUserById = (env, id) => env.DB.prepare('SELECT id, name, role, region, anon_default, bio, trainings, experience, avatar FROM users WHERE id = ?').bind(id).first();

async function login(req, env) {
  const b = await readJson(req);
  const email = str(b.email, 120).toLowerCase();
  const password = String(b.password ?? '');
  const ip = req.headers.get('cf-connecting-ip') || 'x';
  const kEi = 'lf:' + email + ':' + ip, kE = 'lfe:' + email, kI = 'lfi:' + ip;
  /* trava por tentativas erradas: quem erra demais espera 15 min (conta+aparelho, aparelho, e a conta de qualquer lugar) */
  if ((await failCount(env, kEi, LOGIN_WIN)) >= 5 || (await failCount(env, kI, LOGIN_WIN)) >= 30 || (await failCount(env, kE, 3600000)) >= 40)
    throw new HttpError(429, 'Muitas tentativas erradas. Aguarde 15 minutos e tente de novo.');
  const u = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  /* tempo parecido haja ou não usuário, para não revelar e-mails cadastrados */
  const salt = u ? u.pass_salt : '00'.repeat(16);
  const hash = await hashPassword(password, salt);
  if (!u || !timingSafeEqual(hash, u.pass_hash)) {
    await failAdd(env, [kEi, kE, kI]);
    throw new HttpError(401, 'E-mail ou senha incorretos.');
  }
  if (u.suspended) throw new HttpError(403, 'Esta conta foi suspensa.');
  await env.DB.prepare('DELETE FROM pw_log WHERE k = ?').bind(kEi).run();
  const days = sessionDays(u);
  const token = await createSession(env, u.id, days);
  await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), u.id).run();
  return json({ user: publicUser(u) }, 200, { 'set-cookie': sessionCookie(token, days * 86400) });
}

/* ---------- trocar senha com a conta aberta (Perfil › Configurações) ----------
   Pede a senha atual; mesmas travas do login (5 erros em 15 min por conta+aparelho, 30 por aparelho, 40 por hora na conta).
   Ao trocar, as OUTRAS sessões saem (e a confirmação de "atuar como UniRad"); a sessão deste aparelho continua.
   Custo: 1 leitura da conta + leituras do pw_log; 1 gravação na conta + as sessões apagadas. Índice: sessions(user_id). */
async function trocarSenha(req, env, user) {
  const b = await readJson(req);
  const atual = String(b.atual ?? ''), nova = String(b.nova ?? '');
  const ip = req.headers.get('cf-connecting-ip') || 'x';
  const kUi = 'tsf:' + user.id + ':' + ip, kU = 'tsfu:' + user.id, kI = 'lfi:' + ip;
  if ((await failCount(env, kUi, LOGIN_WIN)) >= 5 || (await failCount(env, kI, LOGIN_WIN)) >= 30 || (await failCount(env, kU, 3600000)) >= 40)
    throw new HttpError(429, 'Muitas tentativas erradas. Aguarde 15 minutos e tente de novo.');
  if (nova.length < 8 || nova.length > 100) throw bad('A senha nova precisa ter de 8 a 100 caracteres.');
  const row = await env.DB.prepare('SELECT pass_hash, pass_salt FROM users WHERE id = ?').bind(user.id).first();
  if (!row || !timingSafeEqual(await hashPassword(atual, row.pass_salt), row.pass_hash)) {
    await failAdd(env, [kUi, kU, kI]);
    throw new HttpError(401, 'A senha atual está errada.');
  }
  if (atual === nova) throw bad('A senha nova precisa ser diferente da atual.');
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPassword(nova, salt);
  const minha = await sha256(getCookie(req, 'unirad_session') || '');
  const r = await env.DB.batch([
    env.DB.prepare('UPDATE users SET pass_hash = ?, pass_salt = ? WHERE id = ?').bind(hash, salt, user.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id IN (?, ?) AND token_hash <> ?').bind(user.id, 'ofc:' + user.id, minha),
    env.DB.prepare('DELETE FROM push_subs WHERE user_id = ? AND endpoint <> ?').bind(user.id, typeof b.ep === 'string' ? b.ep.slice(0, 600) : ''), /* os aparelhos que saíram não recebem mais aviso */
    env.DB.prepare('DELETE FROM pw_log WHERE k = ?').bind(kUi)
  ]);
  return json({ ok: true, saiu: r[1].meta.changes || 0 });
}

/* ---------- recuperação de senha ---------- */
const PW_MIN = 120;
/* Endereço oficial (APP_URL = https://unirad.app.br). No computador de testes (localhost) fica o endereço local. */
const isLocal = (url) => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(url.hostname);
const siteUrl = (env, url) => (isLocal(url) ? url.origin : String(env.APP_URL || url.origin).replace(/\/$/, ''));
const appUrl = (env, req) => siteUrl(env, new URL(req.url));
/* Endereço antigo: só o principal (unirad.<conta>.workers.dev). Prévias de versão (xxxx-unirad.<conta>.workers.dev),
   o domínio novo e o localhost ficam de fora. */
const isOldHost = (url) => /^unirad\.[a-z0-9-]+\.workers\.dev$/i.test(url.hostname);
/* "página" = o navegador abrindo um endereço (não um arquivo do app, uma foto ou o service worker) */
const isPageRequest = (req) => {
  const mode = req.headers.get('sec-fetch-mode');
  if (mode) return mode === 'navigate';
  return (req.headers.get('accept') || '').includes('text/html');
};
async function newResetToken(env, userId) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('UPDATE pw_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL').bind(now, userId),
    env.DB.prepare('INSERT INTO pw_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').bind(await sha256(token), userId, now, now + PW_MIN * 60000)
  ]);
  return token;
}
const LOGIN_WIN = 15 * 60000;
async function failCount(env, key, win) {
  return (await env.DB.prepare('SELECT COUNT(*) AS n FROM pw_log WHERE k = ? AND t > ?').bind(key, Date.now() - win).first()).n;
}
async function failAdd(env, keys) {
  const now = Date.now();
  await env.DB.batch(keys.map((k) => env.DB.prepare('INSERT INTO pw_log (k, t) VALUES (?, ?)').bind(k, now)));
  if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM pw_log WHERE t < ?').bind(now - 2 * DAY).run();
}
/* O próprio estudante corrige matrícula, escola e curso. Só a conta dele; não mexe na conferência (est_ok_at). */
async function meuEstudante(req, env, user, m) {
  if (user.role !== ROLE_EST || !(await hasEst(env))) throw new HttpError(403, 'Só para contas de estudante.');
  if (m === 'GET') {
    const r = await env.DB.prepare('SELECT est_mat, est_school, est_course FROM users WHERE id = ?').bind(user.id).first();
    return json({ mat: r?.est_mat || '', school: r?.est_school || '', course: r?.est_course || '', ok: !matErro(r?.est_mat) });
  }
  if (m !== 'POST') throw new HttpError(405, 'Método não permitido.');
  const b = await readJson(req);
  const mat = matNorm(str(b.mat, 30));
  /* as travas valem quando a matrícula muda; quem já tem conta e só corrige escola ou curso não fica preso na regra nova */
  const atual = await env.DB.prepare('SELECT est_mat FROM users WHERE id = ?').bind(user.id).first();
  if (!atual || matNorm(atual.est_mat) !== mat) { const me = matErro(mat); if (me) throw bad(me); }
  const school = str(b.school, 80);
  if (school.length < 3) throw bad('Digite o nome da escola ou faculdade.');
  const course = str(b.course, 40);
  if (!ROLES.includes(course)) throw bad('Escolha o seu curso.');
  if (!(await pwAllow(env, 'estfix:' + user.id, 10, DAY))) throw new HttpError(429, 'Você já corrigiu muitas vezes hoje. Tente de novo amanhã.');
  await env.DB.prepare('UPDATE users SET est_mat = ?, est_school = ?, est_course = ? WHERE id = ?').bind(mat, school, course, user.id).run();
  await corrFeita(env, user, { notify }).catch(() => false);
  return json({ ok: true, mat, school, course });
}
async function pwAllow(env, key, max, win) {
  const now = Date.now();
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM pw_log WHERE k = ? AND t > ?').bind(key, now - win).first();
  if (r.n >= max) return false;
  await env.DB.prepare('INSERT INTO pw_log (k, t) VALUES (?, ?)').bind(key, now).run();
  return true;
}
/* Limite por pessoa contado em envios/ações (registro em pw_log): apagar o que fez não devolve o limite.
   Números pensados para uso normal: quem usa direito não chega perto. */
const LIMITS = {
  up: [30, DAY, 'Você já enviou 30 fotos hoje. Tente de novo amanhã.'],
  lk: [300, 3600000, 'Muitos raios em pouco tempo. Espere alguns minutos e tente de novo.'],
  vt: [60, 3600000, 'Muitos votos em pouco tempo. Espere alguns minutos e tente de novo.'],
  sv: [100, 3600000, 'Você salvou e tirou muitos posts em pouco tempo. Espere alguns minutos.'],
  fw: [100, 3600000, 'Você seguiu e deixou de seguir muitas pessoas em pouco tempo. Espere um pouco.'],
  fwd: [400, DAY, 'Você chegou ao limite de seguir pessoas por hoje. Tente de novo amanhã.'],
  ev: [60, 3600000, 'Você marcou e desmarcou "Vou" muitas vezes em pouco tempo. Espere um pouco.'],
  cb: [20, DAY, 'Você já enviou muitos convites hoje. Tente de novo amanhã.'],
  nv: [10, DAY, 'Você já mudou o aniversário 10 vezes hoje. Tente de novo amanhã.'],
  gs: [10, DAY, 'Você já salvou seus hobbies e gostos 10 vezes hoje. Tente de novo amanhã.'],
  qzi: [60, 3600000, 'Muitas importações de perguntas em pouco tempo. Espere alguns minutos e tente de novo.'],
  qdc: [3, 3600000, 'Você criou muitos desafios em pouco tempo. Espere um pouco e tente de novo.'],
  qda: [20, 3600000, 'Você aceitou muitos desafios em pouco tempo. Espere um pouco e tente de novo.'],
  qdi: [40, 3600000, 'Você convidou muitos colegas em pouco tempo. Espere um pouco e tente de novo.'],
};
async function limit(env, kind, userId) {
  const [max, win, msg] = LIMITS[kind];
  if (!(await pwAllow(env, `${kind}:${userId}`, max, win))) throw new HttpError(429, msg);
}
const escHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* modelo dos e-mails com botão (senha nova e confirmação de e-mail) */
function cartaEmail({ olho, titulo, texto, botao, link, vale, fim }) {
  const l = escHtml(link);
  return `<div style="background:#f3f5f9;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#14213a">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td bgcolor="#0b1f3a" style="padding:24px 28px;background:#0b1f3a;font-size:28px;font-weight:bold;color:#ffffff;font-family:Georgia,serif">UniRad</td></tr>
<tr><td style="padding:30px 28px 26px">
<p style="margin:0 0 10px;font-size:12px;letter-spacing:1.4px;font-weight:bold;color:#b27f00">${olho}</p>
<h1 style="margin:0 0 14px;font-size:26px;line-height:1.2;color:#14213a">${titulo}</h1>
<p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#5f6b80">${texto}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f5b301" style="background:#f5b301;border-radius:12px"><a href="${l}" style="display:inline-block;padding:16px 26px;font-size:16px;font-weight:bold;text-decoration:none;color:#0b1f3a">${botao}</a></td></tr></table>
<p style="margin:18px 0 22px;font-size:14px;color:#5f6b80">Vale por <strong style="color:#14213a">${vale}</strong> · uso único</p>
<hr style="border:0;border-top:1px solid #e3e8f0;margin:0 0 18px">
<p style="margin:0 0 6px;font-size:13px;color:#5f6b80">Se o botão não abrir, copie e cole este endereço no navegador:</p>
<p style="margin:0 0 18px;word-break:break-all;font-size:12px"><a href="${l}" style="color:#1f6feb">${l}</a></p>
<p style="margin:0;font-size:13px;color:#5f6b80">${fim}</p>
</td></tr>
<tr><td bgcolor="#eef2f8" style="padding:16px 28px;background:#eef2f8;font-size:12px;color:#5f6b80">UniRad · a rede dos técnicos e tecnólogos em radiologia<br>E-mail automático. Não responda.</td></tr>
</table></div>`;
}
const resetEmailHtml = (link) => cartaEmail({ olho: 'RECUPERAÇÃO DE ACESSO', titulo: 'Vamos criar sua nova senha?', texto: 'Recebemos um pedido para recuperar o acesso à sua conta no UniRad. Toque no botão para escolher uma senha nova.', botao: 'Criar nova senha', link, vale: '2 horas', fim: 'Não pediu? Ignore este e-mail. Sua senha continua a mesma.' });
/* envio de e-mail genérico (mesmo remetente da recuperação de senha) */
async function sendMail(env, to, subject, text, html) {
  if (!env.RESEND_API_KEY) return false;
  try {
    const r = await fetch(env.MAIL_TESTE_URL || 'https://api.resend.com/emails', { /* MAIL_TESTE_URL: só nos testes (testes/email-falhas-busca.cjs) */
      method: 'POST',
      headers: { authorization: `Bearer ${String(env.RESEND_API_KEY).trim()}`, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ from: env.MAIL_FROM || 'UniRad <nao-responda@unirad.app.br>', to: [to], subject, text, html })
    });
    if (!r.ok) { console.error('Resend recusou o envio', r.status); return false; }
    const j = await r.json().catch(() => ({}));
    return typeof j.id === 'string' && j.id.length > 0;
  } catch { console.error('Envio de e-mail indisponível'); return false; }
}
const emailD = { json, bad, readJson, HttpError, pwAllow, sha256, toHex, sendMail, cartaEmail };
const withOrigin = (env, url) => Object.assign(Object.create(env), { ctx: env.ctx, origin: String(env.APP_URL || (url ? url.origin : 'https://unirad.app.br')).replace(/\/$/, '') });
const sendResetEmail = (env, to, link) => sendMail(env, to, 'Crie uma nova senha — UniRad',
  `Você pediu uma nova senha para sua conta no UniRad.\n\nAbra este link: ${link}\n\nO link vale por 2 horas e só pode ser usado uma vez. Se não foi você, ignore este e-mail: sua senha continua a mesma.`, resetEmailHtml(link));

async function passwordRequest(req, env) {
  const b = await readJson(req);
  const email = str(b.email, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw bad('Digite um e-mail válido.');
  const ip = req.headers.get('cf-connecting-ip') || 'x';
  await env.DB.prepare('DELETE FROM pw_log WHERE t < ?').bind(Date.now() - 2 * DAY).run();
  /* resposta sempre igual, haja conta ou não, para não revelar e-mails cadastrados */
  const ok = (await pwAllow(env, 'ip:' + ip, 20, DAY)) && (await pwAllow(env, 'e:' + email, 3, DAY)) && (await pwAllow(env, 'ei:' + email, 1, 300000));
  if (ok) {
    const u = await env.DB.prepare('SELECT id, email, suspended FROM users WHERE email = ?').bind(email).first();
    if (u && !u.suspended) {
      const now = Date.now();
      /* grava antes de enviar: se o e-mail falhar, o pedido fica no painel para a equipe resolver */
      await env.DB.prepare('UPDATE users SET pw_requested_at = ? WHERE id = ?').bind(now, u.id).run();
      let sent = false;
      if (env.RESEND_API_KEY && String(env.RESEND_API_KEY).trim()) {
        const token = await newResetToken(env, u.id);
        sent = await sendResetEmail(env, u.email, `${appUrl(env, req)}/?reset=${token}`);
      }
      if (sent) await env.DB.prepare('UPDATE users SET pw_requested_at = NULL WHERE id = ? AND pw_requested_at = ?').bind(u.id, now).run();
    }
  }
  return json({ ok: true });
}

async function passwordReset(req, env) {
  const b = await readJson(req);
  const token = str(b.token, 80), password = String(b.password ?? '');
  if (!(await pwAllow(env, 'rs:' + (req.headers.get('cf-connecting-ip') || 'x'), 20, LOGIN_WIN))) throw new HttpError(429, 'Muitas tentativas. Aguarde 15 minutos.');
  if (password.length < 8 || password.length > 100) throw bad('A senha precisa ter de 8 a 100 caracteres.');
  const dead = () => bad('Link inválido ou vencido. Peça um novo.');
  if (!/^[0-9a-f]{64}$/.test(token)) throw dead();
  const th = await sha256(token);
  const r = await env.DB.prepare('SELECT r.user_id, u.suspended FROM pw_resets r JOIN users u ON u.id = r.user_id WHERE r.token_hash = ? AND r.used_at IS NULL AND r.expires_at > ?').bind(th, Date.now()).first();
  if (!r) throw dead();
  if (r.suspended) throw new HttpError(403, 'Esta conta foi suspensa.');
  const claim = await env.DB.prepare('UPDATE pw_resets SET used_at = ? WHERE token_hash = ? AND used_at IS NULL').bind(Date.now(), th).run();
  if (!claim.meta.changes) throw dead();
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPassword(password, salt);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET pass_hash = ?, pass_salt = ?, pw_requested_at = NULL WHERE id = ?').bind(hash, salt, r.user_id),
    env.DB.prepare('DELETE FROM push_subs WHERE user_id = ?').bind(r.user_id), /* todos os aparelhos saíram: quem entrar de novo religa */
    env.DB.prepare('DELETE FROM sessions WHERE user_id IN (?, ?)').bind(r.user_id, 'ofc:' + r.user_id) /* derruba também a confirmação de "atuar como UniRad" */
  ]);
  const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(r.user_id).first();
  const rdays = sessionDays(u);
  const session = await createSession(env, u.id, rdays);
  return json({ user: publicUser(u) }, 200, { 'set-cookie': sessionCookie(session, rdays * 86400) });
}

async function logout(req, env) {
  const token = getCookie(req, 'unirad_session');
  const b = await req.json().catch(() => null), ep = b && typeof b.ep === 'string' ? b.ep.slice(0, 600) : '';
  if (token) {
    const h = await sha256(token), s = await env.DB.prepare('SELECT user_id FROM sessions WHERE token_hash = ?').bind(h).first();
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(h).run();
    /* saiu do último aparelho: a conta não avisa mais nenhum (vale também para o app antigo, que não diz qual é o aparelho) */
    if (s) await env.DB.prepare('DELETE FROM push_subs WHERE user_id = ?1 AND NOT EXISTS (SELECT 1 FROM sessions WHERE user_id = ?1 AND expires_at > ?2)').bind(s.user_id, Date.now()).run();
  }
  /* este aparelho não recebe mais aviso de conta nenhuma até alguém entrar. O endereço é secreto: só o próprio aparelho sabe */
  if (ep) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(ep).run();
  const ofc = getCookie(req, 'unirad_ofc'); /* sair da conta também apaga a confirmação de "atuar como UniRad" deste aparelho */
  if (ofc) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ? AND user_id LIKE 'ofc:%'").bind(await sha256(ofc)).run();
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
}

async function deleteAccount(req, env, user) {
  const b = await readJson(req);
  const row = await env.DB.prepare('SELECT pass_hash, pass_salt FROM users WHERE id = ?').bind(user.id).first();
  if (!row || !timingSafeEqual(await hashPassword(String(b.password ?? ''), row.pass_salt), row.pass_hash)) throw new HttpError(401, 'Senha incorreta.');
  const id = user.id;
  /* posts do UniRad não são da pessoa: passam para outro administrador (com as fotos); sem outro, não apaga */
  const offs = await env.DB.prepare('SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND official = 1').bind(id).first();
  if (offs && offs.n) {
    const heir = await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1 AND suspended = 0 AND id != ? ORDER BY created_at ASC LIMIT 1').bind(id).first();
    if (!heir) throw new HttpError(409, 'Você é o único administrador e há publicações do UniRad. Defina outro administrador antes de apagar sua conta.');
    await env.DB.batch([
      env.DB.prepare('UPDATE uploads SET user_id = ? WHERE user_id = ? AND key IN (SELECT image FROM posts WHERE user_id = ? AND official = 1 AND image IS NOT NULL)').bind(heir.id, id, id),
      env.DB.prepare('UPDATE posts SET user_id = ? WHERE user_id = ? AND official = 1').bind(heir.id, id)
    ]);
  }
  try { await env.DB.prepare('DELETE FROM agendados WHERE user_id = ?').bind(id).run(); } catch { /* posts agendados: tabela ainda não criada */ }
  if (await hasDesafio(env)) await env.DB.batch([env.DB.prepare('DELETE FROM quiz_desafio_resp WHERE user_id = ?').bind(id), env.DB.prepare('DELETE FROM quiz_desafio_jog WHERE user_id = ?').bind(id)]); /* desafios do quiz */
  if (await hasCursos(env)) await env.DB.batch([env.DB.prepare('DELETE FROM curso_cliques WHERE user_id = ? OR curso_id IN (SELECT id FROM cursos WHERE user_id = ?)').bind(id, id), env.DB.prepare('DELETE FROM cursos WHERE user_id = ?').bind(id), env.DB.prepare('DELETE FROM vendedores WHERE user_id = ?').bind(id)]);
  if (await hasCv(env)) await env.DB.prepare('DELETE FROM curriculos WHERE user_id = ?').bind(id).run(); /* currículo digital (Plus) */
  await apagarGostos(env, id);
  if (await hasTitulos(env)) await env.DB.prepare('DELETE FROM titulos WHERE user_id = ?').bind(id).run();
  await apagaTermo(env, id);
  await apagaCenso(env, id);
  await apagaPropostas(env, id);
  await apagaOficios(env, id);
  await apagaNiver(env, id);
  await apagaRestos(env, id);
  if (await hasColab(env)) await env.DB.prepare('DELETE FROM colaboradores WHERE user_id = ?').bind(id).run(); /* sai das publicações em que colaborava; as dela saem com os posts */
  await anunciosContaSai(env, id, (sql, a, how) => keepReportedComments(env, sql, a, how)); /* anúncios, totais, o que viu e as denúncias que fez */
  if (await hasLoja(env)) { await env.DB.prepare('DELETE FROM loja_compras WHERE user_id = ?').bind(id).run(); await env.DB.prepare('DELETE FROM config WHERE k >= ? AND k < ?').bind(`loja:cot:${id}:`, `loja:cot:${id};`).run(); } /* Loja: o pedido pago fica na fila, sem acesso */
  /* denúncias: o que foi denunciado fica no painel como prova (posts e comentários dela, e comentários nos posts dela) */
  await keepReportedComments(env, 'SELECT id FROM comments WHERE user_id = ? OR post_id IN (SELECT id FROM posts WHERE user_id = ?)', [id, id], 'Apagado junto com a conta');
  await keepReportedPosts(env, 'SELECT id FROM posts WHERE user_id = ?', [id], 'Apagada junto com a conta do autor');
  const ups = await env.DB.prepare('SELECT key FROM uploads WHERE user_id = ?').bind(id).all();
  const allKeys = ups.results.flatMap((r) => [r.key, 't/' + r.key]); /* a foto e a miniatura */
  for (let i = 0; i < allKeys.length; i += 500) await env.PHOTOS.delete(allKeys.slice(i, i + 500));
  await videosDaConta(env, id); /* vídeos de status */
  await copiaParaLixeiraFundo(env, ups.results.map((r) => r.key)); /* conta apagada: as cópias ficam 30 dias na lixeira */
  for (const c of (await env.DB.prepare("SELECT community_id FROM community_members WHERE user_id = ? AND role != 'banned'").bind(id).all()).results) {
    const adm = await env.DB.prepare("SELECT 1 AS x FROM community_members WHERE community_id = ? AND role = 'admin' AND user_id != ?").bind(c.community_id, id).first();
    if (adm) continue;
    const nx = await env.DB.prepare("SELECT user_id FROM community_members WHERE community_id = ? AND user_id != ? AND role = 'member' ORDER BY created_at LIMIT 1").bind(c.community_id, id).first();
    if (nx) await env.DB.batch([env.DB.prepare("UPDATE community_members SET role = 'admin' WHERE community_id = ? AND user_id = ?").bind(c.community_id, nx.user_id), env.DB.prepare('UPDATE communities SET owner_id = ? WHERE id = ?').bind(nx.user_id, c.community_id)]);
    else await removeCommunity(env, c.community_id);
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM community_members WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM event_going WHERE user_id = ? OR event_id IN (SELECT id FROM events WHERE user_id = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM events WHERE user_id = ?').bind(id)
  ]);
  if (await hasMelhor(env)) await env.DB.prepare('DELETE FROM melhores WHERE post_id IN (SELECT post_id FROM comments WHERE user_id = ?1) AND comment_id IN (SELECT id FROM comments WHERE user_id = ?1)').bind(id).run();
  const acertaGrupos = await avisosDaConta(env, id);
  await env.DB.batch([
    ...postPurge(env, 'SELECT id FROM posts WHERE user_id = ?', id),
    avisosDoStatus(env, 'SELECT id FROM stories WHERE user_id = ?', id),
    env.DB.prepare('DELETE FROM saves WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM post_mentions WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM msg_reactions WHERE user_id = ? OR message_id IN (SELECT id FROM messages WHERE conv_id IN (SELECT id FROM convs WHERE user_a = ? OR user_b = ?))').bind(id, id, id),
    env.DB.prepare('DELETE FROM pw_resets WHERE user_id = ?').bind(id),
    ...((await hasEmailOk(env)) ? [env.DB.prepare('DELETE FROM email_links WHERE user_id = ?').bind(id)] : []),
    ...((await hasBusca(env)) ? [env.DB.prepare('DELETE FROM busca_pessoas WHERE user_id = ?').bind(id)] : []),
    env.DB.prepare('DELETE FROM feedback WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM uploads WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM comment_likes WHERE user_id = ? OR comment_id IN (SELECT id FROM comments WHERE user_id = ? OR post_id IN (SELECT id FROM posts WHERE user_id = ?))').bind(id, id, id),
    env.DB.prepare('DELETE FROM comments WHERE user_id = ? OR post_id IN (SELECT id FROM posts WHERE user_id = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM likes WHERE user_id = ? OR post_id IN (SELECT id FROM posts WHERE user_id = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM reports WHERE user_id = ? OR post_id IN (SELECT id FROM posts WHERE user_id = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM poll_votes WHERE user_id = ? OR post_id IN (SELECT id FROM posts WHERE user_id = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM reposts WHERE user_id = ? OR post_id IN (SELECT id FROM posts WHERE user_id = ?)').bind(id, id),
    ...((await hasStCom(env)) ? [env.DB.prepare('DELETE FROM story_comments WHERE user_id = ? OR story_id IN (SELECT id FROM stories WHERE user_id = ?)').bind(id, id)] : []),
    ...((await hasAsk(env)) ? [env.DB.prepare('DELETE FROM story_perguntas WHERE user_id = ? OR dono_id = ?').bind(id, id)] : []),
    ...((await hasAnuncio(env)) ? [env.DB.prepare('DELETE FROM story_botao_den WHERE user_id = ? OR story_id IN (SELECT id FROM stories WHERE user_id = ?)').bind(id, id)] : []),
    ...((await hasSld(env)) ? [env.DB.prepare('DELETE FROM story_deslizes WHERE user_id = ? OR story_id IN (SELECT id FROM stories WHERE user_id = ?)').bind(id, id)] : []),
    ...((await hasCnt(env)) ? [env.DB.prepare('DELETE FROM story_contagem_avisos WHERE user_id = ? OR dono_id = ?').bind(id, id)] : []),
    ...((await hasVez(env)) ? [env.DB.prepare("UPDATE story_modelos SET user_id = '' WHERE user_id = ?").bind(id)] : []), /* a corrente segue para quem já entrou; o modelo não guarda mais quem lançou */
    env.DB.prepare('DELETE FROM story_views WHERE user_id = ? OR story_id IN (SELECT id FROM stories WHERE user_id = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM story_votes WHERE user_id = ? OR story_id IN (SELECT id FROM stories WHERE user_id = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM stories WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM posts WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM delays WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM follows WHERE follower_id = ? OR followee_id = ?').bind(id, id),
    env.DB.prepare('DELETE FROM messages WHERE conv_id IN (SELECT id FROM convs WHERE user_a = ? OR user_b = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM convs WHERE user_a = ? OR user_b = ?').bind(id, id),
    env.DB.prepare('DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?').bind(id, id),
    /* denúncias de chat e perfil ficam: contra ela, como prova; feitas por ela, sem o nome de quem denunciou */
    env.DB.prepare("UPDATE msg_reports SET reporter_id = 'removida:' || id WHERE reporter_id = ?").bind(id),
    env.DB.prepare('DELETE FROM comment_reports WHERE user_id = ? OR comment_id IN (SELECT id FROM comments WHERE user_id = ? OR post_id IN (SELECT id FROM posts WHERE user_id = ?))').bind(id, id, id),
    env.DB.prepare('DELETE FROM notifications WHERE user_id = ? OR (actor_id = ? AND n <= 1)').bind(id, id), /* os agrupados com outras pessoas: acertaGrupos */
    env.DB.prepare('DELETE FROM push_subs WHERE user_id = ?').bind(id),
    ...((await hasSemAviso(env)) ? [env.DB.prepare('DELETE FROM quiz_sem_aviso WHERE user_id = ?').bind(id)] : []),
    env.DB.prepare('DELETE FROM place_rates WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM company_rates WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM watch WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM union_support WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM council_rates WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM demand_support WHERE user_id = ? OR demand_id IN (SELECT id FROM demands WHERE user_id = ?)').bind(id, id),
    env.DB.prepare('DELETE FROM demands WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id)
  ]);
  await acertaGrupos().catch(() => {});
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
}

async function stats(url, env) {
  const scope = url.searchParams.get('scope') || 'brasil';
  /* "Profissionais unidos": só quem tem CRTR (estudante não entra nos números da categoria) */
  const national = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE role <> '${ROLE_EST}'`).first()).n;
  let members = national;
  let dWhere = '1=1';
  const args = [];
  if (scope !== 'brasil') {
    const r = regHoje(Number(scope));
    if (!Number.isInteger(r) || r < 1 || r > REGION_MAX) throw bad('Região inválida.');
    members = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE region = ? AND role <> '${ROLE_EST}'`).bind(r).first()).n;
    dWhere = 'region = ?'; args.push(r);
  }
  const total = (await env.DB.prepare(`SELECT COUNT(DISTINCT COALESCE(batch_id, id)) AS n FROM delays WHERE ${dWhere}`).bind(...args).first()).n;
  const avg = (await env.DB.prepare(`SELECT AVG(days) AS a FROM delays WHERE ${dWhere} AND type = 'Salário atrasado' AND days > 0`).bind(...args).first()).a;
  if (await hasMural(env)) return json({ members, national, delays: { total, avgDays: avg ? Math.round(avg) : 0, ...(await muralDados(env, dWhere, args)) } });
  const top = await env.DB.prepare(
    `SELECT MIN(hospital) AS hospital, COUNT(DISTINCT COALESCE(batch_id, id)) AS n FROM delays WHERE ${dWhere} GROUP BY LOWER(TRIM(hospital)) HAVING COUNT(DISTINCT COALESCE(batch_id, id)) >= ? ORDER BY n DESC LIMIT 5`
  ).bind(...args, MIN_FOR_HOSPITAL).all();
  const recent = await env.DB.prepare(
    `SELECT type, MAX(days) AS days, MIN(month) AS from_month, COUNT(*) AS months, MAX(created_at) AS t FROM delays WHERE ${dWhere} GROUP BY COALESCE(batch_id, id) ORDER BY t DESC LIMIT 5`
  ).bind(...args).all();
  return json({ members, national, delays: { total, avgDays: avg ? Math.round(avg) : 0, top: top.results, recent: recent.results.map((r) => ({ type: r.type, days: r.days, month: r.from_month, months: r.months, t: r.t })) } });
}

/* ---------- Relatos sobre o conselho ----------
   Assunto fixo, sem texto livre e sem nome de ninguém. Quem relatou nunca aparece (nem para o fundador).
   Uma pessoa conta 1 vez por assunto por conselho a cada 30 dias; no máximo 3 relatos por dia.
   O assunto só aparece com 2 pessoas diferentes; abaixo disso entra só no total. */
let crelCols = false;
/* tabela dos relatos sobre o conselho (migração 0046): sem ela, o botão não aparece */
async function hasCrel(env) { if (!crelCols) { try { await env.DB.prepare('SELECT council, topic FROM council_reports LIMIT 0').all(); crelCols = true; } catch { /* ainda sem a migração */ } } return crelCols; }
const CREL_TOPICS = ['fisc', 'demora', 'transp', 'cobranca', 'eleicao', 'outro'];
const CREL_MIN = 2;
const crelId = (id) => /^(conter|crtr-([1-9]|1[0-9]))$/.test(id) && (id === 'conter' || Number(id.slice(5)) <= REGION_MAX);
async function crelResumo(env, council) {
  /* índice idx_creports_council (council, topic) */
  const r = await env.DB.prepare('SELECT topic, COUNT(DISTINCT user_id) AS p FROM council_reports WHERE council = ? GROUP BY topic').bind(council).all();
  const total = (await env.DB.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM council_reports WHERE council = ?').bind(council).first()).n;
  return { id: council, total, min: CREL_MIN, topics: r.results.filter((x) => x.p >= CREL_MIN).map((x) => ({ topic: x.topic, p: x.p })).sort((a, b) => b.p - a.p) };
}
async function conselhoRelatos(req, env, user, p, m) {
  if (!(await hasCrel(env))) { if (p === '/api/conselho/estado') return json({ on: false }); throw new HttpError(503, 'Os relatos sobre o conselho abrem em breve.'); }
  if (p === '/api/conselho/estado' && m === 'GET') return json({ on: true, pode: ROLES.includes(user.role) });
  const rm = p.match(/^\/api\/conselho\/(conter|crtr-\d{1,2})$/);
  if (rm && m === 'GET') { if (!crelId(rm[1])) throw bad('Conselho inválido.'); return json(await crelResumo(env, rm[1])); }
  if (p === '/api/conselho/relatar' && m === 'POST') {
    noEst(user);
    if (!ROLES.includes(user.role)) throw new HttpError(403, 'Só técnico ou tecnólogo com CRTR relata.');
    const b = await readJson(req);
    const council = b.council === 'conter' ? 'conter' : b.council === `crtr-${user.region}` ? `crtr-${user.region}` : '';
    if (!council) throw bad('Escolha o CONTER ou o CRTR da sua região.');
    const topic = str(b.topic, 12);
    if (!CREL_TOPICS.includes(topic)) throw bad('Escolha o assunto.');
    const now = Date.now();
    /* índice idx_creports_user (user_id, created_at) */
    const ja = await env.DB.prepare('SELECT 1 AS x FROM council_reports WHERE user_id = ? AND created_at > ? AND council = ? AND topic = ?').bind(user.id, now - 30 * DAY, council, topic).first();
    if (ja) throw new HttpError(409, 'Você já relatou esse assunto sobre este conselho nos últimos 30 dias. Ele já está contado.');
    const hoje = (await env.DB.prepare('SELECT COUNT(*) AS n FROM council_reports WHERE user_id = ? AND created_at > ?').bind(user.id, now - DAY).first()).n;
    if (hoje >= 3) throw new HttpError(429, 'Você já fez 3 relatos hoje. Tente de novo amanhã.');
    await env.DB.prepare('INSERT INTO council_reports (id, user_id, council, topic, created_at) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), user.id, council, topic, now).run();
    return json({ ok: true, resumo: await crelResumo(env, council) }, 201);
  }
  return null;
}

/* Sugestões de colegas. Os "em comum" (quantas pessoas que eu sigo seguem cada um, e o nome da primeira delas)
   são calculados UMA vez, a partir de quem eu sigo (mf), e não mais uma vez por usuário do app: mesma lista e
   mesma ordem de antes, lendo muito menos linhas. mutname = a de menor id entre as que eu sigo (a mesma que a
   consulta antiga achava primeiro, pela ordem do índice de follows). Regras iguais: sem suspensos, sem a equipe,
   sem quem eu já sigo (ou pedi para seguir) e sem bloqueio em nenhum dos dois sentidos. */
const SUGG_SQL = () => `WITH mf AS (
      SELECT b.followee_id AS uid, COUNT(*) AS mut, MIN(CASE WHEN x.id IS NOT NULL THEN a.followee_id END) AS first_id
      FROM follows a JOIN follows b ON b.follower_id = a.followee_id AND b.status = 'ok'
      LEFT JOIN users x ON x.id = a.followee_id
      WHERE a.follower_id = ?1 AND a.status = 'ok'
      GROUP BY b.followee_id
    ), mn AS (SELECT mf.uid, mf.mut, x.name AS mutname FROM mf LEFT JOIN users x ON x.id = mf.first_id)
    SELECT u.id, u.name, u.role, u.region, u.avatar, u.verified, ${VERDE('u')} AS verde, u.workplace, u.is_private, COALESCE(mn.mut, 0) AS mut, mn.mutname
    FROM users u LEFT JOIN mn ON mn.uid = u.id
    WHERE u.suspended = 0 AND u.id != ?1 AND u.is_admin = 0
      AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ?1 AND f.followee_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ?1 AND k.blocked_id = u.id) OR (k.blocker_id = u.id AND k.blocked_id = ?1))
    ORDER BY (CASE WHEN u.region = ?2 THEN 3 ELSE 0 END) + (CASE WHEN u.role = ?3 THEN 1 ELSE 0 END)
      + (CASE WHEN ?4 != '' AND lower(trim(u.workplace)) = ?4 THEN 3 ELSE 0 END) + 2 * MIN(COALESCE(mn.mut, 0), 5) DESC, u.last_seen DESC
    LIMIT 40`;
async function suggestions(env, user) {
  const me = await env.DB.prepare('SELECT workplace FROM users WHERE id = ?').bind(user.id).first();
  const wp = String(me?.workplace || '').trim().toLowerCase();
  const rs = await env.DB.prepare(SUGG_SQL()).bind(user.id, user.region, user.role, wp).all();
  const out = [];
  for (const u of rs.results) {
    const same = wp && String(u.workplace || '').trim().toLowerCase() === wp;
    const sameReg = u.region === user.region, sameRole = u.role === user.role;
    let why = '';
    if (same) why = 'Trabalha no mesmo local';
    else if (u.mut > 0) why = u.is_private || !u.mutname ? `Seguido por ${u.mut} ${u.mut === 1 ? 'pessoa' : 'pessoas'} que você segue` : `Seguido por ${u.mutname.split(' ')[0]}${u.mut > 1 ? ` e mais ${u.mut - 1}` : ''}`;
    else if (sameReg) why = sameRole ? 'Da sua região, mesmo cargo' : 'Da sua região';
    else if (sameRole) why = 'Mesmo cargo';
    if (!why) continue;
    out.push(comVerde({ id: u.id, name: u.name, role: u.role, region: u.region, avatar: u.avatar || '', verified: !!u.verified, why }, u.verde));
  }
  /* quem tem plano sobe para o começo (ordem estável: o resto segue a regra de hoje; ninguém some) */
  out.sort((a, b) => (b.verde ? 1 : 0) - (a.verde ? 1 : 0));
  return json({ people: out.slice(0, 10) });
}

async function searchAll(url, env, user) {
  const q = String(url.searchParams.get('q') || '').trim().slice(0, 60);
  if (q.length < 2) return json({ people: [], posts: [] });
  if (q.startsWith('#')) {
    const tg = tagKey(q.slice(1));
    const r = await env.DB.prepare(
      `SELECT p.id, p.cat, p.anon, p.scope, p.author_name, p.text, p.created_at FROM post_tags t JOIN posts p ON p.id = t.post_id
       WHERE p.community_id IS NULL AND t.tag = ? AND (p.scope = 'brasil' OR p.region = ?)
         AND (p.mod_ok = 1 OR (SELECT COUNT(*) FROM reports rr WHERE rr.post_id = p.id) < ${HIDE_AFTER_REPORTS})
         AND (p.official = 1 OR (SELECT is_private FROM users uu WHERE uu.id = p.user_id) = 0 OR p.user_id = ? OR EXISTS (SELECT 1 FROM follows ff WHERE ff.follower_id = ? AND ff.followee_id = p.user_id AND ff.status = 'ok'))
         AND (p.anon = 1 OR p.official = 1 OR ${NOBLK('p.user_id')})
       ORDER BY p.created_at DESC LIMIT 30`
    ).bind(tg, user.region, user.id, user.id, user.id, user.id).all();
    return json({ people: [], posts: r.results.map((p) => ({ id: p.id, cat: p.cat, author: p.anon ? nomeAnon(p) : p.author_name, text: String(p.text), ...quando(p.anon, p.created_at) })) });
  }
  const like = `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
  const type = url.searchParams.get('type') || 'tudo';
  const out = { people: [], posts: [] };
  if (type === 'tudo' || type === 'pessoas') {
    const pega = (onde, args) => env.DB.prepare(`SELECT id, name, role, region, avatar, verified, ${VERDE('users')} AS verde, workplace FROM users WHERE suspended = 0 AND ${onde} AND ${NOBLK('users.id')} ORDER BY ${PLUS_SQL('users')} DESC, (${VERDE('users')} IS NOT NULL) DESC, verified DESC, name LIMIT 12`).bind(...args, user.id, user.id).all();
    const ac = (await hasBusca(env)) && achaPessoa(q, 'users.id');
    let r = ac ? await pega(ac.sql, ac.args) : { results: [] };
    /* ninguém pelo começo da palavra: procura também no meio do nome, como antes */
    if (!r.results.length && (!ac || q.length >= 3)) r = await pega("(name LIKE ? ESCAPE '\\' OR workplace LIKE ? ESCAPE '\\')", [like, like]);
    out.people = r.results.map((u) => comVerde({ id: u.id, name: u.name, role: u.role, region: u.region, avatar: u.avatar || '', verified: !!u.verified, workplace: u.workplace || '' }, u.verde));
    /* a conta oficial também aparece na busca ("unirad", "uni rad", "oficial") */
    const nq = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '');
    if (nq.length >= 3 && ('unirad'.startsWith(nq) || nq.startsWith('unirad') || 'oficial'.startsWith(nq) || 'contaoficial'.includes(nq))) out.people.unshift({ id: OFC, name: 'UniRad', role: 'Conta oficial', region: 0, avatar: '', verified: false, official: true, workplace: '' });
    if (out.people.length) out.people = withRing(out.people, await storyRings(env, user));
  }
  if (type !== 'pessoas') {
    const cat = CATS.includes(type) ? type : '', bu = await hasBusca(env);
    const r = await env.DB.prepare(
      `SELECT p.id, p.cat, p.anon, p.scope, p.author_name, p.text, p.created_at FROM posts p
       WHERE p.community_id IS NULL AND ${bu ? 'COALESCE(p.busca, p.text)' : 'p.text'} LIKE ? ESCAPE '\\' AND (p.scope = 'brasil' OR p.region = ?)${cat ? ' AND p.cat = ?' : ''}
         AND (p.mod_ok = 1 OR (SELECT COUNT(*) FROM reports r WHERE r.post_id = p.id) < ${HIDE_AFTER_REPORTS})
         AND (p.official = 1 OR (SELECT is_private FROM users uu WHERE uu.id = p.user_id) = 0 OR p.user_id = ? OR EXISTS (SELECT 1 FROM follows ff WHERE ff.follower_id = ? AND ff.followee_id = p.user_id AND ff.status = 'ok'))
         AND (p.anon = 1 OR p.official = 1 OR ${NOBLK('p.user_id')})
       ORDER BY p.created_at DESC LIMIT 15`
    ).bind(...[bu ? likeDe(semAcento(q)) : like, user.region, ...(cat ? [cat] : []), user.id, user.id, user.id, user.id]).all();
    out.posts = r.results.map((p) => ({ id: p.id, cat: p.cat, author: p.anon ? nomeAnon(p) : p.author_name, text: String(p.text), ...quando(p.anon, p.created_at) }));
  }
  return json(out);
}

/* sugestões de @menção: primeiro quem eu sigo (por interação recente, depois A–Z), depois outras contas da busca.
   Respeita bloqueio nos dois sentidos, conta suspensa e perfil privado; nada anônimo entra na conta. */
const foldTxt = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const OFC_SUG = { id: OFC, name: 'UniRad', role: 'Conta oficial', avatar: '', verified: false, official: true };
async function mentionSuggest(url, env, user) {
  const q = String(url.searchParams.get('q') || '').trim().slice(0, 40);
  const nq = foldTxt(q);
  const since = Date.now() - 30 * DAY;
  const [fol, ofcF, msg, cMine, cTheirs, lk, sv] = await Promise.all([
    env.DB.prepare(`SELECT u.id, u.name, u.role, u.avatar, u.verified, ${VERDE('u')} AS verde FROM follows f JOIN users u ON u.id = f.followee_id
      WHERE f.follower_id = ? AND f.status = 'ok' AND u.suspended = 0 AND u.id <> ? AND ${NOBLK('u.id')}`).bind(user.id, user.id, user.id, user.id).all(),
    env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(user.id, OFC).first(),
    env.DB.prepare(`SELECT CASE WHEN c.user_a = ? THEN c.user_b ELSE c.user_a END AS uid, COUNT(*) AS n FROM messages m JOIN convs c ON c.id = m.conv_id
      WHERE (c.user_a = ? OR c.user_b = ?) AND m.created_at > ? AND m.deleted_at IS NULL GROUP BY uid`).bind(user.id, user.id, user.id, since).all(),
    env.DB.prepare(`SELECT CASE WHEN p.official = 1 THEN '${OFC}' ELSE p.user_id END AS uid, COUNT(*) AS n FROM comments c JOIN posts p ON p.id = c.post_id
      WHERE c.user_id = ? AND c.anon = 0 AND c.created_at > ? AND p.anon = 0 GROUP BY uid`).bind(user.id, since).all(),
    env.DB.prepare(`SELECT c.user_id AS uid, COUNT(*) AS n FROM posts p JOIN comments c ON c.post_id = p.id
      WHERE p.user_id = ? AND p.official = 0 AND p.anon = 0 AND c.anon = 0 AND c.created_at > ? GROUP BY c.user_id`).bind(user.id, since).all(),
    env.DB.prepare(`SELECT CASE WHEN p.official = 1 THEN '${OFC}' ELSE p.user_id END AS uid, COUNT(*) AS n FROM likes l JOIN posts p ON p.id = l.post_id
      WHERE l.user_id = ? AND p.anon = 0 AND p.created_at > ? GROUP BY uid`).bind(user.id, since).all(),
    env.DB.prepare(`SELECT s.user_id AS uid, COUNT(*) AS n FROM story_views v JOIN stories s ON s.id = v.story_id
      WHERE v.user_id = ? AND v.created_at > ? AND s.anon = 0 GROUP BY s.user_id`).bind(user.id, since).all()
  ]);
  const score = new Map();
  const add = (rows, w) => { for (const r of rows.results || []) if (r.uid && r.uid !== user.id) score.set(r.uid, (score.get(r.uid) || 0) + r.n * w); };
  add(msg, 3); add(cMine, 2); add(cTheirs, 2); add(lk, 1); add(sv, 1);
  let mine = fol.results.map((u) => comVerde({ id: u.id, name: u.name, role: u.role, avatar: u.avatar || '', verified: !!u.verified }, u.verde));
  if (ofcF) mine.push({ ...OFC_SUG });
  if (nq) mine = mine.filter((u) => foldTxt(u.name).split(/\s+/).some((w) => w.startsWith(nq)) || foldTxt(u.name).startsWith(nq) || (u.official && 'oficial'.startsWith(nq)));
  mine.forEach((u) => { u.f = 1; u.sc = score.get(u.id) || 0; });
  mine.sort((a, b) => b.sc - a.sc || a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
  let others = [];
  if (q) {
    const qe = q.replace(/[\\%_]/g, (c) => '\\' + c), ac = (await hasBusca(env)) && achaPessoa(q, 'users.id', { soNome: true });
    const r = await env.DB.prepare(`SELECT id, name, role, avatar, verified, ${VERDE('users')} AS verde FROM users WHERE suspended = 0 AND id <> ? AND ${ac ? ac.sql : "(name LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')"} AND is_private = 0
      AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.followee_id = users.id AND f.status = 'ok') AND ${NOBLK('users.id')} ORDER BY verified DESC, name LIMIT 20`)
      .bind(user.id, ...(ac ? ac.args : [qe + '%', '% ' + qe + '%']), user.id, user.id, user.id).all();
    others = r.results.map((u) => comVerde({ id: u.id, name: u.name, role: u.role, avatar: u.avatar || '', verified: !!u.verified, f: 0 }, u.verde));
    if (!ofcF && ('unirad'.startsWith(nq.replace(/\s+/g, '')) || 'oficial'.startsWith(nq))) others.unshift({ ...OFC_SUG, f: 0 });
  }
  const people = mine.slice(0, 50).concat(others).map(({ sc, ...u }) => u);
  return json({ people });
}

async function listSaved(env, user, url) {
  /* em páginas, do mais novo para o mais antigo (idx_saves_user); ponto de partida: quando foi salvo e a linha */
  const [t, k] = pontoDe(url, 2), A = (await hasAnuncios(env)) ? SALVOS(Date.now()) : null; /* anúncio salvo não tem linha em posts */
  const r = await env.DB.prepare(
    `SELECT s.created_at AS sk, s.rowid AS sr, s.post_id AS sid,${A ? ` ${A.cols},` : ''} p.id, p.cat, p.anon, p.scope, p.community_id, p.author_name, p.text, p.place, p.salary, p.image, p.fotos, p.poll, p.created_at FROM saves s ${A ? 'LEFT ' : ''}JOIN posts p ON p.id = s.post_id ${A ? A.join : ''}
     WHERE s.user_id = ? AND s.created_at <= ? AND (s.created_at < ? OR s.rowid < ?)
       AND (${A ? 'a.id IS NOT NULL OR (p.id IS NOT NULL AND ' : ''}(p.official = 1 OR (SELECT is_private FROM users uu WHERE uu.id = p.user_id) = 0 OR p.user_id = ? OR EXISTS (SELECT 1 FROM follows ff WHERE ff.follower_id = ? AND ff.followee_id = p.user_id AND ff.status = 'ok'))
       AND (p.anon = 1 OR p.official = 1 OR ${NOBLK('p.user_id')})${A ? ')' : ''})
     ORDER BY s.created_at DESC, s.rowid DESC LIMIT ${PAGINA + 1}`
  ).bind(eu(user), t, t, k, user.id, user.id, user.id, user.id).all();
  const { l, next } = fatia(r.results, (x) => `${x.sk}.${x.sr}`);
  return json({ next, posts: l.map((p) => p.aid ? salvoDe(p) : ({ id: p.id, cat: p.cat, author: p.anon ? nomeAnon(p) : p.author_name, text: String(p.text), ...quando(p.anon, p.created_at), image: p.image || '', ...(p.image && p.fotos ? { fotos: lerFotos(p.fotos) } : {}), place: p.place || '', salary: p.salary || '', poll: !!p.poll })) });
}

/* Plus: turbinar 1 post por mês (migração 0057: posts.turbo_ate). Sem a coluna, nada muda e a rota avisa "em breve". */
let turboOk = false;
/* Perfil: fixar até 3 e visualizações (migração 0066). Antes de aplicar, tudo continua como hoje (1 fixado, sem números). */
let fixOk = false, vistaOk = false;
async function hasFixado(env) { if (!fixOk) { try { await env.DB.prepare('SELECT fixado_em FROM posts LIMIT 0').all(); fixOk = true; } catch { /* 0066 ainda não aplicada */ } } return fixOk; }
async function hasVistas(env) { if (!vistaOk) { try { await env.DB.prepare('SELECT vistas FROM posts LIMIT 0').all(); await env.DB.prepare('SELECT post_id FROM post_vistas LIMIT 0').all(); vistaOk = true; } catch { /* 0066 ainda não aplicada */ } } return vistaOk; }
const FIX_MAX = 3, VISTA_JANELA = 30 * DAY, VISTA_LOTE = 40;
/* fixados de um perfil, na ordem: o de hoje (users.pinned_post_id) primeiro; depois os outros, do fixado mais novo
   para o mais antigo. Lê pelo índice parcial idx_posts_fixado (só as linhas fixadas, no máximo 3). */
async function fixadosDe(env, autor) {
  const ids = [];
  if (autor !== OFC) { const u = await env.DB.prepare('SELECT pinned_post_id FROM users WHERE id = ?').bind(autor).first(); if (u && u.pinned_post_id) ids.push(u.pinned_post_id); }
  if (await hasFixado(env)) {
    const r = autor === OFC
      ? await env.DB.prepare('SELECT id FROM posts WHERE user_id IN (SELECT id FROM users WHERE is_admin = 1) AND fixado_em IS NOT NULL AND official = 1 ORDER BY fixado_em DESC LIMIT 3').all()
      : await env.DB.prepare('SELECT id FROM posts WHERE user_id = ? AND fixado_em IS NOT NULL AND official = 0 AND anon = 0 AND community_id IS NULL ORDER BY fixado_em DESC LIMIT 3').bind(autor).all();
    for (const x of r.results) if (!ids.includes(x.id)) ids.push(x.id);
  }
  return ids.slice(0, FIX_MAX);
}
async function hasTurbo(env) { if (!turboOk) { try { await env.DB.prepare('SELECT turbo_ate FROM posts LIMIT 0').all(); turboOk = true; } catch { /* 0057 ainda não aplicada */ } } return turboOk; }
const TURBO_DUR = DAY, TURBO_JANELA = 30 * DAY;
async function turbinar(env, user, id) {
  if (!(await hasTurbo(env))) throw new HttpError(409, 'Turbinar post chega em breve.');
  if (!temPlano(user, 'plus')) throw new HttpError(403, 'Turbinar post é um benefício do plano Plus.');
  const po = await env.DB.prepare('SELECT user_id, anon, official, community_id, turbo_ate FROM posts WHERE id = ?').bind(id).first();
  if (!po || po.user_id !== user.id) throw new HttpError(404, 'Publicação não encontrada.');
  if (po.anon) throw bad('Post anônimo não pode ser turbinado (o anônimo nunca revela quem escreveu).');
  if (po.official || po.community_id) throw bad('Este post não pode ser turbinado.');
  if (user.is_private) throw bad('Perfil privado não pode turbinar: o post apareceria para quem não segue você.');
  const agora = Date.now();
  /* 1 por 30 dias: o último turbinar acaba 24 h depois de começar, então conta quem terminou há menos de 29 dias (lê só os posts da pessoa, idx_posts_user) */
  await cotaTurbo(env, user, agora);
  const ate = agora + TURBO_DUR;
  await env.DB.prepare('UPDATE posts SET turbo_ate = ? WHERE id = ? AND user_id = ?').bind(ate, id, user.id).run();
  return json({ ok: true, ate });
}
/* a cota é uma só: 1 turbinar a cada 30 dias, num post OU num curso (lê os posts da pessoa por idx_posts_user e os cursos dela por idx_cursos_user) */
async function cotaTurbo(env, user, agora) {
  let t = ((await env.DB.prepare('SELECT MAX(turbo_ate) AS t FROM posts WHERE user_id = ? AND turbo_ate IS NOT NULL').bind(user.id).first()) || {}).t || 0;
  if (await hasCursoTurbo(env)) t = Math.max(t, ((await env.DB.prepare('SELECT MAX(turbo_ate) AS t FROM cursos WHERE user_id = ? AND turbo_ate IS NOT NULL').bind(user.id).first()) || {}).t || 0);
  if (t && t - TURBO_DUR + TURBO_JANELA > agora) throw bad(`Você já turbinou um post ou curso neste mês. O próximo fica liberado em ${new Date(t - TURBO_DUR + TURBO_JANELA).toLocaleDateString('pt-BR', { timeZone: 'America/Manaus' })}.`);
}
/* turbinar curso (Plus): só curso aprovado (ativo) da própria pessoa; fica no topo da aba Cursos por 24 horas */
async function turbinarCurso(env, user, id) {
  if (!(await hasCursoTurbo(env))) throw new HttpError(409, 'Turbinar curso chega em breve.');
  if (!temPlano(user, 'plus')) throw new HttpError(403, 'Turbinar é um benefício do plano Plus.');
  const c = await env.DB.prepare('SELECT user_id, estado FROM cursos WHERE id = ?').bind(id).first();
  if (!c || c.user_id !== user.id) throw new HttpError(404, 'Curso não encontrado.');
  if (c.estado !== 'aprovado') throw bad('Só curso aprovado e ativo pode ser turbinado.');
  const agora = Date.now();
  await cotaTurbo(env, user, agora);
  const ate = agora + TURBO_DUR;
  await env.DB.prepare('UPDATE cursos SET turbo_ate = ? WHERE id = ? AND user_id = ?').bind(ate, id, user.id).run();
  return json({ ok: true, ate });
}
/* Início (região ou Brasil todo, "Tudo", 1ª página): no máximo 1 post turbinado, na 3ª posição, marcado "Em destaque".
   A ordem do resto não muda e as páginas seguintes ficam iguais. Lê pelo índice idx_posts_turbo (só os turbinados agora). */
const PRIM_DIAS = 7;
async function listPosts(url, env, user) {
  const res = await listPosts0(url, env, user);
  const q = url.searchParams;
  if (res.status !== 200 || q.get('one') || q.get('author') || q.get('community') || q.get('before') || (q.get('cat') || 'tudo') !== 'tudo' || (q.get('scope') || 'brasil') === 'seguindo' || !(await hasTurbo(env))) return res;
  const d = await res.json();
  try {
    const t = await env.DB.prepare('SELECT id FROM posts WHERE turbo_ate > ? AND anon = 0 AND community_id IS NULL ORDER BY turbo_ate DESC LIMIT 5').bind(Date.now()).all();
    const tem = new Set(d.posts.map((p) => p.id));
    for (const r of t.results) {
      if (tem.has(r.id)) continue;
      const u2 = new URL(url); u2.search = ''; u2.searchParams.set('one', r.id); u2.searchParams.set('tb', '1');
      const one = await listPosts0(u2, env, user).catch(() => null);
      if (!one || one.status !== 200) continue;
      const po = (await one.json()).posts[0];
      if (po) { d.posts.splice(Math.min(2, d.posts.length), 0, { ...po, turbo: true }); break; }
    }
  } catch { /* destaque é opcional */ }
  return json(d);
}
/* COMENTÁRIOS: as colunas (?1 = quem reage) e quem pode ver (?2 = eu). Escondido por denúncias e bloqueio (nos dois sentidos) ficam fora;
   comentário anônimo não é filtrado por bloqueio, porque sumir revelaria quem escreveu. */
/* arole: o tipo de quem comentou anônimo só é lido quando a publicação é da região de quem olha; fora disso vai só "Anônimo" */
/* função, e não texto pronto: o selo verde só entra na consulta depois que o servidor sabe que ele existe (senão o verde aparece azul) */
const CM_COLS = () => `c.id, c.post_id, c.user_id, c.anon, c.author_name, c.text, c.created_at, c.parent_id, c.nc,${temTirado() ? ' c.tirado_por,' : ''} (SELECT avatar FROM users u WHERE u.id = c.user_id) AS avatar, CASE WHEN c.anon = 1 THEN (SELECT au.role FROM posts ap JOIN users au ON au.id = c.user_id WHERE ap.id = c.post_id AND ap.scope = 'regiao' AND ap.community_id IS NULL AND ap.region = (SELECT region FROM users WHERE id = ?2)) END AS arole, CASE WHEN c.anon = 0 AND c.user_id != 'unirad' THEN (SELECT ${SELO_COL('u')} FROM users u WHERE u.id = c.user_id) END AS sel,
        (SELECT COUNT(*) FROM comment_likes l WHERE l.comment_id = c.id) AS likes,
        (SELECT json_group_object(x.reaction, x.n) FROM (SELECT l.reaction, COUNT(*) AS n FROM comment_likes l WHERE l.comment_id = c.id GROUP BY l.reaction) x) AS rxs,
        (SELECT l.reaction FROM comment_likes l WHERE l.comment_id = c.id AND l.user_id = ?1) AS liked`;
const CM_VE = `(SELECT COUNT(*) FROM comment_reports cr WHERE cr.comment_id = c.id) < ${HIDE_AFTER_REPORTS}
  AND (c.anon = 1 OR NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ?2 AND k.blocked_id = c.user_id) OR (k.blocker_id = c.user_id AND k.blocked_id = ?2)))`;
/* o que deram no comentário, além do raio (hahas: para o app que ainda não atualizou) */
function rxComent(c) { const rx = c.likes ? JSON.parse(c.rxs || '{}') : {}; return Object.keys(rx).some((k) => k !== 'raio') ? { rx, ...(rx.haha ? { hahas: rx.haha } : {}) } : {}; }
async function comentariosOut(env, user, l) {
  const cVerde = await verdesDe(env, l.filter((c) => !c.anon).map((c) => c.user_id)); /* selo verde de quem comentou com nome */
  const cMen = await textMents(env, user, l.map((c) => c.text));
  l.forEach((c, i) => { c.men = cMen[i]; });
  /* removido de um anúncio: fica só o aviso, sem autor nem texto (quem escreveu ainda lê o próprio texto) */
  const meu = (c) => c.user_id === user.id || (c.user_id === OFC && !!user.is_admin);
  return l.map((c) => c.tirado_por ? { id: c.id, tirado: c.tirado_por, authorId: null, author: '', text: meu(c) ? c.text : '', ...quando(true, c.created_at), mine: meu(c), parent: c.parent_id || null, mentions: [], avatar: null, likes: 0, liked: false } : ({ id: c.id, authorId: c.anon ? null : c.user_id, author: c.anon ? (c.arole ? nomeAnon({ scope: 'regiao' }, c.arole === ROLE_EST) : 'Anônimo') : c.user_id === OFC ? 'UniRad' : c.author_name, official: c.user_id === OFC, ...(!c.anon && c.user_id !== OFC ? seloDe(c.sel) : {}), ...(!c.anon && cVerde.has(c.user_id) ? { verde: cVerde.get(c.user_id) } : {}), text: c.text, ...quando(c.anon, c.created_at), mine: c.user_id === user.id || (c.user_id === OFC && !!user.is_admin), parent: c.parent_id || null, mentions: c.men, avatar: c.anon ? null : (c.avatar || null), likes: c.likes, liked: !!c.liked, ...(c.liked && c.liked !== 'raio' ? { myRx: c.liked } : {}), ...rxComent(c) }));
}
/* uma página de comentários do post aberto: n comentários depois do `depois` (id do último que já veio), cada um com todas as suas respostas.
   O ponto é só o id: a hora exata nunca sai do servidor, porque o comentário pode ser anônimo. Se ele foi apagado, recomeça do início (o app não repete).
   Lê os comentários deste post por idx_comments_post; curtidas, fotos e selos, só os da página. */
async function comentariosPag(env, user, id, depois, n) {
  await hasAnCom(env);
  const m = depois ? await env.DB.prepare('SELECT created_at FROM comments WHERE id = ? AND post_id = ?').bind(depois, id).first() : null;
  const r = await env.DB.prepare(
    `WITH v AS MATERIALIZED (SELECT c.* FROM comments c WHERE c.post_id = ?3 AND ${CM_VE}),
       t AS MATERIALIZED (SELECT id FROM v WHERE parent_id IS NULL AND (created_at, id) > (?4, ?5) ORDER BY created_at, id LIMIT ?6)
     SELECT ${CM_COLS()} FROM (SELECT v.*, (SELECT COUNT(*) FROM v) AS nc FROM v WHERE id IN (SELECT id FROM t) OR parent_id IN (SELECT id FROM t)) c ORDER BY c.created_at ASC, c.id ASC`
  ).bind(user.rxId || user.id, user.id, id, m ? m.created_at : 0, m ? depois : '', n + 1).all();
  const tops = r.results.filter((c) => !c.parent_id), mais = tops.length > n, fora = mais ? tops[n].id : '', ult = tops[n - 1];
  const l = r.results.filter((c) => !fora || (c.id !== fora && c.parent_id !== fora));
  const total = r.results.length ? r.results[0].nc : (await env.DB.prepare(`SELECT COUNT(*) AS n FROM comments c WHERE c.post_id = ?1 AND ${CM_VE}`).bind(id, user.id).first()).n;
  return { comments: await comentariosOut(env, user, l), total, next: mais ? ult.id : null };
}
/* DÚVIDA: a melhor resposta escolhida por quem perguntou (tabela melhores, 0070). Sem a tabela, a dúvida funciona como um post comum.
   Só lê quando há dúvida na página: 1 linha por dúvida (chave do post) + o comentário escolhido (chave do comentário).
   respostas: no post aberto vêm também as respostas dele (idx_comments_post). Escondido por denúncias ou bloqueio não aparece. */
let melhorOk = false;
async function hasMelhor(env) { if (!melhorOk) { try { await env.DB.prepare('SELECT 1 FROM melhores LIMIT 0').all(); melhorOk = true; } catch { /* 0070 ainda não aplicada */ } } return melhorOk; }
async function melhoresDe(env, user, ids, respostas) {
  const v = ids.map((_, i) => '?' + (i + 3)).join(','), M = `(SELECT comment_id FROM melhores WHERE post_id IN (${v}))`;
  const r = await env.DB.prepare(`SELECT ${CM_COLS()} FROM (SELECT c.*, 0 AS nc FROM comments c WHERE ${respostas ? `c.post_id IN (${v}) AND (c.id IN ${M} OR c.parent_id IN ${M})` : `c.id IN ${M}`} AND ${CM_VE}) c ORDER BY c.created_at, c.id`).bind(user.rxId || user.id, user.id, ...ids).all();
  const out = await comentariosOut(env, user, r.results), por = new Map();
  r.results.forEach((c, i) => { if (!por.has(c.post_id)) por.set(c.post_id, []); por.get(c.post_id).push(out[i]); });
  return por;
}
/* marcar (comment = id) ou desmarcar (comment = null): só quem perguntou, inclusive na dúvida anônima. A resposta para as outras pessoas é a mesma
   com dúvida anônima ou não, e nada diz quem marcou. Resposta anônima fica com user_id vazio. */
async function marcarMelhor(env, user, id, b) {
  const p = await env.DB.prepare('SELECT user_id, cat FROM posts WHERE id = ?').bind(id).first();
  if (!p || p.cat !== 'duvida') throw new HttpError(404, 'Dúvida não encontrada.');
  if (p.user_id !== user.id) throw new HttpError(403, 'Só quem perguntou escolhe a melhor resposta.');
  if (!(await hasMelhor(env))) throw new HttpError(409, 'Escolher a melhor resposta chega em breve.');
  await limit(env, 'lk', user.id);
  if (b.comment === null) { await env.DB.prepare('DELETE FROM melhores WHERE post_id = ?').bind(id).run(); return json({ ok: true, melhor: null }); }
  const c = await env.DB.prepare(`SELECT c.id, c.user_id, c.anon, c.parent_id FROM comments c WHERE c.id = ?1 AND c.post_id = ?3 AND ${CM_VE}`).bind(String(b.comment || ''), user.id, id).first();
  if (!c) throw new HttpError(404, 'Comentário não encontrado.');
  if (c.parent_id) throw bad('Escolha um comentário, não uma resposta a ele.');
  if (c.user_id === user.id) throw bad('Escolha a resposta de um colega.');
  await env.DB.prepare('INSERT INTO melhores (post_id, comment_id, user_id, em) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (post_id) DO UPDATE SET comment_id = ?2, user_id = ?3, em = ?4').bind(id, c.id, c.anon || c.user_id === OFC ? null : c.user_id, Date.now()).run();
  if (!c.anon) tituloEv(env, notify, c.user_id, ['tira', 'mestre']);
  return json({ ok: true, melhor: c.id });
}
async function listPosts0(url, env, user) {
  const scopeQ = url.searchParams.get('scope') || 'brasil';
  const authorQ = url.searchParams.get('author') || '';
  const oneQ = url.searchParams.get('one') || '';
  let sc, pin = [];
  await hasAnCom(env); /* lido uma vez só por servidor */
  if (oneQ) {
    /* um post só (post aberto: chat, status, busca, salvos, avisos e links), no mesmo formato do feed */
    if (!/^[0-9a-f-]{36}$/.test(oneQ)) throw bad('Publicação inválida.');
    const po = await env.DB.prepare('SELECT p.user_id, p.community_id, p.official, p.anon, u.is_private FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?').bind(oneQ).first();
    if (!po) { const an = await abreAnuncio(env, user, oneQ, HttpError, () => comentariosPag(env, user, oneQ, '', CM_PAGINA)); if (!an) throw semPost(); if (!an.official && (await blockedPair(env, user.id, an.ad.dono))) throw new HttpError(404, FORA); return json({ posts: [an], more: false }); } /* curso, produto ou vídeo anunciado */
    if (po.community_id && !(await commRole(env, po.community_id, user.id))) throw new HttpError(403, 'Esta publicação é de uma comunidade da qual você não participa.');
    if (await privadoFechado(env, user.id, po, oneQ)) throw po.anon ? semPost() : new HttpError(403, 'Siga o perfil para ver esta publicação.');
    sc = { sql: 'p.id = ?', args: [oneQ] };
  } else if (authorQ === OFC) {
    /* posts do UniRad: lidos pelo índice de autor (os posts oficiais ficam no id de quem administra), sem varrer a tabela */
    sc = { sql: 'p.user_id IN (SELECT id FROM users WHERE is_admin = 1) AND p.official = 1', args: [], idx: 'idx_posts_user' };
    pin = await fixadosDe(env, OFC);
  } else if (authorQ) {
    if (!/^[0-9a-f-]{36}$/.test(authorQ)) throw bad('Perfil inválido.');
    if (authorQ !== user.id) {
      const t = await env.DB.prepare('SELECT is_private FROM users WHERE id = ?').bind(authorQ).first();
      if (!t) throw new HttpError(404, 'Perfil não encontrado.');
      if (t.is_private && !(await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(user.id, authorQ).first())) return json({ posts: [], more: false });
    }
    sc = { sql: 'p.community_id IS NULL AND p.anon = 0 AND p.official = 0 AND p.user_id = ?', args: [authorQ] };
    pin = await fixadosDe(env, authorQ);
  } else if (scopeQ === 'seguindo') {
    sc = { sql: 'p.community_id IS NULL AND p.anon = 0 AND p.official = 0 AND p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = ? AND status = \'ok\')', args: [user.id] };
  } else if (url.searchParams.get('community')) {
    const cid = url.searchParams.get('community');
    if (!/^[0-9a-f-]{36}$/.test(cid)) throw bad('Comunidade inválida.');
    if (!(await commRole(env, cid, user.id))) throw new HttpError(403, 'Entre na comunidade para ver as publicações.');
    sc = { sql: 'p.community_id = ?', args: [cid] };
  } else { sc = scopeClause(scopeQ, user.id); sc.vis = true; }
  const cat = url.searchParams.get('cat') || 'tudo';
  let catSql = '';
  const args = [user.id, ...sc.args];
  if (cat !== 'tudo') {
    if (!CATS.includes(cat)) throw bad('Categoria inválida.');
    catSql = ' AND p.cat = ?'; args.push(cat);
  }
  /* cursor da rolagem: "tempo~chave". A chave (id do post + quem compartilhou) desempata posts do mesmo milissegundo,
     para nada pular nem repetir na virada de página. Só o tempo (app antigo ainda em cache) continua funcionando. */
  const bRaw = String(url.searchParams.get('before') || ''), bCut = bRaw.indexOf('~');
  let before = Number(bCut >= 0 ? bRaw.slice(0, bCut) : bRaw) || 0;
  const beforeKey = bCut >= 0 ? bRaw.slice(bCut + 1, bCut + 120) : null;
  /* post anônimo chega ao app só com a hora cheia: o horário exato da virada de página sai daqui, pela chave (1 leitura) */
  if (beforeKey) {
    const [kid, ksb] = beforeKey.split('|');
    const ex = ksb ? await env.DB.prepare('SELECT created_at AS t FROM reposts WHERE post_id = ? AND user_id = ?').bind(kid, ksb).first()
      : await env.DB.prepare('SELECT created_at AS t FROM posts WHERE id = ?').bind(kid).first();
    if (ex && ex.t) before = ex.t;
  }
  const sharedQ = url.searchParams.get('shared') === '1' && !!authorQ && authorQ !== OFC;
  const visibleSql = "p.official = 1 OR (SELECT is_private FROM users uu WHERE uu.id = p.user_id) = 0 OR p.user_id = ? OR EXISTS (SELECT 1 FROM follows ff WHERE ff.follower_id = ? AND ff.followee_id = p.user_id AND ff.status = 'ok')";
  const baseCols = 'p.id, p.cat, p.scope, p.region, p.anon, p.author_name, p.text, p.place, p.salary, p.poll, p.image, p.created_at, p.user_id, p.mod_ok, p.community_id, p.edited_at, p.official, p.concurso, p.fotos' + ((await hasTurbo(env)) ? ', p.turbo_ate' : '') + ((await hasColab(env)) ? ', p.colab' : '') + (authorQ && (await hasVistas(env)) ? ', p.vistas' : '');
  /* grade do perfil no celular: 18 por vez (3 por fileira); o resto continua de 20 em 20 */
  const lim = authorQ ? Math.min(PAGE, Math.max(6, Number(url.searchParams.get('lim')) || PAGE)) : PAGE;
  const pinOn = pin.length && !before;
  let inner, iargs;
  if (sharedQ) {
    inner = `SELECT ${baseCols}, r.user_id AS shared_by, r.created_at AS sort_at FROM reposts r JOIN posts p ON p.id = r.post_id WHERE r.user_id = ?${catSql} AND (${visibleSql})`;
    iargs = [authorQ, ...args.slice(1 + sc.args.length), user.id, user.id];
  } else if (scopeQ === 'seguindo' && !authorQ) {
    inner = `SELECT ${baseCols}, NULL AS shared_by, p.created_at AS sort_at FROM posts p WHERE ${sc.sql}${catSql}
      UNION ALL SELECT ${baseCols}, r.user_id AS shared_by, r.created_at AS sort_at FROM reposts r JOIN posts p ON p.id = r.post_id WHERE r.user_id IN (SELECT followee_id FROM follows WHERE follower_id = ? AND status = 'ok')${catSql} AND (${visibleSql})`;
    iargs = [...args.slice(1), user.id, ...args.slice(1 + sc.args.length), user.id, user.id];
  } else {
    /* feeds Brasil e Região: post de perfil privado só para quem segue (o próprio autor sempre vê) */
    inner = `SELECT ${baseCols}, NULL AS shared_by, p.created_at AS sort_at FROM posts p${sc.idx ? ` INDEXED BY ${sc.idx}` : ''} WHERE ${sc.sql}${catSql}${sc.vis ? ` AND (${visibleSql})` : ''}`;
    iargs = sc.vis ? [...args.slice(1), user.id, user.id] : args.slice(1);
    /* Aviso do UniRad (post oficial na categoria Aviso, guardado com região 0) aparece também no feed de cada região.
       Lê só os avisos dos últimos 30 dias pelo índice de região: nenhuma varredura dos outros posts. */
    if (sc.region) {
      inner += ` UNION ALL SELECT ${baseCols}, NULL AS shared_by, p.created_at AS sort_at FROM posts p INDEXED BY idx_posts_region WHERE p.region = 0 AND p.created_at > ? AND p.official = 1 AND p.cat = 'aviso' AND p.community_id IS NULL${catSql}`;
      iargs.push(Date.now() - AVISO_DIAS * DAY, ...(cat !== 'tudo' ? [cat] : []));
    }
  }
  /* perfil: também as publicações em que a pessoa colabora (idx_colab_user). Vale a privacidade de quem publicou, menos para a própria pessoa */
  if (authorQ && authorQ !== OFC && !sharedQ && (await temColab(env, authorQ))) {
    inner += ` UNION ALL SELECT ${baseCols}, NULL AS shared_by, p.created_at AS sort_at FROM colaboradores co JOIN posts p ON p.id = co.post_id WHERE co.user_id = ? AND co.status = 'aceito'${before ? ' AND co.post_em <= ?' : ''}
      AND p.community_id IS NULL AND p.anon = 0 AND p.official = 0${catSql} AND (co.user_id = ? OR ${visibleSql})`;
    iargs.push(authorQ, ...(before ? [before] : []), ...(cat !== 'tudo' ? [cat] : []), user.id, user.id, user.id);
  }
  let beforeSql = '';
  const oargs = [eu(user), eu(user), eu(user)];
  const CK = "(p.id || '|' || COALESCE(p.shared_by, ''))";
  if (before && beforeKey !== null) { beforeSql = ` AND p.sort_at <= ? AND (p.sort_at < ? OR ${CK} < ?)`; oargs.push(before, before, beforeKey); }
  else if (before) { beforeSql = ' AND p.sort_at < ?'; oargs.push(before); }
  const titOk = await hasTitulos(env); /* o título vem na mesma leitura do autor (apriv = "privado|título"): nenhuma leitura a mais */
  const rows = await env.DB.prepare(
    `SELECT p.*, (SELECT avatar FROM users u WHERE u.id = p.user_id) AS avatar, (SELECT CASE WHEN ${VERDE('u')} IS NOT NULL THEN 'g:' || ${VERDE('u')} WHEN verified = 1 THEN 1 WHEN role = 'Estudante de Radiologia' THEN 2 ELSE 0 END FROM users u WHERE u.id = p.user_id) AS verified, (SELECT ${titOk ? "COALESCE(is_private, 0) || '|' || COALESCE(titulo, '')" : 'is_private'} FROM users u WHERE u.id = p.user_id) AS apriv, (SELECT name FROM users u WHERE u.id = p.shared_by) AS shared_name, (SELECT ${SELO_COL('u')} FROM users u WHERE u.id = p.shared_by) AS shared_sel,
      (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS likes,
      EXISTS (SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked,
      (SELECT COUNT(*) FROM reposts rp WHERE rp.post_id = p.id) AS reposts,
      EXISTS (SELECT 1 FROM reposts rp WHERE rp.post_id = p.id AND rp.user_id = ?) AS reposted,
      EXISTS (SELECT 1 FROM saves sv WHERE sv.post_id = p.id AND sv.user_id = ?) AS saved
     FROM (${inner}) p
     WHERE (p.mod_ok = 1 OR (SELECT COUNT(*) FROM reports r WHERE r.post_id = p.id) < ${HIDE_AFTER_REPORTS})
       AND (p.anon = 1 OR p.official = 1 OR ${NOBLK('p.user_id')}) AND (p.shared_by IS NULL OR ${NOBLK('p.shared_by')})${beforeSql}
     ORDER BY ${pinOn ? `CASE WHEN p.shared_by IS NOT NULL THEN ${FIX_MAX} ${pin.map(() => 'WHEN p.id = ? THEN ' ).map((w, i) => w + i).join(' ')} ELSE ${FIX_MAX} END, ` : ''}p.sort_at DESC, ${CK} DESC LIMIT ${lim + 1}`
  ).bind(...oargs.slice(0, 3), ...iargs, user.id, user.id, user.id, user.id, ...oargs.slice(3), ...(pinOn ? pin : [])).all();
  if (titOk) for (const r of rows.results) { const [a, t] = String(r.apriv ?? '0|').split('|'); r.apriv = Number(a); r.atit = t || null; }
  const more = rows.results.length > lim;
  const posts = rows.results.slice(0, lim);
  if (oneQ && !posts.length) throw new HttpError(404, 'Esta publicação não está disponível.');
  const byId = new Map(posts.map((p) => [p.id, []]));
  const ncBy = new Map();
  const rxBy = new Map(), myRx = new Map(), prim = new Map(), melBy = new Map();
  let cnext; /* post aberto: de onde continuam os comentários (null = já vieram todos) */
  if (posts.length) {
    const ids = posts.map((p) => p.id);
    const qs = ids.map(() => '?').join(',');
    const rxr = await env.DB.prepare(`SELECT post_id, reaction, COUNT(*) AS n FROM likes WHERE post_id IN (${qs}) GROUP BY post_id, reaction`).bind(...ids).all().catch(() => ({ results: [] }));
    for (const r of rxr.results) { if (!rxBy.has(r.post_id)) rxBy.set(r.post_id, {}); rxBy.get(r.post_id)[r.reaction] = r.n; }
    const mine = await env.DB.prepare(`SELECT post_id, reaction FROM likes WHERE user_id = ? AND post_id IN (${qs})`).bind(user.rxId || user.id, ...ids).all().catch(() => ({ results: [] }));
    for (const r of mine.results) myRx.set(r.post_id, r.reaction);
    /* "Primeira publicação" (7 dias): só post com o nome e fora de comunidade. A conta é feita só com os posts com o nome (idx_posts_user):
       um anônimo antigo nunca muda a marca, senão ela contaria que a pessoa já publicou como anônima. oi = quem vê já comentou nele (idx_comments_post). */
    const novos = posts.filter((p) => !p.anon && !p.official && !p.community_id && p.created_at > Date.now() - PRIM_DIAS * DAY).map((p) => p.id);
    if (novos.length) {
      const pr = await env.DB.prepare(`SELECT p.id, EXISTS (SELECT 1 FROM comments c INDEXED BY idx_comments_post WHERE c.post_id = p.id AND c.user_id = ?) AS oi FROM posts p WHERE p.id IN (${novos.map(() => '?').join(',')})
        AND NOT EXISTS (SELECT 1 FROM posts a WHERE a.user_id = p.user_id AND a.created_at < p.created_at AND a.anon = 0 AND a.official = 0 AND a.community_id IS NULL)`).bind(user.rxId || user.id, ...novos).all().catch(() => ({ results: [] }));
      for (const r of pr.results) prim.set(r.id, !!r.oi);
    }
    /* no feed vão só os primeiros comentários de cada post (o app busca o resto ao abrir os comentários);
       um post aberto pelo link (one) leva a primeira página. nc = total visível do post. */
    if (oneQ && !url.searchParams.get('tb')) { /* o destaque turbinado leva só os primeiros, como o feed */
      const c1 = await comentariosPag(env, user, posts[0].id, '', CM_PAGINA);
      ncBy.set(posts[0].id, c1.total); byId.set(posts[0].id, c1.comments); cnext = c1.next;
    } else {
      const v = ids.map((_, i) => '?' + (i + 4)).join(',');
      const cm = await env.DB.prepare(
        `SELECT ${CM_COLS()}
         FROM (SELECT c.*, ROW_NUMBER() OVER (PARTITION BY c.post_id ORDER BY c.created_at, c.id) AS rn, COUNT(*) OVER (PARTITION BY c.post_id) AS nc
           FROM comments c WHERE c.post_id IN (${v}) AND ${CM_VE}) c
         WHERE c.rn <= ?3 ORDER BY c.created_at ASC, c.id ASC`
      ).bind(user.rxId || user.id, user.id, FEED_COMMENTS, ...ids).all();
      for (const c of cm.results) ncBy.set(c.post_id, c.nc);
      const prontos = await comentariosOut(env, user, cm.results);
      cm.results.forEach((c, i) => { byId.get(c.post_id)?.push(prontos[i]); });
    }
    /* dúvida: a melhor resposta vai junto, na frente, mesmo que não esteja entre os primeiros comentários */
    const duv = posts.filter((p) => p.cat === 'duvida').map((p) => p.id);
    if (duv.length && (await hasMelhor(env))) {
      const mr = await melhoresDe(env, user, [...new Set(duv)], oneQ).catch(() => new Map());
      for (const [pid, l] of mr) {
        const top = l.find((c) => !c.parent), tem = new Set((byId.get(pid) || []).map((c) => c.id)); if (!top) continue;
        melBy.set(pid, top.id); byId.set(pid, [top, ...l.filter((c) => c !== top)].filter((c) => !tem.has(c.id)).concat(byId.get(pid) || []));
      }
    }
    const pollIds = posts.filter((p) => p.poll).map((p) => p.id);
    if (pollIds.length) {
      const q = pollIds.map(() => '?').join(',');
      const cnt = await env.DB.prepare(`SELECT post_id, opt, COUNT(*) AS n FROM poll_votes WHERE post_id IN (${q}) GROUP BY post_id, opt`).bind(...pollIds).all();
      const mine = await env.DB.prepare(`SELECT post_id, opt FROM poll_votes WHERE user_id = ? AND post_id IN (${q})`).bind(eu(user), ...pollIds).all();
      for (const p of posts) {
        if (!p.poll) continue;
        const opts = JSON.parse(p.poll);
        const counts = opts.map((t, i) => ({ t, n: cnt.results.find((r) => r.post_id === p.id && r.opt === i)?.n || 0 }));
        const v = mine.results.find((r) => r.post_id === p.id);
        p.pollOut = { options: counts, total: counts.reduce((a, c) => a + c.n, 0), voted: v ? v.opt : null, ...(user.role === ROLE_EST && PAY_POLL.test(p.text) ? { crtr: true } : {}) };
      }
    }
  }
  await censoNosPosts(env, user, posts, { ROLE_EST }).catch(() => {}); /* votações do Censo: sem elas o post sai como texto, nunca derruba o feed */
  const cbBy = await colabsDos(env, user, posts).catch(() => new Map());
  const menBy = new Map();
  if (posts.length) {
    const q = posts.map(() => '?').join(',');
    const mr = await env.DB.prepare(`SELECT pm.post_id, u.id, u.name FROM post_mentions pm JOIN users u ON u.id = pm.user_id WHERE pm.post_id IN (${q}) AND ${NOBLK('u.id')}`).bind(...posts.map((p) => p.id), user.id, user.id).all().catch(() => ({ results: [] }));
    for (const x of mr.results) { if (!menBy.has(x.post_id)) menBy.set(x.post_id, []); menBy.get(x.post_id).push({ id: x.id, name: x.name }); }
    for (const p of posts) if (OFC_AT.test(String(p.text || ''))) { if (!menBy.has(p.id)) menBy.set(p.id, []); menBy.get(p.id).push({ id: OFC, name: 'UniRad' }); }
  }
  /* "Seguindo" vazio: segue alguém que ainda não publicou, ou não segue ninguém? Só lê quando veio vazio (1 a 3 linhas, chave de follows).
     A conta UniRad não conta, como nos números do perfil. */
  const segue = scopeQ === 'seguindo' && !authorQ && !before && !posts.length ? !!(await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND status = 'ok' AND followee_id != 'unirad' LIMIT 1").bind(user.id).first()) : null;
  const saida = posts.map((p) => ({
      id: p.id, cat: p.cat, scope: p.scope, ...(p.anon && !p.official && amplo(p) ? {} : { region: p.region }),
      author: p.official ? 'UniRad' : p.anon ? nomeAnon(p, p.verified === 2) : p.author_name, authorId: p.anon || p.official ? null : p.user_id, authorAvatar: p.anon || p.official ? null : (p.avatar || null), authorVerified: !p.anon && !p.official && (p.verified === 1 || typeof p.verified === 'string'), ...(!p.anon && !p.official && typeof p.verified === 'string' ? { authorVerde: p.verified.slice(2) } : {}), authorStudent: !p.anon && !p.official && p.verified === 2, official: !!p.official, image: p.image || null, ...(p.image && p.fotos ? { fotos: lerFotos(p.fotos) } : {}),
      text: p.text, place: p.place || '', salary: p.salary || '', concurso: lerConcurso(p.concurso), ...(p.shared_by ? { t: p.sort_at } : quando(p.anon, p.created_at)), origT: p.anon ? tAnon(p.created_at) : p.created_at, ck: `${p.id}|${p.shared_by || ''}`,
      sharedBy: p.shared_by ? { id: p.shared_by, name: p.shared_by === OFC ? 'UniRad' : p.shared_name || 'Profissional', ...(p.shared_by === OFC ? { official: true } : seloDe(p.shared_sel)) } : null, reposts: p.reposts, reposted: !!p.reposted,
      likes: p.likes, rx: rxBy.get(p.id) || {}, myRx: myRx.get(p.id) || null, liked: !!p.liked, saved: !!p.saved, mine: p.user_id === user.id, ...(p.turbo_ate > Date.now() ? { turbo: true } : {}), ...(p.user_id === user.id && p.turbo_ate ? { turboAte: p.turbo_ate } : {}), edited: !!p.edited_at, pinned: pin.includes(p.id) && !p.shared_by, ...(p.vistas != null && !p.shared_by && (p.official ? user.rxId === OFC : p.user_id === user.id && user.rxId !== OFC) ? { vistas: p.vistas } : {}), community: p.community_id || null, pub: !p.anon && !p.community_id && (!!p.official || !p.apriv), comments: byId.get(p.id) || [], cmore: Math.max(0, (ncBy.get(p.id) || 0) - (byId.get(p.id) || []).length), ...(cnext !== undefined ? { cnext } : {}), poll: p.pollOut || null, ...(p.censoOut ? { censo: p.censoOut } : {}), mentions: menBy.get(p.id) || [], ...(prim.has(p.id) ? { prim: true, oi: prim.get(p.id) } : {}), ...(p.atit && !p.anon && !p.official ? { authorTitulo: p.atit } : {}), ...(cbBy.get(p.id) || {}), ...(p.cat === 'duvida' ? { melhor: melBy.get(p.id) || null, escolhe: p.user_id === user.id && melhorOk } : {})
    }));
  await marcaPosts(env, user, saida); /* só as publicações anunciadas */
  return json({
    posts: saida,
    more, ...(segue === null ? {} : { segue })
  });
}

const normKey = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/* Resume as avaliações de um local: cada assunto só aparece com 3 respostas ou mais. */
function summarize(rows) {
  const out = {};
  for (const r of rows) {
    if (!TOPICS[r.topic]) continue;
    const n = r.n, avg = r.avg, kind = TOPICS[r.topic];
    const visible = n >= MIN_RATES;
    const pctNao = kind === 'yn' ? Math.round((r.nao / n) * 100) : null;
    const pctSim = kind === 'yn' ? Math.round((r.sim / n) * 100) : null;
    let state = 'mid';
    if (visible) {
      if (kind === 'yn') state = r.nao / n >= 0.5 ? 'crit' : r.sim / n >= 0.5 ? 'good' : 'mid';
      else state = avg < 2.5 ? 'crit' : avg >= 4 ? 'good' : 'mid';
    }
    out[r.topic] = { topic: r.topic, kind, n, visible, avg: visible ? Math.round(avg * 10) / 10 : null, pctNao: visible ? pctNao : null, pctSim: visible ? pctSim : null, state };
  }
  const vis = Object.values(out).filter((t) => t.visible);
  const geral = vis.length ? Math.round((vis.reduce((a, t) => a + t.avg, 0) / vis.length) * 10) / 10 : null;
  return { topics: out, geral, crit: vis.filter((t) => t.state === 'crit').length };
}
async function notifyWatchers(env, kind, ref, name, byUser) {
  const w = await env.DB.prepare('SELECT user_id FROM watch WHERE kind = ? AND ref = ? AND user_id != ? LIMIT 200').bind(kind, ref, byUser).all();
  for (const r of w.results) await notify(env, { to: r.user_id, type: 'placenew', actorName: name, ref, snippet: name });
}
/* média da empresa: cada pessoa conta uma vez por assunto (a média das notas dela nos locais daquela empresa) */
const compSql = (w) => `SELECT company_id AS place_id, topic, COUNT(*) AS n, AVG(v) AS avg, SUM(fn) AS nao, SUM(fs) AS sim FROM (SELECT company_id, topic, user_id, AVG(value) AS v, AVG(value = 1) AS fn, AVG(value = 5) AS fs FROM company_rates WHERE ${w} GROUP BY company_id, topic, user_id) GROUP BY company_id, topic`;
const RATE_SQL = 'SELECT place_id, topic, COUNT(*) AS n, AVG(value) AS avg, SUM(value = 1) AS nao, SUM(value = 5) AS sim FROM place_rates';

async function rateLimit(env, table, userId, max, windowMs) {
  const n = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ? AND created_at > ?`).bind(userId, Date.now() - windowMs).first()).n;
  if (n >= max) throw new HttpError(429, 'Muitas ações em pouco tempo. Tente de novo mais tarde.');
}

function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['image/jpeg', 'jpg'];
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return ['image/png', 'png'];
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return ['image/webp', 'webp'];
  return null;
}

async function upload(req, env, user, url) {
  const thumbOf = url.searchParams.get('thumb');
  if (thumbOf) return uploadThumb(req, env, user, thumbOf);
  const len = Number(req.headers.get('content-length') || 0);
  if (len > MAX_IMG) throw new HttpError(413, 'Foto muito grande. Tente outra.');
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_IMG) throw new HttpError(413, 'Foto muito grande. Tente outra.');
  const kind = sniff(new Uint8Array(buf.slice(0, 16)));
  if (!kind) throw bad('Envie uma imagem JPG, PNG ou WEBP.');
  /* código criado no celular: reenviar a mesma foto (a resposta se perdeu) não guarda outra cópia. Uma leitura pela chave da tabela */
  let cid = cidOf({ cid: url.searchParams.get('id') });
  if (cid) { const ex = await envioDe(env, cid); if (ex && ex.user_id === user.id) return json({ key: ex.key, dup: true }, 200); if (ex) cid = null; }
  await limit(env, 'up', user.id); /* conta envios, não fotos que ainda existem */
  const w = Number(url.searchParams.get('w')), h = Number(url.searchParams.get('h'));
  const dims = Number.isInteger(w) && Number.isInteger(h) && w >= 10 && h >= 10 && w <= 20000 && h <= 20000 ? `_${w}x${h}` : '';
  const key = `${cid || crypto.randomUUID()}${dims}.${kind[1]}`;
  await env.PHOTOS.put(key, buf, { httpMetadata: { contentType: kind[0] } });
  await env.DB.prepare('INSERT INTO uploads (key, user_id, created_at) VALUES (?, ?, ?)').bind(key, user.id, Date.now()).run();
  await copiaNova(env, key, buf, kind[0]); /* cópia de segurança das fotos */
  return json({ key }, 201);
}

const envioDe = (env, cid) => env.DB.prepare('SELECT key, user_id FROM uploads WHERE key >= ? AND key < ? LIMIT 1').bind(cid, cid + '~').first();
/* a pessoa cancelou o envio: apaga a foto que tiver chegado. Só a própria foto, e nunca uma que já esteja em algo publicado ou agendado */
async function uploadCancela(env, user, url) {
  const cid = cidOf({ cid: url.searchParams.get('id') }); if (!cid) throw bad('Foto inválida.');
  const ex = await envioDe(env, cid); if (!ex || ex.user_id !== user.id) return json({ ok: true });
  const usa = async (sql) => !!(await env.DB.prepare(sql).bind(user.id, `%${cid}%`).first());
  if ((await imageInUse(env, ex.key)) || (await usa('SELECT 1 AS x FROM posts WHERE user_id IN (?, \'unirad\') AND fotos LIKE ? LIMIT 1')) || (await usa('SELECT 1 AS x FROM agendados WHERE user_id = ? AND dados LIKE ? LIMIT 1'))
    || (await usa('SELECT 1 AS x FROM stories WHERE user_id IN (?, \'unirad\') AND stickers LIKE ? LIMIT 1'))) return json({ ok: true, usada: true });
  await dropImage(env, ex.key, true);
  return json({ ok: true });
}

/* miniatura de uma foto sua (só fotos novas); se falhar, o feed usa a foto normal */
async function uploadThumb(req, env, user, key) {
  await ownUpload(env, user, key);
  const len = Number(req.headers.get('content-length') || 0);
  if (len > THUMB_MAX) throw new HttpError(413, 'Miniatura muito grande.');
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > THUMB_MAX) throw new HttpError(413, 'Miniatura muito grande.');
  const kind = sniff(new Uint8Array(buf.slice(0, 16)));
  if (!kind) throw bad('Envie uma imagem JPG, PNG ou WEBP.');
  await env.PHOTOS.put('t/' + key, buf, { httpMetadata: { contentType: kind[0] } });
  return json({ ok: true }, 201);
}

async function serveImage(env, key, thumb) {
  if (!KEY_RE.test(key)) throw new HttpError(404, 'Não encontrado.');
  const obj = (thumb && (await env.PHOTOS.get('t/' + key))) || (await env.PHOTOS.get(key));
  if (!obj) throw new HttpError(404, 'Não encontrado.');
  /* content-length: o celular sabe quando a foto chegou pela metade e não guarda a cópia cortada */
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'application/octet-stream', 'content-length': String(obj.size), 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}

async function ownUpload(env, user, key) {
  if (!KEY_RE.test(key)) throw bad('Foto inválida.');
  const r = await env.DB.prepare('SELECT 1 AS x FROM uploads WHERE key = ? AND user_id = ?').bind(key, user.id).first();
  if (!r) throw bad('Foto inválida.');
}

/* semLixeira: foto de status vencido (não guarda a cópia por mais 30 dias) */
async function dropImage(env, key, semLixeira = false) {
  if (!key) return;
  await env.PHOTOS.delete([key, 't/' + key]);
  await env.DB.prepare('DELETE FROM uploads WHERE key = ?').bind(key).run();
  if (semLixeira) await copiaTira(env, key); else await copiaParaLixeiraFundo(env, [key]); /* a cópia fica 30 dias na lixeira */
}

const tagKey = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function extractTags(text) {
  const out = new Set();
  for (const m of String(text).matchAll(/(^|[^\p{L}\d_&])#([\p{L}\d_]{2,30})/gu)) { if (!/^\d+$/.test(m[2])) out.add(tagKey(m[2])); if (out.size >= 5) break; }
  return [...out];
}
async function saveTags(env, id, text, t) {
  const tags = extractTags(text);
  const stmts = [env.DB.prepare('DELETE FROM post_tags WHERE post_id = ?').bind(id), ...tags.map((g) => env.DB.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag, created_at) VALUES (?, ?, ?)').bind(id, g, t))];
  await env.DB.batch(stmts).catch(() => {});
}
/* quem pode abrir o post: membro da comunidade; perfil privado, só quem segue */
async function canSeePost(env, uid, po) {
  if (po.community_id && !(await commRole(env, po.community_id, uid))) return false;
  if (po.is_private && !po.official && po.user_id !== uid && !(await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(uid, po.user_id).first())) return false;
  return true;
}
/* "@Nome" digitado sem escolher da lista (a edição não tem a lista): acha a pessoa pelo nome completo, só se o nome for único.
   Busca pelo nome exato que vem depois do "@" (cada ponto onde uma palavra termina é um nome possível), e não pelas
   primeiras pessoas que começam com o primeiro nome: com muitos homônimos, a pessoa certa ficava de fora. */
/* menções da bio: só nomes que existem e que eu posso ver (bloqueio nos dois sentidos); @UniRad abre a conta oficial */
async function bioMents(env, user, bio, owner) {
  const t = String(bio || ''); if (!t.includes('@')) return [];
  const out = /@uni\s?rad\b/i.test(t) ? [{ id: OFC, name: 'UniRad' }] : [];
  const ids = await mentionsByName(env, { id: owner }, t); /* o dono da bio não se marca; quem está olhando pode estar marcado */
  if (ids.length) {
    const rs = await env.DB.prepare(`SELECT id, name FROM users WHERE id IN (${ids.map(() => '?').join(',')}) AND ${NOBLK('id')}`).bind(...ids, user.id, user.id).all();
    out.push(...rs.results.map((x) => ({ id: x.id, name: x.name })));
  }
  return out;
}
async function mentionsByName(env, user, text) {
  const low = text.toLowerCase(), out = [], seen = new Set();
  const ats = [...text.matchAll(/@([\p{L}'’-]{2,})/gu)].filter((m) => !seen.has(m[1].toLowerCase()) && seen.add(m[1].toLowerCase())).slice(0, 5);
  for (const m of ats) {
    const rest = text.slice(m.index + 1, m.index + 81), cand = new Set();
    for (let i = m[1].length; i <= rest.length && cand.size < 40; i++) if (i === rest.length || !/[\p{L}\p{N}]/u.test(rest[i])) cand.add(rest.slice(0, i).trim());
    const list = [...cand].filter(Boolean);
    if (!list.length) continue;
    const rs = await env.DB.prepare(`SELECT id, name FROM users WHERE suspended = 0 AND id != ? AND name COLLATE NOCASE IN (${list.map(() => '?').join(',')}) LIMIT 50`).bind(user.id, ...list).all().catch(() => ({ results: [] }));
    const hit = rs.results.filter((u) => low.includes('@' + String(u.name).toLowerCase()));
    if (!hit.length) continue;
    /* "@Ana Souza" não marca também quem se chama só "Ana": fica o nome mais longo; nome repetido por duas pessoas não marca ninguém */
    const len = Math.max(...hit.map((u) => u.name.length)), top = hit.filter((u) => u.name.length === len);
    if (new Set(top.map((u) => u.name.toLowerCase())).size === 1 && top.length === 1) out.push(top[0].id);
  }
  return out;
}
/* menções clicáveis em vários textos de uma vez (comentários): cada "@Nome" vira link para a pessoa
   se o nome bater com uma conta só, ativa e sem bloqueio entre as duas; "@UniRad" leva à conta oficial.
   Nome que não existe ou está bloqueado continua texto comum. */
const OFC_AT = /@uni\s?rad(?![\p{L}\p{N}_])/iu;
async function textMents(env, user, texts) {
  const cands = texts.map((t) => {
    const s = String(t || ''), out = new Set();
    if (!s.includes('@')) return out;
    for (const m of s.matchAll(/@([\p{L}'’-]{2,})/gu)) {
      const ws = s.slice(m.index + 1, m.index + 81).split(/(?<=[\p{L}\p{N}'’-])(?=[^\p{L}\p{N}'’-])/u);
      let acc = '';
      for (let i = 0; i < ws.length && i < 8; i++) { acc += ws[i]; const c = acc.trim(); if (c && /[\p{L}\p{N}]$/u.test(c)) out.add(c); }
      if (out.size > 60) break;
    }
    return out;
  });
  const all = [...new Set(cands.flatMap((c) => [...c]))];
  const found = new Map();
  for (let i = 0; i < all.length; i += 80) {
    const part = all.slice(i, i + 80);
    const rs = await env.DB.prepare(`SELECT id, name FROM users WHERE suspended = 0 AND name COLLATE NOCASE IN (${part.map(() => '?').join(',')}) AND ${NOBLK('id')} LIMIT 400`).bind(...part, user.id, user.id).all().catch(() => ({ results: [] }));
    for (const u of rs.results) { const k = String(u.name).toLowerCase(); found.set(k, found.has(k) ? null : { id: u.id, name: u.name }); }
  }
  return texts.map((t, i) => {
    const out = OFC_AT.test(String(t || '')) ? [{ id: OFC, name: 'UniRad' }] : [];
    for (const k of cands[i]) { const u = found.get(k.toLowerCase()); if (u && !out.some((x) => x.id === u.id)) out.push(u); }
    return out;
  });
}
/* salva as menções do post e avisa quem foi marcado agora (uma vez só por post).
   edit = true: quem saiu do texto perde o link; quem já estava não é avisado de novo. */
async function saveMentions(env, user, id, text, list, actorName, official = false, edit = false) {
  let ids = (Array.isArray(list) ? list : []).map((x) => String(x && x.id ? x.id : x));
  if (edit) {
    const cur = await env.DB.prepare('SELECT user_id FROM post_mentions WHERE post_id = ?').bind(id).all();
    ids = [...cur.results.map((r) => r.user_id), ...ids, ...(await mentionsByName(env, user, text))];
  }
  ids = [...new Set(ids.filter((x) => /^[0-9a-f-]{36}$/.test(x) && x !== user.id))].slice(0, 5);
  const low = text.toLowerCase(), keep = [];
  const po = await env.DB.prepare('SELECT p.user_id, p.community_id, p.official, p.anon, u.is_private FROM posts p LEFT JOIN users u ON u.id = p.user_id WHERE p.id = ?').bind(id).first();
  for (const uid of ids) {
    const u = await env.DB.prepare('SELECT id, name FROM users WHERE id = ? AND suspended = 0').bind(uid).first();
    if (!u || !low.includes('@' + String(u.name).toLowerCase())) continue;
    if (await blockedPair(env, user.id, u.id)) continue; /* bloqueio: não menciona nem avisa */
    keep.push(u.id);
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO post_mentions (post_id, user_id) VALUES (?, ?)').bind(id, u.id).run().catch(() => null);
    if (!(ins && ins.meta && ins.meta.changes)) continue;
    /* privacidade: só avisa quem consegue abrir o post; quem já foi avisado deste post (marcado, tirado e marcado de novo) não recebe outro */
    if (po && !(await canSeePost(env, u.id, po))) continue;
    if (await env.DB.prepare("SELECT 1 AS x FROM notifications WHERE user_id = ? AND type = 'mention' AND ref = ?").bind(u.id, id).first()) continue;
    /* anonimato: post anônimo ou oficial não leva quem escreveu no aviso (by só serve para respeitar bloqueio) */
    await notify(env, { to: u.id, type: 'mention', actorId: official || (po && po.anon) ? null : user.id, actorName, ref: id, snippet: text, by: user.id });
  }
  if (edit) {
    const out = (await env.DB.prepare('SELECT user_id FROM post_mentions WHERE post_id = ?').bind(id).all()).results.map((r) => r.user_id).filter((x) => !keep.includes(x));
    if (out.length) await env.DB.prepare(`DELETE FROM post_mentions WHERE post_id = ? AND user_id IN (${out.map(() => '?').join(',')})`).bind(id, ...out).run();
  }
}
const EVENT_KINDS = ['Curso', 'Congresso', 'Palestra', 'Evento'];
const todayManaus = () => new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10);
async function listEvents(url, env, user) {
  const sc = url.searchParams.get('scope') === 'brasil' ? 'brasil' : 'regiao';
  const where = sc === 'brasil' ? "e.scope = 'brasil'" : 'e.region = ?';
  const skip = Math.max(0, Math.min(5000, Number(url.searchParams.get('skip')) | 0)); /* "Ver mais": de 60 em 60 */
  const r = await env.DB.prepare(`SELECT e.id, e.user_id, e.title, e.kind, e.date, e.time, e.place, e.description, e.scope, e.region, (SELECT name FROM users u WHERE u.id = e.user_id) AS author, (SELECT ${SELO_COL('u')} FROM users u WHERE u.id = e.user_id) AS asel, (SELECT COUNT(*) FROM event_going g WHERE g.event_id = e.id) AS going, EXISTS (SELECT 1 FROM event_going g WHERE g.event_id = e.id AND g.user_id = ?) AS iam
    FROM events e WHERE ${where} AND e.date >= ? AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ? AND k.blocked_id = e.user_id) OR (k.blocker_id = e.user_id AND k.blocked_id = ?))
    ORDER BY e.date, e.time, e.id LIMIT ? OFFSET ?`).bind(...[user.id, ...(sc === 'brasil' ? [] : [user.region]), todayManaus(), user.id, user.id, 61, skip]).all();
  const more = r.results.length > 60; r.results = r.results.slice(0, 60);
  return json({ more, events: r.results.map((e) => ({ id: e.id, title: e.title, kind: e.kind, date: e.date, time: e.time, place: e.place, description: e.description, scope: e.scope, region: e.region, author: e.author || 'Profissional', sel: e.user_id === OFC ? { official: true } : seloDe(e.asel), mine: e.user_id === user.id, going: e.going, iam: !!e.iam })) });
}
async function createEvent(req, env, user) {
  const b = await readJson(req);
  const rep = await jaFoi(env, 'events', b, user); if (rep.dup) return json({ id: rep.id, dup: true }, 200);
  const title = str(b.title, 80), kind = String(b.kind || ''), date = String(b.date || ''), time = String(b.time || '');
  if (title.length < 3) throw bad('Dê um título para o evento.');
  if (!EVENT_KINDS.includes(kind)) throw bad('Escolha o tipo do evento.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw bad('Informe a data do evento.');
  if (date < todayManaus()) throw bad('A data já passou.');
  if (date > new Date(Date.now() + 730 * DAY).toISOString().slice(0, 10)) throw bad('A data está muito distante.');
  if (time && !/^\d{2}:\d{2}$/.test(time)) throw bad('Horário inválido.');
  if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM events WHERE user_id = ? AND created_at > ?').bind(user.id, Date.now() - DAY).first()).n >= 5) throw new HttpError(429, 'Você já criou 5 eventos hoje. Tente amanhã.');
  const id = rep.id || crypto.randomUUID();
  await env.DB.prepare('INSERT INTO events (id, user_id, title, kind, date, time, place, description, scope, region, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, user.id, title, kind, date, time, str(b.place, 120), str(b.description, 300), b.scope === 'brasil' ? 'brasil' : 'regiao', user.region, Date.now()).run();
  return json({ id }, 201);
}
async function eventRoutes(req, env, user, p, m) {
  const mm = p.match(/^\/api\/events\/([0-9a-f-]{36})(?:\/(going))?$/);
  if (!mm) return null;
  const [, id, act] = mm;
  const ev = await env.DB.prepare('SELECT user_id FROM events WHERE id = ?').bind(id).first();
  if (!ev) throw new HttpError(404, 'Evento não encontrado.');
  if (act === 'going' && m === 'POST') {
    /* evento de quem tem bloqueio com você não aparece na agenda; o "Vou" também não passa */
    if (ev.user_id !== user.id && (await blockedPair(env, user.id, ev.user_id))) throw new HttpError(404, 'Evento não encontrado.');
    await limit(env, 'ev', user.id);
    const del = await env.DB.prepare('DELETE FROM event_going WHERE event_id = ? AND user_id = ?').bind(id, user.id).run();
    let iam = false;
    if (!del.meta.changes) { await env.DB.prepare('INSERT INTO event_going (event_id, user_id, created_at) VALUES (?, ?, ?)').bind(id, user.id, Date.now()).run(); iam = true; }
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM event_going WHERE event_id = ?').bind(id).first()).n;
    return json({ iam, going: n });
  }
  if (!act && m === 'DELETE') {
    if (ev.user_id !== user.id && !user.is_admin) throw new HttpError(403, 'Só quem criou pode apagar.');
    await env.DB.batch([env.DB.prepare('DELETE FROM event_going WHERE event_id = ?').bind(id), env.DB.prepare('DELETE FROM events WHERE id = ?').bind(id)]);
    return json({ ok: true });
  }
  return null;
}
/* Tudo que pertence a um conjunto de posts que vai sumir (idsSql devolve os ids; a = parâmetros dele).
   Os avisos que falam destes posts somem junto (avisos.js). Status de OUTRAS pessoas não é apagado: só perde o trecho do texto apagado.
   Denúncias ficam de fora (cada chamada mantém a regra que já tinha). */
function postPurge(env, idsSql, ...a) {
  const P = `(${idsSql})`;
  return [
    ...colabPurge(env, P, a), ...postSai(env, P, a),
    ...avisosDaPublicacao(env, P, a),
    env.DB.prepare(`UPDATE stories SET text = '' WHERE post_id IN ${P}`).bind(...a),
    env.DB.prepare(`UPDATE users SET pinned_post_id = NULL WHERE pinned_post_id IN ${P}`).bind(...a),
    env.DB.prepare(`DELETE FROM comment_likes WHERE comment_id IN (SELECT id FROM comments WHERE post_id IN ${P})`).bind(...a),
    env.DB.prepare(`DELETE FROM comment_reports WHERE comment_id IN (SELECT id FROM comments WHERE post_id IN ${P})`).bind(...a),
    env.DB.prepare(`DELETE FROM comments WHERE post_id IN ${P}`).bind(...a),
    ...['likes', 'reposts', 'poll_votes', 'saves', 'post_tags', 'post_mentions'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE post_id IN ${P}`).bind(...a)),
    ...(melhorOk ? [env.DB.prepare(`DELETE FROM melhores WHERE post_id IN ${P}`).bind(...a)] : []),
    ...(vistaOk ? [env.DB.prepare(`DELETE FROM post_vistas WHERE post_id IN ${P}`).bind(...a)] : []), /* quem viu (0066); o que sobrar sai na limpeza da noite */
  ];
}
/* Denúncias guardadas (lista do painel): ficam até 180 dias e depois somem sozinhas (rotina diária). */
const REPORT_KEEP_DAYS = 180;
const cut = (t, n) => { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const reportRow = (env, kind, refId, first, reported, text, handled) => env.DB.prepare('INSERT OR IGNORE INTO msg_reports (id, message_id, conv_id, reporter_id, reported_id, text_snapshot, created_at, handled) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  .bind(crypto.randomUUID(), `${kind}:${refId}`, '', first || 'removida:' + refId, reported || '', cut(text, 2400), Date.now(), handled ? 1 : 0);
const whoWrote = (anon, name) => (anon ? OCULTO : name || 'Conta removida'); /* anônimo: o nome nem é guardado */
const comoSaiu = (anon, how) => (anon ? semConta(how) : how);
/* Post denunciado que vai sumir: antes de apagar, o texto vai para a lista de denúncias do painel. */
async function keepReportedPosts(env, idsSql, args, how, handled = false) {
  const rs = await env.DB.prepare(`SELECT p.id, p.user_id, p.anon, p.text, p.image, p.mod_ok, (SELECT name FROM users u WHERE u.id = p.user_id) AS uname,
      (SELECT COUNT(*) FROM reports r WHERE r.post_id = p.id) AS n, (SELECT r.user_id FROM reports r WHERE r.post_id = p.id ORDER BY r.created_at LIMIT 1) AS first
    FROM posts p WHERE p.id IN (${idsSql}) AND p.official = 0 AND EXISTS (SELECT 1 FROM reports r WHERE r.post_id = p.id)`).bind(...args).all();
  if (!rs.results.length) return;
  await env.DB.batch(rs.results.map((x) => reportRow(env, 'post', x.id, x.first, x.user_id,
    `[Denúncia de publicação — ${x.n} ${x.n > 1 ? 'denúncias' : 'denúncia'}]\n[${comoSaiu(x.anon, how)}]\nAutor: ${whoWrote(x.anon, x.uname)}\n${x.image ? '[A publicação tinha uma foto]\n' : ''}Texto: ${x.text}`, handled || x.mod_ok)));
}
/* Comentário denunciado que vai sumir: o mesmo, com o trecho do post onde estava. */
async function keepReportedComments(env, idsSql, args, how, handled = false) {
  const rs = await env.DB.prepare(`SELECT c.id, c.user_id, c.anon, c.text, (SELECT name FROM users u WHERE u.id = c.user_id) AS uname, (SELECT text FROM posts p WHERE p.id = c.post_id) AS ptext,
      (SELECT COUNT(*) FROM comment_reports r WHERE r.comment_id = c.id) AS n, (SELECT r.user_id FROM comment_reports r WHERE r.comment_id = c.id ORDER BY r.created_at LIMIT 1) AS first
    FROM comments c WHERE c.id IN (${idsSql}) AND EXISTS (SELECT 1 FROM comment_reports r WHERE r.comment_id = c.id)`).bind(...args).all();
  if (!rs.results.length) return;
  await env.DB.batch(rs.results.map((x) => reportRow(env, 'comentario', x.id, x.first, x.user_id,
    `[Denúncia de comentário — ${x.n} ${x.n > 1 ? 'denúncias' : 'denúncia'}]\n[${comoSaiu(x.anon, how)}]\nAutor: ${whoWrote(x.anon, x.uname)}\n${x.ptext == null ? 'Em um anúncio' : `No post: ${cut(String(x.ptext).replace(/\s+/g, ' '), 120)}`}\nComentário: ${x.text}`, handled)));
}
async function purgeOldReports(env) {
  await env.DB.prepare('DELETE FROM msg_reports WHERE created_at < ?').bind(Date.now() - REPORT_KEEP_DAYS * DAY).run();
}
/* a foto ainda é usada em outro lugar? (a mesma chave pode ter ido em outra mensagem, post, status ou perfil) */
async function imageInUse(env, key) {
  if (await quizUsaImagem(env, key)) return true; /* imagem de pergunta do quiz */
  if (await curioUsaImagem(env, key)) return true; /* imagem do Você sabia? */
  if ((await hasCursos(env)) && (await env.DB.prepare('SELECT 1 AS x FROM cursos WHERE imagem = ? LIMIT 1').bind(key).first())) return true; /* foto de curso */
  return !!(await env.DB.prepare('SELECT 1 AS x FROM posts WHERE image = ?1 UNION ALL SELECT 1 FROM messages WHERE image = ?1 AND deleted_at IS NULL UNION ALL SELECT 1 FROM stories WHERE image = ?1 UNION ALL SELECT 1 FROM users WHERE avatar = ?1 LIMIT 1').bind(key).first());
}

async function removeCommunity(env, id) {
  await keepReportedComments(env, 'SELECT id FROM comments WHERE post_id IN (SELECT id FROM posts WHERE community_id = ?)', [id], 'Apagado junto com a comunidade');
  await keepReportedPosts(env, 'SELECT id FROM posts WHERE community_id = ?', [id], 'Apagada junto com a comunidade');
  const posts = await env.DB.prepare('SELECT id, image, fotos FROM posts WHERE community_id = ?').bind(id).all();
  for (const po of posts.results) { await dropImage(env, po.image); await dropFotos(env, po.fotos); }
  await env.DB.batch([
    ...postPurge(env, 'SELECT id FROM posts WHERE community_id = ?', id),
    env.DB.prepare('DELETE FROM reports WHERE post_id IN (SELECT id FROM posts WHERE community_id = ?)').bind(id),
    env.DB.prepare('DELETE FROM posts WHERE community_id = ?').bind(id),
    env.DB.prepare('DELETE FROM community_members WHERE community_id = ?').bind(id),
    env.DB.prepare('DELETE FROM communities WHERE id = ?').bind(id)
  ]);
}
const commKey = (s) => tagKey(String(s).trim().replace(/\s+/g, ' '));
/* papel na comunidade: 'admin', 'member' ou null. Quem foi banido fica com a linha 'banned' (para não voltar tocando em Entrar), mas conta como fora. */
async function commRole(env, cid, uid) {
  const r = await env.DB.prepare('SELECT role FROM community_members WHERE community_id = ? AND user_id = ?').bind(cid, uid).first();
  return r && r.role !== 'banned' ? r.role : null;
}
async function commBanned(env, cid, uid) {
  return !!(await env.DB.prepare("SELECT 1 AS x FROM community_members WHERE community_id = ? AND user_id = ? AND role = 'banned'").bind(cid, uid).first());
}
const COMM_PAGE = 60;
async function listCommunities(url, env, user) {
  const q = String(url.searchParams.get('q') || '').trim().slice(0, 40);
  const skip = Math.max(0, Math.min(5000, Number(url.searchParams.get('skip')) | 0));
  const like = likeDe(commKey(q)); /* name_key: o nome já guardado sem acento */
  const cols = `c.id, c.name, c.description, c.color, (SELECT COUNT(*) FROM community_members m WHERE m.community_id = c.id AND m.role != 'banned') AS members, (SELECT role FROM community_members m WHERE m.community_id = c.id AND m.user_id = ?1) AS role`;
  const filt = `(?2 = '' OR c.name_key LIKE ?3 ESCAPE '\\')`;
  const map = (c) => ({ id: c.id, name: c.name, description: c.description, color: c.color, members: c.members, role: c.role === 'banned' ? null : c.role || null });
  /* as minhas vêm todas na primeira página; as outras, de 60 em 60 ("Ver mais") */
  const mine = skip ? { results: [] } : await env.DB.prepare(`SELECT ${cols} FROM communities c JOIN community_members me ON me.community_id = c.id AND me.user_id = ?1 AND me.role != 'banned' WHERE ${filt} ORDER BY members DESC, c.created_at DESC LIMIT 200`).bind(user.id, q, like).all();
  const oth = await env.DB.prepare(`SELECT ${cols} FROM communities c WHERE ${filt} AND NOT EXISTS (SELECT 1 FROM community_members me WHERE me.community_id = c.id AND me.user_id = ?1 AND me.role != 'banned') ORDER BY members DESC, c.created_at DESC, c.id LIMIT ?4 OFFSET ?5`).bind(user.id, q, like, COMM_PAGE + 1, skip).all();
  return json({ mine: mine.results.map(map), others: oth.results.slice(0, COMM_PAGE).map(map), more: oth.results.length > COMM_PAGE });
}
async function createCommunity(req, env, user) {
  const b = await readJson(req);
  const rep = await jaFoi(env, 'communities', b, user, 'owner_id'); if (rep.dup) return json({ id: rep.id, dup: true }, 200);
  const name = str(b.name, 40).replace(/\s+/g, ' ');
  if (name.length < 3) throw bad('Dê um nome de pelo menos 3 letras.');
  if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM communities WHERE owner_id = ? AND created_at > ?').bind(user.id, Date.now() - DAY).first()).n >= 3) throw new HttpError(429, 'Você já criou 3 comunidades hoje. Tente amanhã.');
  const description = str(b.description, 200);
  const color = Math.max(0, Math.min(7, Number(b.color) | 0));
  const id = rep.id || crypto.randomUUID(), now = Date.now();
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO communities (id, name, name_key, description, color, owner_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, name, commKey(name), description, color, user.id, now),
      env.DB.prepare("INSERT INTO community_members (community_id, user_id, role, created_at) VALUES (?, ?, 'admin', ?)").bind(id, user.id, now)
    ]);
  } catch { throw bad('Já existe uma comunidade com esse nome.'); }
  return json({ id }, 201);
}
async function communityInfo(env, user, id) {
  const c = await env.DB.prepare("SELECT c.id, c.name, c.description, c.color, c.owner_id, (SELECT COUNT(*) FROM community_members m WHERE m.community_id = c.id AND m.role != 'banned') AS members, (SELECT name FROM users u WHERE u.id = c.owner_id) AS owner FROM communities c WHERE c.id = ?").bind(id).first();
  if (!c) throw new HttpError(404, 'Comunidade não encontrada.');
  const role = await commRole(env, id, user.id);
  return { id: c.id, name: c.name, description: c.description, color: c.color, members: c.members, owner: c.owner || '', role, banned: !role && (await commBanned(env, id, user.id)) };
}
async function communityRoutes(req, env, user, url, p, m) {
  const mm = p.match(/^\/api\/communities\/([0-9a-f-]{36})(?:\/(join|leave|members)(?:\/([0-9a-f-]{36})(?:\/(ban|admin))?)?)?$/);
  if (!mm) return null;
  const [, id, act, target, op] = mm;
  if (!act && m === 'GET') return json({ community: await communityInfo(env, user, id) });
  if (!act && m === 'DELETE') {
    if ((await commRole(env, id, user.id)) !== 'admin') throw new HttpError(403, 'Só quem administra pode apagar a comunidade.');
    await removeCommunity(env, id);
    return json({ ok: true });
  }
  if (act === 'join' && m === 'POST') {
    await communityInfo(env, user, id);
    if (await commBanned(env, id, user.id)) throw new HttpError(403, 'Os administradores tiraram você desta comunidade. Não é possível entrar de novo.');
    await env.DB.prepare("INSERT OR IGNORE INTO community_members (community_id, user_id, role, created_at) VALUES (?, ?, 'member', ?)").bind(id, user.id, Date.now()).run();
    return json({ ok: true });
  }
  if (act === 'leave' && m === 'POST') {
    if ((await commRole(env, id, user.id)) === 'admin') {
      const other = await env.DB.prepare("SELECT 1 AS x FROM community_members WHERE community_id = ? AND role = 'admin' AND user_id != ?").bind(id, user.id).first();
      if (!other) throw bad('Você é o único administrador. Apague a comunidade para sair.');
    }
    await env.DB.prepare("DELETE FROM community_members WHERE community_id = ? AND user_id = ? AND role != 'banned'").bind(id, user.id).run();
    return json({ ok: true });
  }
  if (act === 'members' && !target && m === 'GET') {
    if ((await commRole(env, id, user.id)) !== 'admin') throw new HttpError(403, 'Só quem administra vê a lista de membros.');
    /* em páginas: primeiro quem administra, depois os membros por ordem de entrada e, no fim, os banidos. Lê só os membros desta comunidade (chave da tabela). */
    const [g, t, k] = pontoDe(url, 3, 0);
    const r = await env.DB.prepare(`SELECT x.g, x.t, x.k, x.role, u.id, u.name, u.avatar, ${SELO_COL('u')} AS sel
      FROM (SELECT CASE cm.role WHEN 'admin' THEN 0 WHEN 'banned' THEN 2 ELSE 1 END AS g, cm.created_at AS t, cm.rowid AS k, cm.role, cm.user_id FROM community_members cm WHERE cm.community_id = ?) x JOIN users u ON u.id = x.user_id
      WHERE (x.g, x.t, x.k) > (?, ?, ?) AND ${NOBLK('u.id')} ORDER BY x.g, x.t, x.k LIMIT ${PAGINA + 1}`).bind(id, g, t, k, user.id, user.id).all();
    const { l, next } = fatia(r.results, (x) => `${x.g}.${x.t}.${x.k}`);
    return json({ next, members: l.map((x) => ({ id: x.id, name: x.name, avatar: x.avatar || '', role: x.role, ...(x.id !== OFC ? seloDe(x.sel) : { official: true }) })) });
  }
  /* banir (não volta tocando em Entrar), desbanir e promover a administrador: só quem administra */
  if (act === 'members' && target && op) {
    if ((await commRole(env, id, user.id)) !== 'admin') throw new HttpError(403, 'Só quem administra pode fazer isso.');
    if (target === user.id) throw bad('Não dá para fazer isso com você mesmo.');
    const cur = await env.DB.prepare('SELECT role FROM community_members WHERE community_id = ? AND user_id = ?').bind(id, target).first();
    if (op === 'ban' && m === 'POST') {
      if (cur && cur.role === 'admin') throw bad('Não dá para banir um administrador.');
      if (!(await env.DB.prepare('SELECT 1 AS x FROM users WHERE id = ?').bind(target).first())) throw new HttpError(404, 'Pessoa não encontrada.');
      await env.DB.prepare("INSERT INTO community_members (community_id, user_id, role, created_at) VALUES (?, ?, 'banned', ?) ON CONFLICT (community_id, user_id) DO UPDATE SET role = 'banned' WHERE role != 'admin'").bind(id, target, Date.now()).run();
      return json({ ok: true });
    }
    if (op === 'ban' && m === 'DELETE') {
      await env.DB.prepare("DELETE FROM community_members WHERE community_id = ? AND user_id = ? AND role = 'banned'").bind(id, target).run();
      return json({ ok: true });
    }
    if (op === 'admin' && m === 'POST') {
      if (!cur || cur.role !== 'member') throw bad('Só dá para promover quem é membro da comunidade.');
      await env.DB.prepare("UPDATE community_members SET role = 'admin' WHERE community_id = ? AND user_id = ? AND role = 'member'").bind(id, target).run();
      return json({ ok: true });
    }
    return null;
  }
  if (act === 'members' && target && m === 'DELETE') {
    if ((await commRole(env, id, user.id)) !== 'admin') throw new HttpError(403, 'Só quem administra pode remover membros.');
    if (target === user.id) throw bad('Para sair, use o botão Sair.');
    await env.DB.prepare("DELETE FROM community_members WHERE community_id = ? AND user_id = ? AND role = 'member'").bind(id, target).run();
    return json({ ok: true });
  }
  return null;
}

async function trending(env, user) {
  const since = Date.now() - 7 * DAY;
  const r = await env.DB.prepare(
    `SELECT t.tag, COUNT(*) AS n FROM post_tags t JOIN posts p ON p.id = t.post_id
     WHERE p.community_id IS NULL AND t.created_at > ? AND (p.scope = 'brasil' OR p.region = ?)
       AND (p.official = 1 OR (SELECT is_private FROM users uu WHERE uu.id = p.user_id) = 0)
       AND (p.mod_ok = 1 OR (SELECT COUNT(*) FROM reports rr WHERE rr.post_id = p.id) < ${HIDE_AFTER_REPORTS})
     GROUP BY t.tag ORDER BY n DESC, MAX(t.created_at) DESC LIMIT 8`
  ).bind(since, user.region).all().catch(() => ({ results: [] }));
  return json({ tags: r.results.map((x) => ({ tag: x.tag, n: x.n })) });
}

/* id criado no aparelho: reenviar (internet lenta ou caiu) não duplica a publicação nem o comentário */
const cidOf = (b) => { const c = String((b && b.cid) || ''); return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c) ? c.toLowerCase() : null; };
/* o mesmo cuidado para evento, comunidade e post agendado: o código vem do celular; se já existe e é da pessoa, foi reenvio */
async function jaFoi(env, tabela, b, user, dono = 'user_id') {
  const id = cidOf(b); if (!id) return {};
  const ex = await env.DB.prepare(`SELECT ${dono} AS u FROM ${tabela} WHERE id = ?`).bind(id).first();
  return !ex ? { id } : ex.u === user.id ? { id, dup: true } : {};
}
async function createPost(req, env, user) {
  const b = await readJson(req);
  let cid = cidOf(b);
  if (cid) {
    const ex = await env.DB.prepare('SELECT user_id FROM posts WHERE id = ?').bind(cid).first();
    if (ex && ex.user_id === user.id) return json({ id: cid, dup: true }, 200);
    if (ex) cid = null;
  }
  const v = await conferirPost(env, user, b, true);
  const id = cid || crypto.randomUUID();
  try { await gravarPost(env, user, v, id); }
  catch (e) { /* dois envios da mesma tentativa ao mesmo tempo: só o primeiro grava e avisa; o outro recebe o mesmo post */
    if (cid && (await env.DB.prepare('SELECT 1 AS x FROM posts WHERE id = ? AND user_id = ?').bind(cid, user.id).first())) return json({ id: cid, dup: true }, 200);
    throw e;
  }
  if (!v.anon) await marcaUso(env, user); /* anônimo não conta como uso (presença) */
  /* convites: a publicação já saiu; se um convite falhar, ela fica e o app avisa */
  let convites;
  if (Array.isArray(b.colabs) && b.colabs.length && !v.anon && !v.official && !v.community) convites = await convidar(env, user, { id, anon: 0, official: 0, community_id: null, text: v.text }, b.colabs, { bad, limit }).catch(() => 0);
  return json({ id, ...(convites === undefined ? {} : { convites }) }, 201);
}

/* As regras de um post (as mesmas para publicar agora e para o post agendado, quando ele sai).
   comLimite: conta no limite de 20 posts por dia (o agendado conta quando é marcado, não quando sai). */
async function conferirPost(env, user, b, comLimite) {
  const cat = str(b.cat, 10);
  const scope = b.scope === 'brasil' ? 'brasil' : 'regiao';
  const text = str(b.text, 800);
  if (!CATS.includes(cat)) throw bad('Escolha o tipo da publicação.');
  if (user.role === ROLE_EST && (cat === 'vagas' || cat === 'concursos' || str(b.salary, 40))) throw new HttpError(403, cat === 'concursos' ? 'Publicar concurso: disponível para quem tem CRTR.' : 'Publicar vaga ou salário: disponível para quem tem CRTR.');
  if (text.length < 3) throw bad('Escreva algo na publicação.');
  let poll = null;
  if (cat === 'enquete') {
    const opts = Array.isArray(b.poll) ? b.poll.map((x) => str(x, 40)).filter(Boolean) : [];
    if (opts.length < 2 || opts.length > 4) throw bad('A enquete precisa de 2 a 4 opções.');
    poll = JSON.stringify(opts);
  }
  let image = null;
  if (b.image) { image = str(b.image, 60); await ownUpload(env, user, image); }
  /* várias fotos: a capa vai em image; as outras (até FOTOS_MAX - 1), na ordem, em fotos */
  let fotos = null;
  if (Array.isArray(b.fotos) && b.fotos.length) {
    if (!image) throw bad('Escolha a foto de capa.');
    if (b.fotos.length > FOTOS_MAX - 1) throw bad(`Até ${FOTOS_MAX} fotos por publicação.`);
    const ks = b.fotos.map((k) => str(k, 60));
    if (new Set([image, ...ks]).size !== ks.length + 1) throw bad('Foto repetida.');
    for (const k of ks) await ownUpload(env, user, k);
    fotos = JSON.stringify(ks);
  }
  if (comLimite) await rateLimit(env, 'posts', user.id, 20, DAY);
  /* oficial: só o fundador publica como "UniRad" (sem nome nem foto pessoal) */
  const official = b.official === true;
  if (official && !user.is_admin) throw new HttpError(403, 'Só a equipe do UniRad publica como UniRad.');
  if (cat === 'novidade' && !official) throw bad('Escolha o tipo da publicação.');
  if (cat === 'aviso' && !official) throw new HttpError(403, 'O tipo Aviso é só da conta oficial UniRad. Escolha Geral para avisar os colegas.');
  /* divulgar curso é pela aba Cursos (passa pela aprovação do fundador). Só o fundador/Painel e a conta UniRad usam a etiqueta */
  if (cat === 'cursos' && !user.is_admin) throw bad(CURSO_POST_MSG);
  const anon = official ? 0 : cat === 'aviso' ? 0 : b.anon === false ? 0 : 1;
  let community = null;
  if (b.community && !official) {
    community = String(b.community);
    if (!/^[0-9a-f-]{36}$/.test(community) || cat !== 'geral') throw bad('Comunidade inválida.');
    if (!(await commRole(env, community, user.id))) throw new HttpError(403, 'Entre na comunidade para publicar.');
  }
  const concurso = cat === 'concursos' ? conferirConcurso(b.concurso) : null;
  return { cat, scope, text, poll, image, fotos, official, anon, community, place: cat === 'vagas' ? str(b.place, 80) : null, salary: cat === 'vagas' ? str(b.salary, 30) : null, concurso, mentions: b.mentions };
}

/* Concurso: nome, órgão, vagas (opcional), inscrições até (AAAA-MM-DD) e link do edital (só https). Vai na coluna "concurso". */
function conferirConcurso(c, editalOpcional) {
  c = c && typeof c === 'object' ? c : {};
  const nome = str(c.nome, 80), orgao = str(c.orgao, 80), ate = String(c.ate || '').slice(0, 10), ed = str(c.edital, 300);
  if (nome.length < 3) throw bad('Escreva o nome do concurso.');
  if (orgao.length < 2 && !editalOpcional) throw bad('Escreva o órgão do concurso.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ate) || Number.isNaN(Date.parse(ate + 'T12:00:00Z'))) throw bad('Informe até quando vão as inscrições.');
  let vagas = null;
  if (c.vagas !== undefined && c.vagas !== null && String(c.vagas).trim() !== '') { vagas = Math.floor(Number(c.vagas)); if (!Number.isFinite(vagas) || vagas < 1 || vagas > 99999) throw bad('Número de vagas inválido.'); }
  let u = null; try { u = new URL(ed); } catch { /* inválido */ }
  if (editalOpcional && !ed) return JSON.stringify({ nome, orgao, vagas, ate, edital: '' });
  if (!u || u.protocol !== 'https:' || !u.hostname.includes('.') || u.username || u.password) throw bad('O link do edital precisa ser um endereço https://');
  return JSON.stringify({ nome, orgao, vagas, ate, edital: u.href });
}
/* "Mover para Concursos": o autor da vaga ou o fundador muda só o tipo e completa os campos; nada é apagado (comentários, raios, foto e texto ficam) */
async function moverConcurso(env, user, id, b) {
  const p = await env.DB.prepare('SELECT user_id, cat FROM posts WHERE id = ?').bind(id).first();
  if (!p) throw new HttpError(404, 'Post não encontrado.');
  if (p.user_id !== user.id && !user.is_admin) throw new HttpError(403, 'Só quem publicou pode mover este post.');
  if (p.cat !== 'vagas') throw bad('Só vagas podem ser movidas para Concursos.');
  const c = conferirConcurso(b && b.concurso, true);
  await env.DB.prepare("UPDATE posts SET cat = 'concursos', concurso = ? WHERE id = ? AND cat = 'vagas'").bind(c, id).run();
  return json({ ok: true, concurso: JSON.parse(c) });
}
const lerConcurso = (s) => { if (!s) return null; try { const c = JSON.parse(s); return c && c.nome ? c : null; } catch { return null; } };

async function gravarPost(env, user, v, id) {
  const { cat, scope, text, poll, image, official, anon, community } = v;
  const fotos = v.fotos || null, bu = await hasBusca(env);
  /* Aviso do UniRad: vale para o Brasil todo e para todas as regiões (região 0 = nenhuma região em especial) */
  const ofcAviso = official && cat === 'aviso';
  await env.DB.prepare(`INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, place, salary, created_at, poll, image, community_id, official, concurso${fotos ? ', fotos' : ''}${bu ? ', busca' : ''}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?${fotos ? ', ?' : ''}${bu ? ', ?' : ''})`)
    .bind(id, user.id, cat, ofcAviso ? 'brasil' : scope, ofcAviso ? 0 : user.region, anon, official ? 'UniRad' : anon ? null : user.name, text,
      v.place, v.salary, Date.now(), poll, image, community, official ? 1 : 0, v.concurso || null, ...(fotos ? [fotos] : []), ...(bu ? [semAcento(text)] : [])).run();
  const nowT = Date.now();
  if (!anon && !official && deMadrugada(user, nowT)) tituloEv(env, notify, user.id, ['coruja']);
  if (!community) await saveTags(env, id, text, nowT);
  await saveMentions(env, user, id, text, v.mentions, official ? 'UniRad' : anon ? null : user.name, official);
  if (official && !v.semAviso) { try { await notifyOfficial(env, id, text, user.id); } catch { /* aviso é opcional */ } }
  /* vaga anônima para o Brasil todo: sem o aviso "na sua região", que contaria a região de quem publicou */
  if (cat === 'vagas' && !(anon && amplo({ scope }))) {
    const job = (async () => {
      /* só quem ligou "Avisar de vagas" naquela região: lê pelo índice idx_users_jobalert (region, job_alert), sem varrer a tabela de pessoas */
      /* Plus (vaga em primeira mão): quem tem o Plus é avisado primeiro e sempre no celular (sem o limite diário). Quem não tem: igual a antes */
      const plusSql = (await hasSelo(env)) ? "(selo_plano = 'plus' AND selo_ate > ?3) OR is_admin = 1" : '?3 = 0';
      const rs = await env.DB.prepare(`SELECT id, (${plusSql}) AS plus FROM users WHERE region = ?1 AND job_alert = 1 AND suspended = 0 AND id != ?2 ORDER BY plus DESC LIMIT 300`).bind(user.region, user.id, nowT).all().catch(() => ({ results: [] }));
      const place = v.place, desde = Math.floor((nowT - MANAUS) / DAY) * DAY + MANAUS; /* meia-noite de Manaus */
      for (const r of rs.results) {
        /* limite diário: as primeiras VAGA_AVISOS_DIA vagas do dia avisam no celular; as outras ficam só no sino (idx_notif_user) */
        const hoje = r.plus ? { n: 0 } : await env.DB.prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND created_at >= ? AND type = 'vaga'").bind(r.id, desde).first().catch(() => ({ n: 0 }));
        await notify(env, { to: r.id, type: 'vaga', ref: id, snippet: place ? `${place}: ${text}` : text, push: !!r.plus || (hoje && hoje.n) < VAGA_AVISOS_DIA });
      }
    })().catch(() => {});
    if (env.ctx && env.ctx.waitUntil) env.ctx.waitUntil(job); else await job;
  }
}

/* ===== Posts agendados (benefício dos planos: Básico, Plus, Cortesia e Fundador) =====
   Cada post marcado é 1 linha em "agendados" (no máximo 10 por pessoa). A cada 10 minutos o servidor publica os que
   chegaram na hora, com as mesmas regras de um post comum, e apaga a linha. Se o plano vencer antes, o post sai mesmo
   assim; só não dá para marcar novos. Estudante não agenda. O horário é escolhido no horário de Manaus. */
const AGD_MAX = 100, AGD_BASICO = 5, AGD_MIN = 5 * 60000, AGD_ATE = 30 * DAY;
const agdPode = (user) => user.role !== ROLE_EST && temPlano(user, 'basico');
/* quantos podem ficar agendados ao mesmo tempo: Básico 5; Plus (e fundador) sem limite na prática */
const agdMax = (user) => (temPlano(user, 'plus') ? AGD_MAX : AGD_BASICO);
function agdQuando(v, agora = Date.now()) {
  const q = Math.floor(Number(v));
  if (!Number.isFinite(q) || q < agora + AGD_MIN - 60000) throw bad('Escolha um horário a partir de 5 minutos daqui.');
  if (q > agora + AGD_ATE) throw bad('Dá para agendar até 30 dias para a frente.');
  return q;
}
const agdCat = (d) => (d.cat === 'aviso' ? 'geral' : d.cat || 'geral'); /* marcado quando qualquer pessoa podia publicar Aviso: sai como Geral, não se perde */
const agdItem = (r) => { let d = {}; try { d = JSON.parse(r.dados); } catch { /* linha estragada */ } return { id: r.id, quando: r.quando, text: d.text || '', cat: agdCat(d), scope: d.scope === 'brasil' ? 'brasil' : 'regiao', anon: d.anon !== false, image: d.image || null, ...(Array.isArray(d.fotos) && d.fotos.length ? { fotos: d.fotos } : {}), poll: Array.isArray(d.poll) ? d.poll : null }; };

async function agendarPost(req, env, user) {
  if (user.role === ROLE_EST) throw new HttpError(403, 'Agendar posts é um benefício dos planos do UniRad para quem tem CRTR.');
  if (!temPlano(user, 'basico')) throw new HttpError(403, 'Agendar posts é um benefício dos planos do UniRad.');
  const b = await readJson(req);
  if (b.official === true) throw bad('Posts do UniRad são agendados pela agenda do Painel do fundador.');
  if (b.community) throw bad('Posts de comunidade não podem ser agendados.');
  const rep = await jaFoi(env, 'agendados', b, user); if (rep.dup) return json({ id: rep.id, quando: Number(b.quando), dup: true }, 200);
  const quando = agdQuando(b.quando);
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM agendados WHERE user_id = ?').bind(user.id).first()).n;
  const max = agdMax(user);
  if (n >= max) throw bad(`Você já tem ${max} posts agendados. Espere um sair ou cancele um para marcar outro.`);
  const v = await conferirPost(env, user, b, true);
  const dados = { cat: v.cat, scope: v.scope, text: v.text, poll: v.poll ? JSON.parse(v.poll) : null, image: v.image, ...(v.fotos ? { fotos: JSON.parse(v.fotos) } : {}), anon: !!v.anon, place: v.place, salary: v.salary, concurso: v.concurso ? JSON.parse(v.concurso) : null, mentions: (Array.isArray(b.mentions) ? b.mentions : []).slice(0, 5).map((x) => ({ id: String(x && x.id ? x.id : x).slice(0, 36) })) };
  const id = rep.id || crypto.randomUUID();
  await env.DB.prepare('INSERT INTO agendados (id, user_id, quando, dados, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, user.id, quando, JSON.stringify(dados), Date.now()).run();
  return json({ id, quando }, 201);
}
async function listarAgendados(env, user) {
  const r = await env.DB.prepare('SELECT id, quando, dados FROM agendados WHERE user_id = ? ORDER BY quando LIMIT ' + AGD_MAX).bind(user.id).all();
  return json({ itens: r.results.map(agdItem), pode: agdPode(user), max: agdMax(user) });
}
/* editar (texto e horário) e cancelar valem mesmo com o plano vencido: o post já estava marcado */
async function editarAgendado(req, env, user, id) {
  const r = await env.DB.prepare('SELECT id, quando, dados FROM agendados WHERE id = ? AND user_id = ?').bind(id, user.id).first();
  if (!r) throw new HttpError(404, 'Este post já saiu ou foi cancelado.');
  const b = await readJson(req);
  const d = JSON.parse(r.dados);
  const text = str(b.text, 800);
  if (text.length < 3) throw bad('Escreva algo na publicação.');
  const quando = Number(b.quando) === r.quando ? r.quando : agdQuando(b.quando);
  d.text = text;
  await env.DB.prepare('UPDATE agendados SET quando = ?, dados = ? WHERE id = ? AND user_id = ?').bind(quando, JSON.stringify(d), id, user.id).run();
  return json({ ok: true, item: agdItem({ id, quando, dados: JSON.stringify(d) }) });
}
async function cancelarAgendado(env, user, id) {
  const r = await env.DB.prepare('DELETE FROM agendados WHERE id = ? AND user_id = ? RETURNING dados').bind(id, user.id).first();
  if (!r) throw new HttpError(404, 'Este post já saiu ou foi cancelado.');
  /* a foto que ia junto não é de nenhum post: apaga */
  try { const d = JSON.parse(r.dados); for (const img of [d.image, ...(Array.isArray(d.fotos) ? d.fotos : [])]) if (img && !(await env.DB.prepare('SELECT 1 AS x FROM posts WHERE image = ? LIMIT 1').bind(img).first())) await dropImage(env, img); } catch { /* a foto é o de menos */ }
  return json({ ok: true });
}
/* Chamado a cada 10 minutos. O id do agendado vira o id do post: se duas rodadas se cruzarem, o segundo INSERT falha e o
   post nunca sai duas vezes. Quem foi suspenso ou não pode mais publicar aquilo (saiu da comunidade, apagou a foto)
   tem o agendado apagado. */
async function publicarAgendados(env, agora = Date.now()) {
  let r;
  try { r = await env.DB.prepare('SELECT id, user_id, dados FROM agendados WHERE quando <= ? ORDER BY quando LIMIT 25').bind(agora).all(); } catch { return 0; /* tabela ainda não criada */ }
  let n = 0;
  for (const it of r.results) {
    try {
      const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(it.user_id).first();
      if (user && !user.suspended) {
        const v = await conferirPost(env, user, ((d) => ({ ...d, cat: agdCat(d) }))(JSON.parse(it.dados)), false);
        await gravarPost(env, user, v, it.id);
        n++;
      }
    } catch { /* não deu para publicar (ou já saiu): o agendado é apagado do mesmo jeito */ }
    await env.DB.prepare('DELETE FROM agendados WHERE id = ?').bind(it.id).run();
  }
  return n;
}

/* A pessoa pode ver (e portanto interagir com) este post? Mesmas regras de abrir o post:
   comunidade só para membros; perfil privado só para quem segue (post do UniRad e o próprio autor sempre). */
/* autor de perfil privado e quem pede não segue. Post anônimo de comunidade não entra: os membros já o veem no feed da comunidade,
   e recusar aqui contaria que o autor tem perfil privado */
async function privadoFechado(env, uid, po, id) {
  if (!po.is_private || po.official || po.user_id === uid || (po.anon && po.community_id)) return false;
  return !(await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(uid, po.user_id).first()) && !(!po.anon && (await ehColab(env, uid, id))); /* quem colabora (ou foi convidado) vê */
}
async function seePost(env, user, id) {
  const po = await env.DB.prepare('SELECT p.user_id, p.community_id, p.official, p.anon, u.is_private FROM posts p LEFT JOIN users u ON u.id = p.user_id WHERE p.id = ?').bind(id).first();
  if (!po) { /* curso, produto ou vídeo anunciado: vale enquanto o anúncio está no ar */
    const a = await anuncioSo(env, user, id); if (!a) throw semPost();
    if (!a.vale || (a.user_id !== OFC && (await blockedPair(env, user.id, a.user_id)))) throw new HttpError(404, FORA);
    return { user_id: a.user_id, official: a.user_id === OFC ? 1 : 0, anon: 0, ad: a };
  }
  if (po.community_id && !(await commRole(env, po.community_id, user.id))) throw new HttpError(403, 'Esta publicação é de uma comunidade da qual você não participa.');
  if (await privadoFechado(env, user.id, po, id)) throw po.anon ? semPost() : new HttpError(403, 'Siga o perfil para interagir com esta publicação.');
  if (!po.anon && !po.official && (await blockedPair(env, user.id, po.user_id))) throw new HttpError(404, 'Publicação não encontrada.');
  return po;
}

/* "Quem deu raio": lido só quando a tela abre, de 30 em 30 (o cursor é a ordem de chegada do raio, mais novos primeiro).
   Usa a chave (post, pessoa) que já existe: nenhum índice novo. Só quem vê o post vê a lista.
   Privacidade (igual ao resto do app): quem tem o perfil em modo anônimo aparece só como "Profissional anônimo" ou
   "Estudante anônimo", sem id, foto, perfil ou mensagem, e nunca é achado pelo nome na pesquisa. Votos de enquete não entram.
   Conta suspensa ou apagada não aparece; bloqueio (nos dois sentidos) esconde quem não é anônimo. O raio da conta oficial aparece como UniRad. */
const LIKERS_PAGE = 30;
async function listLikers(env, user, id, url) {
  await seePost(env, user, id);
  const q = String(url.searchParams.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const before = Number(url.searchParams.get('before')) || 0;
  const args = [id];
  let where = "l.post_id = ? AND (l.user_id = 'unirad' OR (u.id IS NOT NULL AND u.suspended = 0 AND (u.anon_default = 1 OR " + NOBLK('u.id') + ')))';
  args.push(user.id, user.id);
  const ac = q && (await hasBusca(env)) && temPalavras(q, 'u.id');
  if (ac) { where += ` AND ((l.user_id = 'unirad' AND 'unirad' LIKE ? ESCAPE '\\') OR (u.anon_default = 0 AND ${ac.sql}))`; args.push(likeDe(semAcento(q)), ...ac.args); }
  else if (q) { where += " AND ((l.user_id = 'unirad' AND 'unirad' LIKE ? ESCAPE '\\') OR (u.anon_default = 0 AND u.name LIKE ? ESCAPE '\\'))"; const lk = `%${q.toLowerCase().replace(/[\\%_]/g, (c) => '\\' + c)}%`; args.push(lk, `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`); }
  if (before > 0) { where += ' AND l.rowid < ?'; args.push(before); }
  const r = await env.DB.prepare(`SELECT l.rowid AS k, l.user_id, l.reaction, u.name, u.avatar, u.role, u.region, u.verified, u.anon_default, ${VERDE('u')} AS verde
    FROM likes l LEFT JOIN users u ON u.id = l.user_id WHERE ${where} ORDER BY l.rowid DESC LIMIT ${LIKERS_PAGE + 1}`).bind(...args).all();
  const rows = r.results.slice(0, LIKERS_PAGE);
  const tot = await env.DB.prepare('SELECT reaction, COUNT(*) AS n FROM likes WHERE post_id = ? GROUP BY reaction').bind(id).all();
  const rx = {}; for (const x of tot.results) rx[x.reaction] = x.n;
  return json({
    total: tot.results.reduce((a, x) => a + x.n, 0), rx, more: r.results.length > LIKERS_PAGE, next: rows.length ? rows[rows.length - 1].k : null,
    people: rows.map((x) => {
      const rxn = rxDe(x.reaction) || 'raio';
      if (x.user_id === OFC) return { official: true, id: OFC, name: 'UniRad', rx: rxn };
      if (x.anon_default) return { anon: true, name: x.role === ROLE_EST ? 'Estudante anônimo' : 'Profissional anônimo', rx: rxn };
      return comVerde({ id: x.user_id, name: x.name, avatar: x.avatar || '', role: x.role || '', region: x.region || 0, verified: !!x.verified, student: x.role === ROLE_EST, me: x.user_id === user.id, rx: rxn }, x.verde);
    })
  });
}
const rxLiga = (b) => (b && typeof b.on === 'boolean' ? b.on : null);
async function toggleLike(env, user, id, req) {
  await limit(env, 'lk', user.id);
  /* atuando como UniRad, o raio é da conta oficial (separado do raio pessoal do fundador) */
  const uid = (await actingOfc(req, env, user)) ? OFC : user.id;
  let rx = 'raio', on = null, ad = ''; /* ad: o anúncio em que a pessoa tocou (conta como "interagiu"). on: true põe, false tira (repetir não muda nada); sem "on", app antigo: a mesma reação de novo tira */
  try { const b = await req.json(); if (b) rx = rxDe(b.reaction) || 'raio'; on = rxLiga(b); ad = (b && b.ad) || ''; } catch { /* sem corpo = raio */ }
  const cur = await env.DB.prepare('SELECT reaction FROM likes WHERE post_id = ? AND user_id = ?').bind(id, uid).first();
  if (on === false ? !cur : on && cur && cur.reaction === rx) return json({ ok: true });
  if (on === false || (cur && cur.reaction === rx)) { await env.DB.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').bind(id, uid).run(); totMuda(id, cur.reaction, -1); await acertaAviso(env, 'post', id).catch(() => {}); return json({ ok: true }); }
  const ve = await seePost(env, user, id); /* tirar o próprio raio sempre pode; dar ou trocar, só quem vê o post */
  if (cur) await env.DB.prepare('UPDATE likes SET reaction = ? WHERE post_id = ? AND user_id = ?').bind(rx, id, uid).run();
  else await env.DB.prepare('INSERT INTO likes (post_id, user_id, reaction) VALUES (?, ?, ?)').bind(id, uid, rx).run();
  if (cur) { totMuda(id, cur.reaction, -1); await acertaAviso(env, 'post', id).catch(() => {}); } totMuda(id, rx, 1);
  if (ad) await interagiuCom(env, user, ad, id);
  if (ve.ad) return json({ ok: true }); /* anúncio de curso, produto ou vídeo: o raio não vira aviso */
  /* aviso: raio novo avisa como antes; 😂 avisa ao chegar ou ao trocar para ele (trocar entre os outros não avisa de novo) */
  if (cur && rx !== 'haha') return json({ ok: true });
  const po = await env.DB.prepare('SELECT user_id, text, official FROM posts WHERE id = ?').bind(id).first();
  if (po && !po.official) await notify(env, { to: po.user_id, type: rx === 'haha' ? 'haha' : 'like', actorId: uid, ref: id, snippet: po.text, by: uid });
  return json({ ok: true });
}

const STORY_TTL = DAY;
/* comentários no status: até 120 caracteres, no máximo 5 por pessoa em cada status; somem com o status */
const STCOM_MAX = 120, STCOM_POR = 5;
let stComOk = false;
async function hasStCom(env) { if (!stComOk) { try { await env.DB.prepare('SELECT 1 FROM story_comments LIMIT 0').all(); stComOk = true; } catch { /* migração 0049 ainda não aplicada */ } } return stComOk; }
/* Caixinha de perguntas (Fase 2): migração 0051. Sem a tabela, a figurinha não é aceita e as rotas avisam "ainda não disponível" */
let askOk = false;
async function hasAsk(env) { if (!askOk) { try { await env.DB.prepare('SELECT 1 FROM story_perguntas LIMIT 0').all(); askOk = true; } catch { /* migração 0051 ainda não aplicada */ } } return askOk; }
const ASK_MAX = 100, ASK_POR = 3, ASK_OFF = 'A caixinha de perguntas ainda não está disponível.';
/* Fase 6: deslizante de emoji e contagem regressiva (migração 0052). Sem a tabela, avisa "ainda não disponível" e nada quebra */
let sldOk = false, cntOk = false;
async function hasSld(env) { if (!sldOk) { try { await env.DB.prepare('SELECT 1 FROM story_deslizes LIMIT 0').all(); sldOk = true; } catch { /* 0052 ainda não aplicada */ } } return sldOk; }
async function hasCnt(env) { if (!cntOk) { try { await env.DB.prepare('SELECT 1 FROM story_contagem_avisos LIMIT 0').all(); cntOk = true; } catch { /* 0052 ainda não aplicada */ } } return cntOk; }
const SLD_OFF = 'O deslizante de emoji ainda não está disponível.', CNT_OFF = 'A contagem regressiva ainda não está disponível.', CNT_MAX = 90 * 86400000;
const RAD_PLUS = /^rad:(chassi|kvmas|rosa|avental|fratura|repete|noturno|colega|marcador|nota10)$/; /* pacote extra: só Plus */
const RAD_FIG = /^rad:(cvchapa|cvbloco|cvpula|cvavental|cvconfete|cvplantao|cvfolga|cvquarta|bicafe|bichassi|bilaudo|biextra|biposic|bicolega|plhoje|plnoite|plfolga|plvivi|anfeliz|anchapa|anfogos|anmeia|anbrinde|anvirada|anpiso|anvida|anconta|anestrela|anprimeiro|anpaz|anrespira|anfolga|chassi|kvmas|rosa|avental|fratura|repete|noturno|colega|marcador|nota10|plantao|raiox|tomografia|ressonancia|unida|piso|protecao|tecnico|cafe|naosemexa|respira|dosimetro|sobrevivi|posicionamento|sextou|orgulho|folga|laudo|bora|segunda)$/; /* figurinhas da radiologia: só com plano (conferido em createStory) */
const RAD_GRATIS = /^rad:(cvchapa|cvbloco|cvpula|cvavental|cvconfete|cvplantao|cvfolga|cvquarta|bicafe|bichassi|bilaudo|biextra|biposic|bicolega|plhoje|plnoite|plfolga|plvivi|anfeliz|anchapa|anfogos|anmeia|anbrinde|anvirada|anpiso|anvida|anconta|anestrela|anprimeiro|anpaz|anrespira|anfolga|plantao|raiox|tomografia|ressonancia|unida)$/; /* liberadas para todo mundo: as de Ano Novo (an…), as do Plantão (pl…), as do Bingo (bi…) e 5 da radiologia */
const emoOk = (v) => { const e = typeof v === 'string' ? v.trim() : ''; if (RAD_FIG.test(e)) return e; return e && e.length <= 16 && !/[<>&"'\s]/.test(e) && /\p{Extended_Pictographic}/u.test(e) ? e : ''; };
/* denúncia (status, comentário, pergunta): motivos fixos, sem texto livre; vai para o Painel (Problemas e sugestões) como "denuncia" */
/* "Qual o motivo?" de perfil, post e comentário */
const DEN_WHY = ['Ofensa ou assédio', 'Perfil falso', 'Dados de paciente', 'Outro'];
const denWhy = async (req) => { const b = await readJson(req).catch(() => null), r = String((b && b.reason) || ''); return !r ? '' : DEN_WHY.includes(r) ? r : 'Outro'; }; /* app antigo não manda motivo */
const DEN_MOTIVOS = { ofensivo: 'Ofensivo ou discriminatório', assedio: 'Assédio ou ameaça', paciente: 'Expõe paciente ou dado de saúde', golpe: 'Golpe ou spam', falso: 'Informação falsa', outro: 'Outro motivo' };
async function denuncia(env, user, texto) {
  const nd = (await env.DB.prepare("SELECT COUNT(*) AS n FROM feedback WHERE user_id = ? AND kind = 'denuncia' AND created_at > ?").bind(user.id, Date.now() - DAY).first()).n;
  if (nd >= 10) throw new HttpError(429, 'Muitas denúncias hoje. Tente de novo amanhã.');
  await env.DB.prepare('INSERT INTO feedback (id, user_id, kind, text, done, created_at) VALUES (?, ?, ?, ?, 0, ?)').bind(crypto.randomUUID(), user.id, 'denuncia', texto, Date.now()).run();
}
/* camada do desenho (Fase 4): uma imagem própria; some junto com o status */
/* camadas de imagem do status (desenho e foto por cima): saem junto com o status */
const camadaKeys = (stk) => { try { const o = JSON.parse(stk || 'null'); return ((o && o.items) || []).filter((x) => (x.k === 'draw' || x.k === 'foto') && x.key).map((x) => x.key); } catch { return []; } };
/* "Sua vez" (corrente): migração 0050 */
let vezOk = false;
async function hasVez(env) { if (!vezOk) { try { await env.DB.prepare('SELECT modelo_id FROM stories LIMIT 0').all(); await env.DB.prepare('SELECT 1 FROM story_modelos LIMIT 0').all(); vezOk = true; } catch { /* ainda sem a migração */ } } return vezOk; }
const VEZ_SEMANA = 'vez:semana'; /* config: id do modelo da semana da conta oficial (fixo por 7 dias) */
/* status da corrente que quem olha poderia ver e que ainda estão no ar (as mesmas regras de podeVerStory):
   o meu e os do UniRad; anônimo, só da mesma região (sem conferir bloqueio, para não revelar quem escreveu);
   com nome: conta ativa, sem bloqueio nos dois sentidos e perfil aberto ou seguido com pedido aprovado */
const VEZ_WHERE = `s.modelo_id = ?1 AND s.created_at > ?2 AND (s.user_id = ?3 OR s.user_id = 'unirad'
  OR (s.anon = 1 AND s.region = ?4)
  OR (s.anon = 0 AND u.suspended = 0 AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ?3 AND k.blocked_id = s.user_id) OR (k.blocker_id = s.user_id AND k.blocked_id = ?3))
      AND (u.is_private = 0 OR EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ?3 AND f.followee_id = s.user_id AND f.status = 'ok'))))`;
async function vezConta(env, user, m) {
  const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM stories s LEFT JOIN users u ON u.id = s.user_id WHERE ${VEZ_WHERE}`).bind(m, Date.now() - STORY_TTL, user.id, user.region).first();
  return r ? r.n : 0;
}
/* DESAFIO DA SEMANA (semana.js): a pergunta fixada pelo UniRad ("Sua vez da semana") ou, sem ela, a da lista.
   A corrente da semana só é gravada em story_modelos quando chega a primeira resposta. */
async function desafioAtual(env) {
  const c = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(VEZ_SEMANA).first();
  const mo = c && (await env.DB.prepare('SELECT id, pergunta, created_at FROM story_modelos WHERE id = ? AND fixo = 1 AND created_at > ?').bind(c.v, Date.now() - 7 * DAY).first());
  return mo ? { id: mo.id, q: mo.pergunta, fim: mo.created_at + 7 * DAY, fixo: true } : desafioDe();
}
/* quantas respostas no ar, para o cartão do Início: só as de perfil aberto e, das anônimas, as da região de quem olha.
   Uma conta só para todos, guardada por 2 minutos em cada servidor (índice idx_stories_modelo) */
let desCont = { id: '', t: 0, nome: 0, anon: {} };
async function desafioConta(env, id, reg) {
  if (desCont.id !== id || Date.now() - desCont.t > 2 * 60000) {
    const r = await env.DB.prepare(`SELECT s.anon, s.region, COUNT(*) AS n FROM stories s LEFT JOIN users u ON u.id = s.user_id
      WHERE s.modelo_id = ? AND s.created_at > ? AND (s.user_id = 'unirad' OR s.anon = 1 OR (u.suspended = 0 AND u.is_private = 0)) GROUP BY s.anon, s.region`).bind(id, Date.now() - STORY_TTL).all();
    const o = { id, t: Date.now(), nome: 0, anon: {} }; for (const x of r.results) { if (x.anon) o.anon[x.region] = x.n; else o.nome += x.n; } desCont = o;
  }
  return desCont.nome + (desCont.anon[reg] || 0);
}
/* aviso do Desafio da semana: no sino e no celular, toda segunda às 17h30 de Brasília, depois do lembrete do quiz (17h). Uma vez por semana.
   Ficam de fora: quem já respondeu, quem recebeu o lembrete do quiz hoje (no máximo um aviso de atividade por dia), contas suspensas
   e quem não abre o app há 30 dias. Uma gravação só para todos: a marca da semana em config e os avisos entram juntos, ou nenhum entra.
   Índices: idx_notif_user (user_id, created_at) e idx_stories_modelo (modelo_id, created_at) */
export async function desafioAviso(env, agora = Date.now()) {
  const br = new Date(agora - 3 * 3600000); if (br.getUTCDay() !== 1 || br.getUTCHours() !== 17 || br.getUTCMinutes() < 30 || !(await hasVez(env))) return 0;
  const dia = br.toISOString().slice(0, 10), c = await env.DB.prepare("SELECT v FROM config WHERE k = 'desafio:aviso'").first(); if (c && c.v === dia) return 0;
  const d = await desafioAtual(env), zero = Date.parse(dia + 'T03:00:00Z');
  const [, r] = await env.DB.batch([
    env.DB.prepare("INSERT INTO config (k, v) VALUES ('desafio:aviso', ?1) ON CONFLICT (k) DO UPDATE SET v = excluded.v WHERE config.v <> excluded.v").bind(dia),
    env.DB.prepare(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read)
      SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-8' || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))), u.id, 'desafio', NULL, NULL, ?1, ?2, 1, ?3, 0
      FROM users u WHERE changes() > 0 AND u.suspended = 0 AND u.id <> 'unirad' AND u.last_seen > ?4
        AND NOT EXISTS (SELECT 1 FROM notifications q WHERE q.user_id = u.id AND q.created_at >= ?5 AND q.type = 'quiz')
        AND u.id NOT IN (SELECT s.user_id FROM stories s WHERE s.modelo_id = ?1 AND s.user_id IS NOT NULL)`).bind(d.id, d.q, agora, agora - 30 * DAY, zero),
    poeFila(env, 'desafio', agora, '/?go=semana')
  ]);
  return r.meta.changes;
}
async function vezApi(env, user, m, acao, method, url) {
  if (!(await hasVez(env))) throw new HttpError(404, 'Em breve.');
  const ds = desafioDe(), mo = (await env.DB.prepare('SELECT id, pergunta, fixo, created_at FROM story_modelos WHERE id = ?').bind(m).first()) || (m === ds.id ? { id: ds.id, pergunta: ds.q } : null); /* desafio da semana ainda sem resposta */
  if (!mo) throw new HttpError(404, 'Esta corrente terminou.');
  if (acao === 'denunciar' && method === 'POST') {
    /* a pergunta pode ser denunciada como qualquer conteúdo: vai para o Painel (Problemas e sugestões), como denúncia */
    const nd = (await env.DB.prepare("SELECT COUNT(*) AS n FROM feedback WHERE user_id = ? AND kind = 'denuncia' AND created_at > ?").bind(user.id, Date.now() - DAY).first()).n;
    if (nd >= 10) throw new HttpError(429, 'Muitas denúncias hoje. Tente de novo amanhã.');
    await env.DB.prepare('INSERT INTO feedback (id, user_id, kind, text, done, created_at) VALUES (?, ?, ?, ?, 0, ?)').bind(crypto.randomUUID(), user.id, 'denuncia', `Pergunta da corrente "Sua vez" denunciada: “${mo.pergunta}” (modelo ${mo.id})`, Date.now()).run();
    return json({ ok: true });
  }
  if (acao || method !== 'GET') throw new HttpError(404, 'Não encontrado.');
  const n = await vezConta(env, user, m);
  if (!n) return json({ id: m, q: mo.pergunta, n: 0, itens: [] }); /* nada no ar que eu possa ver: o cartão some */
  if (url.searchParams.get('lista') !== '1') {
    const u3 = await env.DB.prepare(`SELECT s.user_id, s.anon, u.name, u.avatar FROM stories s LEFT JOIN users u ON u.id = s.user_id WHERE ${VEZ_WHERE} ORDER BY s.created_at DESC LIMIT 3`).bind(m, Date.now() - STORY_TTL, user.id, user.region).all();
    const ult = u3.results.map((x) => (x.anon ? { anon: true } : x.user_id === OFC ? { ofc: true } : { name: x.name || 'Profissional', avatar: x.avatar || null }));
    return json({ id: m, q: mo.pergunta, n, ult });
  }
  const r = await env.DB.prepare(`SELECT s.id, s.user_id, s.text, s.bg, s.image, s.anon, s.region, s.created_at, s.caption, s.stickers,${(await hasVideo(env)) ? ' s.video, s.video_seg,' : ''} u.name, u.avatar, u.region AS ureg
    FROM stories s LEFT JOIN users u ON u.id = s.user_id WHERE ${VEZ_WHERE} ORDER BY s.created_at DESC LIMIT 60`).bind(m, Date.now() - STORY_TTL, user.id, user.region).all();
  const itens = r.results.map((x) => {
    const ofc = x.user_id === OFC, eu = x.user_id === user.id;
    /* anônimo: nunca nome, foto, região nem id de quem publicou; a hora só cheia (como na fileira) */
    const quem = x.anon ? { anon: true, name: 'Anônimo' } : ofc ? { userId: OFC, name: 'UniRad', official: true } : { userId: x.user_id, name: x.name || 'Profissional', avatar: x.avatar || null, region: x.ureg || null };
    return { id: x.id, text: x.text, bg: x.bg, image: x.image || null, caption: x.caption || '', stickers: stickersOut(x.stickers), ...(x.video ? { video: x.video, vseg: x.video_seg } : {}), ...quando(!!x.anon && !eu, x.created_at), mine: eu && !x.anon ? true : eu, ...quem };
  });
  return json({ id: m, q: mo.pergunta, n, itens });
}
/* apagar os comentários de um status, junto com ele (só depois da migração) */
const stComDel = async (env, id) => [...((await hasStCom(env)) ? [env.DB.prepare('DELETE FROM story_comments WHERE story_id = ?').bind(id)] : []), ...((await hasAsk(env)) ? [env.DB.prepare('DELETE FROM story_perguntas WHERE story_id = ?').bind(id)] : []), ...((await hasAnuncio(env)) ? [env.DB.prepare('DELETE FROM story_botao_den WHERE story_id = ?').bind(id)] : [])];
const STORY_MAX = 200; /* status que vão de uma vez para a barra */
const STORY_BGS = 48;

/* apaga status vencidos (e a foto); devolve quantos apagou */
async function dropExpiredStories(env, max = 30) {
  const old = await env.DB.prepare(`SELECT id, image, stickers${(await hasVideo(env)) ? ', video' : ''} FROM stories WHERE created_at < ? LIMIT ?`).bind(Date.now() - STORY_TTL, max).all();
  for (const r of old.results) {
    await tiraVideo(env, r.video); /* antes da linha: se o depósito falhar, a próxima rodada tenta de novo */
    await env.DB.batch([...(await stComDel(env, r.id)), ...((await hasSld(env)) ? [env.DB.prepare('DELETE FROM story_deslizes WHERE story_id = ?').bind(r.id)] : []), env.DB.prepare('DELETE FROM story_views WHERE story_id = ?').bind(r.id), env.DB.prepare('DELETE FROM story_votes WHERE story_id = ?').bind(r.id), env.DB.prepare('DELETE FROM stories WHERE id = ?').bind(r.id)]);
    if (r.image && !(await imageInUse(env, r.image))) await dropImage(env, r.image, true); /* a foto pode estar num post (ou destaque): só apaga se ninguém mais usa */
    for (const dk of camadaKeys(r.stickers)) await dropImage(env, dk, true).catch(() => {});
  }
  return old.results.length;
}
/* varredura completa, no horário agendado do servidor (até 2.000 por noite) */
async function dropAllExpiredStories(env) {
  if (await hasVez(env)) await env.DB.prepare('DELETE FROM story_modelos WHERE created_at < ? AND NOT EXISTS (SELECT 1 FROM stories s WHERE s.modelo_id = story_modelos.id)').bind(Date.now() - 8 * DAY).run().catch(() => {});
  for (let i = 0; i < 40; i++) if ((await dropExpiredStories(env, 50)) < 50) break;
}
/* a cada 10 minutos: status vencido sai com a foto e o vídeo perto da hora certa, e nenhum vídeo fica órfão.
   Sem nada vencido são 2 consultas pequenas, pelos índices de data (idx_stories_time e idx_story_videos_time) */
async function limpaStatus(env) {
  for (let i = 0; i < 10; i++) if ((await dropExpiredStories(env, 50)) < 50) break;
  await limpaVideos(env);
}
/* quem abre a barra de status não espera a limpeza: ela roda depois da resposta, no máximo a cada 5 min por servidor */
let storyCleanAt = 0;
/* Anel de status na foto: quem tem status ativo (com nome, nunca anônimo) que eu posso ver.
   UMA regra para desenhar o anel e para abrir o status: o meu, de quem eu sigo, ou de perfil público de qualquer região
   (é o que a barra "Brasil todo" já mostra); sem bloqueio e sem conta suspensa. Antes o anel vinha da barra "Brasil todo"
   (perfis públicos de outras regiões) e a abertura só aceitava a minha região: o anel aparecia e o toque caía no perfil.
   (?3, a região, fica na consulta só para manter a ordem dos parâmetros.)
   Uma consulta só para a lista inteira: devolve Map(id -> 'new' | 'seen'); o meu conta sempre como 'new'. */
/* status da conta oficial (user_id = 'unirad') aparecem para todos */
const RING_WHERE = `s.anon = 0 AND s.created_at > ?2 AND (s.user_id = 'unirad' OR (u.suspended = 0
  AND (s.user_id = ?1 OR EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ?1 AND f.followee_id = s.user_id AND f.status = 'ok') OR (u.is_private = 0 AND COALESCE(?3, 0) = COALESCE(?3, 0)))
  AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ?1 AND k.blocked_id = s.user_id) OR (k.blocker_id = s.user_id AND k.blocked_id = ?1))))`;
/* quem conta como "viu": nunca o dono. Nos status oficiais, o fundador vendo no modo "Atuando como UniRad" fica gravado
   com zap = -1 (só para o anel ficar cinza) e não conta; na conta pessoal ele é um membro comum e conta */
const VIEWER_OK = `v.user_id != s.user_id AND v.zap >= 0`;
/* dono do status: o próprio autor; nos status oficiais, o fundador SÓ quando está atuando como UniRad (user.rxId = OFC,
   conferido a cada pedido: fundador + cabeçalho X-Atuar + senha das últimas 24 h). Na conta pessoal ele vota e reage como qualquer membro. */
/* conta UniRad independente: atuando como UniRad (user.rxId = OFC), quem curte, vota, salva, segue, denuncia, compartilha
   e reage é a conta oficial, nunca a pessoal do fundador (e o contrário: fora do modo, nada vai para a UniRad) */
const eu = (user) => user.rxId || user.id;
const comoUnirad = (user) => (user.rxId === OFC && user.id !== OFC ? { ...user, id: OFC, name: 'UniRad', anon: 0, region: 0, is_private: 0 } : user);
const storyOwner = (user, uid) => uid === user.id || (uid === OFC && !!user.is_admin && user.rxId === OFC);
async function storyRings(env, user, only = null) {
  /* "visto" de quem está olhando: atuando como UniRad, o da conta UniRad (?5); senão, o da pessoa. As contas não se misturam. */
  const r = await env.DB.prepare(`SELECT s.user_id AS uid, COUNT(*) AS n, SUM(EXISTS (SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?5)) AS vis
    FROM stories s LEFT JOIN users u ON u.id = s.user_id WHERE ${RING_WHERE}${only ? ' AND s.user_id = ?4' : ''} GROUP BY s.user_id`).bind(user.id, Date.now() - STORY_TTL, user.region, only, eu(user)).all();
  const m = new Map();
  for (const x of r.results) m.set(x.uid, x.vis < x.n ? 'new' : 'seen');
  return m;
}
const withRing = (list, rings, key = 'id') => list.map((x) => (rings.has(x[key]) ? { ...x, ring: rings.get(x[key]) } : x));
/* status com nome de uma pessoa, para abrir pelo anel da foto (nunca traz status anônimo) */
async function userStories(env, user, uid) {
  const r = await env.DB.prepare(`SELECT s.id, s.text, s.bg, s.image, s.created_at, s.post_id, s.caption, s.stickers,${(await hasVideo(env)) ? ' s.video, s.video_seg,' : ''}${(await hasAnuncio(env)) ? ` ${AD_OK(Date.now())} AS adok, s.anuncio_onde AS aonde,` : ''} s.user_id, u.name, u.avatar, ${SELO_COL('u')} AS sel,
      (SELECT p.text FROM posts p WHERE p.id = s.post_id) AS p_text, (SELECT p.image FROM posts p WHERE p.id = s.post_id) AS p_image,
      ${P_AUTOR} AS p_author, (SELECT p.official FROM posts p WHERE p.id = s.post_id) AS p_ofc, ${P_AVATAR} AS p_av,
      (SELECT p.poll FROM posts p WHERE p.id = s.post_id) AS p_poll,
      (SELECT COUNT(*) FROM story_views v WHERE v.story_id = s.id AND ${VIEWER_OK}) AS views, (SELECT COUNT(*) FROM story_views v WHERE v.story_id = s.id AND v.zap > 0 AND ${VIEWER_OK}) AS zaps,
      EXISTS (SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?5) AS seen, (SELECT v.zap FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?5) AS zapped
    FROM stories s LEFT JOIN users u ON u.id = s.user_id WHERE ${RING_WHERE} AND s.user_id = ?4 ORDER BY s.created_at ASC LIMIT 50`).bind(user.id, Date.now() - STORY_TTL, user.region, uid, eu(user)).all();
  { const fora = await filtroStatus(env, user, r.results.map((x) => ({ ...x, pri: 1 }))); r.results = r.results.filter((x) => !fora({ ...x, pri: 1 })); }
  if (!r.results.length) return null;
  const mine = uid === user.id, own = storyOwner(user, uid), ofc = uid === OFC;
  const stories = r.results.map((x) => {
    const st = { id: x.id, text: x.post_id && !x.p_author ? '' : x.text, bg: x.bg, image: x.image || null, t: x.created_at, seen: !!x.seen, zapped: x.zapped > 0, zrx: x.zapped > 1 ? rxDoNum(x.zapped) : null, mine: own, anon: false, postId: x.post_id || null, caption: x.caption || '', stickers: stickersOut(x.stickers), ...(x.video ? { video: x.video, vseg: x.video_seg } : {}), ...vendaOut({ ...x, meu: own, minhaReg: user.region }) };
    if (x.post_id && x.p_author) { const poll = enqDe(x.p_poll); st.post = { author: x.p_author, text: String(x.p_text || '').slice(0, 400), image: x.p_image || null, poll, ofc: !!x.p_ofc, ...(x.p_av ? { avatar: x.p_av } : {}) }; }
    if (own) { st.views = x.views; st.zaps = x.zaps; }
    return st;
  });
  return { userId: uid, name: ofc ? 'UniRad' : r.results[0].name, avatar: ofc ? null : r.results[0].avatar || null, anon: false, mine, official: ofc, ...(ofc ? {} : seloDe(r.results[0].sel)), stories, seen: stories.every((x) => x.seen) };
}
async function listStories(env, user, ctx, brasil = false) {
  const now = Date.now();
  if (now - storyCleanAt > 5 * 60000) {
    storyCleanAt = now;
    const job = dropExpiredStories(env).catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  }
  const since = Date.now() - STORY_TTL, vid = (await hasVideo(env)) ? ' s.video, s.video_seg,' : '';
  /* anúncios (quem tem o Destaque dos cursos): os que valem para a minha região, até 5 anunciantes por vez. Atuando como UniRad, não entram */
  const adOn = await hasAnuncio(env), ads = adOn && user.rxId !== OFC ? await anunciosDaVez(env, user, ctx, since, NOBLK) : null;
  const rows = await env.DB.prepare(
    `SELECT s.id, s.user_id, s.text, s.bg, s.image, s.anon, s.created_at, s.post_id, s.caption, s.stickers, s.pri,${vid}${adOn ? ` ${AD_OK(now)} AS adok, s.anuncio_onde AS aonde, s.region AS sreg,` : ''}
       (SELECT p.text FROM posts p WHERE p.id = s.post_id) AS p_text, (SELECT p.image FROM posts p WHERE p.id = s.post_id) AS p_image,
       ${P_AUTOR} AS p_author, (SELECT p.official FROM posts p WHERE p.id = s.post_id) AS p_ofc, ${P_AVATAR} AS p_av,
       (SELECT p.poll FROM posts p WHERE p.id = s.post_id) AS p_poll,
       (SELECT name FROM users u WHERE u.id = s.user_id) AS name, (SELECT avatar FROM users u WHERE u.id = s.user_id) AS avatar,
       CASE WHEN s.anon = 0 THEN (SELECT ${SELO_COL('u')} FROM users u WHERE u.id = s.user_id) END AS sel,
       /* quem viu: só nos meus status e nos do UniRad (os únicos em que o número aparece); poupa leituras na visão "Brasil todo" */
       CASE WHEN s.user_id = ? OR s.user_id = 'unirad' THEN (SELECT COUNT(*) FROM story_views v WHERE v.story_id = s.id AND ${VIEWER_OK}) END AS views,
       CASE WHEN s.user_id = ? OR s.user_id = 'unirad' THEN (SELECT COUNT(*) FROM story_views v WHERE v.story_id = s.id AND v.zap > 0 AND ${VIEWER_OK}) END AS zaps,
       EXISTS (SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?) AS seen,
       (SELECT v.zap FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?) AS zapped,
       (SELECT sv.opt FROM story_votes sv WHERE sv.story_id = s.id AND sv.user_id = ?) AS myvote
     FROM (
       /* até STORY_MAX status: primeiro os meus, depois os de quem eu sigo, depois os da região; em cada grupo, os mais novos.
          Antes eram os 200 mais antigos, e os mais novos (até de quem eu sigo) sumiam quando havia mais de 200. */
       SELECT s.*, CASE WHEN s.user_id = ? THEN 0 WHEN s.user_id = 'unirad' THEN 1
         WHEN s.anon = 0 AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.followee_id = s.user_id AND f.status = 'ok') THEN 1${ads && ads.size ? '\n         WHEN s.anuncio_onde IS NOT NULL THEN 1.5' : ''}
         WHEN s.region = ? THEN 2 ELSE 3 END AS pri
       FROM stories s
       WHERE s.created_at > ? AND (
         s.user_id = ? OR s.user_id = 'unirad'
         /* anônimo: só a mesma região, mesmo para quem segue (de outra região, só poderia ser alguém que a pessoa segue) */
         OR (s.anon = 0 AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.followee_id = s.user_id AND f.status = 'ok'))
         OR (s.region = ? AND (s.anon = 1 OR (SELECT is_private FROM users u WHERE u.id = s.user_id) = 0))
         /* visão "Brasil todo": também status com nome de perfis públicos de outras regiões (anônimo continua só na região) */
         OR (? = 1 AND s.anon = 0 AND (SELECT is_private FROM users u WHERE u.id = s.user_id) = 0)${ads && ads.size ? '\n         OR s.id IN (SELECT value FROM json_each(?))' : ''})
         AND (s.anon = 1 OR ${NOBLK('s.user_id')})
         /* mesma regra do anel (RING_WHERE): conta suspensa não aparece; assim todo anel desenhado abre o status */
         AND (s.user_id = 'unirad' OR (SELECT suspended FROM users u WHERE u.id = s.user_id) = 0)
       ORDER BY pri ASC, s.created_at DESC LIMIT ${STORY_MAX}
     ) s
     ORDER BY s.created_at ASC`
  ).bind(user.id, user.id, eu(user), eu(user), eu(user), user.id, user.id, user.region, since, user.id, user.id, user.region, brasil ? 1 : 0, ...(ads && ads.size ? [JSON.stringify([...ads])] : []), user.id, user.id).all();
  const rel = await env.DB.prepare("SELECT follower_id, followee_id FROM follows WHERE status = 'ok' AND (follower_id = ?1 OR followee_id = ?1)").bind(user.id).all();
  const related = new Set(rel.results.map((x) => (x.follower_id === user.id ? x.followee_id : x.follower_id)));
  const mine = { userId: user.id, name: user.name, avatar: user.avatar || null, anon: false, mine: true, stories: [] };
  const groups = new Map(); const anon = { userId: null, name: 'Anônimo', avatar: null, anon: true, mine: false, stories: [] };
  const fora = await filtroStatus(env, user, rows.results);
  for (const r of rows.results) {
    if (fora(r)) continue;
    const isMine = r.user_id === user.id;
    /* anúncio de quem não sigo: só o que está numa das vagas agora (e vale para a minha região) */
    const vaga = !!ads && ads.has(r.id), tier = r.pri === 1.5 ? (vaga ? 1.5 : r.sreg === user.region ? 2 : 3) : r.pri;
    if (ads && r.adok && !isMine && r.pri !== 1 && !vaga) continue;
    /* status anônimo de outra pessoa: só a hora cheia (o minuto exato não sai do servidor, como nos posts anônimos) */
    const st = { id: r.id, text: r.post_id && !r.p_author ? '' : r.text, bg: r.bg, image: r.image || null, ...quando(!!r.anon && !isMine, r.created_at), ...(r.myvote != null ? { myVote: r.myvote } : {}), seen: !!r.seen, zapped: r.zapped > 0, zrx: r.zapped > 1 ? rxDoNum(r.zapped) : null, mine: isMine, anon: !!r.anon, postId: r.post_id || null, caption: r.caption || '', stickers: stickersOut(r.stickers), ...(r.video ? { video: r.video, vseg: r.video_seg } : {}), ...vendaOut({ ...r, meu: isMine, minhaReg: user.region }) };
    if (r.post_id && r.p_author) {
      const poll = enqDe(r.p_poll);
      st.post = { author: r.p_author, text: String(r.p_text || '').slice(0, 400), image: r.p_image || null, poll, ofc: !!r.p_ofc, ...(r.p_av ? { avatar: r.p_av } : {}) };
    }
    if (isMine) { st.views = r.views; st.zaps = r.zaps; mine.stories.push(st); }
    if (r.anon) { if (!isMine) anon.stories.push(st); continue; }
    if (isMine) continue;
    let g = groups.get(r.user_id);
    if (!g) { const ofc = r.user_id === OFC; g = { tier, userId: r.user_id, name: ofc ? 'UniRad' : r.name || 'Profissional', avatar: ofc ? null : r.avatar || null, anon: false, mine: false, official: ofc, chat: !ofc && related.has(r.user_id), ...(ofc ? {} : seloDe(r.sel)), stories: [] }; groups.set(r.user_id, g); }
    if (r.user_id === OFC && storyOwner(user, OFC)) { st.mine = true; st.views = r.views; st.zaps = r.zaps; } /* o fundador vê quem viu e pode apagar */
    if (tier < g.tier) g.tier = tier;
    g.stories.push(st);
  }
  /* anúncios do Painel do anunciante: entram na bolinha de quem anuncia (ou ganham uma), sem criar status no banco */
  const comBotao = new Set([...groups.values()].filter((g) => g.stories.some((x) => x.venda)).map((g) => g.userId)); if (mine.stories.some((x) => x.venda)) comBotao.add(user.id);
  for (const { story, ...a } of await daFileira(env, user, comBotao)) {
    const g = groups.get(a.userId); if (g) { g.last = g.stories[g.stories.length - 1].t; g.stories.push(story); } else groups.set(a.userId, { tier: 1.5, ...a, anon: false, mine: false, chat: false, stories: [story], last: story.t });
  }
  const list = [...groups.values()];
  if (anon.stories.length) list.push(anon);
  anon.tier = 2; /* anônimos só vêm da minha região */
  for (const g of list) { g.seen = g.stories.every((x) => x.seen); g.last = g.last || g.stories[g.stories.length - 1].t; }
  /* ordem da fileira: de quem eu sigo (e o UniRad), da minha região e por último do resto do Brasil (os anúncios ficam entre quem eu sigo e a região).
     Em cada grupo: não vistos, quem tem plano (o selo verde que a lista já traz; o UniRad conta) e mais novos primeiro */
  const pl = (g) => (g.official || g.verde ? 0 : 1);
  list.sort((a, b) => (a.tier - b.tier) || (a.seen - b.seen) || (pl(a) - pl(b)) || (b.last - a.last));
  for (const g of list) delete g.tier;
  /* "Sua vez da semana" da conta oficial: fica no topo por 7 dias, enquanto houver status dela no ar que eu possa ver */
  let vezSemana = null, desafio = null;
  if (await hasVez(env)) {
    const d = await desafioAtual(env), n = await desafioConta(env, d.id, user.region);
    desafio = { id: d.id, q: d.q, fim: d.fim, n };
    if (d.fixo && n) vezSemana = { id: d.id, q: d.q, n }; /* computador e apps de antes da v367: a bolinha "Da semana" */
  }
  return json({ mine, groups: list, ...(vezSemana ? { vezSemana } : {}), ...(desafio ? { desafio } : {}) });
}

/* PR 7a: adesivos do status (texto e enquete; na foto minha também a posição da foto). Posição em fração do palco do editor
   (x e y a partir do centro), tamanho (s), giro (r) e ordem (z); w e h guardam o tamanho do palco, para quem abre o status
   ver tudo na mesma proporção em qualquer tela. "men" são os ids de quem foi marcado (só para o aviso; nunca volta para a tela).
   Tudo é conferido aqui; a lista inteira tem no máximo 4 KB. */
const STK_MAX = 4096, STK_FONTS = ['padrao', 'serif', 'script', 'forte'], UUID_RE = /^[0-9a-f-]{36}$/;
/* link aceito no status: só https://, sem usuário e senha, com domínio de verdade */
function linkSeguro(v) {
  const t = String(v || '').trim(); if (!t || t.length > 300 || !/^https:\/\//i.test(t)) return '';
  try { const u = new URL(t); if (u.protocol !== 'https:' || u.username || u.password || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)) return ''; return u.href; } catch { return ''; }
}
const dDe = (x) => (x.d === 1 || x.d === 0 ? { d: x.d } : {});
function storyStickers(b, foto, post = false) {
  if (b == null) return null;
  if (typeof b !== 'object' || Array.isArray(b)) throw bad('Adesivos inválidos.');
  const num = (v, a, z) => { const n = Number(v); if (!Number.isFinite(n)) throw bad('Adesivos inválidos.'); return Math.max(a, Math.min(z, Math.round(n * 10000) / 10000)); };
  const items = Array.isArray(b.items) ? b.items : [];
  if (items.filter((x) => !x || x.k !== 'vez').length > 6) throw bad('Adesivos demais.'); /* a posição do "Sua vez" não conta: quem manda nela é a corrente */
  const out = []; const vistos = {};
  for (const x of items) {
    const k = x && x.k;
    if (!['text', 'poll', 'img', 'res', 'nota', 'ask', 'link', 'draw', 'vez', 'emo', 'foto', 'tag', 'sld', 'cnt'].includes(k)) throw bad('Adesivos inválidos.');
    if (vistos[k]) throw bad('Adesivos inválidos.'); vistos[k] = 1;
    const o = { k, x: num(x.x, -1, 1), y: num(x.y, -1, 1), s: num(x.s, 0.2, 8), r: num(x.r, -720, 720), z: out.length };
    if (k === 'text') {
      const t = str(x.t, 80); if (!t) continue;
      out.push({ ...o, t, c: /^#[0-9a-f]{6}$/i.test(x.c) ? String(x.c).toLowerCase() : '#ffffff', f: STK_FONTS.includes(x.f) ? x.f : 'padrao', fs: num(x.fs, 10, 80) });
    } else if (k === 'poll') {
      const q = str(x.q, 80), ops = (Array.isArray(x.ops) ? x.ops : []).slice(0, 4).map((y) => str(y, 25));
      if (ops.length < 2 || ops.some((y) => !y)) throw bad('Enquete inválida.'); /* a pergunta é opcional */
      out.push({ ...o, q, ops });
    } else if (k === 'res') {
      /* PR 8: resultado da enquete compartilhado pelo dono: pergunta, opções e só as porcentagens (sem votos nem nomes) */
      const q = str(x.q, 80), ops = (Array.isArray(x.ops) ? x.ops : []).slice(0, 4).map((y) => str(y, 25)), pct = Array.isArray(x.pct) ? x.pct.slice(0, ops.length).map((y) => Math.round(num(y, 0, 100))) : [];
      if (ops.length < 2 || ops.some((y) => !y) || pct.length !== ops.length) throw bad('Resultado inválido.');
      out.push({ ...o, q, ops, pct });
    } else if (k === 'nota') {
      /* nota do CRTR ou do CONTER para votar dentro do status: só o conselho; a nota vem na hora, de quem abre */
      const id = typeof x.id === 'string' && /^(conter|crtr-\d{1,2})$/.test(x.id) ? x.id : '';
      if (!id) throw bad('Adesivos inválidos.');
      out.push({ ...o, id });
    } else if (k === 'ask') {
      /* Fase 2: caixinha "Pergunta aí" (só o convite; as perguntas ficam na tabela, só o dono vê) */
      out.push({ ...o, q: str(x.q, 60) || 'Pergunta aí' });
    } else if (k === 'link') {
      /* Fase 3: link tocável, só https:// (http, javascript:, data: e afins são recusados) */
      const u = linkSeguro(x.u); if (!u) throw bad('O link precisa começar com https://');
      out.push({ ...o, u, t: str(x.t, 40) });
    } else if (k === 'vez') {
      /* "Sua vez" como figurinha: aqui só a posição; a pergunta e a corrente vêm do servidor (createStory) */
      out.push(o);
    } else if (k === 'draw') {
      /* Fase 4: camada do desenho (imagem enviada antes; o dono confere em createStory) */
      const key = str(x.key, 90); if (!/^[0-9a-f-]{36}(_\d+x\d+)?\.png$/.test(key)) throw bad('Desenho inválido.');
      out.push({ ...o, key });
    } else if (k === 'emo') {
      /* Fase 5: emoji solto (um só, curto) */
      const e = emoOk(x.e); if (!e) throw bad('Emoji inválido.');
      out.push({ ...o, e });
    } else if (k === 'sld') {
      /* Fase 6: deslizante de emoji (pergunta curta + emoji; as respostas ficam em story_deslizes) */
      const q = str(x.q, 60), e = emoOk(x.e);
      if (!e || RAD_FIG.test(e)) throw bad('Emoji inválido.'); /* a pergunta é opcional */
      out.push({ ...o, q, e });
    } else if (k === 'cnt') {
      /* Fase 6: contagem regressiva (nome do evento + data e hora; no máximo 90 dias) */
      const t = str(x.t, 40), at = Math.round(Number(x.at)), agora = Date.now();
      if (!t) throw bad('Dê um nome ao evento da contagem.');
      if (!Number.isFinite(at) || at < agora + 60000 || at > agora + CNT_MAX) throw bad('A data da contagem precisa ser no futuro, em até 90 dias.');
      out.push({ ...o, t, at });
    } else if (k === 'foto') {
      /* Fase 5: foto por cima (enviada antes pelo mesmo envio de fotos; o dono confere em createStory) */
      const key = str(x.key, 90); if (!/^[0-9a-f-]{36}(_\d+x\d+)?\.(jpg|png|webp)$/.test(key)) throw bad('Foto inválida.');
      out.push({ ...o, key });
    } else if (k === 'tag') {
      /* Fase 5: hashtag tocável (abre a página da hashtag do feed) */
      const t = String(x.t || '').replace(/^#/, '').trim();
      if (!/^[\p{L}\d_]{2,30}$/u.test(t)) throw bad('Hashtag inválida.');
      out.push({ ...o, t });
    } else if (foto) out.push(o);
    else if (post && k === 'img') out.push(x.cw ? { ...o, cw: num(x.cw, 40, 2000), ch: num(x.ch, 40, 4000), ...dDe(x) } : { ...o, ...dDe(x) }); /* post compartilhado: onde, de que tamanho e de que jeito (d: cartão completo ou só a foto) ficou */
  }
  const men = [...new Set((Array.isArray(b.men) ? b.men : []).filter((y) => typeof y === 'string' && UUID_RE.test(y)))].slice(0, 10);
  if (!out.length && !men.length) return null;
  const js = JSON.stringify({ w: num(b.w, 100, 4000), h: num(b.h, 100, 8000), items: out, ...(men.length ? { men } : {}), ...(foto && ['fogos', 'confete'].includes(b.fx) ? { fx: b.fx } : {}), ...(foto && b.rev ? { rev: 1 } : {}) }); /* rev: "Revelar a chapa" (quem vê segura para a foto aparecer) */ /* fx: cartão de data especial; o app solta os fogos por cima da foto */
  if (js.length > STK_MAX) throw bad('Adesivos demais neste status.');
  return js;
}
/* o que a tela recebe: os adesivos sem a lista de marcados */
function stickersOut(v) {
  if (!v) return null;
  try { const o = JSON.parse(v); const it = o && Array.isArray(o.items) ? o.items.filter((x) => x.k !== 'venda') : []; /* o botão de venda sai à parte, e só com o plano valendo (vendaOut) */ return it.length ? { w: o.w, h: o.h, items: it, ...(['fogos', 'confete'].includes(o.fx) ? { fx: o.fx } : {}), ...(o.rev ? { rev: 1 } : {}) } : null; } catch { return null; }
}

async function createStory(req, env, user) {
  const b = await readJson(req);
  const caption = str(b.caption, 200);
  let text = str(b.text, 200);
  let postId = null;
  /* Plantão: uma das 4 opções prontas. O texto e a cor são os daqui; nada do que a pessoa digitar entra */
  const plt = b.plantao == null ? null : typeof b.plantao === 'string' && Object.prototype.hasOwnProperty.call(PLANTAO, b.plantao) ? b.plantao : '';
  if (plt === '' || (plt && (b.image || b.video || b.fromPost || b.vez || b.stickers || b.venda || b.resp || b.asOfc || user.rxId === OFC))) throw bad('Opção de plantão inválida.');
  if (plt) text = PLANTAO[plt].t;
  /* Bingo do plantão e Raio-X do meu dia: só números conferidos aqui (brincadeiras.js); o texto e a cor são os do servidor */
  const bng = b.bingo == null ? null : bingoDe(b.bingo), dia = b.dia == null ? null : diaDe(b.dia);
  if ((b.bingo != null && !bng) || (b.dia != null && !dia) || ((bng || dia) && ((bng && dia) || b.plantao != null || b.image || b.video || b.fromPost || b.vez || b.stickers || b.venda || b.resp || b.inc != null || b.asOfc || user.rxId === OFC))) throw bad('Brincadeira inválida.');
  if (bng || dia) text = bng ? bingoTexto(bng) : diaTexto(dia);
  /* incidência escolhida no Desafio da semana: só nomes da lista (incidencias.js), num status de texto da corrente. O texto é opcional */
  const inc = b.inc == null ? null : incidenciaDe(b.inc);
  if (b.inc != null && (!inc || !b.vez || plt || b.image || b.video || b.fromPost)) throw bad('Incidência inválida.');
  if (inc && !text) text = inc.n; /* só escolheu, sem escrever: o nome vira o texto (é o que aparece no chat) */
  const bg = plt ? PLANTAO_BG : bng ? BRINCA_BG.bingo : dia ? BRINCA_BG.dia : Math.max(0, Math.min(STORY_BGS - 1, Number(b.bg) | 0));
  if (b.fromPost) {
    const fid = String(b.fromPost);
    if (!/^[0-9a-f-]{36}$/.test(fid)) throw bad('Publicação inválida.');
    const po = await env.DB.prepare('SELECT p.text, p.anon, p.scope, p.official, p.author_name, p.user_id, p.community_id, (SELECT is_private FROM users uu WHERE uu.id = p.user_id) AS priv FROM posts p WHERE p.id = ?').bind(fid).first();
    if (!po) throw semPost();
    if (po.community_id) throw new HttpError(403, 'Posts de comunidade não podem ir para o status.');
    if (po.anon && po.priv && !po.official && po.user_id !== user.id) { await seePost(env, user, fid); throw new HttpError(403, 'Esta publicação não pode ir para o status.'); }
    if (po.priv && !po.official && po.user_id !== user.id) throw new HttpError(403, 'Esta publicação é de um perfil privado e não pode ir para o status.');
    postId = fid;
    const who = ' — ' + (po.anon ? nomeAnon(po) : po.author_name);
    const body = String(po.text).replace(/\s+/g, ' ').trim();
    const room = 200 - who.length;
    text = (body.length > room ? body.slice(0, room - 1).trimEnd() + '…' : body) + who;
  }
  let image = null;
  if (b.image) { image = str(b.image, 60); if (!(await vezFotoBase(env, user, b, image))) await ownUpload(env, user, image); }
  if (!image && text.length < 2) throw bad('Escreva algo ou escolha uma foto.');
  const stickers = storyStickers(b.stickers, !!image && !postId, !!postId); /* confere antes de contar no limite diário */
  if (stickers && JSON.parse(stickers).items.some((x) => x.k === 'emo' && RAD_PLUS.test(x.e)) && !temPlano(user, 'plus')) throw new HttpError(403, 'Estas figurinhas são do plano Plus.');
  if (stickers && JSON.parse(stickers).items.some((x) => x.k === 'emo' && RAD_FIG.test(x.e) && !RAD_GRATIS.test(x.e)) && !temPlano(user, 'basico')) throw new HttpError(403, 'As figurinhas da radiologia são um benefício dos planos do UniRad.');
  /* "Publicar como UniRad": só o fundador; nunca anônimo; aparece para todos */
  const asOfc = !!b.asOfc || user.rxId === OFC; /* no modo UniRad, todo status (inclusive post compartilhado) sai pela conta oficial */
  if (asOfc && !user.is_admin) throw new HttpError(403, 'Só o fundador publica pela conta oficial.');
  const owner = asOfc ? OFC : user.id;
  /* id criado no aparelho: reenviar (a internet caiu depois de gravar) não publica o status de novo */
  let cid = cidOf(b);
  if (cid) { const ex = await env.DB.prepare('SELECT user_id FROM stories WHERE id = ?').bind(cid).first(); if (ex && ex.user_id === owner) return json({ id: cid, dup: true }, 200); if (ex) cid = null; }
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM stories WHERE user_id = ? AND created_at > ?').bind(owner, Date.now() - STORY_TTL).first()).n;
  if (n >= 10) throw new HttpError(429, asOfc ? 'O UniRad já publicou 10 status hoje. Aguarde um deles expirar.' : 'Você já publicou 10 status hoje. Aguarde um deles expirar.');
  await rateLimit(env, 'stories', user.id, 20, DAY);
  if (b.video && (postId || !image)) throw bad('O vídeo precisa da imagem de capa.');
  const video = b.video ? await videoDoStatus(env, user, owner, b.video, HttpError) : null;
  let venda = b.venda && typeof b.venda === 'object' ? asOfc && b.venda.d === 'loja' && image && !postId ? await lojaDoStatus(env, b.venda, { bad, HttpError }) : await vendaDoStatus(env, user, b.venda, { bad, HttpError, linkSeguro, anon: !!b.anon, oficial: asOfc, foto: !!image && !postId }) : null;
  if (venda && !asOfc && (await hasAnuncios(env))) venda = await linkDoStatus(env, user, venda); /* endereço novo: o status sai comum e espera a conferência */
  const id = cid || crypto.randomUUID();
  /* "Sua vez": entrar numa corrente (m = id do modelo; a pergunta é a do modelo, não a enviada) ou lançar uma nova */
  let vez = null, stk = plt ? JSON.stringify({ w: 390, h: 693, items: [{ k: 'plt', p: plt, x: 0, y: 0, s: 1, r: 0, z: 0 }] }) : bng || dia ? JSON.stringify({ w: 390, h: 693, items: [{ k: bng ? 'bng' : 'dia', x: 0, y: 0, s: 1, r: 0, z: 0, ...(bng || dia) }] }) : stickers;
  if (b.vez && typeof b.vez === 'object') {
    if (postId) throw bad('O "Sua vez" não vai em publicação compartilhada.');
    if (!(await hasVez(env))) throw new HttpError(409, 'O "Sua vez" chega em breve.');
    const mid = typeof b.vez.m === 'string' && UUID_RE.test(b.vez.m) ? b.vez.m : null;
    if (mid) {
      const ds = desafioDe(); let mo = await env.DB.prepare('SELECT id, pergunta FROM story_modelos WHERE id = ?').bind(mid).first(), des = mid === ds.id;
      if (!mo && des) { /* a primeira resposta da semana cria a corrente, em nome do UniRad */
        await env.DB.prepare('INSERT OR IGNORE INTO story_modelos (id, story_id, user_id, pergunta, fixo, created_at) VALUES (?, ?, ?, ?, 0, ?)').bind(ds.id, id, OFC, ds.q, Date.now()).run(); mo = { id: ds.id, pergunta: ds.q };
      }
      if (mo && !des) des = (await desafioAtual(env)).id === mid; /* a fixada pelo UniRad vale os 7 dias, mesmo sem status no ar */
      if (!mo || (!des && !(await vezConta(env, user, mid)))) throw new HttpError(410, 'Esta corrente terminou: não há mais status dela no ar.');
      vez = { m: mo.id, q: mo.pergunta, novo: false };
    } else {
      const q = str(b.vez.q, 80);
      if (q.length < 3) throw bad('Escreva a pergunta do "Sua vez".');
      vez = { m: crypto.randomUUID(), q, novo: true, fixo: asOfc && !!b.vez.semana ? 1 : 0 };
    }
    if (inc && !usaLista(vez.q)) throw bad('Esta pergunta não usa a lista de incidências.');
    const o = stk ? JSON.parse(stk) : { w: 390, h: 693, items: [] };
    const pv = (o.items || []).find((x) => x.k === 'vez'); /* a figurinha fica onde a pessoa deixou (foto); sem posição, no lugar de sempre */
    o.items = [...(o.items || []).filter((x) => x.k !== 'vez'), { k: 'vez', x: pv ? pv.x : 0, y: pv ? pv.y : 0, s: pv ? pv.s : 1, r: pv ? pv.r : 0, z: pv ? pv.z : (o.items || []).length, q: vez.q, m: vez.m }, ...(inc ? [{ k: 'inc', x: 0, y: 0, s: 1, r: 0, z: (o.items || []).length + 1, g: inc.g, n: inc.n }] : [])];
    stk = JSON.stringify(o);
  }
  /* Fases 2 a 4: caixinha, resposta a uma pergunta, nomes de quem foi marcado (para tocar e abrir o perfil) e desenho */
  let respId = null;
  {
    const o = stk ? JSON.parse(stk) : { w: 390, h: 693, items: [] };
    let mexeu = false;
    if (!vez && (o.items || []).some((x) => x.k === 'vez')) { o.items = o.items.filter((x) => x.k !== 'vez'); mexeu = true; }
    const ks = new Set((o.items || []).map((x) => x.k));
    if (ks.has('ask') && !(await hasAsk(env))) throw new HttpError(409, ASK_OFF);
    if (ks.has('sld') && !(await hasSld(env))) throw new HttpError(409, SLD_OFF);
    if (ks.has('cnt') && !(await hasCnt(env))) throw new HttpError(409, CNT_OFF);
    if (ks.has('draw')) await ownUpload(env, user, o.items.find((x) => x.k === 'draw').key);
    if (ks.has('foto')) await ownUpload(env, user, o.items.find((x) => x.k === 'foto').key);
    if (b.resp) {
      if (!(await hasAsk(env))) throw new HttpError(409, ASK_OFF);
      const pid = typeof b.resp === 'string' && UUID_RE.test(b.resp) ? b.resp : '';
      const pq = pid ? await env.DB.prepare('SELECT id, texto, dono_id FROM story_perguntas WHERE id = ?').bind(pid).first() : null;
      if (!pq || pq.dono_id !== owner) throw new HttpError(404, 'Pergunta não encontrada.');
      o.items = [...(o.items || []).filter((x) => x.k !== 'resp'), { k: 'resp', x: 0, y: 0, s: 1, r: 0, z: (o.items || []).length, t: pq.texto }];
      respId = pq.id; mexeu = true;
    }
    if (Array.isArray(o.men) && o.men.length) {
      const r = await env.DB.prepare(`SELECT id, name FROM users WHERE suspended = 0 AND id IN (${o.men.map(() => '?').join(',')})`).bind(...o.men).all();
      const pp = o.men.map((i) => r.results.find((x) => x.id === i)).filter(Boolean).slice(0, 6).map((x) => ({ i: x.id, n: String(x.name).slice(0, 40) }));
      if (pp.length) { o.items = [...(o.items || []).filter((x) => x.k !== 'mtag'), { k: 'mtag', x: 0, y: 0, s: 1, r: 0, z: (o.items || []).length, p: pp }]; mexeu = true; }
    }
    if (venda) { o.items = [...(o.items || []), venda.item]; mexeu = true; }
    if (mexeu) stk = JSON.stringify(o);
  }
  if (venda && !(await pwAllow(env, 'svenda:' + user.id, VENDA_DIA_MAX, DAY))) throw new HttpError(429, `Você já publicou ${VENDA_DIA_MAX} status com botão de venda hoje. Tire o botão ou tente de novo amanhã.`);
  const now0 = Date.now(), ins = env.DB.prepare(`INSERT INTO stories (id, user_id, text, bg, image, anon, region, created_at, post_id, caption, stickers${vez ? ', modelo_id' : ''}${video ? ', video, video_seg' : ''}${venda ? ', anuncio_onde' : ''}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?${vez ? ', ?' : ''}${video ? ', ?, ?' : ''}${venda ? ', ?' : ''})`)
    .bind(id, owner, text, bg, image, !asOfc && b.anon ? 1 : 0, asOfc ? 0 : user.region, now0, postId, caption, stk, ...(vez ? [vez.m] : []), ...(video ? [video.key, video.seg] : []), ...(venda ? [venda.onde] : []));
  if (vez && vez.novo) {
    const st = [env.DB.prepare('INSERT INTO story_modelos (id, story_id, user_id, pergunta, fixo, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(vez.m, id, owner, vez.q, vez.fixo, now0), ins];
    if (vez.fixo) st.push(env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(VEZ_SEMANA, vez.m));
    await env.DB.batch(st);
  } else await ins.run();
  if (venda && venda.espera) await venda.espera();
  if (vez && vez.m === desCont.id) desCont.t = 0; /* o cartão do desafio já conta a resposta nova */
  if (respId) await env.DB.prepare('UPDATE story_perguntas SET estado = 1 WHERE id = ?').bind(respId).run();
  if (!(!asOfc && b.anon)) await marcaUso(env, user); /* anônimo não conta como uso (presença) */
  if (stickers) await avisaMarcados(env, user, { id, user_id: owner, anon: !asOfc && b.anon ? 1 : 0, region: asOfc ? 0 : user.region }, JSON.parse(stickers).men || []);
  return json({ id, ...(venda && venda.espera ? { espera: true } : {}) }, 201);
}

/* PR 7b: quem pode ver um status (as mesmas regras da fileira): o UniRad, todos; anônimo, só a mesma região (sem conferir
   bloqueio, para não revelar quem escreveu); com nome: sem bloqueio nos dois sentidos e, se o perfil for privado, só quem
   segue com pedido aprovado. Um status de perfil público aparece para todos na visão "Brasil todo". */
const svTrocas = new Map(); /* trocas de voto por pessoa no último minuto (neste servidor) */
/* "Sua vez" com a foto do status em que a pessoa tocou: a mesma chave é reaproveitada (sem cópia nem envio novo) só se
   aquele status ainda está no ar, é da mesma corrente, tem essa foto e a pessoa pode vê-lo (bloqueio, privado, anônimo
   da região, conta suspensa). A foto só sai do armazenamento quando nenhum status a usa mais (imageInUse). */
async function vezFotoBase(env, user, b, key) {
  const sid = typeof b.vezBase === 'string' && UUID_RE.test(b.vezBase) ? b.vezBase : null;
  const mid = b.vez && typeof b.vez.m === 'string' && UUID_RE.test(b.vez.m) ? b.vez.m : null;
  if (!sid || !mid || b.fromPost || !(await hasVez(env))) return false;
  const st = await env.DB.prepare('SELECT s.user_id, s.anon, s.image, s.created_at, s.region, s.modelo_id, u.suspended AS susp FROM stories s LEFT JOIN users u ON u.id = s.user_id WHERE s.id = ?').bind(sid).first();
  if (!st || !st.image || st.image !== key || st.modelo_id !== mid || st.created_at < Date.now() - STORY_TTL) return false;
  if (!st.anon && st.susp && st.user_id !== user.id) return false;
  return podeVerStory(env, user.id, st);
}
async function podeVerStory(env, uid, st) {
  if (st.user_id === uid || st.user_id === OFC || uid === OFC) return true; /* a conta oficial (só o fundador, no modo) vê o que aparece para ele */
  if (st.anon) { const u = await env.DB.prepare('SELECT region FROM users WHERE id = ?').bind(uid).first(); return !!u && u.region === st.region; }
  const r = await env.DB.prepare(`SELECT (SELECT is_private FROM users WHERE id = ?1) AS priv,
      EXISTS (SELECT 1 FROM follows WHERE follower_id = ?2 AND followee_id = ?1 AND status = 'ok') AS segue,
      EXISTS (SELECT 1 FROM blocks WHERE (blocker_id = ?1 AND blocked_id = ?2) OR (blocker_id = ?2 AND blocked_id = ?1)) AS blk`).bind(st.user_id, uid).first();
  return !!r && !r.blk && (!r.priv || !!r.segue);
}
/* aviso para quem foi marcado (no máximo 10, uma vez só, quando o status é publicado). Sem aviso se um bloqueou o outro
   (o notify confere com quem marcou de verdade, mesmo no anônimo) e só para quem pode ver o status.
   Anônimo: o aviso não leva quem marcou. UniRad: o aviso sai em nome do UniRad. */
async function avisaMarcados(env, user, st, men) {
  for (const to of men.slice(0, 10)) {
    if (to === user.id) continue;
    const u = await env.DB.prepare('SELECT id FROM users WHERE id = ? AND suspended = 0').bind(to).first(); if (!u) continue;
    if (!(await podeVerStory(env, to, st))) continue;
    const ofc = st.user_id === OFC;
    await notify(env, { to, type: 'stmention', actorId: st.anon ? null : ofc ? OFC : user.id, actorName: st.anon ? null : ofc ? 'UniRad' : user.name, ref: st.id, snippet: 'status', by: user.id });
  }
}
/* porcentagens da enquete (soma 100); a contagem e os nomes ficam só com o dono */
async function votosStory(env, id, nOps) {
  const r = await env.DB.prepare('SELECT opt, COUNT(*) AS n FROM story_votes WHERE story_id = ? GROUP BY opt').bind(id).all();
  const n = Array(nOps).fill(0); for (const x of r.results) if (x.opt >= 0 && x.opt < nOps) n[x.opt] = x.n;
  const tot = n.reduce((a, b) => a + b, 0); let pct = n.map((v) => (tot ? Math.floor((v * 100) / tot) : 0));
  if (tot) { const falta = 100 - pct.reduce((a, b) => a + b, 0); const rest = n.map((v, i) => [(v * 100) % tot, i]).sort((a, b) => b[0] - a[0]); for (let k = 0; k < falta; k++) pct[rest[k][1]]++; }
  return { n, tot, pct };
}
const stItemDe = (stickers, k) => { try { const o = JSON.parse(stickers || 'null'); return (o && Array.isArray(o.items) && o.items.find((x) => x.k === k)) || null; } catch { return null; } };
/* Fase 6: avisos das contagens que chegaram ao fim. Roda junto com o agendamento de 10 em 10 min que já existe (nenhum
   agendamento novo): uma consulta pelo índice de "quando"; sem nada vencido, não lê nenhuma linha. Até 200 por vez */
async function contagemAvisos(env, agora = Date.now()) {
  if (!(await hasCnt(env))) return 0;
  const r = await env.DB.prepare('SELECT a.story_id, a.user_id, a.evento, a.dono_id, a.dono_anon, u.name AS dono_nome FROM story_contagem_avisos a LEFT JOIN users u ON u.id = a.dono_id WHERE a.quando <= ? ORDER BY a.quando LIMIT 200').bind(agora).all();
  for (const x of r.results) {
    /* apaga antes de avisar: se algo falhar no meio, ninguém recebe o mesmo aviso duas vezes */
    await env.DB.prepare('DELETE FROM story_contagem_avisos WHERE story_id = ? AND user_id = ?').bind(x.story_id, x.user_id).run();
    const ofc = x.dono_id === OFC, anon = !!x.dono_anon;
    await notify(env, { to: x.user_id, type: 'stcontagem', actorId: anon ? null : x.dono_id, actorName: anon ? null : ofc ? 'UniRad' : x.dono_nome, ref: x.story_id, snippet: x.evento, by: x.dono_id }).catch(() => {});
  }
  return r.results.length;
}
const pollDe = (stickers) => { try { const o = JSON.parse(stickers || 'null'); return (o && Array.isArray(o.items) && o.items.find((x) => x.k === 'poll')) || null; } catch { return null; } };

/* Comentários no status. Comenta quem pode ver o status (o dono não comenta o próprio). O dono (e o UniRad, para quem
   está atuando como UniRad) vê todos; os outros veem o mais recente e os próprios. Quem comentou num status anônimo não
   fica sabendo de quem é o status. Bloqueio nos dois sentidos: o comentário de quem está bloqueado não aparece. */
async function stComentarios(env, user, id, st, cid, m, req) {
  if (!(await hasStCom(env))) throw new HttpError(404, 'Comentários ainda não estão disponíveis.');
  const dono = storyOwner(user, st.user_id);
  if (!dono && !(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
  if (cid && m === 'DELETE') {
    const c = await env.DB.prepare('SELECT user_id FROM story_comments WHERE id = ? AND story_id = ?').bind(cid, id).first();
    if (!c) throw new HttpError(404, 'Comentário não encontrado.');
    if (!dono && c.user_id !== user.id) throw new HttpError(403, 'Só quem publicou o status ou quem comentou pode apagar.');
    await env.DB.prepare('DELETE FROM story_comments WHERE id = ?').bind(cid).run(); await acertaAviso(env, 'stcom', id).catch(() => {});
    return json({ ok: true });
  }
  if (cid) throw new HttpError(404, 'Não encontrado.');
  const lista = async () => {
    const q = 'SELECT c.id, c.user_id, c.text, c.created_at AS t, u.name, u.avatar, ' + SELO_COL('u') + ' AS sel FROM story_comments c JOIN users u ON u.id = c.user_id WHERE c.story_id = ? AND u.suspended = 0 AND ' + NOBLK('c.user_id');
    const r = dono ? await env.DB.prepare(q + ' ORDER BY c.created_at DESC LIMIT 100').bind(id, user.id, user.id).all()
      : await env.DB.prepare(q + ' AND (c.user_id = ? OR c.id = (SELECT c2.id FROM story_comments c2 WHERE c2.story_id = ? AND ' + NOBLK('c2.user_id') + ' ORDER BY c2.created_at DESC LIMIT 1)) ORDER BY c.created_at DESC LIMIT 6').bind(id, user.id, user.id, user.id, id, user.id, user.id).all();
    const rg = r.results.length ? await storyRings(env, user) : new Map(); /* anel na foto de quem comentou: a mesma regra que abre o status */
    return r.results.reverse().map((x) => ({ id: x.id, uid: x.user_id, name: x.name, avatar: x.avatar || null, text: x.text, t: x.t, eu: x.user_id === user.id, del: dono || x.user_id === user.id, ...(x.user_id === OFC ? { official: true } : seloDe(x.sel)), ...(rg.has(x.user_id) ? { ring: rg.get(x.user_id) } : {}) }));
  };
  if (m === 'GET') return json({ comments: await lista(), dono });
  if (m !== 'POST') throw new HttpError(404, 'Não encontrado.');
  if (dono || st.user_id === user.id) throw new HttpError(403, 'Quem publicou vê os comentários, mas não comenta o próprio status.');
  let text = ''; try { const b = await req.json(); text = String((b && b.text) || '').replace(/\s+/g, ' ').trim(); } catch { /* sem corpo */ }
  if (!text) throw bad('Escreva o comentário.');
  if ([...text].length > STCOM_MAX) throw bad(`O comentário pode ter até ${STCOM_MAX} caracteres.`);
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM story_comments WHERE story_id = ? AND user_id = ?').bind(id, user.id).first();
  if (n && n.n >= STCOM_POR) throw new HttpError(429, `Você já comentou ${STCOM_POR} vezes neste status.`);
  if (!(await pwAllow(env, 'stc:' + user.id, 60, 3600000))) throw new HttpError(429, 'Muitos comentários em status em pouco tempo. Tente de novo mais tarde.');
  await env.DB.prepare('INSERT INTO story_comments (id, story_id, user_id, text, created_at) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), id, user.id, text, Date.now()).run();
  /* um aviso por status para o dono, juntando os comentários ainda não lidos (sem nome: no anônimo o dono vê no status) */
  if (st.user_id !== OFC) await notify(env, { to: st.user_id, type: 'stcomment', ref: id, snippet: 'status', by: user.id });
  return json({ comments: await lista(), dono: false }, 201);
}

/* Caixinha de perguntas (Fase 2). Quem pode ver o status pergunta (até ASK_POR por status, ASK_MAX letras); o dono não
   pergunta no próprio. Só o dono vê as perguntas e quem perguntou (também no anônimo: quem pergunta nunca descobre o dono).
   O dono apaga, ignora ou denuncia; responder é publicar um status novo com a pergunta (createStory, b.resp). */
async function stPerguntas(env, user, id, st, rest, m, req) {
  if (!(await hasAsk(env))) throw new HttpError(503, ASK_OFF);
  let tem = false; try { tem = ((JSON.parse(st.stickers || 'null') || {}).items || []).some((x) => x.k === 'ask'); } catch { /* sem adesivos */ }
  if (!tem) throw new HttpError(404, 'Este status não tem caixinha de perguntas.');
  const dono = storyOwner(user, st.user_id);
  const [pid, acao] = rest ? rest.split('/') : [];
  if (pid) {
    if (!dono) throw new HttpError(403, 'Só quem publicou mexe nas perguntas.');
    const q = await env.DB.prepare('SELECT id, texto FROM story_perguntas WHERE id = ? AND story_id = ?').bind(pid, id).first();
    if (!q) throw new HttpError(404, 'Pergunta não encontrada.');
    if (m === 'DELETE' && !acao) { await env.DB.prepare('DELETE FROM story_perguntas WHERE id = ?').bind(pid).run(); await acertaAviso(env, 'stper', id).catch(() => {}); }
    else if (m === 'POST' && acao === 'ignorar') await env.DB.prepare('UPDATE story_perguntas SET estado = 2 WHERE id = ?').bind(pid).run();
    else if (m === 'POST' && acao === 'denunciar') { await denuncia(env, user, `Pergunta denunciada na caixinha de um status: “${q.texto}” (status ${id})`); await env.DB.prepare('UPDATE story_perguntas SET estado = 2 WHERE id = ?').bind(pid).run(); }
    else throw new HttpError(404, 'Não encontrado.');
    return json({ ok: true });
  }
  if (m === 'GET') {
    if (!dono) throw new HttpError(403, 'Só quem publicou vê as perguntas.');
    /* índice idx_story_perguntas_story (story_id, created_at); sem quem está bloqueado nos dois sentidos */
    const r = await env.DB.prepare('SELECT p.id, p.user_id, p.texto, p.estado, p.created_at AS t, u.name, u.avatar FROM story_perguntas p JOIN users u ON u.id = p.user_id WHERE p.story_id = ? AND p.estado <> 2 AND u.suspended = 0 AND ' + NOBLK('p.user_id') + ' ORDER BY p.created_at DESC LIMIT 100').bind(id, user.id, user.id).all();
    return json({ perguntas: r.results.map((x) => ({ id: x.id, text: x.texto, t: x.t, uid: x.user_id, name: x.name, avatar: x.avatar || null, resp: x.estado === 1 })) });
  }
  if (m !== 'POST') throw new HttpError(404, 'Não encontrado.');
  if (dono || st.user_id === user.id) throw new HttpError(403, 'Você não pergunta no próprio status.');
  if (!(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
  let text = ''; try { const b = await req.json(); text = String((b && b.text) || '').replace(/\s+/g, ' ').trim(); } catch { /* sem corpo */ }
  if (!text) throw bad('Escreva a pergunta.');
  if ([...text].length > ASK_MAX) throw bad(`A pergunta pode ter até ${ASK_MAX} caracteres.`);
  /* índice idx_story_perguntas_user (user_id, story_id) */
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM story_perguntas WHERE user_id = ? AND story_id = ?').bind(user.id, id).first();
  if (n && n.n >= ASK_POR) throw new HttpError(429, `Você já mandou ${ASK_POR} perguntas para este status.`);
  if (!(await pwAllow(env, 'stq:' + user.id, 30, 3600000))) throw new HttpError(429, 'Muitas perguntas em pouco tempo. Tente de novo mais tarde.');
  await env.DB.prepare('INSERT INTO story_perguntas (id, story_id, dono_id, user_id, texto, estado, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)').bind(crypto.randomUUID(), id, st.user_id, user.id, text, Date.now()).run();
  /* um aviso por status para o dono, juntando as perguntas; sem nome (no anônimo, ninguém liga a pergunta ao dono) */
  if (st.user_id !== OFC) await notify(env, { to: st.user_id, type: 'stpergunta', ref: id, snippet: 'status', by: user.id });
  return json({ ok: true }, 201);
}

async function storyAction(env, user0, id, action, m, req) {
  const user = comoUnirad(user0); /* no modo UniRad: ver, reagir, votar, deslizar, comentar, perguntar e denunciar são da conta oficial */
  const st = await env.DB.prepare('SELECT * FROM stories WHERE id = ?').bind(id).first();
  if (!st || st.created_at < Date.now() - STORY_TTL) throw new HttpError(404, 'Este status não está mais disponível.');
  if (!action && m === 'DELETE') {
    if (!storyOwner(user, st.user_id)) throw new HttpError(403, 'Sem permissão.');
    /* o dono apagou: as respostas do deslizante e os avisos pedidos da contagem saem junto */
    await env.DB.batch([avisosDoStatus(env, 'SELECT ?', id), ...(await stComDel(env, id)), ...((await hasSld(env)) ? [env.DB.prepare('DELETE FROM story_deslizes WHERE story_id = ?').bind(id)] : []), ...((await hasCnt(env)) ? [env.DB.prepare('DELETE FROM story_contagem_avisos WHERE story_id = ?').bind(id)] : []), env.DB.prepare('DELETE FROM story_views WHERE story_id = ?').bind(id), env.DB.prepare('DELETE FROM story_votes WHERE story_id = ?').bind(id), env.DB.prepare('DELETE FROM stories WHERE id = ?').bind(id)]);
    await tiraVideo(env, st.video);
    if (st.image && !(await imageInUse(env, st.image))) await dropImage(env, st.image, true);
    for (const dk of camadaKeys(st.stickers)) await dropImage(env, dk, true).catch(() => {});
    return json({ ok: true });
  }
  if (action === 'views' && m === 'GET') {
    if (!storyOwner(user, st.user_id)) throw new HttpError(403, 'Só quem publicou vê isso.');
    const r = await env.DB.prepare('SELECT v.user_id AS id, u.name, u.avatar, v.zap, v.created_at AS t, ' + SELO_COL('u') + ' AS sel FROM story_views v JOIN users u ON u.id = v.user_id JOIN stories s ON s.id = v.story_id WHERE v.story_id = ? AND ' + VIEWER_OK + ' AND ' + NOBLK('v.user_id') + ' ORDER BY v.created_at DESC LIMIT 100').bind(id, user.id, user.id).all();
    return json({ views: r.results.map((x) => ({ id: x.id, name: x.name, avatar: x.avatar || null, zap: !!x.zap, haha: x.zap === 2, rx: rxDoNum(x.zap), t: x.t, ...seloDe(x.sel) })), ...(await numerosVenda(env, st, VIEWER_OK)) });
  }
  if (action === 'toque' && m === 'POST') {
    /* botão de venda: o dono e a conta oficial não contam */
    if (storyOwner(user, st.user_id) || user.rxId === OFC || !(await hasAnuncio(env)) || !st.anuncio_onde) return json({ ok: true });
    if (!(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
    if (await tocouVenda(env, user, st)) await statusTocado(env, st);
    return json({ ok: true });
  }
  if (action === 'comments' || action.startsWith('comments/')) return await stComentarios(env, user, id, st, action.slice(9), m, req);
  if (action === 'perguntas' || action.startsWith('perguntas/')) return await stPerguntas(env, user, id, st, action.slice(10), m, req);
  if (action === 'denunciar' && m === 'POST') {
    /* denúncia do status ou de um comentário dele: motivo fixo, sem texto livre; quem denunciou nunca aparece para o denunciado */
    if (storyOwner(user, st.user_id)) throw new HttpError(403, 'Você não denuncia o próprio status.');
    if (!(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
    let b = {}; try { b = (await req.json()) || {}; } catch { /* sem corpo */ }
    const mot = DEN_MOTIVOS[b.motivo]; if (!mot) throw bad('Escolha o motivo.');
    if (b.comentario) {
      if (!(await hasStCom(env)) || !UUID_RE.test(String(b.comentario))) throw new HttpError(404, 'Comentário não encontrado.');
      const c = await env.DB.prepare('SELECT id, user_id, text FROM story_comments WHERE id = ? AND story_id = ?').bind(String(b.comentario), id).first();
      if (!c) throw new HttpError(404, 'Comentário não encontrado.');
      if (c.user_id === user.id) throw new HttpError(403, 'Você não denuncia o próprio comentário.');
      await denuncia(env, user, `Comentário de status denunciado (${mot}): “${c.text}” (comentário ${c.id}, status ${id})`);
    } else await denuncia(env, user, `Status denunciado (${mot}): status ${id}${st.anon ? ' (anônimo)' : ''}`);
    if (!b.comentario && (await statusDenunciado(env, user, st))) return json({ ok: true });
    if (!b.comentario && b.motivo === 'golpe' && (await denunciaVenda(env, user, st))) {
      /* 3 pessoas: o botão saiu sozinho; o fundador recebe no sino e pode desligar o botão da pessoa em Painel › Cursos */
      const q = await env.DB.prepare('SELECT name FROM users WHERE id = ?').bind(st.user_id).first(), adms = await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1 AND suspended = 0').all();
      for (const a of adms.results) await notify(env, { to: a.id, type: 'notice', snippet: `O botão de venda de um status de ${(q && q.name) || 'um vendedor'} saiu: 3 pessoas denunciaram como golpe ou spam. Se precisar, desligue o botão em Painel › Cursos.` }).catch(() => {});
    }
    return json({ ok: true });
  }
  if (action === 'votes' && m === 'GET') {
    const poll = pollDe(st.stickers); if (!poll) throw new HttpError(404, 'Este status não tem enquete.');
    const v = await votosStory(env, id, poll.ops.length);
    if (storyOwner(user, st.user_id)) {
      /* só o dono: quem votou em quê (também no anônimo: os votantes não são anônimos para quem publicou); sem bloqueados */
      const r = await env.DB.prepare('SELECT sv.user_id AS id, u.name, u.avatar, sv.opt, sv.created_at AS t, ' + SELO_COL('u') + ' AS sel FROM story_votes sv JOIN users u ON u.id = sv.user_id WHERE sv.story_id = ? AND u.suspended = 0 AND ' + NOBLK('sv.user_id') + ' ORDER BY sv.created_at DESC LIMIT 200').bind(id, user.id, user.id).all();
      return json({ pct: v.pct, n: v.n, total: v.tot, voters: r.results.map((x) => ({ id: x.id, name: x.name, avatar: x.avatar || null, opt: x.opt, t: x.t, ...seloDe(x.sel) })) });
    }
    if (!(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
    const my = await env.DB.prepare('SELECT opt FROM story_votes WHERE story_id = ? AND user_id = ?').bind(id, user.id).first();
    /* porcentagens e total (sem nomes, sem contagem por opção): a tela só mostra depois do voto, mas já tem os números
       para mostrar o resultado na hora em que a pessoa toca */
    return json({ my: my ? my.opt : null, pct: v.pct, total: v.tot });
  }
  /* Fase 6: deslizante de emoji. Uma resposta por pessoa (pode trocar). O dono vê a média e quem respondeu (anônimo sem nome);
     quem respondeu vê a média. Sem a tabela: { off } e a tela avisa "ainda não disponível" */
  if (action === 'deslize') {
    const sl = stItemDe(st.stickers, 'sld'); if (!sl) throw new HttpError(404, 'Este status não tem deslizante.');
    if (!(await hasSld(env))) { if (m === 'GET') return json({ off: SLD_OFF }); throw new HttpError(409, SLD_OFF); }
    const media = async () => { const a = await env.DB.prepare('SELECT COUNT(*) AS n, AVG(valor) AS m FROM story_deslizes WHERE story_id = ?').bind(id).first(); return { total: a.n || 0, media: a.n ? Math.round(a.m) : null }; };
    if (m === 'GET') {
      if (storyOwner(user, st.user_id)) {
        const r = await env.DB.prepare('SELECT d.user_id AS id, d.valor, d.anon, d.created_at AS t, u.name, u.avatar, ' + SELO_COL('u') + ' AS sel FROM story_deslizes d JOIN users u ON u.id = d.user_id WHERE d.story_id = ? AND u.suspended = 0 AND ' + NOBLK('d.user_id') + ' ORDER BY d.created_at DESC LIMIT 200').bind(id, user.id, user.id).all();
        return json({ ...(await media()), lista: r.results.map((x) => (x.anon ? { anon: true, v: x.valor } : { id: x.id, name: x.name, avatar: x.avatar || null, v: x.valor, ...seloDe(x.sel) })) });
      }
      if (!(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
      const my = await env.DB.prepare('SELECT valor FROM story_deslizes WHERE story_id = ? AND user_id = ?').bind(id, user.id).first();
      return json(my ? { my: my.valor, ...(await media()) } : { my: null });
    }
    if (m === 'POST') {
      if (storyOwner(user, st.user_id)) throw new HttpError(403, 'Quem publicou vê a média, mas não responde.');
      if (!(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
      let v = -1; try { const b = await req.json(); v = Number(b && b.v); } catch { /* sem corpo */ }
      if (!Number.isFinite(v) || v < 0 || v > 100) throw bad('Valor inválido.');
      const k = 'svote:' + user.id, agora = Date.now();
      if ((svTrocas.get(k) || []).filter((t) => agora - t < 60000).length >= 20) throw new HttpError(429, 'Muitas respostas em pouco tempo. Tente de novo daqui a pouco.');
      svTrocas.set(k, [...(svTrocas.get(k) || []).filter((t) => agora - t < 60000), agora]); if (svTrocas.size > 5000) svTrocas.clear();
      await env.DB.prepare('INSERT INTO story_deslizes (story_id, user_id, valor, anon, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (story_id, user_id) DO UPDATE SET valor = excluded.valor, anon = excluded.anon, created_at = excluded.created_at').bind(id, user.id, Math.round(v), user.anon_default ? 1 : 0, agora).run();
      return json({ my: Math.round(v), ...(await media()) });
    }
  }
  /* Fase 6: contagem regressiva. "Pedir aviso" guarda a pessoa; quando a hora chega, o agendamento de 10 em 10 min avisa no sino */
  if (action === 'contagem') {
    const ct = stItemDe(st.stickers, 'cnt'); if (!ct) throw new HttpError(404, 'Este status não tem contagem.');
    if (!(await hasCnt(env))) { if (m === 'GET') return json({ off: CNT_OFF }); throw new HttpError(409, CNT_OFF); }
    if (storyOwner(user, st.user_id)) {
      if (m !== 'GET') throw new HttpError(403, 'Quem publicou já sabe a hora.');
      return json({ n: (await env.DB.prepare('SELECT COUNT(*) AS n FROM story_contagem_avisos WHERE story_id = ?').bind(id).first()).n });
    }
    if (!(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
    if (m === 'GET') return json({ on: !!(await env.DB.prepare('SELECT 1 AS x FROM story_contagem_avisos WHERE story_id = ? AND user_id = ?').bind(id, user.id).first()) });
    if (m === 'DELETE') { await env.DB.prepare('DELETE FROM story_contagem_avisos WHERE story_id = ? AND user_id = ?').bind(id, user.id).run(); return json({ on: false }); }
    if (m === 'POST') {
      if (ct.at <= Date.now()) throw new HttpError(410, 'Esta contagem já terminou.');
      await env.DB.prepare('INSERT OR IGNORE INTO story_contagem_avisos (story_id, user_id, quando, evento, dono_id, dono_anon, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, user.id, ct.at, ct.t, st.user_id, st.anon ? 1 : 0, Date.now()).run();
      return json({ on: true });
    }
  }
  if (action === 'vote' && m === 'POST') {
    if (storyOwner(user, st.user_id)) throw new HttpError(403, 'Quem publicou vê os resultados, mas não vota.');
    const poll = pollDe(st.stickers); if (!poll) throw new HttpError(404, 'Este status não tem enquete.');
    if (!(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
    let opt = -1, tira = false; try { const b = await req.json(); opt = Number(b && b.opt); tira = !!b && b.on === false; } catch { /* sem corpo */ }
    if (!Number.isInteger(opt) || opt < 0 || opt >= poll.ops.length) throw bad('Opção inválida.');
    /* no máximo 20 votos (ou trocas) por minuto por pessoa, somando todos os status */
    const k = 'svote:' + user.id, agora = Date.now();
    /* contado na memória do servidor (sem leitura no banco: contar no banco leria a tabela inteira a cada voto) */
    if ((svTrocas.get(k) || []).filter((t) => agora - t < 60000).length >= 20) throw new HttpError(429, 'Muitos votos em pouco tempo. Tente de novo daqui a pouco.');
    svTrocas.set(k, [...(svTrocas.get(k) || []).filter((t) => agora - t < 60000), agora]); if (svTrocas.size > 5000) svTrocas.clear();
    if (tira) await env.DB.prepare('DELETE FROM story_votes WHERE story_id = ? AND user_id = ? AND opt = ?').bind(id, user.id, opt).run();
    else await env.DB.prepare('INSERT INTO story_votes (story_id, user_id, opt, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (story_id, user_id) DO UPDATE SET opt = excluded.opt, created_at = excluded.created_at').bind(id, user.id, opt, agora).run();
    const v = await votosStory(env, id, poll.ops.length);
    return json({ my: tira ? null : opt, pct: v.pct, total: v.tot });
  }
  if (storyOwner(user, st.user_id)) {
    /* o dono vendo o próprio status: marca como visto só para o anel ficar cinza (não entra em "quem viu" nem nas contagens) */
    /* atuando como UniRad (status oficial ou o meu pessoal): gravado na conta UniRad, que é a que a lista consulta nesse modo */
    if (action === 'view' && m === 'POST') await env.DB.prepare('INSERT OR IGNORE INTO story_views (story_id, user_id, created_at, zap) VALUES (?, ?, ?, ?)').bind(id, user.rxId === OFC ? OFC : user.id, Date.now(), st.user_id === OFC ? -1 : user.rxId === OFC ? -2 : 0).run();
    return json({ ok: true });
  }
  if (!st.anon && (await blockedPair(env, user.id, st.user_id))) throw new HttpError(404, 'Este status não está mais disponível.');
  if ((action === 'view' || action === 'zap') && m === 'POST' && !(await podeVerStory(env, user.id, st))) throw new HttpError(404, 'Este status não está mais disponível.');
  /* atuando como UniRad, vendo o status de outra pessoa: guarda "visto" na conta UniRad com zap = -2 (só para o anel ficar
     cinza depois de sair e voltar). zap < 0 nunca entra em "quem viu", nas contagens nem em avisos (VIEWER_OK). */
  if (action === 'view' && m === 'POST' && user.rxId === OFC) {
    await env.DB.prepare('INSERT OR IGNORE INTO story_views (story_id, user_id, created_at, zap) VALUES (?, ?, ?, -2)').bind(id, OFC, Date.now()).run();
    return json({ ok: true });
  }
  if (action === 'view' && m === 'POST') {
    /* fundador na conta pessoal que já tinha visto como UniRad (zap -1): agora conta como visto por ele */
    const vw = await env.DB.prepare('INSERT INTO story_views (story_id, user_id, created_at, zap) VALUES (?, ?, ?, 0) ON CONFLICT (story_id, user_id) DO UPDATE SET zap = 0, created_at = excluded.created_at WHERE story_views.zap < 0').bind(id, user.id, Date.now()).run();
    if (st.anuncio_onde && vw.meta && vw.meta.changes && !(await readJson(req).catch(() => ({}))).rapido) await statusVisto(env, user, st); /* passou voando: entra em "quem viu", mas não conta como anúncio visto */
    return json({ ok: true });
  }
  if (action === 'zap' && m === 'POST') {
    /* zap: 0 = nada, 1 = raio, 2 = 😂, outro = código do emoji (worker/reacoes.js). Uma reação por pessoa: tocar na mesma tira, tocar na outra troca */
    let want = 1, on = null; /* on: como no raio do post */
    try { const b = req ? await req.json() : null; if (b) { want = rxNum(rxDe(b.reaction) || 'raio'); on = rxLiga(b); } } catch { /* sem corpo = raio */ }
    if (!want) throw bad('Este emoji não serve para reagir ao status.');
    const cur = await env.DB.prepare('SELECT zap FROM story_views WHERE story_id = ? AND user_id = ?').bind(id, user.id).first();
    const was = cur ? Math.max(0, cur.zap | 0) : 0, now = on === false ? 0 : on ? want : was === want ? 0 : want;
    if (cur && now === was) return json({ zapped: now > 0, rx: rxDoNum(now) });
    if (cur) await env.DB.prepare('UPDATE story_views SET zap = ? WHERE story_id = ? AND user_id = ?').bind(now, id, user.id).run();
    else await env.DB.prepare('INSERT INTO story_views (story_id, user_id, created_at, zap) VALUES (?, ?, ?, ?)').bind(id, user.id, Date.now(), now).run();
    if (was) await acertaAviso(env, 'status', id).catch(() => {});
    /* raio e as outras avisam só quando não havia reação; 😂 avisa ao chegar ou ao trocar para ele */
    if (st.user_id !== OFC && ((now && !was) || now === 2)) await notify(env, { to: st.user_id, type: now === 2 ? 'hahastory' : 'zapstory', ref: id, snippet: 'status', by: user.id });
    return json({ zapped: now > 0, rx: rxDoNum(now) });
  }
  throw new HttpError(404, 'Não encontrado.');
}

/* backup do banco: em partes (worker/backup.js) */

async function removePost(env, id) {
  const p = await env.DB.prepare('SELECT image, fotos FROM posts WHERE id = ?').bind(id).first();
  if (!p) return;
  await hasMelhor(env); await hasColab(env);
  await keepReportedComments(env, 'SELECT id FROM comments WHERE post_id = ?', [id], 'Removido junto com a publicação pelo administrador', true);
  await keepReportedPosts(env, 'SELECT ?', [id], 'Removida pelo administrador', true);
  await dropImage(env, p.image); await dropFotos(env, p.fotos);
  await env.DB.batch([
    ...postPurge(env, 'SELECT ?', id),
    env.DB.prepare('DELETE FROM reports WHERE post_id = ?').bind(id),
    env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id)
  ]);
}

const bkRun = [];
async function rateLimitSimple(env, name, max, win) {
  const now = Date.now(); while (bkRun.length && now - bkRun[0] > win) bkRun.shift();
  if (bkRun.length >= max) throw new HttpError(429, 'Muitos backups seguidos. Tente mais tarde.');
  bkRun.push(now);
}

const LEIS = ['pl5631', 'pl2456']; /* projetos de lei da aba Direitos › Em andamento; os textos ficam no app */
async function adminApi(req, env, user, p, m, url) {
  if (!user.is_admin) throw new HttpError(403, 'Só a equipe do UniRad acessa o painel.');
  /* "Conferi hoje" dos projetos de lei (0081): só a conta de fundador grava. 1 gravação por toque, pela chave da tabela */
  if (p === '/api/admin/leis' && m === 'POST') {
    const { id } = await readJson(req); if (!LEIS.includes(id)) throw bad('Projeto não encontrado.');
    const t = Date.now(); await env.DB.prepare('INSERT INTO projetos_lei (id, conferido_em) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET conferido_em = excluded.conferido_em').bind(id, t).run();
    return json({ ok: true, id, t });
  }
  /* avisos no celular: totais por dia e por tipo (só números). Até 7 leituras */
  if (p === '/api/admin/avisos' && m === 'GET') return json({ dias: await avisosSemana(env), celulares: (await env.DB.prepare('SELECT COUNT(*) AS n FROM push_subs').first()).n });
  if (p === '/api/admin/curiosidades' || p.startsWith('/api/admin/curiosidades/')) { const cu = await curioAdmin(req, env, user, p, m, { json, bad, readJson, HttpError, ownUpload, dropImage, imageInUse }); if (cu) return cu; }
  if (p === '/api/admin/quiz' || p.startsWith('/api/admin/quiz/')) { const qr = await quizAdmin(req, env, user, p, m, { json, bad, readJson, HttpError, ownUpload, limite: limit }); if (qr) return qr; }
  if (p === '/api/admin/censo' || p.startsWith('/api/admin/censo/')) {
    const ceD = { json, bad, readJson, HttpError, PAY_POLL, ROLE_EST, avisar: (id, text) => notifyOfficial(env, id, text, user.id),
      gravar: (id, text) => gravarPost(env, user, { cat: 'geral', scope: 'brasil', text, poll: null, image: null, official: true, anon: 0, community: null, place: null, salary: null, semAviso: true }, id), titulo: (uid) => tituloEv(env, notify, uid, ['voz']) };
    const ce = (await oficiosAdmin(req, env, user, p, m, ceD)) || (await propostasAdmin(req, env, user, p, m, ceD)) || (await censoAdmin(req, env, user, p, m, ceD));
    if (ce) return ce;
  }
  /* "Pedir correção": pedido com motivo, lista "Aguardando correção" e as ações do fundador */
  const corrD = { marcada, notify, sendMail, esc: escHtml, HttpError, bad, setSuspended, ROLE_EST };
  if (p === '/api/admin/correcoes' && m === 'GET') return json(await corrLista(env));
  if (p === '/api/admin/correcao' && m === 'POST') return json(await corrPedir(withOrigin(env, url), user, await readJson(req), corrD));
  const cam = p.match(/^\/api\/admin\/correcao\/([0-9a-f-]{36})$/);
  if (cam && m === 'POST') return json(await corrAcao(withOrigin(env, url), user, cam[1], String((await readJson(req)).acao || ''), corrD));
  const now = Date.now(), n1 = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()).n;
  if (p === '/api/admin/pergunta-do-dia' && m === 'GET') return json(await proximaPergunta(env));
  /* posts oficiais programados (agenda) */
  if (p === '/api/admin/agenda' && m === 'GET') return json({ itens: await listarAgenda(env) });
  if ((p === '/api/admin/agenda' || p === '/api/admin/agenda/conferir') && m === 'POST') {
    const lb = await readJson(req), r = conferirLista(lb.csv, now);
    if (p.endsWith('/conferir')) return json(r);
    if (r.erros.length) return json({ error: 'A lista tem erros. Corrija e cole de novo.', erros: r.erros }, 400);
    if (!r.itens.length) throw bad('A lista está vazia.');
    return json({ itens: await guardarLista(env, r.itens, user.id, cidOf(lb)) }, 201);
  }
  const ag = p.match(/^\/api\/admin\/agenda\/([0-9a-f-]{36})(\/imagem|\/publicar)?$/);
  if (ag) {
    const it = await lerItem(env, ag[1]);
    if (!it) throw new HttpError(404, 'Item não encontrado.');
    if (!ag[2] && m === 'DELETE') {
      if (it.status !== 'done' && it.image && !(await imageInUse(env, it.image))) await dropImage(env, it.image);
      await apagarItem(env, it.id); return json({ ok: true });
    }
    if (ag[2] === '/imagem' && m === 'PUT') {
      if (it.status === 'done') throw bad('Este post já foi publicado.');
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > MAX_IMG) throw new HttpError(413, 'Imagem muito grande.');
      const kind = sniff(new Uint8Array(buf.slice(0, 16)));
      if (!kind) throw bad('Envie uma imagem PNG, JPG ou WEBP.');
      const key = `${crypto.randomUUID()}_1080x1080.${kind[1]}`;
      await env.PHOTOS.put(key, buf, { httpMetadata: { contentType: kind[0] } });
      await env.DB.prepare('INSERT INTO uploads (key, user_id, created_at) VALUES (?, ?, ?)').bind(key, user.id, now).run();
      if (it.image && !(await imageInUse(env, it.image))) await dropImage(env, it.image);
      await salvarItem(env, { ...it, image: key }); return json({ key });
    }
    if (ag[2] === '/publicar' && m === 'POST') {
      if (it.status === 'done') throw bad('Este post já foi publicado.');
      const r = await publicarAgenda(env, { id: it.id, aoPublicar: (pid, text, by) => notifyOfficial(env, pid, text, by) });
      return json({ ...r, item: await lerItem(env, it.id) });
    }
  }
  if (p === '/api/admin/pergunta-do-dia' && m === 'POST') { const r = await postarPerguntaDoDia(env, { force: true, id: cidOf(await readJson(req).catch(() => ({}))) }); return json({ ...r, next: await proximaPergunta(env) }); }
  /* Painel › Visão: "Online agora", "Ativos hoje" (dia de Manaus) e "Últimas 24 horas". Só números, sem nomes.
     Conta todas as pessoas (não suspensas). Uma leitura do cadastro, guardada 1 minuto no servidor. */
  /* quantas pessoas vão receber o aviso, antes de enviar. Novidade: todas (usa a conta do Painel, guardada 1 minuto). Aviso: quem segue o
     UniRad (índice idx_follows_followee). */
  if (p === '/api/admin/alcance' && m === 'GET') return json({ n: url.searchParams.get('k') === 'novidade' ? (await contaOnline(env, now)).todos : await n1(`SELECT COUNT(*) AS n ${OFC_SEGUE}`, user.id) });
  if (p === '/api/admin/online' && m === 'GET') return json(await contaOnline(env, now));
  const pq = p.match(/^\/api\/admin\/painel\/(acao|cadastros|alertas|atividade)$/);
  if (pq && m === 'GET') return json(await painelQuadro(env, pq[1], now));
  if (p === '/api/admin/overview' && m === 'GET') {
    const days = [7, 30, 90].includes(Number(url.searchParams.get('days'))) ? Number(url.searchParams.get('days')) : 7;
    const rows = (await env.DB.prepare('SELECT CAST((? - created_at) / ? AS INTEGER) AS d, COUNT(*) AS n FROM users WHERE created_at > ? GROUP BY d').bind(now, DAY, now - days * DAY).all()).results;
    const series = Array.from({ length: days }, () => 0);
    for (const r of rows) if (r.d >= 0 && r.d < days) series[days - 1 - r.d] = r.n;
    const before = await n1('SELECT COUNT(*) AS n FROM users WHERE created_at <= ?', now - days * DAY);
    const reg = await env.DB.prepare('SELECT region, COUNT(*) AS n FROM users GROUP BY region ORDER BY n DESC LIMIT 8').all();
    return json({
      days, before, users: await n1('SELECT COUNT(*) AS n FROM users'), newToday: series[days - 1],
      active7: await n1('SELECT COUNT(*) AS n FROM users WHERE last_seen > ?', now - 7 * DAY),
      postsToday: await n1('SELECT COUNT(*) AS n FROM posts WHERE created_at > ?', now - DAY),
      delays: await n1('SELECT COUNT(*) AS n FROM delays'), delaysToday: await n1('SELECT COUNT(*) AS n FROM delays WHERE created_at > ?', now - DAY),
      stories: await n1('SELECT COUNT(*) AS n FROM stories WHERE created_at > ?', now - DAY),
      pending: await n1("SELECT COUNT(*) AS n FROM users WHERE verified = 0 AND " + ATIVA + " AND is_admin = 0 AND role <> 'Estudante de Radiologia'"),
      estNew: !(await hasEst(env)) ? undefined : await n1("SELECT COUNT(*) AS n FROM users WHERE role = 'Estudante de Radiologia' AND est_ok_at IS NULL AND " + ATIVA),
      pw: await n1('SELECT COUNT(*) AS n FROM users WHERE pw_requested_at IS NOT NULL'),
      reports: await n1('SELECT COUNT(*) AS n FROM posts p WHERE p.mod_ok = 0 AND EXISTS (SELECT 1 FROM reports r WHERE r.post_id = p.id)') + await n1('SELECT COUNT(DISTINCT message_id) AS n FROM msg_reports WHERE handled = 0').catch(() => 0),
      loginFails: await n1("SELECT COUNT(*) AS n FROM pw_log WHERE k LIKE 'lfi:%' AND t > ?", now - DAY),
      adminFails: await n1("SELECT COUNT(*) AS n FROM pw_log p JOIN users u ON p.k = 'lfe:' || u.email WHERE u.is_admin = 1 AND p.t > ?", now - DAY),
      series, regions: [...reg.results.reduce((m, r) => m.set(regHoje(r.region), (m.get(regHoje(r.region)) || 0) + r.n), new Map())].map(([region, n]) => ({ region, n })).sort((a, b) => b.n - a.n)
    });
  }
  if (p === '/api/admin/msg-reports' && m === 'GET') {
    const r = await env.DB.prepare(
      `SELECT mr.id, mr.message_id, mr.text_snapshot, mr.created_at, mr.reported_id, (SELECT name FROM users u WHERE u.id = mr.reported_id) AS rname, (SELECT name FROM users u WHERE u.id = mr.reporter_id) AS pname,
        (SELECT suspended FROM users u WHERE u.id = mr.reported_id) AS suspended, EXISTS (SELECT 1 FROM users u WHERE u.id = mr.reported_id) AS alive,
        (SELECT COUNT(*) FROM msg_reports z WHERE z.reporter_id = mr.reporter_id) AS rtot,
        (SELECT COUNT(*) FROM msg_reports z WHERE z.reported_id = mr.reported_id AND ${SO_COM_NOME('z')}) AS dtot,
        (SELECT COUNT(DISTINCT z.reporter_id) FROM msg_reports z WHERE z.reported_id = mr.reported_id AND ${SO_COM_NOME('z')}) AS dppl
       FROM msg_reports mr WHERE mr.handled = 0 ORDER BY mr.text_snapshot LIKE '[Motivo: Dados de paciente]%' DESC, mr.created_at DESC LIMIT 50`
    ).all().catch(() => ({ results: [] }));
    return json({ items: r.results.map((x) => snapAnon(x.message_id, x.text_snapshot) ? { id: x.id, anon: true, ...(x.message_id.startsWith('comentario:') ? { com: true } : {}), text: snapTexto(x.text_snapshot), ...quando(true, x.created_at), reported: OCULTO, reporter: x.pname || 'Conta removida', rtot: x.rtot } : ({ id: x.id, text: x.text_snapshot, t: x.created_at, reportedId: x.reported_id, reported: x.rname || 'Conta removida', reporter: x.pname || 'Conta removida', suspended: !!x.suspended, gone: !x.alive, rtot: x.rtot, dtot: x.dtot, dppl: x.dppl })) });
  }
  const mrm = p.match(/^\/api\/admin\/msg-reports\/([0-9a-f-]{36})\/(dismiss|suspend)$/);
  if (mrm && m === 'POST') {
    const mr = await env.DB.prepare('SELECT reported_id, message_id, text_snapshot FROM msg_reports WHERE id = ?').bind(mrm[1]).first();
    if (!mr) throw new HttpError(404, 'Denúncia não encontrada.');
    /* conta denunciada já apagada: não há quem suspender; a denúncia só é encerrada (antes dava erro e ficava presa) */
    const an = snapAnon(mr.message_id, mr.text_snapshot), gone = !an && !(await env.DB.prepare('SELECT 1 AS x FROM users WHERE id = ?').bind(mr.reported_id).first());
    const naoDeu = an && mrm[2] === 'suspend' && !(await suspendeOculto(env, user, mr.reported_id));
    if (!an && mrm[2] === 'suspend' && !gone) await setSuspended(env, user, mr.reported_id, true);
    await env.DB.prepare('UPDATE msg_reports SET handled = 1 WHERE reported_id = ? AND handled = 0 AND text_snapshot = (SELECT text_snapshot FROM msg_reports WHERE id = ?)').bind(mr.reported_id, mrm[1]).run();
    await env.DB.prepare('UPDATE msg_reports SET handled = 1 WHERE id = ?').bind(mrm[1]).run();
    return json(an ? { ok: true, ...(naoDeu ? { naoDeu } : {}) } : { ok: true, gone });
  }
  if (p.startsWith('/api/admin/mural')) { if (!(await hasMural(env))) throw new HttpError(503, 'Falta aplicar a migração do mural.'); const mr = await muralAdmin(req, env, user, p, m, url); if (mr) return mr; }
  if (p === '/api/admin/falhas' && m === 'GET') return await listaFalhas(env, url, { json });
  if (p === '/api/admin/feedback' && m === 'GET') {
    const r = await env.DB.prepare('SELECT f.id, f.kind, f.text, f.created_at, (SELECT name FROM users u WHERE u.id = f.user_id) AS who FROM feedback f WHERE f.done = 0 ORDER BY (f.kind = \'denuncia\' AND (f.text LIKE \'Status denunciado (Expõe paciente%\' OR f.text LIKE \'Comentário de status denunciado (Expõe paciente%\')) DESC, f.created_at DESC LIMIT 50').all();
    return json({ items: r.results.map((f) => ({ id: f.id, kind: f.kind, text: f.text, t: f.created_at, who: f.who || 'Conta removida' })) });
  }
  const afb = p.match(/^\/api\/admin\/feedback\/([0-9a-f-]{36})\/done$/);
  if (afb && m === 'POST') { await env.DB.prepare('UPDATE feedback SET done = 1 WHERE id = ?').bind(afb[1]).run(); return json({ ok: true }); }
  if (p === '/api/admin/conselho' && m === 'GET') {
    /* Painel: tudo, mesmo abaixo de 2 pessoas; sem quem relatou */
    if (!(await hasCrel(env))) return json({ off: true });
    const g = await env.DB.prepare('SELECT council, topic, COUNT(*) AS n, COUNT(DISTINCT user_id) AS p FROM council_reports GROUP BY council, topic ORDER BY council, p DESC').all();
    const ult = await env.DB.prepare('SELECT council, topic, created_at FROM council_reports ORDER BY created_at DESC LIMIT 50').all();
    return json({ grupos: g.results, ultimos: ult.results });
  }
  if (p === '/api/admin/content' && m === 'GET') {
    const cs = await env.DB.prepare("SELECT c.id, c.name, c.description, c.created_at, (SELECT name FROM users u WHERE u.id = c.owner_id) AS owner, (SELECT COUNT(*) FROM community_members m WHERE m.community_id = c.id AND m.role != 'banned') AS members, (SELECT COUNT(*) FROM posts p WHERE p.community_id = c.id) AS posts FROM communities c ORDER BY c.created_at DESC LIMIT 50").all();
    const es = await env.DB.prepare('SELECT e.id, e.title, e.kind, e.date, e.place, e.scope, (SELECT name FROM users u WHERE u.id = e.user_id) AS author FROM events e WHERE e.date >= ? ORDER BY e.created_at DESC LIMIT 50').bind(todayManaus()).all();
    const of = await env.DB.prepare(`SELECT p.id, p.cat, p.text, p.created_at, (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS likes, (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comments, (SELECT COUNT(*) FROM reposts r WHERE r.post_id = p.id) AS reposts FROM posts p WHERE p.official = 1 ORDER BY p.created_at DESC LIMIT 50`).all();
    return json({ official: of.results.map((x) => ({ id: x.id, cat: x.cat, text: String(x.text || '').slice(0, 160), t: x.created_at, likes: x.likes, comments: x.comments, reposts: x.reposts })), communities: cs.results.map((c) => ({ id: c.id, name: c.name, description: c.description, t: c.created_at, owner: c.owner || 'Conta removida', members: c.members, posts: c.posts })), events: es.results.map((e) => ({ id: e.id, title: e.title, kind: e.kind, date: e.date, place: e.place, scope: e.scope, author: e.author || 'Conta removida' })) });
  }
  const acm = p.match(/^\/api\/admin\/communities\/([0-9a-f-]{36})$/);
  if (acm && m === 'DELETE') { await removeCommunity(env, acm[1]); return json({ ok: true }); }
  if (p === '/api/admin/backup' && m === 'GET') {
    const r = await env.DB.prepare("SELECT v FROM config WHERE k = 'last_backup'").first();
    const l = await env.PHOTOS.list({ prefix: 'backups/' });
    return json({ last: r ? JSON.parse(r.v) : null, count: l.objects.length, keep: BACKUP_KEEP, fotos: await copiaEstado(env).catch(() => null) });
  }
  if (p === '/api/admin/backup' && m === 'POST') { await rateLimitSimple(env, 'backup', 10, 3600000); const last = await runBackup(env); const fotos = await copiaRotina(env).catch(() => null); return json({ last, fotos }); }
  if (p === '/api/admin/reports' && m === 'GET') {
    const r = await env.DB.prepare(
      `SELECT p.id, p.text, p.anon, p.author_name, p.user_id, p.region, p.created_at, p.image,
        (SELECT COUNT(*) FROM reports r WHERE r.post_id = p.id) AS n, (SELECT suspended FROM users u WHERE u.id = p.user_id) AS suspended, (SELECT name FROM users u WHERE u.id = p.user_id) AS real_name,
        EXISTS (SELECT 1 FROM msg_reports mm WHERE mm.message_id = 'motivo-post:' || p.id AND mm.text_snapshot = '[Motivo: Dados de paciente]') AS pac
       FROM posts p WHERE p.mod_ok = 0 AND EXISTS (SELECT 1 FROM reports r WHERE r.post_id = p.id) ORDER BY pac DESC, n DESC, p.created_at DESC LIMIT 50`
    ).all();
    return json({ items: r.results.map((x) => x.anon ? { id: x.id, text: x.text, anon: true, author: OCULTO, ...quando(true, x.created_at), n: x.n, hidden: x.n >= HIDE_AFTER_REPORTS, image: x.image || null, ...(x.pac ? { pac: true } : {}) } : ({ id: x.id, text: x.text, anon: false, author: x.real_name || x.author_name || 'Profissional', authorId: x.user_id, region: x.region, t: x.created_at, n: x.n, hidden: x.n >= HIDE_AFTER_REPORTS, suspended: !!x.suspended, image: x.image || null, ...(x.pac ? { pac: true } : {}) })) });
  }
  const pm = p.match(/^\/api\/admin\/posts\/([0-9a-f-]{36})\/(keep|delete)$/);
  if (pm && m === 'POST') {
    const post = await env.DB.prepare('SELECT user_id, anon FROM posts WHERE id = ?').bind(pm[1]).first();
    if (!post) throw new HttpError(404, 'Publicação não encontrada.');
    if (pm[2] === 'keep') { await env.DB.prepare('UPDATE posts SET mod_ok = 1 WHERE id = ?').bind(pm[1]).run(); return json({ ok: true }); }
    const b = await readJson(req);
    await removePost(env, pm[1]);
    if (b.suspend && post.anon) return json({ ok: true, ...((await suspendeOculto(env, user, post.user_id)) ? {} : { naoDeu: true }) });
    if (b.suspend) await setSuspended(env, user, post.user_id, true);
    return json({ ok: true });
  }
  if (p === '/api/admin/users' && m === 'GET') {
    const q = str(url.searchParams.get('q'), 60).toLowerCase(), f = url.searchParams.get('f') || 'pending';
    const where = [], args = [];
    const ec = await hasEst(env);
    if (f === 'pending') where.push(`verified = 0 AND ${ATIVA} AND is_admin = 0 AND role <> 'Estudante de Radiologia'`); else if (f === 'est') where.push(ec ? `role = 'Estudante de Radiologia' AND est_ok_at IS NULL AND ${ATIVA}` : '0'); else if (f === 'suspended') where.push(`suspended = 1 AND NOT ${ehOculto('users.id')}`); else if (f === 'senha') where.push('pw_requested_at IS NOT NULL');
    else if (f === 'suspeitos') {
      /* calculado na hora: lê as matrículas pelo índice idx_users_est_mat e confere com as travas novas. Não grava nada. */
      const ids = [];
      if (ec) { const all = await env.DB.prepare('SELECT id, est_mat FROM users WHERE est_mat IS NOT NULL AND role = ?').bind(ROLE_EST).all(); const vz = {}; for (const u of all.results) { const k = matNorm(u.est_mat); vz[k] = (vz[k] || 0) + 1; } for (const u of all.results) if (matErro(u.est_mat) || vz[matNorm(u.est_mat)] > 1) ids.push(u.id); } /* fora da regra ou repetida */
      where.push(ids.length ? `id IN (${ids.slice(0, 90).map(() => '?').join(',')})` : '0'); args.push(...ids.slice(0, 90));
    }
    const ac = q && (await hasBusca(env)) ? achaPessoa(q, 'users.id', { soNome: true }) : null; /* nome sem acento */
    if (q) { where.push(`(${ac ? ac.sql + ' OR ' : ''}LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(crtr) LIKE ?${ec ? ' OR LOWER(est_mat) LIKE ?' : ''})`); const l = `%${q.replace(/[%_]/g, '')}%`; args.push(...(ac ? ac.args : []), l, l, l); if (ec) args.push(l); }
    /* de 50 em 50: "before" é o cadastro (data~id) do último da página anterior */
    const cnt = await env.DB.prepare(`SELECT COUNT(*) AS n FROM users ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`).bind(...args).first();
    const bf = String(url.searchParams.get('before') || '').match(/^(\d{1,15})~([0-9a-f-]{36})$/);
    if (bf) { where.push('(created_at < ? OR (created_at = ? AND id < ?))'); args.push(Number(bf[1]), Number(bf[1]), bf[2]); }
    const r = await env.DB.prepare(`SELECT id, name, avatar, crtr, role, region, created_at, verified, CASE WHEN ${ATIVA} THEN 0 ELSE 1 END AS suspended, is_admin, last_seen, pw_requested_at${ec ? ', est_mat, est_school, est_course, est_ok_at, email, CASE WHEN est_mat IS NULL THEN 0 ELSE (SELECT COUNT(*) FROM users z WHERE z.est_mat = users.est_mat AND z.id <> users.id) END AS dup' : ''}${seloReady() ? ', cortesia, selo_ate' : ''} FROM users ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC, id DESC LIMIT 51`).bind(...args).all();
    /* suspensos por texto anônimo: só a referência, na primeira página e sem busca (buscar pelo nome não pode trazer) */
    const ocultos = f === 'suspended' && !q && !bf ? await ocultosSuspensos(env) : [];
    const more = r.results.length > 50; r.results = r.results.slice(0, 50);
    return json({ total: cnt.n, more, ...(ocultos.length ? { ocultos } : {}), ...(seloReady() ? { selos: true } : {}), users: r.results.map((u) => ({ id: u.id, name: u.name, ...(u.avatar ? { avatar: u.avatar } : {}), crtr: u.crtr, region: u.region, t: u.created_at, verified: !!u.verified, suspended: !!u.suspended, admin: !!u.is_admin, ...(ehFundador(u) ? { fundador: true } : {}), seen: u.last_seen || null, pw: u.pw_requested_at || null, ...(u.cortesia ? { cortesia: u.cortesia } : {}), ...(verdeDe(u) ? { verde: verdeDe(u) } : {}), ...(u.role !== ROLE_EST && u.est_mat ? { exEst: { mat: u.est_mat, school: u.est_school, course: u.est_course, dup: u.dup, edu: /\.edu\.br$/i.test(String(u.email)) } } : {}), ...(u.role === ROLE_EST ? { est: { mat: u.est_mat, email: u.email, school: u.est_school, course: u.est_course, ok: u.est_ok_at || null, dup: u.dup, edu: /\.edu\.br$/i.test(String(u.email)), ...(matErro(u.est_mat) ? { sus: true } : {}) } } : {}) })) });
  }
  const rl = p.match(/^\/api\/admin\/users\/([0-9a-f-]{36})\/reset-link$/);
  if (rl && m === 'POST') {
    const t = await env.DB.prepare('SELECT id, suspended, is_admin FROM users WHERE id = ?').bind(rl[1]).first();
    if (!t) throw new HttpError(404, 'Usuário não encontrado.');
    if (t.is_admin) throw new HttpError(403, 'Não dá para gerar link de senha para um administrador. Cada administrador usa "Esqueci minha senha".');
    if (t.suspended && !(await marcada(env, t.id))) throw bad('Conta suspensa. Reative antes de gerar o link.');
    const token = await newResetToken(env, t.id);
    return json({ link: `${appUrl(env, req)}/?reset=${token}`, minutes: PW_MIN });
  }
  const nt = p.match(/^\/api\/admin\/users\/([0-9a-f-]{36})\/notice$/);
  if (nt && m === 'POST') {
    await rateLimitSimple(env, 'notice', 40, 3600000);
    const b = await readJson(req); const text = str(b.text, 300);
    if (text.length < 3) throw bad('Escreva a mensagem (mínimo 3 letras).');
    const t = await env.DB.prepare('SELECT id, suspended FROM users WHERE id = ?').bind(nt[1]).first();
    if (!t) throw new HttpError(404, 'Usuário não encontrado.');
    if (t.id === user.id) throw bad('Esse é você mesmo.');
    /* pedido de correção (texto que aponta "Corrigir …" no Perfil): ref começa com "fix:" para o Painel contar pelo índice idx_notif_ref */
    /* a mesma tentativa enviada de novo não avisa duas vezes (índice idx_notif_ref) */
    const ref = (/Corrigir (dados de estudante|meu CRTR)/.test(text) ? 'fix:' : '') + (cidOf(b) || crypto.randomUUID());
    if (cidOf(b) && (await env.DB.prepare('SELECT 1 AS x FROM notifications WHERE ref = ? AND user_id = ? LIMIT 1').bind(ref, t.id).first())) return json({ ok: true, dup: true });
    await notify(env, { to: t.id, type: 'notice', ref, snippet: text });
    return json({ ok: true });
  }
  const oc = p.match(/^\/api\/admin\/ocultos\/([0-9a-f-]{36})\/reativar$/);
  if (oc && m === 'POST') { if (!(await reativaOculto(env, oc[1]))) throw new HttpError(404, 'Este autor já foi reativado.'); return json({ ok: true }); }
  const um = p.match(/^\/api\/admin\/users\/([0-9a-f-]{36})\/(verify|suspend|review)$/);
  if (um && m === 'POST') {
    const b = await readJson(req), on = !!b.on;
    if (um[2] === 'review' && !(await hasEst(env))) throw bad('Falta aplicar a migração de estudantes.');
    if (um[2] === 'review') { await env.DB.prepare('UPDATE users SET est_ok_at = ? WHERE id = ? AND role = ?').bind(on ? Date.now() : null, um[1], ROLE_EST).run(); return json({ ok: true }); }
    if (um[2] === 'verify' && on && (await env.DB.prepare('SELECT role FROM users WHERE id = ?').bind(um[1]).first())?.role === ROLE_EST) throw bad('Estudante não recebe o selo azul. Quando tiver CRTR, a pessoa troca o cadastro e você confere.');
    if (um[2] === 'verify') { await env.DB.prepare('UPDATE users SET verified = ? WHERE id = ?').bind(on ? 1 : 0, um[1]).run(); return json({ ok: true }); }
    await setSuspended(env, user, um[1], on); return json({ ok: true });
  }
  throw new HttpError(404, 'Não encontrado.');
}

/* Painel do fundador: quadros que só carregam quando o fundador toca (somente leitura). */
async function painelQuadro(env, q, now) {
  const all = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results;
  const one = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()) || {};
  const ec = await hasEst(env);
  if (q === 'acao') {
    let sus = 0;
    if (ec) for (const u of await all(`SELECT est_mat FROM users WHERE est_mat IS NOT NULL AND role = ? AND ${ATIVA}`, ROLE_EST)) if (matErro(u.est_mat)) sus++;
    const fix = await all("SELECT n.created_at AS t, u.id, u.name FROM notifications n JOIN users u ON u.id = n.user_id WHERE n.ref >= 'fix:' AND n.ref < 'fix;' AND n.created_at > ? ORDER BY n.created_at DESC LIMIT 20", now - 30 * DAY);
    return {
      crtr: (await one(`SELECT COUNT(*) AS n FROM users WHERE verified = 0 AND ${ATIVA} AND is_admin = 0 AND role <> ?`, ROLE_EST)).n,
      est: ec ? (await one(`SELECT COUNT(*) AS n FROM users WHERE role = ? AND est_ok_at IS NULL AND ${ATIVA}`, ROLE_EST)).n : 0,
      sus,
      posts: (await one('SELECT COUNT(*) AS n FROM posts p WHERE p.mod_ok = 0 AND EXISTS (SELECT 1 FROM reports r WHERE r.post_id = p.id)')).n,
      msgs: (await one('SELECT COUNT(DISTINCT message_id) AS n FROM msg_reports WHERE handled = 0').catch(() => ({ n: 0 }))).n || 0,
      pw: (await one('SELECT COUNT(*) AS n FROM users WHERE pw_requested_at IS NOT NULL')).n,
      fix: [...new Map(fix.map((x) => [x.id, { id: x.id, name: x.name, t: x.t }])).values()] /* uma vez por pessoa */
    };
  }
  if (q === 'cadastros') {
    /* uma leitura da tabela de cadastros dos últimos 30 dias; as contas são feitas aqui */
    const rs = await all('SELECT role, region, created_at AS t FROM users WHERE created_at > ?', now - 30 * DAY);
    const tipo = (r) => (r === ROLE_EST ? 'est' : r === 'Tecnólogo em Radiologia' ? 'tecnologo' : 'tecnico');
    const per = { hoje: now - DAY, d7: now - 7 * DAY, d30: now - 30 * DAY }, out = {};
    for (const [k, t0] of Object.entries(per)) {
      const xs = rs.filter((x) => x.t > t0), por = { tecnico: 0, tecnologo: 0, est: 0 }, reg = {};
      for (const x of xs) { por[tipo(x.role)]++; reg[x.region] = (reg[x.region] || 0) + 1; }
      out[k] = { n: xs.length, por, reg: Object.entries(reg).map(([r, n]) => ({ r: +r, n })).sort((a, b) => b.n - a.n) };
    }
    const dias = Array.from({ length: 30 }, () => 0); for (const x of rs) { const d = Math.floor((now - x.t) / DAY); if (d >= 0 && d < 30) dias[29 - d]++; }
    return { ...out, dias };
  }
  if (q === 'alertas') {
    const ult = await all('SELECT id, name, email, created_at AS t FROM users WHERE created_at > ? ORDER BY created_at DESC', now - 7 * DAY);
    /* pico: na última hora, ou no último dia bem acima da média da semana */
    const h1 = ult.filter((x) => x.t > now - 3600000).length, d1 = ult.filter((x) => x.t > now - DAY).length, med = ult.length / 7;
    const pico = h1 >= 10 || (d1 >= 10 && d1 >= med * 3) ? { h1, d1, med: Math.round(med * 10) / 10 } : null;
    /* e-mails parecidos: mesmo começo sem números, pontos e "+etiqueta" */
    const raiz = (e) => { const [l, d] = String(e).toLowerCase().split('@'); return l.replace(/\+.*$/, '').replace(/[.\d_-]/g, '') + '@' + (d || ''); };
    const gr = {}; for (const x of ult) { const k = raiz(x.email); if (k.length > 4) (gr[k] = gr[k] || []).push({ id: x.id, name: x.name }); }
    const emails = Object.values(gr).filter((v) => v.length > 1).slice(0, 10);
    const mats = ec ? await all('SELECT est_mat AS v, COUNT(*) AS n FROM users WHERE est_mat IS NOT NULL GROUP BY est_mat HAVING COUNT(*) > 1 ORDER BY n DESC LIMIT 10') : [];
    const crtrs = await all("SELECT crtr AS v, COUNT(*) AS n FROM users WHERE role <> ? AND crtr NOT LIKE 'E-%' GROUP BY crtr HAVING COUNT(*) > 1 ORDER BY n DESC LIMIT 10", ROLE_EST);
    const links = await all("SELECT u.id, u.name, COUNT(*) AS n FROM users u JOIN posts p ON p.user_id = u.id WHERE u.created_at > ? AND p.anon = 0 AND p.created_at < u.created_at + ? AND (p.text LIKE '%http%' OR p.text LIKE '%www.%' OR p.text LIKE '%.com%') GROUP BY u.id ORDER BY n DESC LIMIT 10", now - 7 * DAY, DAY);
    const susp = await all(`SELECT id, name, created_at AS t FROM users WHERE suspended = 1 AND NOT ${ehOculto('users.id')} ORDER BY created_at DESC LIMIT 10`);
    return { pico, emails, mats, crtrs, links, susp };
  }
  /* atividade: por dia nos últimos 14 dias; ativos; crescimento por semana (8 semanas) */
  const porDia = async (tab) => { const d = Array.from({ length: 14 }, () => 0); for (const x of await all(`SELECT CAST((? - created_at) / ? AS INTEGER) AS d, COUNT(*) AS n FROM ${tab} WHERE created_at > ? GROUP BY d`, now, DAY, now - 14 * DAY)) if (x.d >= 0 && x.d < 14) d[13 - x.d] = x.n; return d; };
  const sem = Array.from({ length: 8 }, () => 0);
  for (const x of await all('SELECT CAST((? - created_at) / ? AS INTEGER) AS w, COUNT(*) AS n FROM users WHERE created_at > ? GROUP BY w', now, 7 * DAY, now - 56 * DAY)) if (x.w >= 0 && x.w < 8) sem[7 - x.w] = x.n;
  return {
    posts: await porDia('posts'), comments: await porDia('comments'), delays: await porDia('delays'),
    hoje: (await one('SELECT COUNT(*) AS n FROM users WHERE last_seen > ?', now - DAY)).n, d7: (await one('SELECT COUNT(*) AS n FROM users WHERE last_seen > ?', now - 7 * DAY)).n,
    sem, total: (await one('SELECT COUNT(*) AS n FROM users')).n
  };
}
async function setSuspended(env, admin, id, on) {
  if (id === admin.id) throw bad('Você não pode suspender a si mesmo.');
  const t = await env.DB.prepare('SELECT is_admin FROM users WHERE id = ?').bind(id).first();
  if (!t) throw new HttpError(404, 'Usuário não encontrado.');
  if (t.is_admin) throw bad('Não dá para suspender outro administrador.');
  await env.DB.batch([env.DB.prepare('UPDATE users SET suspended = ? WHERE id = ?').bind(on ? 1 : 0, id), tiraMarca(env, id)]);
  if (on) await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();
}

async function togglePin(env, user, id) {
  const fx = await hasFixado(env), comoOfc = user.rxId === OFC;
  const po = await env.DB.prepare(`SELECT user_id, anon, community_id, official${fx ? ', fixado_em' : ''} FROM posts WHERE id = ?`).bind(id).first();
  if (!po) throw new HttpError(404, 'Publicação não encontrada.');
  if (comoOfc) {
    /* atuando como UniRad: fixa no perfil do UniRad (só posts oficiais), nunca no perfil pessoal */
    if (!po.official) throw bad('Atuando como UniRad, só dá para fixar publicações do UniRad.');
    if (!fx) throw new HttpError(409, 'Fixar no perfil do UniRad chega em breve.');
    if (po.fixado_em) { await env.DB.prepare('UPDATE posts SET fixado_em = NULL WHERE id = ?').bind(id).run(); return json({ pinned: false }); }
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM posts WHERE user_id IN (SELECT id FROM users WHERE is_admin = 1) AND fixado_em IS NOT NULL AND official = 1').first()).n;
    if (n >= FIX_MAX) throw bad('O UniRad já tem 3 posts fixados. Desafixe um para fixar outro.');
    await env.DB.prepare('UPDATE posts SET fixado_em = ? WHERE id = ?').bind(Date.now(), id).run();
    return json({ pinned: true });
  }
  if (po.user_id !== user.id) throw new HttpError(404, 'Publicação não encontrada.');
  if (po.official) throw bad('Publicações do UniRad não ficam no seu perfil pessoal.');
  if (po.anon || po.community_id) throw bad('Só publicações abertas (não anônimas) podem ser fixadas.');
  const cur = (await env.DB.prepare('SELECT pinned_post_id FROM users WHERE id = ?').bind(user.id).first())?.pinned_post_id;
  if (!fx) {
    const now = cur === id ? null : id;
    await env.DB.prepare('UPDATE users SET pinned_post_id = ? WHERE id = ?').bind(now, user.id).run();
    return json({ pinned: !!now });
  }
  /* até 3: o fixado de hoje continua em users.pinned_post_id; os outros ficam em posts.fixado_em */
  if (cur === id) { await env.DB.prepare('UPDATE users SET pinned_post_id = NULL WHERE id = ?').bind(user.id).run(); return json({ pinned: false }); }
  if (po.fixado_em) { await env.DB.prepare('UPDATE posts SET fixado_em = NULL WHERE id = ?').bind(id).run(); return json({ pinned: false }); }
  if ((await fixadosDe(env, user.id)).length >= FIX_MAX) throw bad('Você já tem 3 posts fixados. Desafixe um para fixar outro.');
  await env.DB.prepare('UPDATE posts SET fixado_em = ? WHERE id = ?').bind(Date.now(), id).run();
  return json({ pinned: true });
}
/* Visualizações: o post ficou 1 segundo na tela de alguém. Conta UMA vez por pessoa em cada post (chave post+pessoa),
   só nos primeiros 30 dias do post, nunca o próprio autor nem post anônimo ou de comunidade. Atuando como UniRad,
   quem viu é a conta UniRad (nunca a pessoal). O contador só sobe quando a marca é nova (changes() da gravação anterior). */
async function gravaVistas(req, env, user) {
  if (!(await hasVistas(env))) return json({ n: 0 });
  const b = await readJson(req);
  const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).filter((x) => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x)))].slice(0, VISTA_LOTE);
  if (!ids.length) return json({ n: 0 });
  const quem = eu(user), now = Date.now(), st = [];
  for (const id of ids) {
    st.push(env.DB.prepare(`INSERT OR IGNORE INTO post_vistas (post_id, user_id, em) SELECT id, ?, ? FROM posts WHERE id = ? AND created_at > ? AND anon = 0 AND community_id IS NULL AND (CASE WHEN official = 1 THEN '${OFC}' ELSE user_id END) != ?`).bind(quem, now, id, now - VISTA_JANELA, quem));
    st.push(env.DB.prepare('UPDATE posts SET vistas = vistas + 1 WHERE id = ? AND changes() > 0').bind(id));
  }
  const r = await env.DB.batch(st);
  let n = 0; for (let k = 1; k < r.length; k += 2) n += r[k].meta.changes || 0;
  return json({ n });
}
/* limpeza da noite: a marca de "quem já viu" só serve nos 30 dias do post; depois o número fica parado */
async function limpaVistas(env) {
  if (!(await hasVistas(env))) return;
  for (let i = 0; i < 20; i++) {
    const r = await env.DB.prepare('DELETE FROM post_vistas WHERE (post_id, user_id) IN (SELECT post_id, user_id FROM post_vistas WHERE em < ? LIMIT 5000)').bind(Date.now() - VISTA_JANELA - DAY).run();
    if ((r.meta.changes || 0) < 5000) break;
  }
}
/* ===== Seu 2026 no UniRad =====
   Números da própria pessoa no ano, calculados na hora (sem tabela nova). Nada anônimo nem oficial entra: só posts e
   comentários com o nome dela, raios nos posts com o nome dela e raios que ela deu (o índice idx_likes_user evita ler
   a tabela de raios inteira). Relato de atraso é sempre anônimo, por isso não entra. O app guarda o resultado 1 dia. */
const RETRO_ANO = 2026;
async function retroAno(env, user) {
  const ini = Date.UTC(RETRO_ANO, 0, 1) + MANAUS, fim = Date.UTC(RETRO_ANO + 1, 0, 1) + MANAUS, id = user.id;
  const q = (s, ...b) => env.DB.prepare(s).bind(...b);
  const r = await env.DB.batch([
    q('SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND created_at >= ? AND created_at < ? AND anon = 0 AND official = 0', id, ini, fim),
    q("SELECT COUNT(*) AS n FROM posts p JOIN likes l ON l.post_id = p.id WHERE p.user_id = ? AND p.created_at >= ? AND p.created_at < ? AND p.anon = 0 AND p.official = 0 AND l.user_id != ? AND l.reaction = 'raio'", id, ini, fim, id),
    q("SELECT COUNT(*) AS n FROM likes l JOIN posts p ON p.id = l.post_id WHERE l.user_id = ? AND l.reaction = 'raio' AND p.user_id != ? AND p.created_at >= ? AND p.created_at < ?", id, id, ini, fim),
    q("SELECT COUNT(*) AS n FROM follows WHERE followee_id = ? AND status = 'ok' AND created_at >= ? AND created_at < ?", id, ini, fim),
    q('SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND anon = 0 AND created_at >= ? AND created_at < ?', id, ini, fim)
  ]);
  const [posts, raiosRecebidos, raiosDados, seguidores, comentarios] = r.map((x) => (x.results[0] && x.results[0].n) | 0);
  const conquistas = badgesOf({ posts, bolts: raiosRecebidos, followers: seguidores, verified: !!user.verified && user.role !== ROLE_EST, created: user.created_at }).length;
  return { ano: RETRO_ANO, nome: user.name, posts, raiosRecebidos, raiosDados, seguidores, comentarios, conquistas, ativo: posts + raiosRecebidos + raiosDados + seguidores + comentarios > 0 };
}
function badgesOf({ posts, bolts, followers, verified, created }) {
  const b = [];
  if (verified) b.push(['verificado', 'Verificado', 'CRTR conferido']);
  if (posts >= 1) b.push(['primeiro', 'Primeira publicação', 'Começou a participar']);
  if (posts >= 10) b.push(['dez', '10 publicações', 'Voz ativa da categoria']);
  if (bolts >= 25) b.push(['raios', '25 raios', 'Publicações que ajudam']);
  if (followers >= 10) b.push(['seguidores', '10 seguidores', 'Colegas acompanham você']);
  if (Date.now() - created > 90 * DAY) b.push(['veterano', 'Veterano', 'Mais de 3 meses no UniRad']);
  return b.map(([id, name, desc]) => ({ id, name, desc }));
}
async function toggleRepost(env, user, id) {
  const po = await env.DB.prepare('SELECT user_id, text, anon, community_id, official, cat FROM posts WHERE id = ?').bind(id).first();
  if (!po) throw semPost();
  /* post antigo com a etiqueta Cursos: dá para desfazer o compartilhamento, mas não para espalhar de novo */
  if (po.cat === 'cursos' && !user.is_admin && !(await env.DB.prepare('SELECT 1 AS x FROM reposts WHERE post_id = ? AND user_id = ?').bind(id, eu(user)).first())) throw bad(CURSO_POST_MSG);
  if (po.community_id) throw new HttpError(403, 'Posts de comunidade não podem ser compartilhados fora dela.');
  const uid = eu(user);
  if (po.user_id === uid && !po.official) throw bad('Suas publicações já aparecem no seu perfil.');
  const del = await env.DB.prepare('DELETE FROM reposts WHERE post_id = ? AND user_id = ?').bind(id, uid).run();
  let reposted = false;
  if (del.meta.changes) await acertaAviso(env, 'repost', id).catch(() => {});
  if (!del.meta.changes) {
    const au = await env.DB.prepare('SELECT is_private FROM users WHERE id = ?').bind(po.user_id).first();
    if (au && au.is_private && !po.official && po.anon) { await seePost(env, user, id); throw new HttpError(403, 'Esta publicação não pode ser compartilhada.'); }
    if (au && au.is_private && !po.official) throw new HttpError(403, 'Esta publicação é de um perfil privado e não pode ser compartilhada.');
    await seePost(env, user, id);
    await rateLimit(env, 'reposts', user.id, 30, DAY);
    await env.DB.prepare('INSERT INTO reposts (post_id, user_id, created_at) VALUES (?, ?, ?)').bind(id, uid, Date.now()).run();
    reposted = true;
    if (!po.official) await notify(env, { to: po.user_id, type: 'repost', ref: id, snippet: po.text, by: uid, ...(uid === OFC ? { actorId: OFC, actorName: 'UniRad' } : {}) });
  }
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM reposts WHERE post_id = ?').bind(id).first()).n;
  return json({ reposted, reposts: n });
}

async function votePoll(req, env, user, id) {
  await limit(env, 'vt', user.id);
  const b = await readJson(req);
  const row = await env.DB.prepare('SELECT poll, text FROM posts WHERE id = ?').bind(id).first();
  if (!row) throw semPost();
  if (!row.poll) throw new HttpError(404, 'Enquete não encontrada.');
  if (user.role === ROLE_EST && PAY_POLL.test(row.text)) throw new HttpError(403, 'Votar em enquete de salário e escala: disponível para quem tem CRTR.');
  const opt = Number(b.opt);
  if (!Number.isInteger(opt) || opt < 0 || opt >= JSON.parse(row.poll).length) throw bad('Opção inválida.');
  const cur = await env.DB.prepare('SELECT opt FROM poll_votes WHERE post_id = ? AND user_id = ?').bind(id, eu(user)).first();
  /* on: true põe (ou troca) e false tira; repetir o mesmo pedido não muda nada. Sem "on" (app antigo): tocar na própria escolha tira */
  const tira = typeof b.on === 'boolean' ? !b.on : !!(cur && cur.opt === opt);
  if (tira) { /* desfazer o próprio voto sempre pode */
    if (cur && cur.opt === opt) await env.DB.prepare('DELETE FROM poll_votes WHERE post_id = ? AND user_id = ? AND opt = ?').bind(id, eu(user), opt).run();
  } else if (!(cur && cur.opt === opt)) {
    await seePost(env, user, id);
    await env.DB.prepare('INSERT INTO poll_votes (post_id, user_id, opt) VALUES (?, ?, ?) ON CONFLICT (post_id, user_id) DO UPDATE SET opt = excluded.opt').bind(id, eu(user), opt).run();
  }
  /* devolve os números de agora, para o app acertar a tela sem ler o post inteiro de novo. Só contagens: nunca quem votou.
     Leituras: os votos deste post, pela chave (post_id, user_id) */
  const rs = (await env.DB.prepare('SELECT opt, COUNT(*) AS n, MAX(user_id = ?) AS eu FROM poll_votes WHERE post_id = ? GROUP BY opt').bind(eu(user), id).all()).results;
  const n = JSON.parse(row.poll).map((_, i) => (rs.find((x) => x.opt === i) || { n: 0 }).n), meu = rs.find((x) => x.eu);
  return json({ ok: true, poll: { n, total: n.reduce((x, y) => x + y, 0), voted: meu ? meu.opt : null } });
}

async function addComment(req, env, user, id) {
  const asOfc = await actingOfc(req, env, user);
  const b = await readJson(req);
  const text = str(b.text, COMENTARIO_MAX);
  if (!text) throw bad('Escreva um comentário.');
  const fig = FIG_MARCA.test(text) ? text.slice(5, -1) : ''; /* comentário com figurinha: [fig:chave] */
  if (fig) { const fe = figErro(user, fig, temPlano); if (fe) throw new HttpError(fe === 'Figurinha inválida.' ? 400 : 403, fe); }
  let cid = cidOf(b);
  if (cid) {
    const ex = await env.DB.prepare('SELECT user_id, created_at FROM comments WHERE id = ?').bind(cid).first();
    if (ex && ex.user_id === (asOfc ? OFC : user.id)) return json({ ok: true, id: cid, t: ex.created_at, dup: true }, 200);
    if (ex) cid = null;
  }
  const ve = await seePost(env, user, id), an = ve.ad || (await anuncioDoPost(env, id));
  if (an && an.sem_com) throw new HttpError(403, 'Os comentários deste anúncio estão desligados.');
  await rateLimit(env, 'comments', user.id, 60, DAY);
  if (an && podeTirar(user, an) !== 1 && (await env.DB.prepare('SELECT COUNT(*) AS n FROM comments WHERE post_id = ? AND created_at >= ? AND user_id = ?').bind(id, inicioDoDia(), asOfc ? OFC : user.id).first()).n >= COM_DIA) throw new HttpError(429, `Você já fez ${COM_DIA} comentários neste anúncio hoje. Amanhã dá para comentar de novo.`);
  const anon = asOfc ? 0 : b.anon === false ? 0 : 1; /* como UniRad nunca é anônimo */
  let parent = null;
  if (b.parent) {
    const pr = await env.DB.prepare(`SELECT id, parent_id, user_id, anon${temTirado() ? ', tirado_por' : ''} FROM comments WHERE id = ? AND post_id = ?`).bind(String(b.parent), id).first();
    if (!pr || pr.tirado_por || (!pr.anon && (await blockedPair(env, user.id, pr.user_id)))) throw new HttpError(404, 'Comentário não encontrado.');
    parent = pr.parent_id || pr.id;
  }
  const cId = cid || crypto.randomUUID(), cT = Date.now();
  await env.DB.prepare('INSERT INTO comments (id, post_id, user_id, anon, author_name, text, created_at, parent_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(cId, id, asOfc ? OFC : user.id, anon, asOfc ? 'UniRad' : anon ? null : user.name, text, cT, parent).run();
  if (an) totMuda(id, 'com', 1);
  if (b.ad && !anon) await interagiuCom(env, user, b.ad, id); /* anônimo não marca nada: quem anuncia nunca fica sabendo */
  /* como UniRad: o aviso sai em nome do UniRad, nunca com o nome, a foto ou o id de quem administra */
  const actorName = asOfc ? 'UniRad' : anon ? null : user.name, actorId = asOfc ? OFC : anon ? null : user.id;
  const done = new Set([user.id, ...(asOfc ? [OFC] : [])]);
  /* o aviso no celular abre o post já neste comentário (sem gravar nada a mais: o id vai só no link) */
  const send = async (to, type, snippet) => { if (!to || done.has(to)) return; done.add(to); await notify(env, { to, type, actorId, actorName, ref: id, snippet, by: user.id, go: `post:${id}:${cId}`, ...(ve.ad ? { an: 1 } : {}) }); };
  const po0 = ve.ad ? null : await env.DB.prepare('SELECT user_id, text, official, cat, anon, community_id, created_at FROM posts WHERE id = ?').bind(id).first();
  const po = po0 && !po0.official ? po0 : null; /* post do UniRad: não avisa nem menciona a pessoa que administra */
  const snip = fig ? figSnippet(fig) : text;
  if (parent) { const pc = await env.DB.prepare('SELECT user_id FROM comments WHERE id = ?').bind(parent).first(); if (pc) await send(pc.user_id, 'reply', snip); }
  const ppl = await env.DB.prepare('SELECT DISTINCT c.user_id AS id, u.name FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id = ? AND c.anon = 0').bind(id).all();
  const low = text.toLowerCase();
  const cands = [...ppl.results];
  if (po) { const au = await env.DB.prepare('SELECT id, name FROM users WHERE id = ?').bind(po.user_id).first(); if (au) cands.push(au); }
  if (ve.ad && ve.ad.user_id !== OFC) cands.push({ id: ve.ad.user_id, name: ve.ad.dono_nome });
  if (!fig) for (const c of cands) if (c.id && c.name && low.includes('@' + c.name.toLowerCase())) await send(c.id, 'mention', text);
  if (ve.ad) await send(ve.ad.user_id, 'comment', snip); /* quem anuncia (o UniRad: a caixa do UniRad) */
  else if (po) await send(po.user_id, 'comment', snip);
  else if (po0 && po0.official) await send(OFC, 'comment', snip); /* post do UniRad: vai para a caixa do UniRad (só o número no sininho, sem alerta no celular) */
  /* títulos: só o que foi feito com o nome. A dúvida com o nome conta as respostas para quem perguntou */
  if (!anon && !asOfc) tituloEv(env, notify, user.id, ['papo', ...(deMadrugada(user) ? ['coruja'] : []), ...(po && !po.anon && !po.community_id && po.user_id !== user.id && po.created_at > cT - PRIM_DIAS * DAY ? ['anfitriao'] : [])]);
  if (po && po.cat === 'duvida' && !po.anon && po.user_id !== user.id) tituloEv(env, notify, po.user_id, ['ouro']);
  if (!anon) await marcaUso(env, user); /* anônimo não conta como uso (presença) */
  return json({ ok: true, id: cId, t: cT, mentions: (await textMents(env, user, [text]))[0] }, 201);
}

/* ANÚNCIO: quem anuncia (ou o fundador) tira um comentário. Nada some escondido: no lugar fica o aviso, as respostas continuam e o fundador
   recebe a cópia em Painel › Denúncias. Devolve 'anuncio', 'unirad' ou null (não é comentário de anúncio, ou a pessoa não pode) */
const respostasDeOutros = async (env, id, eu0) => !!(await env.DB.prepare('SELECT 1 AS x FROM comments f JOIN comments c ON c.post_id = f.post_id AND c.parent_id = f.id WHERE f.id = ? AND c.user_id <> ? LIMIT 1').bind(id, eu0).first());
async function tiraComentario(env, user, id, meu) {
  if (!(await hasAnCom(env))) return null;
  const c = await env.DB.prepare('SELECT c.post_id, c.user_id, c.anon, c.text, c.tirado_por, (SELECT name FROM users u WHERE u.id = c.user_id) AS uname FROM comments c WHERE c.id = ?').bind(id).first(); if (!c) return null;
  const so = await anuncioSo(env, user, c.post_id), a = so ? (so.vale ? so : null) : await anuncioDoPost(env, c.post_id), pode = a ? podeTirar(user, a) : 0;
  if (!pode || (meu && pode !== 1)) return null;
  if (c.tirado_por) return c.tirado_por;
  const por = pode === 1 ? 'anuncio' : 'unirad', tit = so ? ((await titulosDe(env, [a.id]))[0] || {}).titulo : 'Publicação anunciada';
  await env.DB.batch([...(await avisosDoComentario(env, c.post_id, [id])), env.DB.prepare('UPDATE comments SET tirado_por = ? WHERE id = ?').bind(por, id),
    reportRow(env, 'comentario', id, '', c.user_id, `[Comentário removido de um anúncio]\n[Removido ${por === 'anuncio' ? `por quem anuncia: ${a.user_id === OFC ? 'UniRad' : user.name}` : 'pelo UniRad'}]\nAutor: ${whoWrote(c.anon, c.uname)}\nNo anúncio: ${tit || 'Anúncio'}\nComentário: ${c.text}`, por === 'unirad')]);
  return por;
}

async function reportPost(req, env, user, id) {
  await seePost(env, user, id);
  const why = await denWhy(req);
  await env.DB.prepare('INSERT OR IGNORE INTO reports (post_id, user_id, created_at) VALUES (?, ?, ?)').bind(id, eu(user), Date.now()).run();
  /* o motivo fica em msg_reports já como resolvido: não vira item da lista, só marca o post e o põe na frente no Painel */
  if (why) await env.DB.prepare('INSERT OR IGNORE INTO msg_reports (id, message_id, conv_id, reporter_id, reported_id, text_snapshot, created_at, handled) VALUES (?, ?, ?, ?, ?, ?, ?, 1)').bind(crypto.randomUUID(), 'motivo-post:' + id, '', eu(user), '', `[Motivo: ${why}]`, Date.now()).run();
  return json({ ok: true });
}

async function deletePost(env, user, id) {
  let own = await env.DB.prepare('SELECT image, fotos, community_id FROM posts WHERE id = ? AND user_id = ?').bind(id, user.id).first();
  if (!own) {
    const any = await env.DB.prepare('SELECT image, fotos, community_id FROM posts WHERE id = ?').bind(id).first();
    if (any && any.community_id && (await env.DB.prepare("SELECT 1 AS x FROM community_members WHERE community_id = ? AND user_id = ? AND role = 'admin'").bind(any.community_id, user.id).first())) own = any;
  }
  if (!own) throw new HttpError(404, 'Publicação não encontrada.');
  if (user.is_admin) await apagaVotacao(env, id);
  const byAuthor = !!(await env.DB.prepare('SELECT 1 AS x FROM posts WHERE id = ? AND user_id = ?').bind(id, user.id).first());
  await hasMelhor(env); await hasColab(env);
  await keepReportedComments(env, 'SELECT id FROM comments WHERE post_id = ?', [id], 'Apagado junto com a publicação');
  await keepReportedPosts(env, 'SELECT ?', [id], byAuthor ? 'Apagada pelo autor' : 'Apagada pela administração da comunidade');
  await dropImage(env, own.image); await dropFotos(env, own.fotos);
  await env.DB.batch([
    ...postPurge(env, 'SELECT ?', id),
    env.DB.prepare('DELETE FROM reports WHERE post_id = ?').bind(id),
    env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id)
  ]);
  return json({ ok: true });
}

async function createDelay(req, env, user) {
  const b = await readJson(req);
  const mural = await hasMural(env);
  let hospital = str(b.hospital, 80), placeId = null, companyId = null;
  if (mural) {
    /* o local vem só da lista (sem digitar); a empresa é opcional e também da lista */
    const pl = await muralAlvo(env, 'places', String(b.placeId || ''));
    if (!pl) throw bad('Escolha o local na lista.');
    placeId = pl.id; hospital = pl.name;
    if (b.companyId) { const co = await muralAlvo(env, 'companies', String(b.companyId)); if (!co) throw bad('Escolha a empresa na lista.'); companyId = co.id; }
  }
  const type = str(b.type, 40);
  const raw = Array.isArray(b.items) ? b.items : [{ month: b.month, days: b.days }];
  if (!hospital) throw bad('Informe o hospital ou a clínica.');
  if (!DELAY_TYPES.includes(type)) throw bad('Escolha o que aconteceu.');
  if (!raw.length || raw.length > 36) throw bad('Marque de 1 a 36 meses.');
  const seen = new Set();
  const items = raw.map((it) => ({ month: str(it && it.month, 7), days: Math.max(0, Math.min(31, Math.round(Number(it && it.days) || 0))) }));
  for (const it of items) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(it.month)) throw bad('Mês inválido.');
    if (seen.has(it.month)) throw bad('Mês repetido.');
    seen.add(it.month);
  }
  if (placeId) {
    /* a mesma pessoa não relata de novo o mesmo mês no mesmo local e tipo (não infla a contagem de relatos); índice idx_delays_place */
    const ja = await env.DB.prepare(`SELECT month FROM delays WHERE place_id = ? AND user_id = ? AND type = ? AND month IN (${items.map(() => '?').join(',')})`).bind(placeId, user.id, type, ...items.map((it) => it.month)).all();
    const tem = new Set(ja.results.map((r) => r.month));
    const novos = items.filter((it) => !tem.has(it.month));
    if (!novos.length) throw bad(items.length === 1 ? 'Você já relatou este mês neste local.' : 'Você já relatou esses meses neste local.');
    items.splice(0, items.length, ...novos);
  }
  await rateLimit(env, 'delays', user.id, 40, DAY);
  const batch = crypto.randomUUID();
  const now = Date.now();
  await env.DB.batch(items.map((it) => mural
    ? env.DB.prepare('INSERT INTO delays (id, user_id, region, hospital, type, month, days, created_at, batch_id, place_id, company_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), user.id, user.region, hospital, type, it.month, it.days, now, batch, placeId, companyId)
    : env.DB.prepare('INSERT INTO delays (id, user_id, region, hospital, type, month, days, created_at, batch_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), user.id, user.region, hospital, type, it.month, it.days, now, batch)));
  return json({ ok: true }, 201);
}

/* ---------- Mural de atrasos, fase 1 ----------
   Um local (ou empresa) só aparece com relatos de pelo menos MURAL_MIN PESSOAS DIFERENTES (conta gente, não relatos).
   Abaixo disso o relato entra nos números, mas sem o nome do local. Nunca sai quem relatou, e a hora vem só em horas. */
const MURAL_MIN = 2;
const UUID = /^[0-9a-f-]{36}$/;
/* local ou empresa da lista; se foi juntado a outro, vale o nome que ficou */
async function muralAlvo(env, tab, id) {
  for (let i = 0; i < 4 && UUID.test(id); i++) {
    const r = await env.DB.prepare(`SELECT id, name, merged_into FROM ${tab} WHERE id = ?`).bind(id).first();
    if (!r) return null;
    if (!r.merged_into) return r;
    id = r.merged_into;
  }
  return null;
}
/* quantas pessoas diferentes relataram cada local/empresa (índices idx_delays_place e idx_delays_company) */
async function muralPessoas(env, col, ids) {
  const u = [...new Set(ids.filter(Boolean))];
  if (!u.length) return new Map();
  const r = await env.DB.prepare(`SELECT ${col} AS k, COUNT(DISTINCT user_id) AS p, COUNT(DISTINCT COALESCE(batch_id, id)) AS n FROM delays WHERE ${col} IN (${u.map(() => '?').join(',')}) GROUP BY ${col}`).bind(...u).all();
  return new Map(r.results.map((x) => [x.k, x]));
}
async function muralNomes(env, tab, ids) {
  const u = [...new Set(ids.filter(Boolean))];
  if (!u.length) return new Map();
  const r = await env.DB.prepare(`SELECT id, name, kind FROM ${tab === 'places' ? 'places' : '(SELECT id, name, NULL AS kind FROM companies)'} WHERE id IN (${u.map(() => '?').join(',')})`).bind(...u).all();
  return new Map(r.results.map((x) => [x.id, x]));
}
/* locais liberados de cada empresa (o local precisa ter 2 pessoas, para não expor quem relatou sozinho) */
async function muralLocaisDaEmpresa(env, cids) {
  if (!cids.length) return new Map();
  const r = await env.DB.prepare(`SELECT company_id AS c, place_id AS pl FROM delays WHERE company_id IN (${cids.map(() => '?').join(',')}) AND place_id IS NOT NULL GROUP BY company_id, place_id`).bind(...cids).all();
  const pp = await muralPessoas(env, 'place_id', r.results.map((x) => x.pl));
  const nm = await muralNomes(env, 'places', r.results.filter((x) => (pp.get(x.pl) || {}).p >= MURAL_MIN).map((x) => x.pl));
  const out = new Map();
  for (const x of r.results) {
    const o = out.get(x.c) || { locais: [], outros: 0 }; out.set(x.c, o);
    if (nm.has(x.pl)) o.locais.push(nm.get(x.pl).name); else o.outros++;
  }
  return out;
}
const horasAtras = (t) => Math.max(0, Math.floor((Date.now() - t) / 3600000));
async function muralDados(env, dWhere, args) {
  const top = await env.DB.prepare(`SELECT place_id AS id, COUNT(DISTINCT COALESCE(batch_id, id)) AS n, COUNT(DISTINCT user_id) AS p FROM delays WHERE ${dWhere} AND place_id IS NOT NULL GROUP BY place_id HAVING p >= ? ORDER BY n DESC LIMIT 5`).bind(...args, MURAL_MIN).all();
  const topC = await env.DB.prepare(`SELECT company_id AS id, COUNT(DISTINCT COALESCE(batch_id, id)) AS n, COUNT(DISTINCT user_id) AS p FROM delays WHERE ${dWhere} AND company_id IS NOT NULL GROUP BY company_id HAVING p >= ? ORDER BY n DESC LIMIT 5`).bind(...args, MURAL_MIN).all();
  const recent = await env.DB.prepare(
    `SELECT type, MAX(days) AS days, MIN(month) AS from_month, COUNT(*) AS months, MAX(created_at) AS t, MAX(place_id) AS pl, MAX(company_id) AS co FROM delays WHERE ${dWhere} GROUP BY COALESCE(batch_id, id) ORDER BY t DESC LIMIT 8`
  ).bind(...args).all();
  const pp = await muralPessoas(env, 'place_id', recent.results.map((r) => r.pl));
  const cp = await muralPessoas(env, 'company_id', recent.results.map((r) => r.co));
  const okP = (id) => id && (pp.get(id) || {}).p >= MURAL_MIN, okC = (id) => id && (cp.get(id) || {}).p >= MURAL_MIN;
  const pn = await muralNomes(env, 'places', [...top.results.map((x) => x.id), ...recent.results.filter((r) => okP(r.pl)).map((r) => r.pl)]);
  const cn = await muralNomes(env, 'companies', [...topC.results.map((x) => x.id), ...recent.results.filter((r) => okC(r.co)).map((r) => r.co)]);
  const cl = await muralLocaisDaEmpresa(env, topC.results.map((x) => x.id));
  const nome = (m, id) => (m.get(id) || {}).name || '';
  return {
    min: MURAL_MIN,
    top: top.results.map((x) => ({ id: x.id, kind: 'local', hospital: nome(pn, x.id), n: x.n })),
    topC: topC.results.map((x) => ({ id: x.id, kind: 'empresa', name: nome(cn, x.id), n: x.n, ...(cl.get(x.id) || { locais: [], outros: 0 }) })),
    recent: recent.results.map((r) => ({
      type: r.type, days: r.days, month: r.from_month, months: r.months, h: horasAtras(r.t),
      place: okP(r.pl) ? { id: r.pl, name: nome(pn, r.pl) } : null,
      company: okC(r.co) ? { id: r.co, name: nome(cn, r.co) } : null,
      espera: !!(r.pl && !okP(r.pl))
    }))
  };
}
/* números de um local ou empresa (para a tela e para o cartão de compartilhar): só se já tem 2 pessoas */
async function muralDe(env, col, id) {
  const r = await env.DB.prepare(`SELECT COUNT(DISTINCT COALESCE(batch_id, id)) AS n, COUNT(DISTINCT user_id) AS p, AVG(CASE WHEN type = 'Salário atrasado' AND days > 0 THEN days END) AS a FROM delays WHERE ${col} = ?`).bind(id).first();
  if (!r || r.p < MURAL_MIN) return null;
  const tp = await env.DB.prepare(`SELECT type, COUNT(DISTINCT COALESCE(batch_id, id)) AS n FROM delays WHERE ${col} = ? GROUP BY type ORDER BY n DESC`).bind(id).all();
  return { total: r.n, avgDays: r.a ? Math.round(r.a) : 0, tipos: tp.results.map((x) => ({ type: x.type, n: x.n })) };
}
async function muralRotas(req, env, user, p, m, url) {
  if (p === '/api/mural/opcoes' && m === 'GET') {
    /* lista para escolher: locais da região de quem relata e empresas (sem os que foram juntados a outro nome) */
    const pl = await env.DB.prepare('SELECT id, name, kind FROM places WHERE region = ? AND merged_into IS NULL ORDER BY name LIMIT 500').bind(user.region).all();
    const co = await env.DB.prepare('SELECT id, name FROM companies WHERE merged_into IS NULL ORDER BY name LIMIT 500').all();
    return json({ places: pl.results, companies: co.results });
  }
  if (p === '/api/mural/pedido' && m === 'POST') {
    noEst(user);
    const b = await readJson(req);
    const kind = str(b.kind, 10), name = str(b.name, 80).replace(/\s+/g, ' ');
    if (![...KINDS, 'empresa'].includes(kind)) throw bad('Escolha o tipo.');
    if (name.length < 3 || normKey(name).length < 3) throw bad('Digite o nome.');
    await rateLimit(env, 'place_requests', user.id, 3, DAY);
    await env.DB.prepare('INSERT INTO place_requests (id, user_id, region, kind, name, status, created_at) VALUES (?, ?, ?, ?, ?, \'pend\', ?)').bind(crypto.randomUUID(), user.id, user.region, kind, name, Date.now()).run();
    return json({ ok: true }, 201);
  }
  const mm = p.match(/^\/api\/mural\/(local|empresa)\/([0-9a-f-]{36})$/);
  if (mm && m === 'GET') {
    const al = await muralAlvo(env, mm[1] === 'local' ? 'places' : 'companies', mm[2]);
    if (!al) throw new HttpError(404, 'Não encontrado.');
    const d = await muralDe(env, mm[1] === 'local' ? 'place_id' : 'company_id', al.id);
    const extra = mm[1] === 'empresa' && d ? (await muralLocaisDaEmpresa(env, [al.id])).get(al.id) || { locais: [], outros: 0 } : {};
    return json({ id: al.id, name: al.name, kind: mm[1], min: MURAL_MIN, delays: d ? { ...d, ...extra } : null });
  }
  return null;
}
/* Painel > Relatos: tudo, mesmo abaixo de 2 pessoas (só o fundador vê); juntar nomes; aprovar pedidos de inclusão */
async function muralAdmin(req, env, user, p, m, url) {
  if (p === '/api/admin/mural' && m === 'GET') {
    const r = regHoje(Number(url.searchParams.get('r') || 0));
    const w = Number.isInteger(r) && r >= 1 && r <= REGION_MAX ? 'WHERE d.region = ?' : '';
    const rel = await env.DB.prepare(`SELECT COALESCE(d.batch_id, d.id) AS b, d.region, MAX(d.hospital) AS hospital, MAX(pl.name) AS place, MAX(co.name) AS company, d.type, MAX(d.days) AS days, MIN(d.month) AS month, COUNT(*) AS months, MAX(d.created_at) AS t
      FROM delays d LEFT JOIN places pl ON pl.id = d.place_id LEFT JOIN companies co ON co.id = d.company_id ${w} GROUP BY COALESCE(d.batch_id, d.id) ORDER BY t DESC LIMIT 100`).bind(...(w ? [r] : [])).all();
    const req2 = await env.DB.prepare("SELECT id, region, kind, name, created_at FROM place_requests WHERE status = 'pend' ORDER BY created_at DESC LIMIT 50").all();
    const pls = await env.DB.prepare('SELECT id, name, region, (SELECT COUNT(*) FROM delays d WHERE d.place_id = places.id) AS n FROM places WHERE merged_into IS NULL ORDER BY name LIMIT 500').all();
    const cos = await env.DB.prepare('SELECT id, name, (SELECT COUNT(*) FROM delays d WHERE d.company_id = companies.id) AS n FROM companies WHERE merged_into IS NULL ORDER BY name LIMIT 500').all();
    return json({ relatos: rel.results.map((x) => ({ region: x.region, place: x.place || '', hospital: x.place ? '' : x.hospital, company: x.company || '', type: x.type, days: x.days, month: x.month, months: x.months, t: x.t })), pedidos: req2.results, places: pls.results, companies: cos.results });
  }
  if (p === '/api/admin/mural/juntar' && m === 'POST') {
    const b = await readJson(req);
    const loc = b.tipo === 'local', tab = loc ? 'places' : 'companies';
    const de = String(b.de || ''), para = String(b.para || '');
    if (!UUID.test(de) || !UUID.test(para) || de === para) throw bad('Escolha dois nomes diferentes.');
    const a = await env.DB.prepare(`SELECT id FROM ${tab} WHERE id = ? AND merged_into IS NULL`).bind(de).first();
    const z = await env.DB.prepare(`SELECT id FROM ${tab} WHERE id = ? AND merged_into IS NULL`).bind(para).first();
    if (!a || !z) throw new HttpError(404, 'Nome não encontrado.');
    /* o nome que some passa a apontar para o que fica; relatos e avaliações vão junto (o histórico é mantido) */
    await env.DB.batch(loc ? [
      env.DB.prepare('UPDATE places SET merged_into = ? WHERE id = ?').bind(para, de),
      env.DB.prepare('UPDATE delays SET place_id = ? WHERE place_id = ?').bind(para, de),
      env.DB.prepare('UPDATE OR IGNORE place_rates SET place_id = ? WHERE place_id = ?').bind(para, de),
      env.DB.prepare('UPDATE OR IGNORE company_rates SET place_id = ? WHERE place_id = ?').bind(para, de)
    ] : [
      env.DB.prepare('UPDATE companies SET merged_into = ? WHERE id = ?').bind(para, de),
      env.DB.prepare('UPDATE delays SET company_id = ? WHERE company_id = ?').bind(para, de),
      env.DB.prepare('UPDATE OR IGNORE company_rates SET company_id = ? WHERE company_id = ?').bind(para, de)
    ]);
    return json({ ok: true });
  }
  const pm = p.match(/^\/api\/admin\/mural\/pedido\/([0-9a-f-]{36})$/);
  if (pm && m === 'POST') {
    const b = await readJson(req);
    const rq = await env.DB.prepare("SELECT * FROM place_requests WHERE id = ? AND status = 'pend'").bind(pm[1]).first();
    if (!rq) throw new HttpError(404, 'Pedido não encontrado.');
    if (b.ok) {
      const name = str(b.name, 80).replace(/\s+/g, ' ') || rq.name, key = normKey(name);
      if (name.length < 3 || key.length < 3) throw bad('Digite o nome.');
      if (rq.kind === 'empresa') await env.DB.prepare('INSERT OR IGNORE INTO companies (id, name, name_key, user_id, created_at) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), name, key, rq.user_id, Date.now()).run();
      else await env.DB.prepare('INSERT OR IGNORE INTO places (id, name, name_key, kind, region, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), name, key, rq.kind, rq.region, rq.user_id, Date.now()).run();
    }
    await env.DB.prepare('UPDATE place_requests SET status = ? WHERE id = ?').bind(b.ok ? 'ok' : 'no', pm[1]).run();
    return json({ ok: true });
  }
  return null;
}

/* ---------- link de perfil (cartão no WhatsApp) ---------- */
const PROFILE_ID = /^[0-9a-f-]{36}$/;
async function profileRow(env, id) {
  if (!PROFILE_ID.test(id)) return null;
  return env.DB.prepare('SELECT name, role, avatar, is_private FROM users WHERE id = ? AND suspended = 0').bind(id).first();
}
async function profilePage(req, env, url, id) {
  const u = id === OFC ? { name: 'UniRad', role: 'Conta oficial', avatar: '', is_private: 0 } : await profileRow(env, id);
  const idx = await env.ASSETS.fetch(new Request(new URL('/index.html', url), { headers: req.headers }));
  // só o nome e a função aparecem no cartão; perfil privado não mostra foto
  const title = id === OFC ? 'UniRad · Conta oficial' : u ? `${u.name} no UniRad` : 'UniRad';
  const desc = u ? `${u.role || 'Profissional da radiologia'}. Veja o perfil no UniRad, a rede da radiologia.` : 'A força da radiologia unida';
  const site = siteUrl(env, url);
  const img = u && u.avatar && !u.is_private ? `${site}/p/${id}/foto` : `${site}/icons/og-square2.png`;
  const rw = new HTMLRewriter()
    .on('head', { element(e) { e.prepend('<base href="/">', { html: true }); } })
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('meta[property="og:url"]', { element(e) { e.setAttribute('content', `${site}/p/${id}`); } })
    .on('meta[property="og:image"]', { element(e) { e.setAttribute('content', img); } })
    .on('meta[property="og:image:width"]', { element(e) { e.remove(); } })
    .on('meta[property="og:image:height"]', { element(e) { e.remove(); } });
  const r = rw.transform(new Response(idx.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } }));
  return r;
}
/* ---------- link de curso (/curso/NOME): prévia no WhatsApp com título, preço e foto do curso aprovado ---------- */
const precoTxt = (c) => (c == null ? 'Preço a combinar' : c === 0 ? 'Grátis' : 'R$ ' + (c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
async function cursoPage(req, env, url, slug) {
  const c = await cursoPublico(env, slug).catch(() => null);
  const idx = await env.ASSETS.fetch(new Request(new URL('/index.html', url), { headers: req.headers }));
  const site = siteUrl(env, url);
  const title = c ? `${c.titulo} · Cursos UniRad` : 'UniRad';
  const desc = c ? `${precoTxt(c.preco)} · ${c.modalidade === 'ebook' ? 'E-book' : c.modalidade === 'online' ? 'Online' : 'Presencial' + (c.cidade ? ' em ' + c.cidade : '')}. ${c.descricao}`.slice(0, 200) : 'A força da radiologia unida';
  const img = c && c.imagem ? `${site}/curso/${c.slug}/foto` : `${site}/icons/og-square2.png`;
  const rw = new HTMLRewriter()
    .on('head', { element(e) { e.prepend('<base href="/">', { html: true }); } })
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('meta[property="og:url"]', { element(e) { e.setAttribute('content', `${site}/curso/${slug}`); } })
    .on('meta[property="og:image"]', { element(e) { e.setAttribute('content', img); } })
    .on('meta[property="og:image:width"]', { element(e) { e.remove(); } })
    .on('meta[property="og:image:height"]', { element(e) { e.remove(); } });
  return rw.transform(new Response(idx.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } }));
}
/* ---------- currículo digital (/cv/NOME): prévia no WhatsApp com o nome e a função (sem foto nem dados marcados) ---------- */
async function cvPage(req, env, url, slug) {
  const c = await cvPublico(env, slug).catch(() => null);
  const idx = await env.ASSETS.fetch(new Request(new URL('/index.html', url), { headers: req.headers }));
  const site = siteUrl(env, url);
  const title = c ? `${c.nome} · Currículo UniRad` : 'UniRad';
  const desc = c ? `${c.funcao}. Currículo digital no UniRad.` : 'A força da radiologia unida';
  const rw = new HTMLRewriter()
    .on('head', { element(e) { e.prepend('<base href="/">', { html: true }); } })
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('meta[property="og:url"]', { element(e) { e.setAttribute('content', `${site}/cv/${slug}`); } });
  return rw.transform(new Response(idx.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } }));
}
async function cursoFoto(env, slug) {
  const c = await cursoPublico(env, slug).catch(() => null);
  if (!c || !c.imagem || !KEY_RE.test(c.imagem)) return new Response('Não encontrado', { status: 404 });
  const obj = await env.PHOTOS.get(c.imagem);
  if (!obj) return new Response('Não encontrado', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'content-length': String(obj.size), 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' } });
}
async function profilePhoto(env, id) {
  const u = await profileRow(env, id);
  if (!u || !u.avatar || u.is_private || !KEY_RE.test(u.avatar)) return new Response('Não encontrado', { status: 404 });
  const obj = await env.PHOTOS.get(u.avatar);
  if (!obj) return new Response('Não encontrado', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'content-length': String(obj.size), 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' } });
}

/* ---------- compartilhar publicação fora do UniRad (Stories, WhatsApp, X...) ----------
   Só publicação aberta: não anônima, fora de comunidade, autor sem perfil privado e não suspenso, não oculta por denúncias.
   Com sessão, também não vale entre quem tem bloqueio. Fora disso, nem imagem nem link: a resposta é sempre "indisponível". */
async function sharePostRow(env, id, viewer) {
  if (!PROFILE_ID.test(id)) return null;
  const po = await env.DB.prepare(
    `SELECT p.id, p.text, p.image, p.official, p.anon, p.community_id, p.user_id, p.created_at, p.mod_ok, p.poll, u.name, u.avatar, u.is_private, u.suspended, u.verified, ${VERDE('u')} AS verde,
      (SELECT COUNT(*) FROM reports r WHERE r.post_id = p.id) AS nrep
     FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?`
  ).bind(id).first();
  if (!po || po.anon || po.community_id || po.suspended) return null;
  if (!po.official && po.is_private) return null;
  if (!po.mod_ok && po.nrep >= HIDE_AFTER_REPORTS) return null;
  if (viewer && !po.official && (await blockedPair(env, viewer.id, po.user_id))) return null;
  return po;
}
const pubPost = (po) => ({ id: po.id, text: String(po.text), author: po.official ? 'UniRad' : po.name, official: !!po.official, verified: !po.official && !!po.verified, ...(!po.official && !po.anon && po.verde ? { verde: po.verde } : {}), avatar: !po.official && !!po.avatar, image: !!po.image, poll: !!po.poll, ...quando(po.anon, po.created_at) });
async function postSharePage(req, env, url, id) {
  const po = await sharePostRow(env, id, await currentUser(req, env).catch(() => null));
  const idx = await env.ASSETS.fetch(new Request(new URL('/index.html', url), { headers: req.headers }));
  const site = siteUrl(env, url);
  const snip = po ? String(po.text).replace(/\s+/g, ' ').trim() : '';
  const title = po ? `${po.official ? 'UniRad' : po.name} no UniRad` : 'UniRad';
  const desc = po ? (snip.length > 150 ? snip.slice(0, 149) + '…' : snip) : 'A força da radiologia unida';
  const img = po && po.image ? `${site}/s/${id}/foto` : po && po.avatar && !po.official ? `${site}/s/${id}/autor` : `${site}/icons/og-square2.png`;
  const rw = new HTMLRewriter()
    .on('head', { element(e) { e.prepend('<base href="/">', { html: true }); } })
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('meta[property="og:url"]', { element(e) { e.setAttribute('content', `${site}/s/${id}`); } })
    .on('meta[property="og:image"]', { element(e) { e.setAttribute('content', img); } })
    .on('meta[property="og:image:width"]', { element(e) { e.remove(); } })
    .on('meta[property="og:image:height"]', { element(e) { e.remove(); } });
  return rw.transform(new Response(idx.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }));
}
async function postSharePhoto(req, env, id, which) {
  const po = await sharePostRow(env, id, await currentUser(req, env).catch(() => null));
  const key = !po ? '' : which === 'foto' ? po.image : po.official ? '' : po.avatar;
  if (!key || !KEY_RE.test(key)) return new Response('Não encontrado', { status: 404 });
  const obj = (which === 'foto' && (await env.PHOTOS.get('t/' + key))) || (await env.PHOTOS.get(key));
  if (!obj) return new Response('Não encontrado', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'content-length': String(obj.size), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

/* ---------- entrada ---------- */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
function secure(res) {
  const r = new Response(res.body, res);
  /* página de produto da Loja: tem a política própria, isolada (worker/loja.js) */
  if (!r.headers.has('x-loja')) r.headers.set('content-security-policy', CSP);
  r.headers.set('x-frame-options', 'DENY');
  r.headers.set('x-content-type-options', 'nosniff');
  r.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  r.headers.set('strict-transport-security', 'max-age=31536000');
  r.headers.set('permissions-policy', 'camera=(self), microphone=(self), geolocation=(), payment=()');
  return r;
}
/* avisos em que o texto não revela quem foi: não entregamos nem o id, nem o nome, nem a foto */
const ANON_NOTIF = ['like', 'clike', 'repost', 'zapstory', 'haha', 'chaha', 'hahastory', 'stcomment', 'stpergunta'];
const CLIKE_N = ['clike', 'chaha']; /* avisos de reação em comentário: o ref é o id do comentário */
/* avisos de quem está bloqueado (nos dois sentidos) não aparecem; os que não mostram autor ficam (esconder revelaria quem foi) */
/* balão de avisos ao abrir o app: quantos comentários e quantos raios ainda não vistos (só da pessoa), na mesma leitura que já conta os avisos.
   n.n: um aviso junta vários raios da mesma publicação ("Ana e mais 2"), e o balão conta todos */
const NOVOS = `SUM(CASE WHEN n.user_id != 'unirad' AND n.type IN ('comment', 'reply', 'stcomment', 'stpergunta') THEN n.n ELSE 0 END) AS nc, SUM(CASE WHEN n.user_id != 'unirad' AND n.type IN ('like', 'clike', 'zapstory') THEN n.n ELSE 0 END) AS nr`;
const NOTIF_OK = `(n.actor_id IS NULL OR n.type IN (${ANON_NOTIF.map((t) => `'${t}'`).join(',')}) OR ${NOBLK('n.actor_id')})`;
export default {
  async scheduled(event, env, ctx) {
    if (event.cron === '*/10 * * * *') { env = Object.assign(Object.create(env), { ctx, origin: String(env.APP_URL || 'https://unirad.app.br').replace(/\/$/, '') }); ctx.waitUntil(publicarAgenda(env, { aoPublicar: (pid, text, by) => notifyOfficial(env, pid, text, by) }).catch(() => {})); ctx.waitUntil(publicarAgendados(env).catch(() => {})); ctx.waitUntil(contagemAvisos(env).catch(() => {})); ctx.waitUntil(limpaStatus(env).catch(() => {})); ctx.waitUntil((async () => { const t = event.scheduledTime || Date.now(); for (const f of [quizLembrete, desafioAviso, mutiraoAviso]) await f(env, t).catch(() => {}); await enviaFila(env).catch(() => {}); })()); ctx.waitUntil(niverCron(env, notify, event.scheduledTime || Date.now()).catch(() => {})); ctx.waitUntil(desafioCron(env).catch(() => {})); ctx.waitUntil(corrCron(env, { notify, sendMail, esc: escHtml }).catch(() => {})); return; } /* posts programados */
    ctx.waitUntil(event.cron === '0 11 * * *' ? Promise.allSettled([postarPerguntaDoDia(env), avisosSelo(Object.assign(Object.create(env), { ctx, origin: String(env.APP_URL || 'https://unirad.app.br').replace(/\/$/, '') })), avisosDestaque(Object.assign(Object.create(env), { ctx, origin: String(env.APP_URL || 'https://unirad.app.br').replace(/\/$/, '') }))]) : Promise.allSettled([runBackup(env), purgeOldReports(env), dropAllExpiredStories(env), limpaVideos(env), copiaRotina(env), limpaVistas(env), limpaFalhas(env), limpaAvisos(env), limpaEmailLinks(env), completaBusca(env)]));
  },
  async fetch(req, env, ctx) { return secure(await handle(req, env, ctx)); }
};
async function handle(req, env, ctx) {
  {
    const url = new URL(req.url);
    /* endereço antigo: páginas vão para o mesmo caminho no domínio novo (permanente);
       a API continua funcionando até OLD_API_UNTIL, para o app instalado antigo não quebrar no meio de uma ação */
    if (isOldHost(url) && env.APP_URL) {
      const site = siteUrl(env, url);
      if (!url.pathname.startsWith('/api/')) {
        if ((req.method === 'GET' || req.method === 'HEAD') && isPageRequest(req)) return new Response(null, { status: 301, headers: { location: site + url.pathname + url.search, 'cache-control': 'public, max-age=86400' } });
      } else if (env.OLD_API_UNTIL && Date.now() > Date.parse(env.OLD_API_UNTIL)) {
        return json({ error: `O UniRad mudou de endereço. Abra ${site} e entre de novo.` }, 410);
      }
    }
    const pm = url.pathname.match(/^\/p\/([0-9a-f-]{36}|unirad)(\/foto)?$/);
    if (pm && req.method === 'GET') return pm[2] ? await profilePhoto(env, pm[1]) : await profilePage(req, env, url, pm[1]);
    const cvm = url.pathname.match(/^\/cv\/([a-z0-9-]{1,60})(\/foto)?\/?$/);
    if (cvm && req.method === 'GET') { if (seloReady() || (await hasSelo(env))) await carregaFundador(env); return cvm[2] ? await cvFoto(env, cvm[1]) : await cvPage(req, env, url, cvm[1]); }
    const cpm = url.pathname.match(/^\/curso\/([a-z0-9-]{1,80})(\/foto)?\/?$/);
    if (cpm && req.method === 'GET') return cpm[2] ? await cursoFoto(env, cpm[1]) : await cursoPage(req, env, url, cpm[1]);
    /* loja do vendedor (/loja/nome-1a2b3c4d): abre o app, que mostra a loja depois de entrar */
    /* desafio do quiz (/desafio/CÓDIGO): leva ao app (/?desafio=CÓDIGO), que mostra o convite (sem conta: criar conta ou entrar) */
    { const dq = url.pathname.match(/^\/desafio\/([A-Za-z0-9]{20})\/?$/); if (dq && req.method === 'GET') return new Response(null, { status: 302, headers: { location: '/?desafio=' + dq[1], 'cache-control': 'no-store' } }); }
    if (/^\/loja\/[a-z0-9-]{1,80}\/?$/.test(url.pathname) && req.method === 'GET') return env.ASSETS.fetch(new Request(new URL('/index.html', url), { headers: req.headers }));
    const sm = url.pathname.match(/^\/s\/([0-9a-f-]{36})(?:\/(foto|autor))?$/);
    if (sm && req.method === 'GET') return sm[2] ? await postSharePhoto(req, env, sm[1], sm[2]) : await postSharePage(req, env, url, sm[1]);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    env = Object.assign(Object.create(env), { ctx, origin: siteUrl(env, url) }); /* identificação das notificações */
    try {
      const { pathname: p } = url;
      const m = req.method;
      if (p === '/api/health') return json({ ok: true });
      await hasSelo(env); /* selo verde: só liga depois da migração 0038 */
      if (seloReady()) await carregaFundador(env); /* Fundador UniRad: quem é (guardado por 1 minuto) */
      if (m !== 'GET') checkOrigin(req, url);

      if (p === '/api/signup' && m === 'POST') return await signup(req, env);
      if (p === '/api/login' && m === 'POST') return await login(req, env);
      if (p === '/api/password/request' && m === 'POST') return await passwordRequest(req, env);
      if (p === '/api/password/reset' && m === 'POST') return await passwordReset(req, env);
      if (p === '/api/logout' && m === 'POST') return await logout(req, env);
      if (p === '/api/falha' && m === 'POST') return await recebeFalhas(req, env, { json, pwAllow, sha256 });
      if (p === '/api/email/confirmar' && m === 'POST') return await confirmaEmail(req, env, emailD);

      const user = await currentUser(req, env);
      if (p === '/api/email/reenviar' && m === 'POST') return await reenviaEmail(req, env, user, emailD);
      /* limite geral: no máximo 150 ações de escrita por minuto por conta (segura robô e laço de repetição) */
      if (user && m !== 'GET') {
        if (Math.random() < 0.01) await env.DB.prepare('DELETE FROM pw_log WHERE t < ?').bind(Date.now() - 2 * DAY).run().catch(() => {});
        if (!(await pwAllow(env, 'w:' + user.id, 150, 60000))) throw new HttpError(429, 'Muitas ações em pouco tempo. Aguarde um minuto.');
        /* conta limitada (prazo do "Pedir correção" passou): entra, lê e corrige, mas não publica, não comenta e não relata atraso */
        if (limitada(user) && rotaBloqueada(p, m) && !req.headers.get('x-atuar')) throw new HttpError(403, LIMITADA_MSG);
      }
      /* dados de uma publicação aberta para a página pública e para a imagem de compartilhar (sem conta também) */
      const pub = p.match(/^\/api\/pub\/post\/([0-9a-f-]{36})$/);
      if (pub && m === 'GET') {
        const po = await sharePostRow(env, pub[1], user);
        if (!po) throw new HttpError(404, 'Esta publicação não pode ser compartilhada.');
        return json({ post: pubPost(po), url: `${siteUrl(env, url)}/s/${po.id}` }, 200, { 'cache-control': 'no-store' });
      }
      /* curso aprovado para a página pública /curso/NOME (sem conta: sem o link de compra, que fica para depois do cadastro) */
      /* currículo digital (/cv/NOME) para quem abre sem conta: conta a visita */
      const pci = p.match(/^\/api\/pub\/cv\/([a-z0-9-]{1,60})\/interesse$/);
      if (pci && m === 'POST') return await cvInteressePub(req, env, pci[1], { json, bad, readJson, HttpError, pwAllow, notify, ipHash });
      const pcv = p.match(/^\/api\/pub\/cv\/([a-z0-9-]{1,60})$/);
      if (pcv && m === 'GET') {
        const cv = await cvPublico(env, pcv[1], { contar: true });
        if (!cv) throw new HttpError(404, 'Este currículo não está disponível.');
        return json({ cv, url: `${siteUrl(env, url)}/cv/${cv.slug}` }, 200, { 'cache-control': 'no-store' });
      }
      const pdq = p.match(/^\/api\/pub\/desafio\/([A-Za-z0-9]{20})$/);
      if (pdq && m === 'GET') {
        const d = await desafioPub(env, pdq[1]);
        if (!d) throw new HttpError(404, 'Este desafio não existe ou já foi apagado.');
        return json({ desafio: d }, 200, { 'cache-control': 'no-store' });
      }
      const pcu = p.match(/^\/api\/pub\/curso\/([a-z0-9-]{1,80})$/);
      if (pcu && m === 'GET') {
        const r = await cursoPublico(env, pcu[1]);
        if (!r) throw new HttpError(404, 'Este curso não está disponível.');
        return json({ curso: cursoOut(r, { conta: false }), url: `${siteUrl(env, url)}/curso/${r.slug}` }, 200, { 'cache-control': 'no-store' });
      }
      if (p === '/api/me' && m === 'GET') {
        if (!user) return json({ user: null });
        const [pc, lc, pend, unr] = await Promise.all([
          env.DB.prepare('SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND official = 0').bind(user.id).first(),
          env.DB.prepare('SELECT COUNT(*) AS n FROM likes l JOIN posts p ON p.id = l.post_id WHERE p.user_id = ? AND p.official = 0').bind(user.id).first(),
          env.DB.prepare("SELECT COUNT(*) AS n FROM follows WHERE followee_id = ? AND status = 'pending'").bind(user.id).first(),
          env.DB.prepare(`SELECT SUM(n.user_id != 'unirad') AS n, SUM(n.user_id = 'unirad') AS o, ${NOVOS}, GROUP_CONCAT(CASE WHEN n.type = 'titulo' THEN n.ref END) AS t FROM notifications n WHERE n.user_id IN (?, ?) AND n.read = 0 AND ${NOTIF_OK}`).bind(user.id, user.is_admin ? OFC : user.id, user.id, user.id).first(),
        ]);
        const fc = (await env.DB.prepare("SELECT COUNT(*) AS n FROM follows WHERE followee_id = ? AND status = 'ok'").bind(user.id).first()).n;
        const corr = await corrDoUser(env, user);
        return json({ user: { ...publicUser(user), ...(await quizAvisoDe(env, user.id)), ...((await hasTermo(env)) ? { termo: true } : {}), ...(await niverDe(env, user)), ...((await hasTitulos(env)) ? { titulos: true, ...(unr.t ? { titNovos: unr.t } : {}) } : {}), ...((await hasLoja(env)) && (user.is_admin || (await lojaAberta(env))) ? { loja: true } : {}), ...(seloReady() && user.verified && user.role !== ROLE_EST && (await planoAberto(env, 'plus')) ? { plusAberto: true } : {}), links: parseLinks(user.links), linksReady: await linksReady(env), bioMents: await bioMents(env, user, user.bio, user.id), presenceReady: await presenceReady(env), ...((await perguntadaReady(env)) && 'show_presence' in user && !user.show_presence && !user.presenca_perguntada ? { presencaConvite: true } : {}), ...((await gostosReady(env)) ? { gostos: await meusGostos(env, user) } : {}), badges: badgesOf({ posts: pc.n, bolts: lc.n, followers: fc, verified: !!user.verified, created: user.created_at }), posts: pc.n, ...(pc.n ? {} : { raio: !!(await env.DB.prepare('SELECT 1 AS x FROM likes WHERE user_id = ? LIMIT 1').bind(user.id).first()) }), bolts: lc.n, followers: fc, following: (await env.DB.prepare("SELECT COUNT(*) AS n FROM follows WHERE follower_id = ? AND status = 'ok' AND followee_id != 'unirad'").bind(user.id).first()).n, ofc: !!(await env.DB.prepare('SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ?').bind(user.id, OFC).first()), pending: pend.n, unread: unr.n | 0, novosC: unr.nc | 0, novosR: unr.nr | 0, ofcUnread: user.is_admin ? unr.o | 0 : 0, dms: await unreadDms(env, user.id).catch(() => 0), ...(user.is_admin ? { ofcDms: await unreadDms(env, OFC).catch(() => 0) } : {}), ...(corr ? { corr } : {}) } }, 200, await renovaSessao(req, env, user).catch(() => ({})));
      }
      if (!user) throw new HttpError(401, 'Entre para continuar.');
      if (p === '/api/retro' && m === 'GET') return json(await retroAno(env, user)); /* Seu 2026 no UniRad */
      /* presença de quem aparece na tela agora (até 30 pessoas por vez); nunca uma lista de "quem está online" */
      if (p === '/api/presenca' && m === 'GET') {
        if (!(await presenceReady(env))) return json({ p: {} });
        return json({ p: await presencaLista(env, user, String(url.searchParams.get('ids') || '').split(',')) });
      }
      /* Hobbies e gostos: salvar (até 10 vezes por dia) e "Pessoas em comum" do Início */
      if (p === '/api/gostos' && m === 'PUT') {
        if (!(await gostosReady(env))) throw new HttpError(503, 'Hobbies e gostos ainda não estão disponíveis. Tente de novo mais tarde.');
        const b = await readJson(req); const c = limpaItens(b.itens); if (c.erro) throw bad(c.erro);
        await limit(env, 'gs', user.id);
        return json({ gostos: await salvarGostos(env, user, c.itens, b.mostrar !== false, b.sugerir !== false) });
      }
      if (p === '/api/gostos/sugestoes' && m === 'GET') {
        if (!(await gostosReady(env))) return json({ people: [], off: true });
        return json(await sugestoes(env, user, VERDE('users')));
      }
      /* raio: atuando como UniRad, os raios mostrados como "dados" são os da UniRad, não os da conta pessoal */
      user.rxId = req.headers.get('x-atuar') === OFC && user.is_admin && (await ofcUnlocked(req, env, user)) ? OFC : user.id;

      /* atuando como UniRad, o chat é o da conta oficial (o servidor confere fundador + senha das últimas 24 h a cada pedido);
         as conversas pessoais do fundador não aparecem e nada sai pela conta pessoal */
      const chatUser = p.startsWith('/api/chats') && (await actingOfc(req, env, user)) ? { id: OFC, name: 'UniRad', show_presence: 0, is_admin: 0 } : user;
      const cvRes = await cvApi(req, env, user, p, m, { json, bad, readJson, HttpError, pwAllow, notify, ipHash });
      if (cvRes) return cvRes;
      { const tc = p.match(/^\/api\/cursos\/([0-9a-f-]{36})\/turbo$/); if (tc && m === 'POST') return await turbinarCurso(env, user, tc[1]); }
      const cursoRes = await cursosApi(req, env, user, p, m, url, { temPlano, planoAberto, json, bad, readJson, str, HttpError, pwAllow, ownUpload, soltaFoto: async (k) => { if (!(await imageInUse(env, k))) await dropImage(env, k); } });
      if (cursoRes) return cursoRes;
      { const ar = await anunciosApi(req, env, user, p, m, { json, bad, readJson, HttpError, pwAllow, linkSeguro, ownUpload, soltaFoto: async (k) => { if (!(await imageInUse(env, k))) await dropImage(env, k); }, acting: () => actingOfc(req, env, user), limit, guardaDen: (sql, a, how) => keepReportedComments(env, sql, a, how),
        umPost: async (id) => { const u = new URL('/api/posts?tb=1&one=' + id, url); const r = await listPosts0(u, env, user).catch(() => null); return r && r.status === 200 ? (await r.json()).posts[0] || null : null; },
        denuncia: async (mot, t) => { if (!DEN_MOTIVOS[mot]) throw bad('Escolha o motivo.'); await denuncia(env, user, t.replace('%s', DEN_MOTIVOS[mot])); } }); if (ar) return ar; }
      if (p.startsWith('/api/quiz/desafio')) { if (await actingOfc(req, env, user)) throw new HttpError(403, 'A conta do UniRad não joga o quiz.'); const dr = await desafioApi(req, env, user, p, m, url, { json, bad, readJson, HttpError, origin: env.origin, limite: (k) => limit(env, k, user.id) }); if (dr) return dr; }
      if (p === '/api/quiz' || p.startsWith('/api/quiz/')) { const qr = await quizApi(req, env, user, p, m, url, { json, bad, readJson, HttpError, asOfc: await actingOfc(req, env, user), desafio: await hasDesafio(env),
        aoResponder: (q, certo, pl) => tituloEv(env, notify, user.id, [...(certo ? ['olho'] : []), ...(certo && ehTorax(q) ? ['torax'] : []), ...(pl.seq === pl.recorde ? ['tremer'] : [])]) }); if (qr) return qr; }
      if (p === '/api/aniversario') { const nv = await niverApi(req, env, user, m, { json, bad, readJson, HttpError, notify, limite: (k) => limit(env, k, user.id) }); if (nv) return nv; }
      if (p === '/api/curiosidades' && m === 'GET') return curioApi(env, json);
      if (p === '/api/termometro') { const tm = await termoApi(req, env, user, m, { json, bad, readJson, HttpError, notify, censoInicio: (e, u) => censoInicio(e, u, ROLE_EST) }); if (tm) return tm; }
      if (p === '/api/censo/propostas' || p.startsWith('/api/censo/propostas/')) { const pr = await propostasApi(req, env, user, p, m, { json, bad, readJson, HttpError, ROLE_EST }); if (pr) return pr; }
      if (p === '/api/censo/conselho' || p === '/api/censo/conselho/enviei') { const co = await oficiosApi(req, env, user, p, m, { json, bad, readJson, HttpError, ROLE_EST }); if (co) return co; }
      if (p === '/api/censo' || p === '/api/censo/voto') { const cs = await censoApi(req, env, user, p, m, { json, bad, readJson, HttpError, ROLE_EST }); if (cs) return cs; }
      if (p === '/api/titulos' || p.startsWith('/api/titulos/')) { const tr = await titulosApi(req, env, user, p, m, { json, bad, readJson, HttpError, notify }); if (tr) return tr; }
      const chatRes = await chatApi(req, env, chatUser, p, m, { json, bad, readJson, str, HttpError, realId: user.id,
        dropOwnImage: async (key, uid) => { if ((await env.DB.prepare('SELECT 1 AS x FROM uploads WHERE key = ? AND user_id = ?').bind(key, uid).first()) && !(await imageInUse(env, key))) await dropImage(env, key); } });
      if (chatRes) return chatRes;
      const seloRes = await seloApi(req, env, user, p, m, { json, bad, readJson, HttpError });
      if (seloRes) return seloRes;

      if (p === '/api/me/crtr' && m === 'POST') return await becomeCrtr(req, env, user);
      if (p === '/api/me/crtrfix') return await corrigeCrtr(req, env, user, m);
      if (p === '/api/me/correcao/visto' && m === 'POST') return json(await corrVisto(env, user));
      if (p === '/api/me/estudante') return await meuEstudante(req, env, user, m);
      if (p === '/api/me' && m === 'PATCH') {
        if (user.rxId === OFC) { /* nunca mistura os perfis: no modo UniRad, foto, nome, bio, links e o resto do perfil pessoal não mudam */
          const pb = await req.clone().json().catch(() => ({}));
          if (pb && ['name', 'bio', 'links', 'avatar', 'cover', 'workplace', 'trainings', 'experience', 'role'].some((k) => k in pb)) throw bad('Você está atuando como UniRad: o perfil editado aqui é o da conta oficial. Saia do modo para editar o seu perfil pessoal.');
        }
        const b = await readJson(req);
        if ('region' in b) {
          /* Trocar região: 1 gravação na linha do usuário, nenhuma linha nova. Sem pedir o CRTR de novo: só confere se ele já existe na região nova. */
          const r = regHoje(Number(b.region));
          if (!Number.isInteger(r) || r < 1 || r > REGION_MAX) throw bad('Escolha a região do seu CRTR.');
          if (r === Number(user.region)) throw bad(`Você já está na ${r}ª Região.`);
          if (!(await regionReady(env))) throw new HttpError(503, 'A troca de região ainda não está disponível. Tente de novo mais tarde.');
          const now = Date.now(), blk = regionBlock(user.region_changed_at, now);
          if (blk) throw new HttpError(429, blk);
          let res;
          try {
            res = await env.DB.prepare('UPDATE users SET region = ?, region_changed_at = ? WHERE id = ? AND (region_changed_at IS NULL OR region_changed_at <= ?)')
              .bind(r, now, user.id, now - REGION_EVERY).run();
          } catch (e) {
            if (/UNIQUE/i.test(String(e && e.message))) throw new HttpError(409, `Já existe uma conta com o seu número de CRTR na ${r}ª Região. Confira se escolheu a região certa. Se a conta não é sua, fale com o UniRad em "Reportar problema ou sugestão".`);
            throw e;
          }
          if (!res.meta || !res.meta.changes) throw new HttpError(429, 'Você trocou de região há pouco. A próxima troca fica liberada 30 dias depois da última.');
          await regiaoGostos(env, user.id, r);
          return json({ ok: true, region: r });
        }
        if (typeof b.anon === 'boolean') await env.DB.prepare('UPDATE users SET anon_default = ? WHERE id = ?').bind(b.anon ? 1 : 0, user.id).run();
        if (typeof b.presence === 'boolean' && !(await presenceReady(env))) throw bad('O status de presença ainda não está disponível.');
        if (typeof b.presence === 'boolean') await env.DB.prepare(`UPDATE users SET show_presence = ?${(await perguntadaReady(env)) ? ', presenca_perguntada = 1' : ''} WHERE id = ?`).bind(b.presence ? 1 : 0, user.id).run();
        /* convite "Mostrar quando estou online?": aparece uma vez só; abriu, não aparece de novo (respondendo ou não) */
        if (b.presencaVista === true && (await perguntadaReady(env))) await env.DB.prepare('UPDATE users SET presenca_perguntada = 1 WHERE id = ?').bind(user.id).run();
        if (typeof b.quizAviso === 'boolean') await quizAvisoMuda(env, user.id, b.quizAviso);
        if (typeof b.jobAlert === 'boolean') await env.DB.prepare('UPDATE users SET job_alert = ? WHERE id = ?').bind(b.jobAlert ? 1 : 0, user.id).run();
        if (typeof b.private === 'boolean') {
          await env.DB.prepare('UPDATE users SET is_private = ? WHERE id = ?').bind(b.private ? 1 : 0, user.id).run();
          if (!b.private) await env.DB.prepare("UPDATE follows SET status = 'ok' WHERE followee_id = ? AND status = 'pending'").bind(user.id).run();
        }
        if ('avatar' in b) {
          const old = (await env.DB.prepare('SELECT avatar FROM users WHERE id = ?').bind(user.id).first())?.avatar;
          let nk = '';
          if (b.avatar) { nk = str(b.avatar, 60); await ownUpload(env, user, nk); }
          await env.DB.prepare('UPDATE users SET avatar = ? WHERE id = ?').bind(nk || null, user.id).run();
          if (old && old !== nk) await dropImage(env, old);
        }
        if ('name' in b) {
          const nm = str(b.name, 40);
          if (nm.length < 2) throw bad('Digite um nome com pelo menos 2 letras.');
          if (/\d/.test(nm)) throw bad('O nome não pode ter números.');
          if (nm !== user.name && isReservedName(nm)) throw bad(RESERVED_MSG); /* quem já tinha o nome antes da regra continua salvando o perfil */
          await env.DB.batch([
            env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(nm, user.id),
            env.DB.prepare('UPDATE posts SET author_name = ? WHERE user_id = ?').bind(nm, user.id),
            env.DB.prepare('UPDATE comments SET author_name = ? WHERE user_id = ?').bind(nm, user.id),
            ...(nm !== user.name && (await hasBusca(env)) ? gravaPessoa(env, user.id, 'n', nm) : [])
          ]);
        }
        if ('cover' in b) await env.DB.prepare('UPDATE users SET cover = ? WHERE id = ?').bind(Math.max(0, Math.min(5, Number(b.cover) | 0)), user.id).run();
        if ('workplace' in b) { const wp = str(b.workplace, 80); await env.DB.batch([env.DB.prepare('UPDATE users SET workplace = ? WHERE id = ?').bind(wp, user.id), ...(wp !== (user.workplace || '') && (await hasBusca(env)) ? gravaPessoa(env, user.id, 'l', wp) : [])]); }
        if ('bio' in b || 'trainings' in b || 'experience' in b) {
          await env.DB.prepare('UPDATE users SET bio = ?, trainings = ?, experience = ? WHERE id = ?')
            .bind(cleanBio(b.bio), str(b.trainings, 500), str(b.experience, 500), user.id).run();
        }
        if ('links' in b) {
          if (!(await linksReady(env))) throw bad('Os links do perfil ainda não estão disponíveis.');
          const c = cleanLinks(b.links); if (c.error) throw bad(c.error);
          await env.DB.prepare('UPDATE users SET links = ? WHERE id = ?').bind(c.links.length ? JSON.stringify(c.links) : '', user.id).run();
          return json({ ok: true, links: c.links });
        }
        return json({ ok: true });
      }
      if (p === '/api/me' && m === 'DELETE') return await deleteAccount(req, env, user);
      if (p === '/api/me/senha' && m === 'POST') return await trocarSenha(req, env, user);
      if (p === '/api/stats' && m === 'GET') return await stats(url, env);
      if (p === '/api/saved' && m === 'GET') return await listSaved(env, user, url);
      if (p === '/api/vistas' && m === 'POST') return await gravaVistas(req, env, user);
      if (p === '/api/posts' && m === 'GET') return await listPosts(url, env, user);
      if (p === '/api/colab/pessoas' && m === 'GET') return json(await colabPessoas(env, user, url));
      if (p === '/api/posts' && m === 'POST') return await createPost(req, env, user);
      if (p === '/api/agendados' && m === 'GET') return await listarAgendados(env, user);
      if (p === '/api/agendados' && m === 'POST') return await agendarPost(req, env, user);
      if (p.startsWith('/api/agendados/') && m === 'PATCH') return await editarAgendado(req, env, user, p.slice(15));
      if (p.startsWith('/api/agendados/') && m === 'DELETE') return await cancelarAgendado(env, user, p.slice(15));
      if (p === '/api/mural/relatei' && m === 'GET') {
        /* convite do Início: a pessoa já relatou algum atraso? Lê pelo índice da região (idx_delays_region) e para no primeiro.
           O app só pergunta quando o convite ia aparecer, no máximo 1 vez por semana, e guarda o "sim" no aparelho. */
        const r = await env.DB.prepare('SELECT 1 AS x FROM delays WHERE region = ? AND user_id = ? LIMIT 1').bind(user.region, user.id).first();
        return json({ sim: !!r });
      }
      if (p === '/api/atrasos/novidades' && m === 'GET') {
        /* número vermelho de Atrasos (celular): quantos relatos e quantas avaliações de local existem na região da pessoa.
           O app compara com o que havia na última visita (guardado no aparelho). Só contagens, nada de quem nem quando.
           Relatos: índice idx_delays_region. Avaliações: locais da região (poucos) + idx_rates_place. */
        const mg = (await hasMural(env)) ? ' AND p.merged_into IS NULL' : '';
        const [r, a] = await env.DB.batch([
          env.DB.prepare('SELECT COUNT(DISTINCT COALESCE(batch_id, id)) AS n FROM delays WHERE region = ?').bind(user.region),
          env.DB.prepare(`SELECT COUNT(DISTINCT r.place_id || '|' || r.user_id) AS n FROM places p JOIN place_rates r ON r.place_id = p.id WHERE p.region = ?${mg} AND (SELECT COUNT(DISTINCT z.user_id) FROM place_rates z WHERE z.place_id = p.id) >= ${MURAL_MIN}`) /* só locais que aparecem na lista (2 pessoas ou mais) */.bind(user.region)
        ]);
        return json({ r: r.results[0].n || 0, a: a.results[0].n || 0 });
      }
      if (p.startsWith('/api/mural/')) { if (!(await hasMural(env))) throw new HttpError(503, 'O mural novo abre em breve.'); const mr = await muralRotas(req, env, user, p, m, url); if (mr) return mr; }
      if (p === '/api/delays' && m === 'POST') { noEst(user); return await createDelay(req, env, user); }
      if (p === '/api/upload' && m === 'POST') return await upload(req, env, user, url);
      if (p === '/api/upload' && m === 'DELETE') return await uploadCancela(env, user, url);
      if (p === '/api/status-video') return await videoRota(req, env, user, url, { json, HttpError });
      { const vd = p.match(/^\/api\/status-video\/([0-9a-f-]{36}\.(?:mp4|webm))$/); if (vd && m === 'GET') return await serveVideo(req, env, vd[1], HttpError); }
      const im = p.match(/^\/api\/img\/([0-9a-f-]{36}(?:_\d{2,5}x\d{2,5})?\.[a-z]{3,4})$/);
      if (im && m === 'GET') return await serveImage(env, im[1], url.searchParams.get('t') === '1');

      const urp = p.match(/^\/api\/users\/([0-9a-f-]{36})\/report$/);
      if (urp && m === 'POST') {
        if (urp[1] === user.id) throw bad('Você não pode denunciar a si mesmo.');
        const t = await env.DB.prepare('SELECT name, role, bio FROM users WHERE id = ?').bind(urp[1]).first();
        if (!t) throw new HttpError(404, 'Perfil não encontrado.');
        if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM msg_reports WHERE reporter_id = ? AND message_id LIKE 'perfil:%' AND created_at > ?").bind(user.id, Date.now() - DAY).first()).n >= 10) throw new HttpError(429, 'Muitas denúncias em pouco tempo. Tente mais tarde.');
        const rb = await readJson(req).catch(() => ({})); const rs = String((rb && rb.reason) || '').slice(0, 40); const reason = DEN_WHY.includes(rs) ? rs : 'Outro';
        await env.DB.prepare('INSERT OR IGNORE INTO msg_reports (id, message_id, conv_id, reporter_id, reported_id, text_snapshot, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), 'perfil:' + urp[1], '', user.id, urp[1], (`[Motivo: ${reason}]\n[Denúncia de perfil] ` + (t.name || '') + (t.role ? ' · ' + t.role : '') + (t.bio ? '\n' + t.bio : '')).slice(0, 700), Date.now()).run();
        return json({ ok: true });
      }
      if (p === '/api/blocks' && m === 'GET') {
        /* só quem EU bloqueei (quem me bloqueou não aparece) */
        const [t, k] = pontoDe(url, 2);
        const r = await env.DB.prepare(`SELECT k.created_at AS t, k.rowid AS k, u.id, u.name, u.avatar, ${SELO_COL('u')} AS sel FROM blocks k JOIN users u ON u.id = k.blocked_id
          WHERE k.blocker_id = ? AND (k.created_at, k.rowid) < (?, ?) ORDER BY k.created_at DESC, k.rowid DESC LIMIT ${PAGINA + 1}`).bind(user.id, t, k).all();
        const { l, next } = fatia(r.results, (x) => `${x.t}.${x.k}`);
        return json({ next, people: l.map((x) => ({ id: x.id, name: x.name, avatar: x.avatar || '', ...seloDe(x.sel) })) });
      }
      const ubk = p.match(/^\/api\/users\/([0-9a-f-]{36})\/block$/);
      if (ubk && (m === 'POST' || m === 'DELETE')) {
        if (ubk[1] === user.id) throw bad('Você não pode bloquear a si mesmo.');
        if (m === 'DELETE') { await env.DB.prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').bind(user.id, ubk[1]).run(); return json({ ok: true }); }
        if (!(await env.DB.prepare('SELECT 1 AS x FROM users WHERE id = ?').bind(ubk[1]).first())) throw new HttpError(404, 'Perfil não encontrado.');
        /* igual ao bloquear da conversa: desfaz o seguir nos dois sentidos (inclusive pedidos pendentes) */
        await env.DB.batch([
          env.DB.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').bind(user.id, ubk[1], Date.now()),
          env.DB.prepare('DELETE FROM follows WHERE (follower_id = ? AND followee_id = ?) OR (follower_id = ? AND followee_id = ?)').bind(user.id, ubk[1], ubk[1], user.id), ...avisosDeSeguir(env, user.id, ubk[1]), ...avisosDeSeguir(env, ubk[1], user.id)
        ]);
        await colabBloqueio(env, user.id, ubk[1]);
        return json({ ok: true });
      }
      /* perfil da conta oficial (não é uma linha em users) */
      if (p === '/api/users/unirad/follow' && m === 'POST') {
        await limit(env, 'fw', user.id); await limit(env, 'fwd', user.id);
        const del = await env.DB.prepare('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?').bind(user.id, OFC).run();
        if (!del.meta.changes) await env.DB.prepare("INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES (?, ?, ?, 'ok')").bind(user.id, OFC, Date.now()).run();
        return json({ ok: true, following: !del.meta.changes });
      }
      if (p === '/api/users/unirad' && m === 'GET') {
        const q = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()).n;
        const [posts, followers, mine] = await Promise.all([
          q('SELECT COUNT(*) AS n FROM posts INDEXED BY idx_posts_user WHERE user_id IN (SELECT id FROM users WHERE is_admin = 1) AND official = 1'),
          q("SELECT COUNT(*) AS n FROM follows f JOIN users u ON u.id = f.follower_id WHERE f.followee_id = ? AND f.status = 'ok' AND u.suspended = 0", OFC),
          env.DB.prepare('SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ?').bind(user.id, OFC).first()
        ]);
        const op = await ofcProfile(env, OFC_BIO);
        return json({ user: { id: OFC, official: true, me: false, canEdit: !!user.is_admin, name: 'UniRad', role: 'Conta oficial', region: 0, avatar: '', private: false, state: mine ? 'ok' : 'none', restricted: false, cover: 0, workplace: '', bio: op.bio, bioMents: await bioMents(env, user, op.bio, OFC), links: op.links, trainings: '', experience: '', posts, followers, following: 0, badges: [], ring: (await storyRings(env, user, OFC)).get(OFC) || null } });
      }
      if (p === '/api/admin/ofc-perfil' && m === 'PUT') {
        if (!user.is_admin) throw new HttpError(403, 'Só o fundador edita a conta oficial.');
        const b = await readJson(req); const c = cleanLinks(b.links || []); if (c.error) throw bad(c.error);
        const bio = cleanBio(b.bio);
        await saveOfcProfile(env, bio, c.links);
        return json({ ok: true, bio, links: c.links });
      }
      /* listas de seguidores / seguindo de um perfil: público abre para todos; privado só para quem segue (e o dono);
         quem está bloqueado (nos dois sentidos) não aparece, e o perfil de quem bloqueou você nem abre */
      const ufl = p.match(/^\/api\/users\/([0-9a-f-]{36}|unirad)\/(followers|following)$/);
      if (ufl && m === 'GET') {
        const [, uid, kind] = ufl;
        if (uid !== OFC) {
          const t = await env.DB.prepare('SELECT is_private, suspended FROM users WHERE id = ?').bind(uid).first();
          if (!t || t.suspended || (uid !== user.id && (await blockedPair(env, user.id, uid)))) throw new HttpError(404, 'Perfil não encontrado.');
          if (t.is_private && uid !== user.id) {
            const st = await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(user.id, uid).first();
            if (!st) throw new HttpError(403, 'Este perfil é privado.');
          }
        }
        const f = uid === OFC && kind === 'following' ? { l: [], next: null } : await seguePag(env, user, uid, kind, 'ok', url, ' AND u.suspended = 0');
        const rings = await storyRings(env, user);
        return json({ next: f.next, people: withRing(f.l.map((u) => comVerde({ id: u.id, name: u.name, role: u.role, avatar: u.avatar || '', verified: !!u.verified, me: u.id === user.id }, u.verde)), rings) });
      }
      const um = p.match(/^\/api\/users\/([0-9a-f-]{36})(\/follow)?$/);
      if (um && um[2] && m === 'POST') {
        const fu = comoUnirad(user); /* no modo UniRad quem segue é a conta oficial */
        if (um[1] === user.id && fu.id === user.id) throw bad('Você não pode seguir a si mesmo.');
        await limit(env, 'fw', user.id); await limit(env, 'fwd', user.id);
        const t = await env.DB.prepare('SELECT is_private FROM users WHERE id = ?').bind(um[1]).first();
        if (!t) throw new HttpError(404, 'Perfil não encontrado.');
        const del0 = await env.DB.prepare('SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ?').bind(fu.id, um[1]).first();
        if (!del0 && (await blockedPair(env, fu.id, um[1]))) throw new HttpError(404, 'Perfil não encontrado.'); /* deixar de seguir sempre pode */
        const del = await env.DB.prepare('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?').bind(fu.id, um[1]).run();
        if (del.meta.changes) await env.DB.batch(avisosDeSeguir(env, fu.id, um[1]));
        if (!del.meta.changes) {
          const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM follows WHERE follower_id = ? AND followee_id != 'unirad'").bind(fu.id).first()).n;
          if (n >= 2000) throw bad('Limite de perfis seguidos atingido.');
          await env.DB.prepare('INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES (?, ?, ?, ?)').bind(fu.id, um[1], Date.now(), t.is_private ? 'pending' : 'ok').run();
          /* se a pessoa já me segue, é "seguiu de volta" */
          const back = !t.is_private && await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(um[1], fu.id).first();
          await notify(env, { to: um[1], type: t.is_private ? 'request' : back ? 'followback' : 'follow', actorId: fu.id, actorName: fu.name });
        }
        /* state: como ficou (o botão "Seguir de volta" usa para nunca deixar de seguir por engano) */
        return json({ ok: true, state: del.meta.changes ? 'none' : t.is_private ? 'pending' : 'ok' });
      }
      if (um && !um[2] && m === 'GET') {
        const gOk = await gostosReady(env);
        const u = await env.DB.prepare(`SELECT name, role, region, bio, trainings, experience, workplace, cover, avatar, is_private, verified, ${VERDE('users')} AS verde, created_at${(await linksReady(env)) ? ', links' : ''}${gOk ? ', gostos_mostrar' : ''}${(await hasTitulos(env)) ? ', titulo' : ''} FROM users WHERE id = ?`).bind(um[1]).first();
        if (!u) throw new HttpError(404, 'Perfil não encontrado.');
        if (await blockedPair(env, user.id, um[1])) {
          /* quem bloqueou vê só nome e foto, para poder desbloquear; quem foi bloqueado continua sem achar o perfil */
          if (!(await env.DB.prepare('SELECT 1 AS x FROM blocks WHERE blocker_id = ? AND blocked_id = ?').bind(user.id, um[1]).first())) throw new HttpError(404, 'Perfil não encontrado.');
          return json({ user: { id: um[1], me: false, name: u.name, role: u.role, region: u.region, avatar: u.avatar || '', private: !!u.is_private, state: 'none', blockedByMe: true, restricted: true, bio: '', trainings: '', experience: '', posts: 0, followers: 0, following: 0 } });
        }
        const q = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()).n;
        const me = um[1] === user.id;
        const st = (await env.DB.prepare('SELECT status FROM follows WHERE follower_id = ? AND followee_id = ?').bind(eu(user), um[1]).first())?.status || 'none';
        const base = { id: um[1], me, name: u.name, role: u.role, student: u.role === ROLE_EST, ...(u.verde ? { verified: true, verde: u.verde } : u.verified ? { verified: true } : {}), region: u.region, avatar: u.avatar || '', private: !!u.is_private, state: st, ring: (await storyRings(env, user, um[1])).get(um[1]) || null };
        if (u.is_private && !me && st !== 'ok') return json({ user: { ...base, restricted: true, bio: '', trainings: '', experience: '', posts: 0, followers: 0, following: 0 } });
        const [posts, followers, following, bolts] = await Promise.all([
          /* mesmos posts da lista do perfil: sem anônimos, oficiais e de comunidade */
          q('SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND anon = 0 AND official = 0 AND community_id IS NULL', um[1]),
          q("SELECT COUNT(*) AS n FROM follows WHERE followee_id = ? AND status = 'ok'", um[1]),
          q("SELECT COUNT(*) AS n FROM follows WHERE follower_id = ? AND status = 'ok' AND followee_id != 'unirad'", um[1]),
          q('SELECT COUNT(*) AS n FROM likes l JOIN posts p ON p.id = l.post_id WHERE p.user_id = ? AND p.anon = 0 AND p.official = 0 AND p.community_id IS NULL', um[1])
        ]);
        const presence = me ? null : await presenceFor(env, user, um[1]);
        return json({ user: { ...base, restricted: false, ...(u.titulo ? { titulo: u.titulo } : {}), presence, cover: u.cover | 0, workplace: u.workplace || '', bio: u.bio || '', bioMents: await bioMents(env, user, u.bio, um[1]), links: parseLinks(u.links), trainings: u.trainings || '', experience: u.experience || '', posts, followers, following, badges: badgesOf({ posts, bolts, followers, verified: !!u.verified, created: u.created_at }), ...(gOk ? { gostos: await perfilGostos(env, user.id, um[1], u.gostos_mostrar !== 0) } : {}) } });
      }
      if (p === '/api/places' && m === 'GET') {
        const sc = url.searchParams.get('scope') || 'brasil';
        let where = '1=1'; const a = [];
        if (sc !== 'brasil') { const r = regHoje(Number(sc)); if (!Number.isInteger(r) || r < 1 || r > REGION_MAX) throw bad('Região inválida.'); where = 'region = ?'; a.push(r); }
        if (await hasMural(env)) where += ' AND merged_into IS NULL'; /* nome juntado a outro some da lista */
        /* só locais com 2 pessoas diferentes ou mais (a mesma regra do Mural): com 1 pessoa, o local não aparece na lista */
        const pl = await env.DB.prepare(`SELECT * FROM (SELECT id, name, kind, region, created_at, (SELECT COUNT(DISTINCT user_id) FROM place_rates r WHERE r.place_id = places.id) AS raters FROM places WHERE ${where}) WHERE raters >= ? ORDER BY raters DESC, created_at DESC LIMIT 60`).bind(...a, MURAL_MIN).all();
        const ids = pl.results.map((x) => x.id);
        const rates = ids.length ? await env.DB.prepare(`${RATE_SQL} WHERE place_id IN (${ids.map(() => '?').join(',')}) GROUP BY place_id, topic`).bind(...ids).all() : { results: [] };
        const by = {}; for (const r of rates.results) (by[r.place_id] ||= []).push(r);
        return json({ places: pl.results.map((x) => { const sm = summarize(by[x.id] || []); return { id: x.id, name: x.name, kind: x.kind, region: x.region, raters: x.raters, geral: sm.geral, crit: sm.crit }; }) });
      }
      if (p === '/api/places' && m === 'POST') {
        const b = await readJson(req);
        const name = str(b.name, 80), kind = str(b.kind, 10);
        if (name.length < 3) throw bad('Digite o nome do local.');
        if (!KINDS.includes(kind)) throw bad('Escolha o tipo do local.');
        const key = normKey(name);
        if (key.length < 3) throw bad('Digite o nome do local.');
        const ex = await env.DB.prepare('SELECT id FROM places WHERE name_key = ? AND region = ?').bind(key, user.region).first();
        if (ex) { const fim = (await hasMural(env)) ? await muralAlvo(env, 'places', ex.id) : null; return json({ id: fim ? fim.id : ex.id }); } /* nome juntado a outro: vale o que ficou */
        await rateLimit(env, 'places', user.id, 5, DAY);
        const id = crypto.randomUUID();
        await env.DB.prepare('INSERT OR IGNORE INTO places (id, name, name_key, kind, region, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, name, key, kind, user.region, user.id, Date.now()).run();
        const row = await env.DB.prepare('SELECT id FROM places WHERE name_key = ? AND region = ?').bind(key, user.region).first();
        return json({ id: row.id }, 201);
      }
      const plm = p.match(/^\/api\/places\/([0-9a-f-]{36})(\/rate)?$/);
      if (plm && (await hasMural(env))) { const fim = await muralAlvo(env, 'places', plm[1]); if (fim) plm[1] = fim.id; } /* link antigo de um nome juntado: abre e avalia o que ficou */
      if (plm && !plm[2] && m === 'GET') {
        const pl = await env.DB.prepare('SELECT id, name, kind, region FROM places WHERE id = ?').bind(plm[1]).first();
        if (!pl) throw new HttpError(404, 'Local não encontrado.');
        const rates = await env.DB.prepare(`${RATE_SQL} WHERE place_id = ? GROUP BY place_id, topic`).bind(plm[1]).all();
        const mine = await env.DB.prepare('SELECT topic, value FROM place_rates WHERE place_id = ? AND user_id = ?').bind(plm[1], user.id).all();
        const raters = (await env.DB.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM place_rates WHERE place_id = ?').bind(plm[1]).first()).n;
        const sm = summarize(rates.results);
        const cos = await env.DB.prepare('SELECT DISTINCT c.id, c.name FROM company_rates r JOIN companies c ON c.id = r.company_id WHERE r.place_id = ? LIMIT 20').bind(plm[1]).all();
        const cids = cos.results.map((c) => c.id);
        const crs = cids.length ? await env.DB.prepare(`${compSql(`company_id IN (${cids.map(() => '?').join(',')})`)}`).bind(...cids).all() : { results: [] };
        const cby = {}; for (const r of crs.results) (cby[r.place_id] ||= []).push(r);
        const companies = cos.results.map((c) => { const cs = summarize(cby[c.id] || []); return { id: c.id, name: c.name, geral: cs.geral, crit: cs.crit, topics: cs.topics }; });
        const my = await env.DB.prepare('SELECT c.id, c.name FROM company_rates r JOIN companies c ON c.id = r.company_id WHERE r.place_id = ? AND r.user_id = ? LIMIT 1').bind(plm[1], user.id).first();
        const watching = !!(await env.DB.prepare("SELECT 1 AS x FROM watch WHERE user_id = ? AND kind = 'place' AND ref = ?").bind(user.id, plm[1]).first());
        let delays;
        if (await hasMural(env)) delays = await muralDe(env, 'place_id', pl.id);
        else { const dl = await env.DB.prepare('SELECT COUNT(DISTINCT COALESCE(batch_id, id)) AS n, AVG(CASE WHEN type = \'Salário atrasado\' AND days > 0 THEN days END) AS a FROM delays WHERE LOWER(TRIM(hospital)) = LOWER(TRIM(?))').bind(pl.name).first(); delays = dl.n >= MIN_FOR_HOSPITAL ? { total: dl.n, avgDays: dl.a ? Math.round(dl.a) : 0 } : null; }
        return json({ place: { ...pl, raters, geral: sm.geral, crit: sm.crit }, topics: sm.topics, mine: Object.fromEntries(mine.results.map((r) => [r.topic, r.value])), companies, myCompany: my || null, watching, delays });
      }
      if (plm && plm[2] && m === 'PUT') {
        noEst(user);
        const b = await readJson(req);
        const topic = str(b.topic, 20), kind = TOPICS[topic];
        if (!kind || COMP_ONLY.includes(topic) || COUNCIL.includes(topic)) throw bad('Assunto inválido.');
        if (!(await env.DB.prepare('SELECT 1 AS x FROM places WHERE id = ?').bind(plm[1]).first())) throw new HttpError(404, 'Local não encontrado.');
        if (b.value === null) { await env.DB.prepare('DELETE FROM place_rates WHERE place_id = ? AND user_id = ? AND topic = ?').bind(plm[1], user.id, topic).run(); return json({ ok: true }); }
        const v = Number(b.value);
        if (!Number.isInteger(v) || (kind === 'scale' ? v < 1 || v > 5 : ![1, 3, 5].includes(v))) throw bad('Nota inválida.');
        await rateLimit(env, 'place_rates', user.id, 150, DAY);
        const had = await env.DB.prepare('SELECT 1 AS x FROM place_rates WHERE place_id = ? AND user_id = ? AND topic = ?').bind(plm[1], user.id, topic).first();
        if (!had) { const pn = await env.DB.prepare('SELECT name FROM places WHERE id = ?').bind(plm[1]).first(); if (pn) await notifyWatchers(env, 'place', plm[1], pn.name, user.id); }
        await env.DB.prepare('INSERT INTO place_rates (place_id, user_id, topic, value, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (place_id, user_id, topic) DO UPDATE SET value = excluded.value').bind(plm[1], user.id, topic, v, Date.now()).run();
        return json({ ok: true });
      }
      if (p === '/api/companies' && m === 'GET') {
        const cl = await env.DB.prepare(`SELECT id, name, (SELECT COUNT(DISTINCT user_id) FROM company_rates r WHERE r.company_id = companies.id) AS raters, (SELECT COUNT(DISTINCT place_id) FROM company_rates r WHERE r.company_id = companies.id) AS places FROM companies ${(await hasMural(env)) ? 'WHERE merged_into IS NULL ' : ''}ORDER BY raters DESC, created_at DESC LIMIT 60`).all();
        const ids = cl.results.map((x) => x.id);
        const rs = ids.length ? await env.DB.prepare(`${compSql(`company_id IN (${ids.map(() => '?').join(',')})`)}`).bind(...ids).all() : { results: [] };
        const by = {}; for (const r of rs.results) (by[r.place_id] ||= []).push(r);
        return json({ companies: cl.results.map((x) => { const sm = summarize(by[x.id] || []); return { id: x.id, name: x.name, raters: x.raters, places: x.places, geral: sm.geral, crit: sm.crit }; }) });
      }
      if (p === '/api/companies' && m === 'POST') {
        const name = str((await readJson(req)).name, 80);
        const key = normKey(name);
        if (name.length < 3 || key.length < 3) throw bad('Digite o nome da empresa.');
        const ex = await env.DB.prepare('SELECT id FROM companies WHERE name_key = ?').bind(key).first();
        if (ex) { const fim = (await hasMural(env)) ? await muralAlvo(env, 'companies', ex.id) : null; return json({ id: fim ? fim.id : ex.id }); }
        await rateLimit(env, 'companies', user.id, 5, DAY);
        await env.DB.prepare('INSERT OR IGNORE INTO companies (id, name, name_key, user_id, created_at) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), name, key, user.id, Date.now()).run();
        const row = await env.DB.prepare('SELECT id FROM companies WHERE name_key = ?').bind(key).first();
        return json({ id: row.id }, 201);
      }
      const cpm = p.match(/^\/api\/companies\/([0-9a-f-]{36})(\/rate)?$/);
      if (cpm && (await hasMural(env))) { const fim = await muralAlvo(env, 'companies', cpm[1]); if (fim) cpm[1] = fim.id; }
      if (cpm && !cpm[2] && m === 'GET') {
        const c = await env.DB.prepare('SELECT id, name FROM companies WHERE id = ?').bind(cpm[1]).first();
        if (!c) throw new HttpError(404, 'Empresa não encontrada.');
        const rs = await env.DB.prepare(compSql('company_id = ?')).bind(cpm[1]).all();
        const sm = summarize(rs.results);
        const pls = await env.DB.prepare('SELECT DISTINCT pl.id, pl.name, pl.kind FROM company_rates r JOIN places pl ON pl.id = r.place_id WHERE r.company_id = ? LIMIT 30').bind(cpm[1]).all();
        const raters = (await env.DB.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM company_rates WHERE company_id = ?').bind(cpm[1]).first()).n;
        const pid = url.searchParams.get('place') || '';
        const mine = /^[0-9a-f-]{36}$/.test(pid) ? await env.DB.prepare('SELECT topic, value FROM company_rates WHERE company_id = ? AND place_id = ? AND user_id = ?').bind(cpm[1], pid, user.id).all() : { results: [] };
        const watching = !!(await env.DB.prepare("SELECT 1 AS x FROM watch WHERE user_id = ? AND kind = 'company' AND ref = ?").bind(user.id, cpm[1]).first());
        const vr = await env.DB.prepare("SELECT value, COUNT(DISTINCT user_id) AS n FROM company_rates WHERE company_id = ? AND topic = 'vinculo' GROUP BY value").bind(cpm[1]).all(); /* pessoas, não avaliações (a mesma pessoa em 2 locais conta 1) */
        const vt = vr.results.reduce((a, r) => a + r.n, 0);
        const vinculos = vt >= MIN_RATES ? { total: vt, ...Object.fromEntries([1, 2, 3, 4].map((k) => [k, Math.round(((vr.results.find((r) => r.value === k) || { n: 0 }).n / vt) * 100)])) } : null;
        const cdl = (await hasMural(env)) ? await muralDe(env, 'company_id', c.id) : null;
        const delays = cdl ? { ...cdl, ...((await muralLocaisDaEmpresa(env, [c.id])).get(c.id) || { locais: [], outros: 0 }) } : null;
        return json({ company: { ...c, raters, geral: sm.geral, crit: sm.crit }, delays, vinculos, topics: sm.topics, places: pls.results, mine: Object.fromEntries(mine.results.map((r) => [r.topic, r.value])), watching });
      }
      if (cpm && cpm[2] && m === 'PUT') {
        noEst(user);
        const b = await readJson(req);
        const topic = str(b.topic, 20), pid = String(b.place || '');
        if (!PAY.includes(topic) && !COMP_ONLY.includes(topic)) throw bad('Assunto inválido.');
        const c = await env.DB.prepare('SELECT name FROM companies WHERE id = ?').bind(cpm[1]).first();
        if (!c || !(await env.DB.prepare('SELECT 1 AS x FROM places WHERE id = ?').bind(pid).first())) throw new HttpError(404, 'Não encontrado.');
        if (b.value === null) { await env.DB.prepare('DELETE FROM company_rates WHERE company_id = ? AND place_id = ? AND user_id = ? AND topic = ?').bind(cpm[1], pid, user.id, topic).run(); return json({ ok: true }); }
        const v = Number(b.value);
        if (topic === 'vinculo' ? ![1, 2, 3, 4].includes(v) : ![1, 3, 5].includes(v)) throw bad('Nota inválida.');
        await rateLimit(env, 'company_rates', user.id, 150, DAY);
        const had = await env.DB.prepare('SELECT 1 AS x FROM company_rates WHERE company_id = ? AND place_id = ? AND user_id = ? AND topic = ?').bind(cpm[1], pid, user.id, topic).first();
        if (!had) await notifyWatchers(env, 'company', cpm[1], c.name, user.id);
        await env.DB.prepare('INSERT INTO company_rates (company_id, place_id, user_id, topic, value, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (company_id, place_id, user_id, topic) DO UPDATE SET value = excluded.value').bind(cpm[1], pid, user.id, topic, v, Date.now()).run();
        return json({ ok: true });
      }
      if (p === '/api/watch' && m === 'POST') {
        const b = await readJson(req);
        const kind = b.kind === 'company' ? 'company' : 'place', ref = String(b.id || '');
        if (!/^[0-9a-f-]{36}$/.test(ref)) throw bad('Inválido.');
        const del = await env.DB.prepare('DELETE FROM watch WHERE user_id = ? AND kind = ? AND ref = ?').bind(user.id, kind, ref).run();
        if (!del.meta.changes) {
          const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM watch WHERE user_id = ?').bind(user.id).first()).n;
          if (n >= 200) throw bad('Limite de locais acompanhados atingido.');
          await env.DB.prepare('INSERT OR IGNORE INTO watch (user_id, kind, ref, created_at) VALUES (?, ?, ?, ?)').bind(user.id, kind, ref, Date.now()).run();
        }
        return json({ watching: !del.meta.changes });
      }
      if (p === '/api/announcement' && m === 'POST') {
        if (!user.is_admin) throw new HttpError(403, 'Só a equipe do UniRad publica avisos oficiais.');
        const ab = await readJson(req), text = str(ab.text, 300);
        if (text.length < 3) throw bad('Escreva o aviso.');
        /* o mesmo envio repetido (toque duplo, tentar de novo) não avisa outra vez: o id da tentativa é a chave do aviso, e o lote
           inteiro volta atrás se ela já existir (nem dois pedidos ao mesmo tempo avisam duas vezes) */
        const acid = cidOf(ab), id = acid || crypto.randomUUID(), now = Date.now(), jaFoi = async () => !!acid && !!(await env.DB.prepare('SELECT 1 AS x FROM announcements WHERE id = ?').bind(id).first());
        if (await jaFoi()) return json({ ok: true, dup: true });
        try { await env.DB.batch([
          env.DB.prepare('UPDATE announcements SET active = 0 WHERE active = 1'),
          env.DB.prepare('INSERT INTO announcements (id, text, created_at, active) VALUES (?, ?, ?, 1)').bind(id, text, now),
          /* aviso fixo: notificação para TODOS (inclusive quem publicou). Aviso anterior ainda não lido vira o novo (sem acumular). */
          env.DB.prepare("UPDATE notifications SET ref = ?, snippet = ?, created_at = ?, n = 1 WHERE type = 'announce' AND read = 0").bind(id, text, now),
          env.DB.prepare("INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) SELECT lower(hex(randomblob(16))), u.id, 'announce', NULL, 'UniRad', ?, ?, 1, ?, 0 FROM users u WHERE u.suspended = 0 AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.type = 'announce' AND n.ref = ?)").bind(id, text, now, id),
          poeFila(env, 'announce', now, '/?go=aviso', text)
        ]); } catch (e) { if (await jaFoi()) return json({ ok: true, dup: true }); throw e; }
        /* alerta no celular para quem ativou "Avisos no celular" */
        await mandaFila(env);
        return json({ ok: true }, 201);
      }
      if (p === '/api/announcement' && m === 'DELETE') {
        if (!user.is_admin) throw new HttpError(403, 'Só a equipe do UniRad remove avisos oficiais.');
        await env.DB.prepare('UPDATE announcements SET active = 0 WHERE active = 1').run();
        return json({ ok: true });
      }
      if (p.startsWith('/api/conselho/')) { const cr = await conselhoRelatos(req, env, user, p, m); if (cr) return cr; }
      const cv1 = p.match(/^\/api\/councils\/(conter|crtr-\d{1,2})$/);
      if (cv1 && m === 'GET') {
        /* nota de um conselho (para votar dentro do post ou do status compartilhado): mesma conta da lista, para qualquer
           CRTR; "pode" diz se esta pessoa pode avaliar (CONTER ou o CRTR da região dela, e nunca estudante).
           Lê pela chave (council, user_id, topic) de council_rates: as linhas daquele conselho. */
        const id = cv1[1];
        const rs = await env.DB.prepare('SELECT council AS place_id, topic, COUNT(*) AS n, AVG(value) AS avg, SUM(value = 1) AS nao, SUM(value = 5) AS sim, SUM(value >= 4) AS bom FROM council_rates WHERE council = ? GROUP BY topic').bind(id).all();
        const sm = summarize(rs.results);
        /* percentual de cada assunto: quantos deram 4 ou 5 (bom ou ótimo); só com 3 respostas ou mais, como a nota */
        for (const r of rs.results) { const t = sm.topics[r.topic]; if (t) t.pct = t.visible ? Math.round((r.bom / r.n) * 100) : null; }
        const raters = (await env.DB.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM council_rates WHERE council = ?').bind(id).first()).n;
        const mine = await env.DB.prepare('SELECT topic, value FROM council_rates WHERE council = ? AND user_id = ?').bind(id, user.id).all();
        return json({ id, region: id === 'conter' ? null : Number(id.slice(5)), raters, geral: sm.geral, topics: sm.topics, mine: Object.fromEntries(mine.results.map((r) => [r.topic, r.value])), pode: user.role !== ROLE_EST && (id === 'conter' || id === `crtr-${user.region}`) });
      }
      if (p === '/api/councils' && m === 'GET') {
        const ids = ['conter', `crtr-${user.region}`];
        const out = [];
        for (const id of ids) {
          const rs = await env.DB.prepare('SELECT council AS place_id, topic, COUNT(*) AS n, AVG(value) AS avg, SUM(value = 1) AS nao, SUM(value = 5) AS sim FROM council_rates WHERE council = ? GROUP BY topic').bind(id).all();
          const sm = summarize(rs.results);
          const raters = (await env.DB.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM council_rates WHERE council = ?').bind(id).first()).n;
          const mine = await env.DB.prepare('SELECT topic, value FROM council_rates WHERE council = ? AND user_id = ?').bind(id, user.id).all();
          out.push({ id, region: id === 'conter' ? null : user.region, raters, geral: sm.geral, crit: sm.crit, topics: sm.topics, mine: Object.fromEntries(mine.results.map((r) => [r.topic, r.value])) });
        }
        return json({ councils: out });
      }
      const cnm = p.match(/^\/api\/councils\/(conter|crtr-\d{1,2})\/rate$/);
      if (cnm && m === 'PUT') {
        noEst(user);
        if (cnm[1] !== 'conter' && cnm[1] !== `crtr-${user.region}`) throw new HttpError(403, 'Você só avalia o CRTR da sua região.');
        const b = await readJson(req);
        const topic = str(b.topic, 20);
        if (!COUNCIL.includes(topic)) throw bad('Assunto inválido.');
        if (b.value === null) { await env.DB.prepare('DELETE FROM council_rates WHERE council = ? AND user_id = ? AND topic = ?').bind(cnm[1], user.id, topic).run(); return json({ ok: true }); }
        const v = Number(b.value);
        if (![1, 2, 3, 4, 5].includes(v)) throw bad('Nota inválida.');
        await rateLimit(env, 'council_rates', user.id, 60, DAY);
        await env.DB.prepare('INSERT INTO council_rates (council, user_id, topic, value, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (council, user_id, topic) DO UPDATE SET value = excluded.value').bind(cnm[1], user.id, topic, v, Date.now()).run();
        return json({ ok: true });
      }
      if (p === '/api/demands' && m === 'GET') {
        const rs = await env.DB.prepare("SELECT d.id, d.body, d.text, d.created_at AS t, d.user_id = ? AS mine, (SELECT COUNT(*) FROM demand_support s WHERE s.demand_id = d.id) AS n, EXISTS (SELECT 1 FROM demand_support s WHERE s.demand_id = d.id AND s.user_id = ?) AS sup FROM demands d WHERE d.body IN ('conter', ?) ORDER BY n DESC, d.created_at DESC LIMIT 40").bind(user.id, user.id, `crtr-${user.region}`).all();
        return json({ demands: rs.results.map((r) => ({ id: r.id, body: r.body, text: r.text, t: r.t, mine: !!r.mine, n: r.n, sup: !!r.sup })) });
      }
      if (p === '/api/demands' && m === 'POST') {
        noEst(user);
        const b = await readJson(req);
        const body = b.body === 'conter' ? 'conter' : `crtr-${user.region}`;
        const text = str(b.text, 200).replace(/\s+/g, ' ');
        if (text.length < 10) throw bad('Escreva a cobrança com pelo menos 10 letras.');
        if (/https?:\/\//i.test(text)) throw bad('Não coloque links na cobrança.');
        let cid = cidOf(b); /* reenviar com o mesmo id não cria outra cobrança */
        if (cid) { const ex = await env.DB.prepare('SELECT user_id FROM demands WHERE id = ?').bind(cid).first(); if (ex && ex.user_id === user.id) return json({ id: cid, dup: true }, 200); if (ex) cid = null; }
        await rateLimit(env, 'demands', user.id, 3, DAY);
        const id = cid || crypto.randomUUID();
        await env.DB.batch([
          env.DB.prepare('INSERT INTO demands (id, body, user_id, text, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, body, user.id, text, Date.now()),
          env.DB.prepare('INSERT INTO demand_support (demand_id, user_id, created_at) VALUES (?, ?, ?)').bind(id, user.id, Date.now())
        ]);
        return json({ id }, 201);
      }
      const dmm = p.match(/^\/api\/demands\/([0-9a-f-]{36})(\/support)?$/);
      if (dmm && dmm[2] && m === 'POST') {
        noEst(user);
        const d = await env.DB.prepare("SELECT id FROM demands WHERE id = ? AND body IN ('conter', ?)").bind(dmm[1], `crtr-${user.region}`).first();
        if (!d) throw new HttpError(404, 'Cobrança não encontrada.');
        const del = await env.DB.prepare('DELETE FROM demand_support WHERE demand_id = ? AND user_id = ?').bind(dmm[1], user.id).run();
        if (!del.meta.changes) await env.DB.prepare('INSERT INTO demand_support (demand_id, user_id, created_at) VALUES (?, ?, ?)').bind(dmm[1], user.id, Date.now()).run();
        const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM demand_support WHERE demand_id = ?').bind(dmm[1]).first()).n;
        return json({ sup: !del.meta.changes, n });
      }
      if (dmm && !dmm[2] && m === 'DELETE') {
        const d = await env.DB.prepare('SELECT id FROM demands WHERE id = ? AND user_id = ?').bind(dmm[1], user.id).first();
        if (!d) throw new HttpError(404, 'Cobrança não encontrada.');
        await env.DB.batch([env.DB.prepare('DELETE FROM demand_support WHERE demand_id = ?').bind(dmm[1]), env.DB.prepare('DELETE FROM demands WHERE id = ?').bind(dmm[1])]);
        return json({ ok: true });
      }
      /* data em que cada projeto de lei foi conferido (só leitura): 2 linhas, pela chave. Sem a tabela, o app usa a data escrita nele */
      if (p === '/api/leis' && m === 'GET') {
        const r = await env.DB.prepare('SELECT id, conferido_em FROM projetos_lei WHERE id IN (?, ?)').bind(...LEIS).all().catch(() => null);
        return json({ ok: !!r, datas: Object.fromEntries(((r && r.results) || []).map((x) => [x.id, x.conferido_em])) });
      }
      if (p === '/api/union' && m === 'GET') {
        const [c, mine] = await Promise.all([env.DB.prepare('SELECT COUNT(*) AS n FROM union_support').first(), env.DB.prepare('SELECT 1 AS x FROM union_support WHERE user_id = ?').bind(user.id).first()]);
        return json({ count: c.n, mine: !!mine });
      }
      if (p === '/api/union' && m === 'POST') {
        const del = await env.DB.prepare('DELETE FROM union_support WHERE user_id = ?').bind(user.id).run();
        if (!del.meta.changes) await env.DB.prepare('INSERT OR IGNORE INTO union_support (user_id, created_at) VALUES (?, ?)').bind(user.id, Date.now()).run();
        return json({ ok: true });
      }
      if (p === '/api/ofc/unlock' && m === 'GET') {
        if (!user.is_admin) throw new HttpError(403, 'Só o fundador atua como UniRad.');
        const t = getCookie(req, 'unirad_ofc');
        const r = t ? await env.DB.prepare('SELECT expires_at FROM sessions WHERE token_hash = ? AND user_id = ? AND expires_at > ?').bind(await sha256(t), 'ofc:' + user.id, Date.now()).first() : null;
        return json({ unlocked: !!r, until: r ? r.expires_at : null });
      }
      if (p === '/api/ofc/unlock' && m === 'POST') {
        if (!user.is_admin) throw new HttpError(403, 'Só o fundador atua como UniRad.');
        if (!(await pwAllow(env, 'ofc:' + user.id, 5, 15 * 60000))) throw new HttpError(429, 'Muitas tentativas. Aguarde 15 minutos.');
        const b = await readJson(req);
        const row = await env.DB.prepare('SELECT pass_hash, pass_salt FROM users WHERE id = ?').bind(user.id).first();
        if (!row || !timingSafeEqual(await hashPassword(String(b.password ?? ''), row.pass_salt), row.pass_hash)) throw new HttpError(401, 'Senha incorreta.');
        const token = toHex(crypto.getRandomValues(new Uint8Array(32))), until = Date.now() + OFC_UNLOCK;
        await env.DB.batch([
          env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind('ofc:' + user.id), /* no máximo uma linha por fundador */
          env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), 'ofc:' + user.id, until)
        ]);
        return json({ unlocked: true, until }, 200, { 'set-cookie': `unirad_ofc=${token}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${OFC_UNLOCK / 1000}` });
      }
      if (p === '/api/notifications' && m === 'GET') {
        /* caixa do UniRad (?box=unirad): só para o fundador; mesma consulta, com o dono 'unirad' */
        const box = url.searchParams.get('box') === OFC ? OFC : user.id;
        if (box === OFC && !user.is_admin) throw new HttpError(403, 'Só o fundador vê a caixa do UniRad.');
        const agora = Date.now(); /* antes de ler: ao sair da tela, só o que já existia nesta hora é marcado como lido */
        /* uma consulta só: as minhas e (para o fundador) as do UniRad, pelo mesmo índice */
        const un = await env.DB.prepare(`SELECT SUM(n.user_id != 'unirad') AS n, SUM(n.user_id = 'unirad') AS o, ${NOVOS}, GROUP_CONCAT(CASE WHEN n.type = 'titulo' THEN n.ref END) AS t FROM notifications n WHERE n.user_id IN (?, ?) AND n.read = 0 AND ${NOTIF_OK}`).bind(user.id, user.is_admin ? OFC : user.id, user.id, user.id).first(), tn = un.t ? { titNovos: un.t } : {}; /* títulos novos ainda não vistos: o app solta o confete uma vez */
        const unread = un.n | 0, ofcUnread = un.o | 0;
        if (url.searchParams.get('count')) {
          /* mensagens não lidas: só recalcula quando chegou conversa nova desde a última conta (?dl = hora que o app já conhece; 2 linhas lidas) */
          const dl = Number(url.searchParams.get('dl')) || 0;
          if (dl) {
            const lx = await env.DB.prepare('SELECT MAX(x) AS last FROM (SELECT MAX(last_at) AS x FROM convs WHERE user_a = ?1 UNION ALL SELECT MAX(last_at) FROM convs WHERE user_b = ?1)').bind(user.id).first();
            if (((lx && lx.last) || 0) === dl) return json({ unread, novosC: un.nc | 0, novosR: un.nr | 0, ofcUnread, ...tn, dmsIgual: true, dl, ...(user.is_admin ? { ofcDms: await unreadDms(env, OFC).catch(() => 0) } : {}) });
          }
          const lx2 = await env.DB.prepare('SELECT MAX(x) AS last FROM (SELECT MAX(last_at) AS x FROM convs WHERE user_a = ?1 UNION ALL SELECT MAX(last_at) FROM convs WHERE user_b = ?1)').bind(user.id).first();
          return json({ unread, novosC: un.nc | 0, novosR: un.nr | 0, ofcUnread, ...tn, dl: (lx2 && lx2.last) || 0, dms: await unreadDms(env, user.id).catch(() => 0), ...(user.is_admin ? { ofcDms: await unreadDms(env, OFC).catch(() => 0) } : {}) });
        }
        const rows = await env.DB.prepare('SELECT n.id, n.type, n.actor_id, n.actor_name, n.ref, n.snippet, n.n, n.created_at, n.read, u.name AS uname, u.avatar AS uavatar, u.verified AS uver, u.anon_default AS uanon, (u.role = \'' + ROLE_EST + '\') AS uest, ' + VERDE('u') + ' AS uverde FROM notifications n LEFT JOIN users u ON u.id = n.actor_id WHERE n.user_id = ? AND ' + NOTIF_OK + ' ORDER BY n.created_at DESC LIMIT 40').bind(box, user.id, user.id).all();
        /* raio no comentário: o aviso guarda o id do comentário; achamos o post dele para o toque abrir lá */
        const cids = rows.results.filter((r) => CLIKE_N.includes(r.type) && r.ref).map((r) => r.ref);
        const cpost = new Map();
        if (cids.length) { try { const cr = await env.DB.prepare(`SELECT id, post_id FROM comments WHERE id IN (${cids.map(() => '?').join(',')})`).bind(...cids).all(); for (const c of cr.results) cpost.set(c.id, c.post_id); } catch { /* sem destino: o aviso só informa */ } }
        for (const r of rows.results) if (CLIKE_N.includes(r.type)) { r.cref = r.ref; r.ref = cpost.get(r.ref) || null; }
        /* tela de notificações (?full=1): miniatura, segunda pessoa dos grupos e "Seguir de volta". A coluna do computador não pede: nada a mais ao abrir o app */
        const full = url.searchParams.get('full') === '1';
        /* em qual post foi: trecho do post nos avisos de comentário, resposta e menção */
        const PTYPES = ['colab', 'comment', 'reply', 'mention', 'like', 'haha', 'repost'];
        const pids = [...new Set(rows.results.filter((r) => (PTYPES.includes(r.type) || (full && CLIKE_N.includes(r.type))) && r.ref).map((r) => r.ref))];
        const pan = new Set(), ptext = new Map(), panon = new Map(), pimg = new Map(); let pok = !pids.length;
        if (pids.length) { try { const pr = await env.DB.prepare(`SELECT id, text, anon, official, user_id, image FROM posts WHERE id IN (${pids.map(() => '?').join(',')})`).bind(...pids).all(); for (const x of pr.results) { ptext.set(x.id, String(x.text).replace(/\s+/g, ' ').slice(0, 60)); if (x.image) pimg.set(x.id, x.image); if (x.official) pimg.set(x.id, pimg.get(x.id) || ''); if (x.anon && !x.official) panon.set(x.id, x.user_id); } for (const x of await titulosDe(env, pids.filter((x) => !ptext.has(x)))) { ptext.set(x.id, x.titulo); pan.add(x.id); pimg.set(x.id, x.imagem); } pok = true; } catch { /* sem trecho: o aviso continua igual */ } }
        /* post ou comentário já apagado: o aviso fica, mas sem o trecho do texto apagado (vale também para avisos antigos) */
        for (const r of rows.results) if (pok && ((PTYPES.includes(r.type) && r.ref && !ptext.has(r.ref)) || (CLIKE_N.includes(r.type) && !r.ref))) r.snippet = '';
        /* convite de colaborador: o estado de cada um (chave da tabela), só quando há aviso de convite na lista */
        const cbSt = await estadosDe(env, [box], [...new Set(rows.results.filter((r) => r.type === 'colab' && r.ref).map((r) => r.ref))]).catch(() => new Map());
        /* menção feita pelo próprio post anônimo nunca mostra quem escreveu (vale também para avisos antigos).
           Menção feita num comentário com nome, dentro desse post, continua mostrando quem comentou. */
        const hideWho = (r) => ANON_NOTIF.includes(r.type) || (r.type === 'mention' && panon.get(r.ref) === r.actor_id);
        /* caixa do UniRad: também os últimos comentários nos posts do UniRad (inclusive os de antes da caixa existir),
           lidos na hora, só quando o fundador abre esta aba; nada é gravado */
        /* tela de notificações: quem curtiu aparece só aqui, para o autor do post ou do comentário (o aviso é só dele).
           Em qualquer outro lugar o raio continua anônimo. */
        const RAIO_N = ['like', 'clike', 'haha', 'chaha'], hideWho2 = (r) => (RAIO_N.includes(r.type) ? false : hideWho(r));
        /* quem está em modo anônimo: igual à lista "Quem deu raio" (listLikers), sem id, nome nem foto */
        const anonRaio = (r) => RAIO_N.includes(r.type) && !!r.uanon;
        /* aviso de comentário, resposta ou menção anônimos: só a hora cheia (o minuto exato não sai do servidor) */
        const anonN = (r) => (r.type === 'stmention' && !r.actor_id) || ['comment', 'reply', 'mention'].includes(r.type) && (!r.actor_id || (r.type === 'mention' && panon.get(r.ref) === r.actor_id));
        /* segunda pessoa dos avisos agrupados (2 fotos): uma leitura curta por grupo, só na tela de notificações */
        const second = new Map(), ifollow = new Map(), reqSt = new Map();
        if (full) {
          const gs = rows.results.filter((r) => r.n > 1 && r.actor_id && ((((r.type === 'like' || r.type === 'haha') && r.ref) || (CLIKE_N.includes(r.type) && r.cref)) || (r.type === 'comment' && r.ref))).slice(0, 10);
          if (gs.length) {
            const hq = (r) => (r.type === 'haha' || r.type === 'chaha' ? " AND l.reaction = 'haha'" : '');
            const q = gs.map((r) => r.type === 'like' || r.type === 'haha' ? `SELECT * FROM (SELECT ? AS k, u.id, u.name, u.avatar, ${SELO_COL('u')} AS sel FROM likes l JOIN users u ON u.id = l.user_id WHERE l.post_id = ? AND l.user_id != ? AND u.suspended = 0 AND u.anon_default = 0${hq(r)} LIMIT 1)`
              : CLIKE_N.includes(r.type) ? `SELECT * FROM (SELECT ? AS k, u.id, u.name, u.avatar, ${SELO_COL('u')} AS sel FROM comment_likes l JOIN users u ON u.id = l.user_id WHERE l.comment_id = ? AND l.user_id != ? AND u.suspended = 0 AND u.anon_default = 0${hq(r)} LIMIT 1)`
              : `SELECT * FROM (SELECT ? AS k, u.id, u.name, u.avatar, ${SELO_COL('u')} AS sel FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id = ? AND c.user_id != ? AND c.anon = 0 ORDER BY c.created_at DESC LIMIT 1)`).join(' UNION ALL ');
            try { const sr = await env.DB.prepare(q).bind(...gs.flatMap((r) => [r.id, CLIKE_N.includes(r.type) ? r.cref : r.ref, r.actor_id])).all(); for (const x of sr.results) second.set(x.k, { id: x.id, name: x.name, avatar: x.avatar || null, ...(x.id === OFC ? { official: true } : seloDe(x.sel)) }); } catch { /* sem a segunda foto: fica uma só */ }
          }
          const fa = [...new Set(rows.results.filter((r) => ['follow', 'followback', 'approved', 'request'].includes(r.type) && r.actor_id).map((r) => r.actor_id))];
          /* pedido para seguir: o aviso mostra Aprovar e Recusar enquanto o pedido está aberto; aprovado, vira "começou a seguir você";
             recusado (ou cancelado), só o resultado. Uma leitura curta pela chave (follower_id, followee_id), só na tela de notificações */
          const ra = [...new Set(rows.results.filter((r) => r.type === 'request' && r.actor_id).map((r) => r.actor_id))];
          if (ra.length) { try { const rr = await env.DB.prepare(`SELECT follower_id, status FROM follows WHERE followee_id = ? AND follower_id IN (${ra.map(() => '?').join(',')})`).bind(box, ...ra).all(); for (const x of rr.results) reqSt.set(x.follower_id, x.status === 'pending' ? 'pending' : 'ok'); } catch { /* sem o estado: aviso sem botões */ } }
          if (fa.length) { try { const fr = await env.DB.prepare(`SELECT followee_id, status FROM follows WHERE follower_id = ? AND followee_id IN (${fa.map(() => '?').join(',')})`).bind(box, ...fa).all(); for (const x of fr.results) ifollow.set(x.followee_id, x.status === 'pending' ? 'pending' : 'ok'); } catch { /* sem o estado: mostra "Seguir de volta" */ } }
        }
        let older;
        if (box === OFC) {
          const oc = await env.DB.prepare("SELECT c.id, c.post_id, c.anon, c.author_name, c.user_id, c.text, c.created_at, (SELECT avatar FROM users u WHERE u.id = c.user_id) AS avatar, substr(p.text, 1, 60) AS ptext, p.image AS pimage FROM comments c JOIN posts p ON p.id = c.post_id WHERE p.official = 1 AND c.user_id != 'unirad' ORDER BY c.created_at DESC LIMIT 30").all();
          /* cada comentário aparece uma vez só: o que já está num aviso acima (mesmo post, mesma pessoa, mesmo texto) sai desta lista.
             Num aviso agrupado ("Ana e mais 1 comentaram") só o último comentário aparece no aviso; os outros continuam aqui. Nada a mais é lido. */
          const shown = new Map();
          for (const r of rows.results) if ((r.type === 'comment' || r.type === 'reply') && r.ref && r.snippet) { const k = `${r.ref}|${r.actor_id || ''}|${r.snippet}`; shown.set(k, (shown.get(k) || 0) + 1); }
          const fresh = oc.results.filter((c) => { const k = `${c.post_id}|${c.anon ? '' : c.user_id}|${String(c.text).slice(0, 100)}`, q = shown.get(k) || 0; if (q) shown.set(k, q - 1); return !q; });
          /* miniatura igual à dos avisos: a foto do post ou, sem foto, a logo do UniRad */
          older = fresh.map((c) => ({ id: c.id, postId: c.post_id, author: c.anon ? 'Anônimo' : c.author_name, authorId: c.anon ? null : c.user_id, avatar: c.anon ? null : c.avatar || null, text: String(c.text || '').slice(0, 100), post: String(c.ptext || '').replace(/\s+/g, ' '), thumb: c.pimage || 'unirad', ...quando(c.anon, c.created_at) }));
        }
        return json({ agora, unread: box === OFC ? ofcUnread : unread, ofcUnread, older, items: rows.results.map((r) => ({ id: r.id, type: r.type, actorId: hideWho(r) ? null : r.actor_id, actorName: hideWho(r) ? null : r.uname || r.actor_name || null, actorAvatar: hideWho(r) ? null : r.uavatar || null, ...(full ? { who: hideWho2(r) || (r.type === 'stmention' && !r.actor_id) ? null : anonRaio(r) ? { anon: true, name: nomeAnon({ scope: 'regiao' }, !!r.uest) } : { id: r.actor_id, name: r.uname || r.actor_name || null, avatar: r.uavatar || null, verified: !!r.uver, ...(r.uest ? { student: true } : {}), ...(r.uverde ? { verde: r.uverde } : {}) }, who2: second.get(r.id) || null, thumb: r.ref && pimg.has(r.ref) ? pimg.get(r.ref) || 'unirad' : null, pt: r.ref && ['like', 'clike', 'haha', 'chaha', 'repost', 'comment', 'reply', 'mention', 'colab'].includes(r.type) ? ptext.get(r.ref) || '' : '', ...(r.type === 'colab' ? { st: ptext.has(r.ref) ? estadoDo(cbSt.get(`${r.ref}|${box}`), r.created_at) : 'canc' } : {}), following: (!anonRaio(r) && ifollow.get(r.actor_id)) || null, ...(r.type === 'request' ? { req: reqSt.get(r.actor_id) || 'none' } : {}) } : {}), ref: ['colab', 'cvint', 'msgreact', 'dmfig', 'welcome', 'stmention', 'mention', 'like', 'clike', 'haha', 'chaha', 'repost', 'comment', 'reply', 'official', 'novidade', 'qdesafio', 'qdvez', 'qdres', 'titulo'].includes(r.type) ? r.ref : null /* desafio: o código abre o desafio ao tocar no aviso */, text: r.type === 'quiz' ? quizTx(r.snippet) : textFor(r.type, hideWho(r) ? null : r.actor_name, r.n, pan.has(r.ref)), ...(pan.has(r.ref) ? { an: true } : {}), snippet: r.snippet || '', n: r.n || 1, post: ['comment', 'reply', 'mention'].includes(r.type) ? ptext.get(r.ref) || '' : '', ...quando(anonN(r), r.created_at), read: !!r.read })) });
      }
      if (p === '/api/notifications/read' && m === 'POST') {
        const box = url.searchParams.get('box') === OFC && user.is_admin ? OFC : user.id;
        /* ate: a hora em que a tela foi lida. O que chegou depois continua novo */
        const ate = Number(url.searchParams.get('ate')) || Date.now() + 60000;
        await env.DB.prepare('UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0 AND created_at <= ?').bind(box, ate).run();
        return json({ ok: true });
      }
      if (p === '/api/push/key' && m === 'GET') return json({ key: (await getVapid(env)).pub });
      if (p === '/api/push/subscribe' && m === 'POST') {
        const b = await readJson(req);
        const ep = str(b.endpoint, 600), k = b.keys || {};
        if (!pushHostOk(ep) || !/^[\w-]{80,100}$/.test(String(k.p256dh || '')) || !/^[\w-]{16,30}$/.test(String(k.auth || ''))) throw bad('Assinatura inválida.');
        const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM push_subs WHERE user_id = ?').bind(user.id).first()).n;
        if (n >= 10) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = (SELECT endpoint FROM push_subs WHERE user_id = ? ORDER BY created_at ASC LIMIT 1)').bind(user.id).run();
        await env.DB.prepare('INSERT OR REPLACE INTO push_subs (endpoint, user_id, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)').bind(ep, user.id, String(k.p256dh), String(k.auth), Date.now()).run();
        return json({ ok: true });
      }
      /* o aparelho perdeu a ligação: pode refazer sozinho? Só se a conta ainda tem um celular ligado que não se renova há 2 dias (quem desligou não tem) */
      if (p === '/api/push/estado' && m === 'GET') { const x = await env.DB.prepare('SELECT MAX(created_at) AS t FROM push_subs WHERE user_id = ?').bind(user.id).first(); return json({ renova: !!(x && x.t && x.t < Date.now() - 2 * DAY) }); }
      if (p === '/api/push/unsubscribe' && m === 'POST') {
        const ep = str((await readJson(req)).endpoint, 600);
        await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?').bind(ep, user.id).run();
        return json({ ok: true });
      }
      if (p === '/api/follow-requests' && m === 'GET') {
        /* sem ?lista: a primeira página das três. Com ?lista=requests|followers|following e ?antes: a página seguinte só daquela. */
        const so = url.searchParams.get('lista'), quais = { requests: ['followers', 'pending'], followers: ['followers', 'ok'], following: ['following', 'ok'] };
        if (so && !Object.hasOwn(quais, so)) throw bad('Lista inválida.');
        const ks = so ? [so] : Object.keys(quais);
        const [rings, ...pg] = await Promise.all([storyRings(env, user), ...ks.map((k) => seguePag(env, user, user.id, quais[k][0], quais[k][1], url))]);
        const out = { next: {} };
        ks.forEach((k, i) => { out[k] = withRing(pg[i].l.map((x) => ({ id: x.id, name: x.name, avatar: x.avatar, ...seloDe(x.sel) })), rings); out.next[k] = pg[i].next; });
        return json(out);
      }
      const frm = p.match(/^\/api\/follow-requests\/([0-9a-f-]{36})$/);
      if (frm && m === 'POST') {
        const act = (await readJson(req)).action;
        if (act === 'approve') {
          if (await blockedPair(env, user.id, frm[1])) throw new HttpError(404, 'Pedido não encontrado.');
          const r = await env.DB.prepare("UPDATE follows SET status = 'ok' WHERE follower_id = ? AND followee_id = ? AND status = 'pending'").bind(frm[1], user.id).run();
          if (r.meta.changes) await notify(env, { to: frm[1], type: 'approved', actorId: user.id, actorName: user.name });
        }
        else if (act === 'decline' || act === 'remove') { await env.DB.prepare('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?').bind(frm[1], user.id).run(); if (act === 'remove') await env.DB.batch(avisosDeSeguir(env, frm[1], user.id)); } /* recusar: o aviso fica, mostrando o resultado */
        else throw bad('Ação inválida.');
        return json({ ok: true });
      }

      const crm = p.match(/^\/api\/comments\/([0-9a-f-]{36})\/report$/);
      if (crm && m === 'POST') {
        const co = await env.DB.prepare('SELECT user_id, post_id, text, anon, (SELECT name FROM users u WHERE u.id = comments.user_id) AS uname, (SELECT text FROM posts p WHERE p.id = comments.post_id) AS ptext FROM comments WHERE id = ?').bind(crm[1]).first();
        if (!co) throw new HttpError(404, 'Comentário não encontrado.');
        await seePost(env, user, co.post_id);
        if (co.user_id === user.id) throw bad('Você não pode denunciar o próprio comentário.');
        const why = await denWhy(req);
        const nova = await env.DB.prepare('INSERT OR IGNORE INTO comment_reports (comment_id, user_id, created_at) VALUES (?, ?, ?)').bind(crm[1], eu(user), Date.now()).run();
        /* com motivo, vai para a lista de denúncias do Painel (antes o comentário só aparecia lá depois de apagado) */
        if (why && nova.meta.changes) await reportRow(env, 'comentario', crm[1], eu(user), co.user_id, `[Motivo: ${why}]\n[Denúncia de comentário]\nAutor: ${whoWrote(co.anon, co.uname)}\n${co.ptext == null ? 'Em um anúncio' : `No post: ${cut(String(co.ptext).replace(/\s+/g, ' '), 120)}`}\nComentário: ${co.text}`, false).run();
        return json({ ok: true });
      }
      if (p === '/api/suggestions' && m === 'GET') return await suggestions(env, user);
      if (p === '/api/people' && m === 'GET') {
        const off = Math.max(0, Math.min(5000, Number(url.searchParams.get('offset')) || 0));
        const rs = await env.DB.prepare(`SELECT u.id, u.name, u.role, u.region, u.avatar, u.verified, ${VERDE('u')} AS verde, u.created_at,
            (SELECT f.status FROM follows f WHERE f.follower_id = ?1 AND f.followee_id = u.id) AS st
          FROM users u WHERE u.suspended = 0 AND u.id != ?1 AND u.is_admin = 0
            AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ?1 AND k.blocked_id = u.id) OR (k.blocker_id = u.id AND k.blocked_id = ?1))
          ORDER BY u.created_at DESC LIMIT 31 OFFSET ?2`).bind(user.id, off).all();
        const rows = rs.results.slice(0, 30);
        return json({ people: withRing(rows.map((u) => ({ id: u.id, name: u.name, role: u.role, region: u.region, avatar: u.avatar || '', verified: !!u.verified, ...(u.verde ? { verde: u.verde } : {}), student: u.role === ROLE_EST, state: u.st || 'none', isNew: Date.now() - u.created_at < 7 * 864e5 })), await storyRings(env, user)), more: rs.results.length > 30 });
      }
      if (p === '/api/search' && m === 'GET') return await searchAll(url, env, user);
      if (p === '/api/mention-suggest' && m === 'GET') return await mentionSuggest(url, env, user);
      if (p === '/api/trending' && m === 'GET') return await trending(env, user);
      if (p === '/api/events' && m === 'GET') return await listEvents(url, env, user);
      if (p === '/api/events' && m === 'POST') return await createEvent(req, env, user);
      if (p.startsWith('/api/events/')) { const er = await eventRoutes(req, env, user, p, m); if (er) return er; }
      if (p === '/api/feedback' && m === 'POST') {
        const b = await readJson(req);
        const kind = b.kind === 'sugestao' ? 'sugestao' : 'bug', text = str(b.text, 500);
        if (text.length < 5) throw bad('Conte um pouco mais, em pelo menos uma frase.');
        await rateLimit(env, 'feedback', user.id, 5, DAY);
        if (text === DEST_PEDIDO && (await hasCursos(env))) { await pedeDestaque(env, user, HttpError); return json({ ok: true }, 201); } /* vai para Painel › Cursos › Pedidos de Destaque */
        await env.DB.prepare('INSERT INTO feedback (id, user_id, kind, text, done, created_at) VALUES (?, ?, ?, ?, 0, ?)').bind(crypto.randomUUID(), user.id, kind, text, Date.now()).run();
        return json({ ok: true }, 201);
      }
      if (p === '/api/communities' && m === 'GET') return await listCommunities(url, env, user);
      if (p === '/api/communities' && m === 'POST') return await createCommunity(req, env, user);
      if (p.startsWith('/api/communities/')) { const cr = await communityRoutes(req, env, user, url, p, m); if (cr) return cr; }
      const cmm = p.match(/^\/api\/comments\/([0-9a-f-]{36})$/);
      const clm = p.match(/^\/api\/comments\/([0-9a-f-]{36})\/like$/);
      if (clm && m === 'POST') {
        const ex = await env.DB.prepare(`SELECT post_id, user_id, anon${(await hasAnCom(env)) ? ', tirado_por' : ''} FROM comments WHERE id = ?`).bind(clm[1]).first();
        if (!ex || ex.tirado_por) throw new HttpError(404, 'Comentário não encontrado.');
        await limit(env, 'lk', user.id);
        const cuid = (await actingOfc(req, env, user)) ? OFC : user.id; /* atuando como UniRad, o raio é da conta oficial */
        /* corpo { reaction }: raio, 😂 ou outro emoji; uma reação por pessoa: a mesma de novo tira, a outra troca */
        let crx = 'raio', con = null; /* con: como o "on" do raio do post */
        try { const b = await req.json(); if (b) crx = rxDe(b.reaction) || 'raio'; con = rxLiga(b); } catch { /* sem corpo = raio */ }
        const cur = await env.DB.prepare('SELECT reaction FROM comment_likes WHERE comment_id = ? AND user_id = ?').bind(clm[1], cuid).first();
        if (con === false ? !cur : con && cur && cur.reaction === crx) return json({ ok: true });
        if (con === false || (cur && cur.reaction === crx)) await env.DB.prepare('DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?').bind(clm[1], cuid).run().then(() => acertaAviso(env, 'coment', clm[1]).catch(() => {}));
        else {
          await seePost(env, user, ex.post_id); /* tirar o raio sempre pode; dar ou trocar, só quem vê o post */
          if (!ex.anon && (await blockedPair(env, user.id, ex.user_id))) throw new HttpError(404, 'Comentário não encontrado.');
          if (cur) await env.DB.prepare('UPDATE comment_likes SET reaction = ? WHERE comment_id = ? AND user_id = ?').bind(crx, clm[1], cuid).run().then(() => acertaAviso(env, 'coment', clm[1]).catch(() => {}));
          else await env.DB.prepare('INSERT OR IGNORE INTO comment_likes (comment_id, user_id, reaction) VALUES (?, ?, ?)').bind(clm[1], cuid, crx).run();
          /* raio novo avisa como antes; 😂 avisa ao chegar ou ao trocar para ele */
          const co = !cur || crx === 'haha' ? await env.DB.prepare('SELECT user_id, text FROM comments WHERE id = ?').bind(clm[1]).first() : null;
          if (co) await notify(env, { to: co.user_id, type: crx === 'haha' ? 'chaha' : 'clike', actorId: cuid, ref: clm[1], snippet: figDoTexto(co.text) ? figSnippet(figDoTexto(co.text)) : co.text, by: cuid, go: `post:${ex.post_id}:${clm[1]}` });
        }
        return json({ ok: true });
      }
      if (cmm && m === 'PATCH') {
        const asOfc = await actingOfc(req, env, user);
        const text = str((await readJson(req)).text, COMENTARIO_MAX);
        if (!text) throw bad('Escreva um comentário.');
        if (FIG_MARCA.test(text) || FIG_MARCA.test(String((await env.DB.prepare('SELECT text FROM comments WHERE id = ?').bind(cmm[1]).first() || {}).text || ''))) throw bad('Comentário com figurinha não pode ser editado.');
        const ce = await env.DB.prepare('SELECT id, post_id, user_id FROM comments WHERE id = ?').bind(cmm[1]).first(); if (ce && [user.id, asOfc ? OFC : user.id].includes(ce.user_id)) await avisoEditado(env, ce, text).catch(() => {});
        const r = await env.DB.prepare(`UPDATE comments SET text = ? WHERE id = ? AND user_id IN (?, ?)${(await hasAnCom(env)) ? ' AND tirado_por IS NULL' : ''}`).bind(text, cmm[1], user.id, asOfc ? OFC : user.id).run();
        if (!r.meta.changes) throw new HttpError(404, 'Comentário não encontrado.');
        return json({ ok: true });
      }
      if (cmm && m === 'DELETE') {
        const asOfc = await actingOfc(req, env, user);
        const own = await env.DB.prepare('SELECT id, post_id FROM comments WHERE id = ? AND user_id IN (?, ?)').bind(cmm[1], user.id, asOfc ? OFC : user.id).first();
        if (!own || ((await hasAnCom(env)) && (await respostasDeOutros(env, own.id, asOfc ? OFC : user.id)))) { const t = await tiraComentario(env, user, cmm[1], !!own); if (t) return json({ ok: true, tirado: t }); }
        if (!own) throw new HttpError(404, 'Comentário não encontrado.');
        await keepReportedComments(env, 'SELECT id FROM comments WHERE id = ? OR parent_id = ?', [own.id, own.id], 'Apagado pelo autor');
        const fora = (await env.DB.prepare('SELECT id FROM comments WHERE post_id = ? AND (id = ? OR parent_id = ?)').bind(own.post_id, own.id, own.id).all()).results.map((x) => x.id);
        await env.DB.batch([
          ...(await avisosDoComentario(env, own.post_id, fora)), /* o aviso do comentário e os das respostas saem junto */
          env.DB.prepare('DELETE FROM comment_likes WHERE comment_id = ? OR comment_id IN (SELECT id FROM comments WHERE parent_id = ?)').bind(own.id, own.id),
          env.DB.prepare('DELETE FROM comment_reports WHERE comment_id = ? OR comment_id IN (SELECT id FROM comments WHERE parent_id = ?)').bind(own.id, own.id),
          ...((await hasMelhor(env)) ? [env.DB.prepare('DELETE FROM melhores WHERE post_id = ? AND comment_id = ?').bind(own.post_id, own.id)] : []), /* apagou a melhor resposta: a dúvida volta a ficar aberta */
          env.DB.prepare('DELETE FROM comments WHERE id = ? OR parent_id = ?').bind(own.id, own.id),
        ]).then((l) => totMuda(own.post_id, 'com', -l[l.length - 1].meta.changes));
        return json({ ok: true });
      }
      if (p.startsWith('/api/loja') || p.startsWith('/api/admin/loja')) { const lr = await lojaApi(req, env, user, url, p, m, { json, bad, readJson, HttpError }); if (lr) return lr; }
      if (p.startsWith('/api/admin/')) return await adminApi(req, env, user, p, m, url);
      if (p === '/api/stories' && m === 'GET') return await listStories(env, user, ctx, url.searchParams.get('v') === 'brasil');
      { const su = p.match(/^\/api\/stories\/user\/([0-9a-f-]{36}|unirad)$/); if (su && m === 'GET') return json({ group: await userStories(env, user, su[1]) }); }
      if (p === '/api/stories' && m === 'POST') return await createStory(req, env, user);
      { const vm = p.match(/^\/api\/stories\/vez\/([0-9a-f-]{36})(?:\/(denunciar))?$/); if (vm) return await vezApi(env, user, vm[1], vm[2] || '', m, url); }
      const sm = p.match(/^\/api\/stories\/([0-9a-f-]{36})(?:\/(view|toque|zap|views|vote|votes|deslize|contagem|comments|comments\/[0-9a-f-]{36}|denunciar|perguntas|perguntas\/[0-9a-f-]{36}(?:\/(?:ignorar|denunciar))?))?$/);
      if (sm) return await storyAction(env, user, sm[1], sm[2] || '', m, req);
      const pm = p.match(/^\/api\/posts\/([0-9a-f-]{36})(?:\/(like|likers|repost|comments|report|vote|save|pin|concurso|turbo|melhor|colab))?$/);
      if (pm) {
        const [, id, action] = pm;
        if (!action && m === 'DELETE') return await deletePost(env, user, id);
        if (!action && m === 'PATCH') {
          const b = await readJson(req);
          const text = str(b.text, 800);
          if (text.length < 3) throw bad('Escreva algo na publicação.');
          if (user.is_admin && await ehVotacao(env, id)) throw new HttpError(409, 'A pergunta de uma votação não muda depois de publicada.');
          const bu = await hasBusca(env), r = await env.DB.prepare(`UPDATE posts SET text = ?, edited_at = ?${bu ? ', busca = ?' : ''} WHERE id = ? AND user_id = ?`).bind(text, Date.now(), ...(bu ? [semAcento(text)] : []), id, user.id).run();
          if (!r.meta.changes) throw new HttpError(404, 'Publicação não encontrada.');
          await postEditado(env, id, user.id); /* era anúncio: volta para a conferência */
          const inComm = await env.DB.prepare('SELECT community_id AS c, anon, official FROM posts WHERE id = ?').bind(id).first();
          if (!inComm || !inComm.c) await saveTags(env, id, text, Date.now());
          if (inComm) await saveMentions(env, user, id, text, b.mentions, inComm.official ? 'UniRad' : inComm.anon ? null : user.name, !!inComm.official, true);
          return json({ ok: true });
        }
        if (action === 'save' && m === 'POST') {
          await limit(env, 'sv', user.id);
          const del = await env.DB.prepare('DELETE FROM saves WHERE user_id = ? AND post_id = ?').bind(eu(user), id).run();
          if (del.meta.changes) return json({ saved: false }); /* tirar dos salvos sempre pode */
          const ad = String((await req.json().catch(() => null) || {}).ad || '');
          await seePost(env, user, id);
          const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM saves WHERE user_id = ?').bind(eu(user)).first()).n;
          if (n >= 200) throw bad('Você chegou a 200 posts salvos. Remova alguns para salvar mais.');
          await env.DB.prepare('INSERT OR IGNORE INTO saves (user_id, post_id, created_at) VALUES (?, ?, ?)').bind(eu(user), id, Date.now()).run();
          if (ad) await interagiuCom(env, user, ad, id);
          return json({ saved: true });
        }
        if (action === 'like' && m === 'POST') return await toggleLike(env, user, id, req);
        if (action === 'colab' && (m === 'GET' || m === 'POST')) return await colabApi(req, env, user, id, { json, bad, HttpError, readJson, limit, seePost });
        if (action === 'likers' && m === 'GET') return await listLikers(env, user, id, url);
        if (action === 'repost' && m === 'POST') return await toggleRepost(env, user, id);
        if (action === 'pin' && m === 'POST') return await togglePin(env, user, id);
        if (action === 'melhor' && m === 'POST') return await marcarMelhor(env, user, id, await readJson(req));
        if (action === 'concurso' && m === 'POST') return await moverConcurso(env, user, id, await readJson(req));
        if (action === 'comments' && m === 'POST') return await addComment(req, env, user, id);
        if (action === 'comments' && m === 'GET') { /* "Ver mais comentários" */
          const ve = await seePost(env, user, id), an = ve.ad || (await anuncioDoPost(env, id)); if (an && an.sem_com) return json({ comments: [], total: 0, next: null });
          return json(await comentariosPag(env, user, id, String(url.searchParams.get('depois') || '').slice(0, 36), Math.min(CM_MAX, Math.max(1, Number(url.searchParams.get('n')) | 0 || CM_PAGINA))));
        }
        if (action === 'report' && m === 'POST') return await reportPost(req, env, user, id);
        if (action === 'turbo' && m === 'POST') return await turbinar(env, user, id);
        if (action === 'vote' && m === 'POST') return await votePoll(req, env, user, id);
      }
      throw new HttpError(404, 'Não encontrado.');
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error('erro', e && e.stack || e);
      return json({ error: 'Algo deu errado. Tente de novo.' }, 500);
    }
  }
}
