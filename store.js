/* Camada de dados do UniRad. Usa o servidor (/api) quando existe; senão cai no modo demonstração (só neste aparelho). */
import { CONFIG, LocalStore as L } from './data.js';

export class ApiError extends Error {}
/* SESSÃO VENCIDA: o servidor responde 401 com esta frase. O app abre o login por cima da tela e a pessoa volta para onde estava */
export const SESSAO_MSG = 'Entre para continuar.';
let aoVencer = null;
export const seVencer = (f) => { aoVencer = f; };
/* registro de falhas: avisa o app quando um pedido não teve resposta, demorou ou deu erro no servidor. Vai só a parte do app
   (ex.: posts/comments), nunca o endereço inteiro, que pode ter códigos ou o que a pessoa buscou */
let aoFalhar = null;
export const seFalhar = (f) => { aoFalhar = f; };
const alvoDe = (path) => { const s = path.split('?')[0].split('/').slice(1), ok = (x) => /^[a-z]{2,16}$/.test(x || ''); if (s[0] === 'status-video') return 'video'; return !ok(s[0]) ? 'outro' : s[0] === 'admin' && ok(s[1]) ? `admin/${s[1]}` : /^[0-9a-f-]{36}$/.test(s[1] || '') && ok(s[2]) ? `${s[0]}/${s[2]}` : s[0]; };
const anota = (method, path, e) => { try { if (aoFalhar && e && !e.sessao && !e.cancelado && (e.offline || e.status >= 500)) aoFalhar(method, alvoDe(path), e); } catch { /* nunca atrapalha */ } return e; };
function recusa(data, status, padrao) {
  const e = new ApiError((data && data.error) || padrao); e.status = status;
  if (status === 401 && e.message === SESSAO_MSG) { e.sessao = true; if (aoVencer) aoVencer(); }
  return e;
}
/* atuar como UniRad: cada pedido leva o cabeçalho; o servidor confere fundador + senha das últimas 24 h */
let atuar = false;
export const setAtuar = (v) => { atuar = !!v; };

/* INTERNET RUIM: quanto tempo o app espera uma resposta. Passou disso, para de esperar e avisa ("Demorou demais"). */
export const ESPERA_MS = 20000;
/* envio de foto e vídeo: o prazo cresce com o tamanho (conta uma internet bem fraca, de uns 20 KB por segundo), até 15 minutos */
export const prazoEnvio = (bytes) => Math.min(15 * 60000, 45000 + Math.round((bytes || 0) / 20));
const VIDEO_PARADO = 60000; /* o vídeo ficou esse tempo sem andar nada: também para */
const SEM_REDE = 'Sem conexão. Verifique a internet e tente de novo.', DEMOROU = 'Demorou demais. Tente de novo.';
const semRede = (demorou) => { const e = new ApiError(demorou ? DEMOROU : SEM_REDE); e.offline = true; if (demorou) e.demorou = true; return e; };

/* um pedido só. A resposta que chega pela metade conta como falha (antes virava "vazio") */
async function pede(method, path, body, ctl) {
  let res, txt;
  try {
    res = await fetch('/api' + path, {
      method,
      ...(path === '/censo/voto' || path.endsWith('/apoio') || path.endsWith('/view') ? { keepalive: true } : {}), /* o voto, o apoio e o "visto" do status saem mesmo se o app for fechado */
      credentials: 'same-origin',
      headers: body || atuar ? { ...(body ? { 'content-type': 'application/json' } : {}), ...(atuar ? { 'x-atuar': 'unirad' } : {}) } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl ? ctl.signal : undefined
    });
    txt = await res.text();
  } catch { throw semRede(ctl && ctl.signal.aborted); }
  let data = null;
  if (txt) { try { data = JSON.parse(txt); } catch { if (res.ok && /json/.test(res.headers.get('content-type') || '')) throw semRede(); } }
  if (!res.ok) throw recusa(data, res.status, 'Algo deu errado. Tente de novo.');
  return data;
}
const novoCtl = () => (typeof AbortController !== 'undefined' ? new AbortController() : null);
/* envio que passou do prazo: ele NÃO é cortado, porque pode ter chegado ao servidor. Fica aqui, e "tentar de novo" com o mesmo
   conteúdo espera (ou aproveita) o mesmo envio, em vez de mandar outro. Assim nada é criado nem desfeito duas vezes. */
const lentos = new Map();
async function manda(method, path, body) {
  const k = `${atuar ? 'u' : ''}${method} ${path} ${body ? JSON.stringify(body) : ''}`;
  let p = lentos.get(k);
  if (!p) { p = { ctl: novoCtl(), n: 0 }; p.r = pede(method, path, body, p.ctl); p.r.catch(() => {}); }
  let tm;
  const cedo = new Promise((_, no) => { tm = setTimeout(() => no(semRede(true)), ESPERA_MS); });
  try { const r = await Promise.race([p.r, cedo]); if (lentos.get(k) === p) lentos.delete(k); return r; }
  catch (e) {
    if (!e.demorou || (p.ctl && p.ctl.signal.aborted)) { if (lentos.get(k) === p) lentos.delete(k); throw e; }
    p.n += 1;
    if (p.n > 1) { lentos.delete(k); if (p.ctl) p.ctl.abort(); } /* 40 segundos parado: a conexão morreu; a próxima tentativa é um envio novo */
    else {
      lentos.set(k, p);
      p.r.then(() => setTimeout(() => { if (lentos.get(k) === p) lentos.delete(k); }, 120000), () => { if (lentos.get(k) === p) lentos.delete(k); });
    }
    throw e;
  } finally { clearTimeout(tm); }
}
/* timeout: prazo próprio de quem chama (o chat tem o dele). Sem prazo, vale ESPERA_MS, também para abrir as conversas; as ações do Painel têm 60 s e o envio de mensagem fica como era */
/* endereço com os parâmetros que têm valor */
const qs = (o) => { const u = new URLSearchParams(); for (const k in o) if (o[k] !== undefined && o[k] !== null && o[k] !== '') u.set(k, o[k]); const x = u.toString(); return x ? '?' + x : ''; };
async function call(method, path, body, timeout) { try { return await chama(method, path, body, timeout); } catch (e) { throw anota(method, path, e); } }
async function chama(method, path, body, timeout) {
  const livre = /^\/chats/.test(path) || (method !== 'GET' && path.startsWith('/admin'));
  if (!timeout && method !== 'GET' && !livre) return manda(method, path, body);
  /* o Painel tem um prazo mais folgado (o backup não tem): sem ele, o botão ficaria preso em "Enviando…" quando a conexão morre */
  const ms = timeout || (!livre ? ESPERA_MS : path.startsWith('/admin') && path !== '/admin/backup' ? 60000 : method === 'GET' ? ESPERA_MS : 0), ctl = ms ? novoCtl() : null, tm = ctl ? setTimeout(() => ctl.abort(), ms) : 0;
  try { return await pede(method, path, body, ctl); } finally { clearTimeout(tm); }
}

/* ENVIO DE FOTO E VÍDEO: tem prazo pelo tamanho e pode ser cancelado. Cada arquivo leva um código próprio: se a internet cair depois
   de o servidor guardar, tentar de novo não guarda outra cópia; e cancelar apaga o que tiver chegado. */
const envios = new Set(), codigos = new WeakMap();
const codDe = (blob) => { let c = codigos.get(blob); if (!c && globalThis.crypto && crypto.randomUUID) codigos.set(blob, c = crypto.randomUUID()); return c || ''; };
const cancelado = () => { const e = new ApiError('Envio cancelado.'); e.cancelado = true; return e; };

/* SAIR SEM INTERNET: o aparelho sai na hora. Fica guardado só o recado "falta encerrar" (nenhuma senha nem código), e a sessão é
   encerrada no servidor quando a internet voltar. Enquanto o recado existir, o app não usa a sessão antiga; entrar de novo apaga o recado. */
const SAIR = 'unirad_sair', SAIR_EP = 'unirad_sair_ep'; /* SAIR_EP: o endereço dos avisos deste aparelho, para o servidor desligar junto */
let sairMem = false, sairEp = '', saindo = null, sairCtl = null, sairT = 0;
const sairFalta = () => { try { return sairMem || localStorage.getItem(SAIR) === '1'; } catch { return sairMem; } };
const sairMarca = (on, ep) => { sairMem = on; sairEp = on ? ep || sairEp : ''; /* tocou duas vezes em Sair: o endereço do primeiro toque vale */ try { if (on) localStorage.setItem(SAIR, '1'); else localStorage.removeItem(SAIR); if (sairEp) localStorage.setItem(SAIR_EP, sairEp); else localStorage.removeItem(SAIR_EP); } catch { /* sem armazenamento: vale só com o app aberto */ } };
function encerra() {
  if (!sairFalta()) return Promise.resolve(true);
  if (saindo) return saindo;
  let ep = sairEp; try { ep = ep || localStorage.getItem(SAIR_EP) || ''; } catch { /* só com o app aberto */ }
  clearTimeout(sairT); sairCtl = novoCtl(); const c = sairCtl, tm = setTimeout(() => c && c.abort(), ESPERA_MS);
  saindo = fetch('/api/logout', { method: 'POST', credentials: 'same-origin', keepalive: true, ...(ep ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ep }) } : {}), signal: c ? c.signal : undefined })
    .then((r) => { if (!r.ok) throw new Error(); sairMarca(false); return true; })
    .catch(() => { sairT = setTimeout(encerra, 30000); return false; })
    .finally(() => { clearTimeout(tm); saindo = null; });
  return saindo;
}
/* antes de entrar ou de abrir o app: dá um tempo curto para encerrar a anterior; se não der, desiste desse pedido (uma resposta atrasada não pode derrubar a sessão nova) */
async function encerraAntes() {
  if (!sairFalta()) return;
  let tm; await Promise.race([encerra(), new Promise((r) => { tm = setTimeout(r, 6000); })]); clearTimeout(tm);
  if (saindo && sairCtl) { sairCtl.abort(); await saindo; }
  clearTimeout(sairT);
}
async function entra(path, d) { await encerraAntes(); const r = await call('POST', path, d); sairMarca(false); return r.user; }
if (typeof window !== 'undefined') window.addEventListener('online', () => { encerra(); });

const api = {
  mode: 'api',
  async init() {
    const f = bootFail; bootFail = null;
    const r = preMe ? await preMe : await call('GET', '/me'); preMe = null;
    if (f) throw bootError(f);
    if (r.fail) throw bootError(r.fail);
    return r.user;
  },
  async signup(d) { return entra('/signup', d); }, /* d inclui website (isca) e fill (ms de preenchimento) */
  async login(email, password) { return entra('/login', { email, password }); },
  async requestPassword(email) { await call('POST', '/password/request', { email }); },
  async resetPassword(token, password) { return entra('/password/reset', { token, password }); },
  adminNotice(id, text, cid) { return call('POST', `/admin/users/${id}/notice`, { text, cid }); },
  adminAlcance(k) { return call('GET', '/admin/alcance?k=' + k, undefined, 5000); },
  adminResetLink(id) { return call('POST', `/admin/users/${id}/reset-link`); },
  logout(ep) { sairMarca(true, ep); encerra(); }, /* não espera a internet: ver SAIR SEM INTERNET */
  async deleteAccount(password) { await call('DELETE', '/me', { password }); },
  trocarSenha(atual, nova, ep) { return call('POST', '/me/senha', { atual, nova, ...(ep ? { ep } : {}) }); }, /* ep: os avisos deste aparelho continuam */
  async setAnon(anon) { await call('PATCH', '/me', { anon }); },
  saveProfile(p) { return call('PATCH', '/me', p); },
  saveOfcProfile(p) { return call('PUT', '/admin/ofc-perfil', p); },
  async getUser(id) { return (await call('GET', '/users/' + id)).user; },
  pubPost(id) { return call('GET', '/pub/post/' + encodeURIComponent(id)); },
  pubCurso(slug) { return call('GET', '/pub/curso/' + encodeURIComponent(slug)); },
  pubCv(slug) { return call('GET', '/pub/cv/' + encodeURIComponent(slug)); },
  cvVer(slug) { return call('GET', '/cv/s/' + encodeURIComponent(slug)); },
  cvMeu() { return call('GET', '/cv/meu'); },
  cvSalvar(mostrar, extra = {}) { return call('PUT', '/cv/meu', { mostrar, ...extra }); },
  cvInteresse(slug, b, semConta) { return call('POST', (semConta ? '/pub/cv/' : '/cv/s/') + encodeURIComponent(slug) + '/interesse', b); },
  cvMeuPedidos() { return call('GET', '/cv/pedidos'); },
  cvPedido(id) { return call('GET', '/cv/pedidos/' + encodeURIComponent(id)); },
  cvPedidoAcao(id, b) { return call('POST', '/cv/pedidos/' + encodeURIComponent(id), b); },
  turbinarCurso(id) { return call('POST', '/cursos/' + encodeURIComponent(id) + '/turbo'); },
  turbinar(id) { return call('POST', '/posts/' + encodeURIComponent(id) + '/turbo'); },
  cursos(m, o) { return call('GET', `/cursos?m=${encodeURIComponent(m || 'todos')}${o ? '&o=' + o : ''}`); },
  curso(slug) { return call('GET', '/cursos/s/' + encodeURIComponent(slug)); },
  cursoNovo(b) { return call('POST', '/cursos', b); },
  cursoClique(id) { return call('POST', `/cursos/${encodeURIComponent(id)}/clique`); },
  cursosMeus(ped) { return call('GET', '/cursos/meus' + (ped ? '?pedido=1' : '')); }, /* ped: diz também se o mês grátis do Destaque já foi pedido */
  cursoLoja(id) { return call('GET', '/cursos/loja/' + encodeURIComponent(id)); },
  cursoPausa(id, pausar) { return call('POST', `/cursos/${encodeURIComponent(id)}/pausa`, { pausar: !!pausar }); },
  cursoEditar(id, b) { return call('PUT', `/cursos/${encodeURIComponent(id)}`, b); },
  cursoApagar(id) { return call('DELETE', `/cursos/${encodeURIComponent(id)}`); },
  adminCursos() { return call('GET', '/cursos/admin'); },
  adminCursoDecisao(id, acao, motivo) { return call('POST', `/cursos/${encodeURIComponent(id)}/decisao`, { acao, motivo }); },
  adminVendedor(uid, b) { return call('POST', `/cursos/vendedor/${encodeURIComponent(uid)}`, b); },
  adminCursosPreco(preco) { return call('PUT', '/cursos/admin/preco', { preco }); },
  /* celular: a grade do perfil vem de 18 em 18 (3 por fileira); computador continua de 20 em 20 */
  userPosts(id, shared, before) { const g = !shared && typeof matchMedia === 'function' && matchMedia('(max-width:1023px)').matches; return call('GET', `/posts?author=${encodeURIComponent(id)}${shared ? '&shared=1' : ''}${before ? '&before=' + encodeURIComponent(before) : ''}${g ? '&lim=18' : ''}`); },
  vistas(ids) { return call('POST', '/vistas', { ids }); },
  adminBackup() { return call('GET', '/admin/backup'); },
  adminBackupNow() { return call('POST', '/admin/backup'); },
  adminPergunta() { return call('GET', '/admin/pergunta-do-dia'); },
  adminAgenda() { return call('GET', '/admin/agenda'); },
  adminAgendaCheck(csv) { return call('POST', '/admin/agenda/conferir', { csv }); },
  adminAgendaSave(csv, cid) { return call('POST', '/admin/agenda', { csv, cid }); },
  adminAgendaDel(id) { return call('DELETE', `/admin/agenda/${id}`); },
  adminAgendaPub(id) { return call('POST', `/admin/agenda/${id}/publicar`); },
  async adminAgendaImg(id, blob) {
    const r = await fetch(`/api/admin/agenda/${id}/imagem`, { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': blob.type || 'image/png' }, body: blob });
    let d = null; try { d = await r.json(); } catch { /* sem corpo */ }
    if (!r.ok) throw new ApiError((d && d.error) || 'Não deu para enviar a imagem.');
    return d;
  },
  adminPerguntaPostar(cid) { return call('POST', '/admin/pergunta-do-dia', { cid }); },
  /* selo verde e Cortesia (sem cobrança nesta etapa) */
  adminSelos() { return call('GET', '/admin/selos'); },
  adminSelo(acao, d) { return call('POST', '/admin/selos/' + acao, d); },
  resgatarCortesia() { return call('POST', '/selo/cortesia', {}); },
  /* compra por Pix manual (selo Básico e Destaque dos cursos) */
  seloCompra() { return call('GET', '/selo/compra'); },
  loja() { return call('GET', '/loja'); },
  lojaPedido(produto, pagador) { return call('POST', '/loja/pedido', { produto, pagador }); },
  lojaCotar(produto) { return call('POST', '/loja/cotar', { produto }); },
  adminLojaLanc(b) { return call('POST', '/admin/loja/lancamento', b); },
  adminLoja() { return call('GET', '/admin/loja'); },
  adminLojaIniciar() { return call('POST', '/admin/loja/iniciar'); },
  adminLojaProduto(b) { return call('POST', '/admin/loja/produto', b); },
  adminLojaPedido(id, acao, motivo) { return call('POST', '/admin/loja/pedido', { id, acao, motivo }); },
  async adminLojaArquivo(id, tipo, file) {
    let r;
    try { r = await fetch(`/api/admin/loja/arquivo?id=${encodeURIComponent(id)}&tipo=${tipo}`, { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'text/html' }, body: file }); }
    catch { throw new ApiError('Sem conexão. Tente de novo.'); }
    const d = await r.json().catch(() => null);
    if (!r.ok) throw new ApiError((d && d.error) || 'Não deu para enviar o arquivo.');
    return d;
  },
  seloGratis() { return call('POST', '/selo/gratis', {}); },
  seloPedido(plano, pagador) { return call('POST', '/selo/pedido', { plano, pagador }); },
  adminPix(chave) { return call('PUT', '/admin/selos/pix', { chave }); },
  adminOverview(days) { return call('GET', '/admin/overview' + (days ? '?days=' + days : '')); },
  sendFeedback(kind, text) { return call('POST', '/feedback', { kind, text }); },
  adminCrel() { return call('GET', '/admin/conselho'); },
  crelEstado() { return call('GET', '/conselho/estado'); },
  crelResumo(id) { return call('GET', `/conselho/${id}`); },
  crelRelatar(d) { return call('POST', '/conselho/relatar', { council: d.council, topic: d.topic }); },
  emailReenviar(token) { return call('POST', '/email/reenviar', { token: token || '' }); },
  emailConfirmar(token) { return call('POST', '/email/confirmar', { token }); },
  adminFalhas(antes) { return call('GET', '/admin/falhas' + qs({ antes })); },
  adminFeedback() { return call('GET', '/admin/feedback'); },
  adminFeedbackDone(id) { return call('POST', `/admin/feedback/${id}/done`); },
  adminContent() { return call('GET', '/admin/content'); },
  adminMural(r) { return call('GET', `/admin/mural${r ? `?r=${r}` : ''}`); },
  adminMuralJuntar(d) { return call('POST', '/admin/mural/juntar', d); },
  adminMuralPedido(id, ok) { return call('POST', `/admin/mural/pedido/${id}`, { ok }); },
  muralOpcoes() { return call('GET', '/mural/opcoes'); },
  muralRelatei() { return call('GET', '/mural/relatei'); },
  muralPedido(d) { return call('POST', '/mural/pedido', d); },
  muralDe(kind, id) { return call('GET', `/mural/${kind === 'empresa' ? 'empresa' : 'local'}/${id}`); },
  adminDelCommunity(id) { return call('DELETE', `/admin/communities/${id}`); },
  adminDelEvent(id) { return call('DELETE', `/events/${id}`); },
  adminReports() { return call('GET', '/admin/reports'); },
  adminMsgReports() { return call('GET', '/admin/msg-reports'); },
  adminMsgReportDo(id, act) { return call('POST', `/admin/msg-reports/${id}/${act}`); },
  chats() { return call('GET', '/chats'); },
  /* listas em páginas: `antes` é o ponto que a página anterior devolveu em `next` */
  chatPeople({ q, antes, rel, marcar } = {}) { return call('GET', '/chats/people' + qs({ q, antes, rel, todos: marcar ? '' : 1 })); },
  stSugeridos() { return call('GET', '/chats/people?sug=1'); },
  chatWith(userId) { return call('POST', '/chats', { userId }, ESPERA_MS); },
  suporte() { return call('POST', '/chats/suporte'); },
  /* só leitura: pode ter tempo limite (nunca usado em envio, para não duplicar mensagem) */
  /* v: carimbo da última leitura (o servidor responde só "nada mudou" se for igual); before: id para buscar mensagens mais antigas */
  chatOpen(id, peek, timeout, opt = {}) {
    const q = new URLSearchParams(); if (peek) q.set('peek', '1'); if (opt.v) q.set('v', opt.v); if (opt.before) q.set('before', opt.before);
    if (opt.q) q.set('q', '1'); if (opt.after) { q.set('after', String(opt.after)); q.set('aid', opt.aid || ''); } if (opt.n) q.set('n', String(opt.n)); if (opt.nomark) q.set('nomark', '1');
    const qs = q.toString(); return call('GET', `/chats/${id}${qs ? '?' + qs : ''}`, undefined, timeout);
  },
  /* envio com id criado no celular: o servidor aceita uma vez só, então pode ter tempo limite e ser reenviado sem duplicar */
  chatSend(id, body, timeout) { return call('POST', `/chats/${id}/messages`, typeof body === 'string' ? { text: body } : body, timeout); },
  chatRead(id) { return call('POST', `/chats/${id}/read`); },
  chatsQ() { return call('GET', '/chats?q=1', undefined, 8000); },
  chatAceitar(id) { return call('POST', `/chats/${id}/aceitar`, undefined, ESPERA_MS); },
  blocked(antes) { return call('GET', '/blocks' + qs({ antes })); },
  blockUser(id, on) { return call(on ? 'POST' : 'DELETE', `/users/${id}/block`); },
  reportUser(id, reason) { return call('POST', `/users/${id}/report`, { reason }); },
  chatClear(id) { return call('POST', `/chats/${id}/clear`, undefined, ESPERA_MS); },
  chatMute(id, on) { return call(on ? 'POST' : 'DELETE', `/chats/${id}/mute`); },
  chatReact(id, mid, emoji) { return call('POST', `/chats/${id}/messages/${mid}/react`, { emoji }); },
  chatEdit(id, mid, text) { return call('PATCH', `/chats/${id}/messages/${mid}`, { text }, ESPERA_MS); },
  chatDelete(id, mid) { return call('DELETE', `/chats/${id}/messages/${mid}`); },
  chatReport(id, mid, reason) { return call('POST', `/chats/${id}/messages/${mid}/report`, { reason }, ESPERA_MS); },
  chatBlock(id, on) { return call(on ? 'POST' : 'DELETE', `/chats/${id}/block`, undefined, ESPERA_MS); },
  adminKeep(id) { return call('POST', `/admin/posts/${id}/keep`); },
  adminDelete(id, suspend) { return call('POST', `/admin/posts/${id}/delete`, { suspend: !!suspend }); },
  adminUsers(q, f, before) { return call('GET', `/admin/users?f=${f || 'pending'}&q=${encodeURIComponent(q || '')}${before ? '&before=' + encodeURIComponent(before) : ''}`); },
  adminVerify(id, on) { return call('POST', `/admin/users/${id}/verify`, { on }); },
  adminReativaOculto(ref) { return call('POST', `/admin/ocultos/${ref}/reativar`); },
  adminReview(id, on) { return call('POST', `/admin/users/${id}/review`, { on }); }, /* PRÉVIA estudante */
  adminSuspend(id, on) { return call('POST', `/admin/users/${id}/suspend`, { on }); },
  stories(brasil) { return call('GET', '/stories' + (brasil ? '?v=brasil' : '')); },
  createStory(b) { return call('POST', '/stories', b, 30000); },
  quiz() { return call('GET', '/quiz'); },
  quizResponder(ordem, escolha) { return call('POST', '/quiz/responder', { ordem, escolha }); },
  quizRanking(r) { return call('GET', '/quiz/ranking' + (r === 'reg' ? '?r=reg' : '')); },
  quizEsconder(v) { return call('POST', '/quiz/esconder', { v }); },
  qdCriar(tipo, max, revanche) { return call('POST', '/quiz/desafio', { tipo, max, ...(revanche ? { revanche } : {}) }); },
  qdVer(id) { return call('GET', '/quiz/desafio/' + id); },
  qdAceitar(id) { return call('POST', `/quiz/desafio/${id}/aceitar`); },
  qdResponder(id, ordem, escolha) { return call('POST', `/quiz/desafio/${id}/responder`, { ordem, escolha }); },
  qdConvidar(id, userId) { return call('POST', `/quiz/desafio/${id}/convidar`, { userId }); },
  qdSem(sem) { return call('POST', '/quiz/desafio/config', { sem }); },
  qdColegas(q, antes) { return call('GET', '/quiz/desafio/colegas' + qs({ q, antes })); },
  qdPub(id) { return call('GET', '/pub/desafio/' + id); },
  curiosidades() { return call('GET', '/curiosidades'); },
  adminCurio() { return call('GET', '/admin/curiosidades'); },
  adminCurioSalva(id, b, nova) { return nova ? call('POST', '/admin/curiosidades', { id, ...b }) : call('PUT', '/admin/curiosidades/' + id, b); },
  adminCurioAtivo(id, ativo) { return call('PATCH', '/admin/curiosidades/' + id, { ativo }); },
  quizAdmin() { return call('GET', '/admin/quiz'); },
  quizAdminNova(b) { return call('POST', '/admin/quiz', b); },
  quizAdminAtivo(id, ativo) { return call('PATCH', `/admin/quiz/${id}`, { ativo }); },
  corrVisto() { return call('POST', '/me/correcao/visto'); },
  adminCorrecoes() { return call('GET', '/admin/correcoes'); },
  adminCorrPedir(userId, motivo, nota) { return call('POST', '/admin/correcao', { userId, motivo, nota }); },
  adminCorrAcao(id, acao) { return call('POST', `/admin/correcao/${id}`, { acao }); },
  quizAdminImporta(texto, gravar, de, ate) { return call('POST', '/admin/quiz/importar', gravar ? { texto, gravar: true, de, ate } : { texto }); },
  viewStory(id, rapido) { return call('POST', `/stories/${id}/view`, rapido ? { rapido } : undefined); }, /* rapido: passou voando por um status patrocinado */
  async userStories(id) { return (await call('GET', `/stories/user/${id}`)).group; },
  zapStory(id, reaction, on) { return call('POST', `/stories/${id}/zap`, { reaction, on }); },
  /* Patrocinado: anúncios do Início e do status (l: 's') e Painel do anunciante */
  anuncios() { return call('GET', '/anuncios'); },
  anVistos(ids, l) { return call('POST', '/anuncios/vistos', { ids, ...(l ? { l } : {}) }); },
  anToque(id, l) { return call('POST', `/anuncios/${id}/toque`, l ? { l } : {}); },
  anInterage(id) { return call('POST', `/anuncios/${id}/interagiu`); },
  anOculta(id, v, conta) { return call('POST', `/anuncios/${id}/ocultar`, { v, ...(conta ? { conta: 1 } : {}) }); }, /* conta: todos os anúncios de quem anuncia */
  anEnviou(id) { return call('POST', `/anuncios/${id}/enviou`); },
  anComentarios(id, on) { return call('POST', `/anuncios/${id}/comentarios`, { on }); },
  anTeste(on) { return call('POST', '/anuncios/teste', { on }); },
  anDenuncia(id, motivo) { return call('POST', `/anuncios/${id}/denunciar`, { motivo }); },
  anMeus() { return call('GET', '/anuncios/meus'); },
  anOpcoes() { return call('GET', '/anuncios/opcoes'); },
  anCria(b) { return call('POST', '/anuncios', b); },
  anPausa(id, pausar) { return call('POST', `/anuncios/${id}/pausa`, { pausar }); },
  anExclui(id) { return call('DELETE', `/anuncios/${id}`); },
  anAdmin() { return call('GET', '/anuncios/admin'); },
  anDecide(id, acao, v, motivo) { return call('POST', `/anuncios/${id}/decisao`, { acao, v, motivo }); },
  storyToque(id) { return call('POST', `/stories/${id}/toque`); },
  regioesVazias() { return call('GET', '/cursos/regioes'); },
  storyViews(id) { return call('GET', `/stories/${id}/views`); },
  storyVotes(id) { return call('GET', `/stories/${id}/votes`); },
  storyDeslize(id) { return call('GET', `/stories/${id}/deslize`); },
  storyDeslizeEnvia(id, v) { return call('POST', `/stories/${id}/deslize`, { v }); },
  storyContagemVer(id) { return call('GET', `/stories/${id}/contagem`); },
  storyContagem(id, on) { return call(on ? 'POST' : 'DELETE', `/stories/${id}/contagem`); },
  vezVer(m, lista) { return call('GET', `/stories/vez/${m}${lista ? '?lista=1' : ''}`); },
  vezDenunciar(m) { return call('POST', `/stories/vez/${m}/denunciar`); },
  storyPerguntas(id) { return call('GET', `/stories/${id}/perguntas`); },
  storyPergunta(id, text) { return call('POST', `/stories/${id}/perguntas`, { text }); },
  storyPerguntaAcao(id, pid, acao) { return call('POST', `/stories/${id}/perguntas/${pid}/${acao}`); },
  storyPerguntaApagar(id, pid) { return call('DELETE', `/stories/${id}/perguntas/${pid}`); },
  storyDenunciar(id, motivo, comentario) { return call('POST', `/stories/${id}/denunciar`, { motivo, ...(comentario ? { comentario } : {}) }); },
  storyComments(id) { return call('GET', `/stories/${id}/comments`); },
  storyComment(id, text) { return call('POST', `/stories/${id}/comments`, { text }); },
  storyCommentDel(id, cid) { return call('DELETE', `/stories/${id}/comments/${cid}`); },
  voteStory(id, opt, on) { return call('POST', `/stories/${id}/vote`, { opt, on }); }, /* on: true põe (ou troca), false tira; repetir o mesmo pedido não muda nada */
  deleteStory(id) { return call('DELETE', `/stories/${id}`); },
  repost(id) { return call('POST', `/posts/${id}/repost`); },
  setPrivate(v) { return call('PATCH', '/me', { private: v }); },
  setQuizAviso(v) { return call('PATCH', '/me', { quizAviso: v }); },
  avisosSemana() { return call('GET', '/admin/avisos'); },
  setJobAlert(v) { return call('PATCH', '/me', { jobAlert: v }); },
  setRegion(region) { return call('PATCH', '/me', { region }); },
  becomeCrtr(d) { return call('POST', '/me/crtr', d); },
  crtrFixGet() { return call('GET', '/me/crtrfix'); },
  crtrFix(d) { return call('POST', '/me/crtrfix', d); },
  estudante() { return call('GET', '/me/estudante'); },
  estudanteSalva(d) { return call('POST', '/me/estudante', d); },
  async meNow() { return (await call('GET', '/me')).user; },
  retro() { return call('GET', '/retro'); },
  setPresence(v) { return call('PATCH', '/me', { presence: v }); },
  presencaVista() { return call('PATCH', '/me', { presencaVista: true }); },
  presenca(ids) { return call('GET', '/presenca?ids=' + encodeURIComponent(ids.join(','))); },
  adminOnline() { return call('GET', '/admin/online'); },
  adminPainel(q) { return call('GET', '/admin/painel/' + q); },
  requests(lista, antes) { return call('GET', '/follow-requests' + qs({ lista, antes })); },
  answerRequest(id, action) { return call('POST', `/follow-requests/${id}`, { action }); },
  notifs(box, full) { const q = [box === 'unirad' ? 'box=unirad' : '', full ? 'full=1' : ''].filter(Boolean).join('&'); return call('GET', '/notifications' + (q ? '?' + q : '')); },
  unread(dl) { return call('GET', '/notifications?count=1' + (dl ? '&dl=' + encodeURIComponent(dl) : '')); },
  /* saindo: o app está indo para o fundo ou fechando (o pedido termina mesmo assim) */
  readNotifs(box, ate, saindo) {
    const q = [box === 'unirad' ? 'box=unirad' : '', ate ? 'ate=' + ate : ''].filter(Boolean).join('&'), p = '/notifications/read' + (q ? '?' + q : '');
    return saindo ? fetch('/api' + p, { method: 'POST', credentials: 'same-origin', keepalive: true }) : call('POST', p);
  },
  ofcStatus() { return call('GET', '/ofc/unlock'); },
  ofcUnlock(password) { return call('POST', '/ofc/unlock', { password }); },
  pushKey() { return call('GET', '/push/key'); },
  pushSub(sub) { return call('POST', '/push/subscribe', sub); },
  pushEstado() { return call('GET', '/push/estado'); },
  pushUnsub(endpoint) { return call('POST', '/push/unsubscribe', { endpoint }); },
  places(scope) { return call('GET', '/places?scope=' + encodeURIComponent(scope)); },
  place(id) { return call('GET', '/places/' + id); },
  async createPlace(name, kind) { return (await call('POST', '/places', { name, kind })).id; },
  ratePlace(id, topic, value) { return call('PUT', `/places/${id}/rate`, { topic, value }); },
  councils() { return call('GET', '/councils'); },
  leis() { return call('GET', '/leis'); },
  leiConferi(id) { return call('POST', '/admin/leis', { id }); },
  council(id) { return call('GET', `/councils/${id}`); },
  rateCouncil(id, topic, value) { return call('PUT', `/councils/${id}/rate`, { topic, value }); },
  demands() { return call('GET', '/demands'); },
  createDemand(body, text, cid) { return call('POST', '/demands', { body, text, cid }, 20000); },
  supportDemand(id) { return call('POST', `/demands/${id}/support`); },
  deleteDemand(id) { return call('DELETE', `/demands/${id}`); },
  union() { return call('GET', '/union'); },
  toggleUnion() { return call('POST', '/union'); },
  companies() { return call('GET', '/companies'); },
  company(id, place) { return call('GET', `/companies/${id}${place ? '?place=' + place : ''}`); },
  async createCompany(name) { return (await call('POST', '/companies', { name })).id; },
  rateCompany(id, place, topic, value) { return call('PUT', `/companies/${id}/rate`, { place, topic, value }); },
  watch(kind, id) { return call('POST', '/watch', { kind, id }); },
  follow(id) { return call('POST', `/users/${id}/follow`); },
  stats(scope) { return call('GET', '/stats?scope=' + encodeURIComponent(scope)); },
  atrNovidades() { return call('GET', '/atrasos/novidades'); },
  posts({ scope, cat, before }) { return call('GET', `/posts?scope=${encodeURIComponent(scope)}&cat=${cat || 'tudo'}${before ? '&before=' + encodeURIComponent(before) : ''}`); },
  vote(id, opt, on) { return call('POST', `/posts/${id}/vote`, { opt, on }); }, /* on: como no voteStory */
  /* opts.w/opts.h: medidas no nome da foto (feed reserva o espaço); opts.thumb: miniatura da foto com esse nome */
  async upload(blob, opts = {}) {
    const cod = opts.thumb ? '' : codDe(blob), q = new URLSearchParams();
    if (opts.thumb) q.set('thumb', opts.thumb); else { if (opts.w && opts.h) { q.set('w', opts.w); q.set('h', opts.h); } if (cod) q.set('id', cod); }
    const ctl = novoCtl(), env = { fim: '', cancela() { env.fim = 'cancelou'; if (ctl) ctl.abort(); if (cod) { codigos.delete(blob); setTimeout(() => api.apagaEnvio(cod), 2500); } } };
    const tm = setTimeout(() => { env.fim = 'demorou'; if (ctl) ctl.abort(); }, prazoEnvio(blob.size));
    envios.add(env);
    let res, data = null;
    try {
      res = await fetch('/api/upload' + (q.toString() ? '?' + q : ''), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type || 'image/jpeg' }, body: blob, signal: ctl ? ctl.signal : undefined });
      const txt = await res.text(); try { data = JSON.parse(txt); } catch { /* sem corpo */ }
    } catch { if (env.fim === 'cancelou') throw cancelado(); throw anota('POST', '/upload', semRede(env.fim === 'demorou')); }
    finally { clearTimeout(tm); envios.delete(env); }
    if (env.fim === 'cancelou') throw cancelado();
    if (!res.ok) throw anota('POST', '/upload', recusa(data, res.status, 'Não consegui enviar a foto.'));
    if (!data || (!opts.thumb && !data.key)) throw semRede();
    return data.key;
  },
  /* cancelar: para o envio que está em andamento (foto ou vídeo). enviando: tem algum agora? */
  cancelaEnvio() { for (const e of [...envios]) e.cancela(); },
  enviando() { return envios.size > 0; },
  /* apaga o arquivo que foi enviado e não vai ser usado (o servidor confere que é seu e que não está em nada publicado) */
  apagaEnvio(key, blob) { if (blob) codigos.delete(blob); if (key) call('DELETE', '/upload?id=' + encodeURIComponent(String(key).slice(0, 36))).catch(() => {}); },
  apagaVideo(key) { if (key) call('DELETE', '/status-video?key=' + encodeURIComponent(key)).catch(() => {}); },
  /* vídeo no status: quantos já foram hoje e o envio com progresso (0 a 1) */
  videoQuota() { return call('GET', '/status-video'); },
  uploadVideo(blob, seg, avisa = () => {}) {
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('POST', '/api/status-video?seg=' + seg); x.setRequestHeader('content-type', String(blob.type || 'video/mp4').split(';')[0]);
      let parado = 0;
      const env = { cancela() { fim(cancelado()); } };
      const fim = (e, key) => { clearTimeout(tm); clearTimeout(parado); if (!envios.delete(env)) return; if (e) { x.abort(); rej(anota('POST', '/status-video', e)); } else res(key); };
      const tm = setTimeout(() => fim(semRede(true)), prazoEnvio(blob.size));
      const anda = () => { clearTimeout(parado); parado = setTimeout(() => fim(semRede(true)), VIDEO_PARADO); };
      envios.add(env); anda();
      x.upload.onprogress = (e) => { anda(); if (e.lengthComputable) avisa(e.loaded / e.total); };
      x.onerror = () => fim(semRede());
      x.onload = () => { let d = null; try { d = JSON.parse(x.responseText); } catch { /* sem corpo */ } if (x.status === 201 && d && d.key) fim(null, d.key); else fim(recusa(d, x.status, 'Não consegui enviar o vídeo.')); };
      x.send(blob);
    });
  },
  addPost(p) { return call('POST', '/posts', p); },
  agendados() { return call('GET', '/agendados'); },
  agendar(p) { return call('POST', '/agendados', p); },
  editAgendado(id, p) { return call('PATCH', `/agendados/${encodeURIComponent(id)}`, p); },
  cancelAgendado(id) { return call('DELETE', `/agendados/${encodeURIComponent(id)}`); },
  pinPost(id) { return call('POST', `/posts/${id}/pin`); },
  moverConcurso(id, concurso) { return call('POST', `/posts/${id}/concurso`, { concurso }); },
  events(scope, skip) { return call('GET', `/events?scope=${scope}${skip ? '&skip=' + skip : ''}`); },
  createEvent(b) { return call('POST', '/events', b); },
  goingEvent(id) { return call('POST', `/events/${id}/going`); },
  deleteEvent(id) { return call('DELETE', `/events/${id}`); },
  communities(q, skip) { const u = new URLSearchParams(); if (q) u.set('q', q); if (skip) u.set('skip', skip); const qs = u.toString(); return call('GET', '/communities' + (qs ? '?' + qs : '')); },
  community(id) { return call('GET', `/communities/${id}`); },
  createCommunity(b) { return call('POST', '/communities', b); },
  joinCommunity(id) { return call('POST', `/communities/${id}/join`); },
  leaveCommunity(id) { return call('POST', `/communities/${id}/leave`); },
  deleteCommunity(id) { return call('DELETE', `/communities/${id}`); },
  communityMembers(id, antes) { return call('GET', `/communities/${id}/members${qs({ antes })}`); },
  kickMember(id, uid) { return call('DELETE', `/communities/${id}/members/${uid}`); },
  banMember(id, uid, on) { return call(on ? 'POST' : 'DELETE', `/communities/${id}/members/${uid}/ban`); },
  promoteMember(id, uid) { return call('POST', `/communities/${id}/members/${uid}/admin`); },
  communityPosts(id) { return call('GET', `/posts?scope=brasil&cat=tudo&community=${id}`); },
  toggleLike(id, reaction, on, ad) { return call('POST', `/posts/${id}/like`, { reaction, on, ...(ad ? { ad } : {}) }); }, /* on: true põe, false tira; repetir o mesmo pedido não muda nada */
  addComment(id, text, anon, parent, cid, ad) { return call('POST', `/posts/${id}/comments`, { text, anon, parent: parent || undefined, cid, ...(ad ? { ad } : {}) }); },
  niver() { return call('GET', '/aniversario'); },
  niverSalva(nasc) { return nasc ? call('PUT', '/aniversario', { nasc }) : call('DELETE', '/aniversario'); },
  termometro() { return call('GET', '/termometro'); },
  censo() { return call('GET', '/censo'); },
  censoVota(id, opt) { return call('POST', '/censo/voto', { id, opt }); },
  adminCenso() { return call('GET', '/admin/censo'); },
  adminCensoAbre(b) { return call('POST', '/admin/censo', b); },
  censoProps() { return call('GET', '/censo/propostas'); },
  propEnvia(b) { return call('POST', '/censo/propostas', b); },
  propApoia(id, on) { return call('POST', `/censo/propostas/${id}/apoio`, { on }); },
  propDenuncia(id, motivo) { return call('POST', `/censo/propostas/${id}/denunciar`, { motivo }); },
  propApaga(id) { return call('DELETE', `/censo/propostas/${id}`); },
  censoConselho() { return call('GET', '/censo/conselho'); },
  oficioEnviei(tema, on) { return call('POST', '/censo/conselho/enviei', { tema, on }); },
  adminConselho() { return call('GET', '/admin/censo/conselho'); },
  adminMutirao(dia) { return call('POST', '/admin/censo/conselho/mutirao', { dia }); },
  adminQuadro(b) { return call('POST', '/admin/censo/conselho/quadro', b); },
  adminQuadroApaga(id) { return call('DELETE', `/admin/censo/conselho/quadro/${id}`); },
  adminDossie() { return call('GET', '/admin/censo/conselho/dossie'); },
  adminProps() { return call('GET', '/admin/censo/propostas'); },
  adminPropMeta(meta) { return call('POST', '/admin/censo/propostas/meta', { meta }); },
  adminProp(id, b) { return call('POST', `/admin/censo/propostas/${id}`, b); },
  adminCensoEncerra(id) { return call('POST', `/admin/censo/${id}/encerrar`); },
  termoVota(v) { return call('POST', '/termometro', { v }); },
  titulos() { return call('GET', '/titulos'); },
  tituloUsar(id) { return call('POST', '/titulos/usar', { id }); },
  tituloSabe() { return call('POST', '/titulos/sabe', {}); },
  melhor(id, comment) { return call('POST', `/posts/${id}/melhor`, { comment }); },
  likeComment(id, reaction, on) { return call('POST', `/comments/${id}/like`, { reaction, on }); },
  report(id, reason) { return call('POST', `/posts/${id}/report`, { reason }); },
  reportComment(id, reason) { return call('POST', `/comments/${id}/report`, { reason }); },
  /* post completo (mesmo formato do feed), para a tela de post aberto */
  async post(id) { const r = await call('GET', `/posts?one=${encodeURIComponent(id)}`); return r.posts[0]; },
  savePost(id, ad) { return call('POST', `/posts/${id}/save`, ad ? { ad } : undefined); },
  saved(antes) { return call('GET', '/saved' + qs({ antes })); },
  suggestions() { return call('GET', '/suggestions'); },
  saveGostos(p) { return call('PUT', '/gostos', p); },
  gostosSug() { return call('GET', '/gostos/sugestoes'); },
  people(offset = 0) { return call('GET', `/people?offset=${offset}`); },
  trending() { return call('GET', '/trending'); },
  search(q, type) { return call('GET', `/search?q=${encodeURIComponent(q)}&type=${type || 'tudo'}`); },
  userList(id, kind, antes) { return call('GET', `/users/${id}/${kind}${qs({ antes })}`); },
  comments(id, depois, n) { return call('GET', `/posts/${id}/comments${qs({ depois, n })}`); },
  likers(id, q, before) { const u = new URLSearchParams(); if (q) u.set('q', q); if (before) u.set('before', before); const qs = u.toString(); return call('GET', `/posts/${id}/likers${qs ? '?' + qs : ''}`); },
  mentionSuggest(q) { return call('GET', `/mention-suggest?q=${encodeURIComponent(q || '')}`); },
  deletePost(id) { return call('DELETE', `/posts/${id}`); },
  editComment(id, text) { return call('PATCH', `/comments/${id}`, { text }); },
  deleteComment(id) { return call('DELETE', `/comments/${id}`); },
  editPost(id, text) { return call('PATCH', `/posts/${id}`, { text }); },
  /* colaborador na publicação */
  colabs(id) { return call('GET', `/posts/${id}/colab`); },
  colabPessoas({ q, antes } = {}) { return call('GET', '/colab/pessoas' + qs({ q, antes })); },
  colabConvida(id, convida, tira) { return call('POST', `/posts/${id}/colab`, { convida, tira }); },
  colabResponde(id, r) { return call('POST', `/posts/${id}/colab`, { r }); },
  addDelay(d) { return call('POST', '/delays', d); }
};

/* ---- modo demonstração (localStorage) com a mesma interface ---- */
const demo = {
  mode: 'demo',
  async init() { const u = L.user; return u ? { id: u.id, name: u.name, role: u.role, region: u.region, anon: !!u.anon, bio: u.bio || '', trainings: u.trainings || '', experience: u.experience || '' } : null; },
  async signup(d) { const u = L.signup({ name: d.name, crtr: d.crtr, role: d.role, region: d.region, anon: d.anon }); return { id: u.id, name: u.name, role: u.role, region: u.region, anon: !!u.anon }; },
  async login() { throw new ApiError('No modo demonstração não há login. Crie um cadastro.'); },
  async requestPassword() { throw new ApiError('No modo demonstração não há recuperação de senha.'); },
  async resetPassword() { throw new ApiError('No modo demonstração não há recuperação de senha.'); },
  async logout() { L.reset(); L.logout(); },
  async deleteAccount() { L.reset(); L.logout(); },
  async setAnon(anon) { L.updateUser({ anon }); },
  async saveProfile(p) { L.updateUser(p); },
  async getUser() { return null; },
  async userPosts() { return { posts: [] }; },
  async follow() {},
  async companies() { return { companies: [] }; },
  async places() { return { places: [] }; },
  async union() { return { count: 0, mine: false }; },
  async councils() { return { councils: [] }; },
  async leis() { return { datas: {} }; },
  async demands() { return { demands: [] }; },
  async notifs() { return { unread: 0, items: [] }; },
  async chats() { return { chats: [], unread: 0 }; },
  async chatPeople() { return { people: [] }; },
  async stSugeridos() { return { people: [] }; },
  async unread() { return { unread: 0 }; },
  async atrNovidades() { return { r: 0, a: 0 }; },
  async readNotifs() {},
  async setPrivate() {},
  async setJobAlert() {},
  async retro() { return { ativo: false }; },
  async setPresence() {},
  async presencaVista() {},
  async presenca() { return { p: {} }; },
  async adminOnline() { return { online: 0, hoje: 0, h24: 0 }; },
  async requests() { return { requests: [], followers: [] }; },
  async answerRequest() {},
  async stats(scope) {
    const s = scope === 'brasil' ? 'brasil' : Number(scope);
    const delays = L.delays(s);
    const withDays = delays.filter((d) => d.type === 'Salário atrasado' && d.days > 0);
    const by = {};
    delays.forEach((d) => { const k = d.hospital.trim(); if (k) by[k] = (by[k] || 0) + 1; });
    const top = Object.entries(by).filter(([, n]) => n >= CONFIG.hideHospitalBelow).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([hospital, n]) => ({ hospital, n }));
    return { members: L.memberCount(s === 'brasil' ? null : s), national: L.memberCount(null), delays: { total: delays.length, avgDays: withDays.length ? Math.round(withDays.reduce((a, d) => a + d.days, 0) / withDays.length) : 0, top } };
  },
  async vote() {},
  async posts({ scope, cat }) {
    const uid = L.user.id;
    return { more: false, posts: L.posts({ scope: scope === 'brasil' ? 'brasil' : Number(scope), cat }).map((p) => ({
      id: p.id, cat: p.cat, scope: p.scope, region: p.region, author: p.author, text: p.text, place: p.place || '', salary: p.salary || '', t: p.t,
      likes: p.likes, liked: p.likedBy.includes(uid), mine: !p.sample && p.author === L.user.name && !p.anon, sample: !!p.sample,
      comments: p.comments.map((c) => ({ id: c.id, author: c.author, text: c.text, t: c.t })), poll: null
    })) };
  },
  async upload() { throw new Error('Fotos só funcionam na versão completa.'); },
  async addPost(p) { L.addPost({ cat: p.cat, scope: p.scope, region: L.user.region, anon: !!p.anon, author: p.anon ? 'Profissional anônimo' : L.user.name, text: p.text, place: p.place || '', salary: p.salary || '' }); },
  async toggleLike(id) { L.toggleLike(id); },
  async addComment(id, text, anon) { L.addComment(id, text, anon ? 'Profissional anônimo' : L.user.name); },
  async report(id) { L.report(id); },
  async reportComment() {},
  async post() { throw new Error('Indisponível.'); },
  async savePost() { return { saved: false }; },
  async saved() { return { posts: [] }; },
  async vistas() { return { n: 0 }; },
  async suggestions() { return { people: [] }; },
  async saveGostos() { return {}; },
  async gostosSug() { return { people: [] }; },
  async people() { return { people: [], more: false }; },
  async trending() { return { tags: [] }; },
  async search() { return { people: [], posts: [] }; },
  async userList() { return { people: [] }; },
  async likers() { return { total: 0, rx: {}, people: [], more: false }; },
  async mentionSuggest() { return { people: [] }; },
  async deletePost() {},
  async editPost() {},
  async editComment() {},
  async likeComment() {},
  async deleteComment() {},
  async addDelay(d) { (d.items || []).forEach((it) => L.addDelay({ region: L.user.region, hospital: d.hospital, type: d.type, month: it.month, days: it.days, anon: true })); }
};

let preMe = null;
let bootFail = null; /* 'offline' (sem rede), 'lento' (passou do prazo) ou 'server' (servidor com erro) na abertura do app */
const semAr = (e) => (e && e.name === 'AbortError' && navigator.onLine !== false ? 'lento' : 'offline');
function bootError(kind) {
  const e = new ApiError(kind === 'offline' ? 'Sem internet. Conecte para ver as publicações.' : kind === 'lento' ? DEMOROU : 'O UniRad está com problema no momento. Tente de novo em instantes.');
  e.kind = kind;
  return e;
}
export async function connect() {
  /* pede /me e /health ao mesmo tempo (uma ida só ao servidor) */
  bootFail = null;
  const prazo = () => { const c = novoCtl(); if (c) setTimeout(() => c.abort(), ESPERA_MS); return c ? c.signal : undefined; }; /* internet parada: não fica na abertura para sempre */
  const saiu = sairFalta(); if (saiu) await encerraAntes(); /* saiu sem internet: a sessão antiga não volta */
  preMe = saiu ? Promise.resolve({ user: null }) : fetch('/api/me', { credentials: 'same-origin', signal: prazo() }).then((r) => (r.ok ? r.json() : r.status >= 500 ? { fail: 'server' } : { user: null })).catch((e) => ({ fail: semAr(e) }));
  let r;
  try { r = await fetch('/api/health', { cache: 'no-store', signal: prazo() }); } catch (e) { bootFail = semAr(e); return api; }
  /* só 404 significa "hospedagem sem servidor": aí vale o modo demonstração */
  if (r.status === 404) { preMe = null; return demo; }
  let ok = false;
  if (r.ok) { try { ok = !!(await r.json()).ok; } catch { /* corpo inválido */ } }
  if (!ok) bootFail = 'server';
  return api;
}
