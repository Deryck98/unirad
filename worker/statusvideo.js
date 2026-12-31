/* Vídeo no status (só no status; feed e chat não aceitam: a chave ".mp4"/".webm" não passa nas regras de foto).
   - O arquivo fica no R2 em "sv/<chave>", fora da tabela uploads: por isso não entra na cópia de segurança das fotos.
   - Os 3 por dia contam só status COM VÍDEO que foram publicados e ainda existem, por conta: a pessoal e a do UniRad
     (atuando como UniRad) têm contadores separados. Apagar o status devolve a vaga na hora; envio que falhou, que foi
     cancelado ou que nunca foi publicado não conta (consulta pelo índice idx_stories_user).
   - story_videos guarda uma linha por arquivo enviado: só para a limpeza (até de vídeo enviado e nunca publicado) e para
     um teto de envios por dia contra abuso, bem acima do uso normal. A linha some junto com o arquivo, em cerca de 27 h.
   - Assistir não lê nem grava nada aqui no banco: o arquivo sai direto do R2, em pedaços. */
import { VIDEO_SEG_MAX, VIDEO_MB_MAX, VIDEO_DIA_MAX, VIDEO_DIA_BASICO, VIDEO_DIA_PLUS } from '../limites.js';
import { temPlano, ehFundador } from './selo.js';
import { hasAnuncios } from './anuncios.js';
const HORA = 3600000, DIA = 24 * HORA;
export const VIDEO_KEY = /^[0-9a-f-]{36}\.(mp4|webm)$/;
const PEDACO = 2 * 1024 * 1024; /* cada pedido de vídeo leva no máximo 2 MB: quem sai no começo não baixa o resto */
const PUBLICAR_ATE = 2 * HORA; /* tempo entre enviar o vídeo e publicar o status */
const GUARDA = DIA + 3 * HORA; /* depois disso nenhum status no ar usa o arquivo (24 h + 2 h para publicar + folga) */
const r2 = (k) => 'sv/' + k;

let pronto = false;
export async function hasVideo(env) {
  if (!pronto) { try { await env.DB.batch([env.DB.prepare('SELECT video, video_seg FROM stories LIMIT 0'), env.DB.prepare('SELECT 1 FROM story_videos LIMIT 0')]); pronto = true; } catch { /* migração 0063 ainda não aplicada */ } }
  return pronto;
}

const tipo = (b) => (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 ? ['video/mp4', 'mp4'] : b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 ? ['video/webm', 'webm'] : null);

/* duração escrita no próprio arquivo, em segundos (null = o arquivo não diz) */
export function duracaoVideo(u) {
  try { return tipo(u)[1] === 'mp4' ? durMp4(u) : durWebm(u); } catch { return null; }
}
function durMp4(u) {
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength), escala = new Map(); let maior = 0, padrao = 0;
  const caixas = (ini, fim, f) => {
    for (let p = ini; p + 8 <= fim;) {
      let n = v.getUint32(p), cab = 8; const nome = String.fromCharCode(u[p + 4], u[p + 5], u[p + 6], u[p + 7]);
      if (n === 1) { n = Number(v.getBigUint64(p + 8)); cab = 16; } else if (n === 0) n = fim - p;
      if (n < cab) return; f(nome, p + cab, Math.min(p + n, fim)); p += n;
    }
  };
  const tempo = (p) => (u[p] === 1 ? { esc: v.getUint32(p + 20), dur: Number(v.getBigUint64(p + 24)) } : { esc: v.getUint32(p + 12), dur: v.getUint32(p + 16) });
  caixas(0, u.length, (n, a, z) => {
    if (n === 'moov') caixas(a, z, (n2, a2, z2) => {
      if (n2 === 'mvhd') { const t = tempo(a2); padrao = t.esc; if (t.esc && t.dur < 0xffffffff) maior = Math.max(maior, t.dur / t.esc); }
      if (n2 === 'trak') { let id = 0; caixas(a2, z2, (n3, a3, z3) => { if (n3 === 'tkhd') id = v.getUint32(a3 + (u[a3] === 1 ? 20 : 12)); if (n3 === 'mdia') caixas(a3, z3, (n4, a4) => { if (n4 === 'mdhd') escala.set(id, tempo(a4).esc); }); }); }
    });
    /* arquivo em pedaços (gravado pelo próprio navegador): vale o começo do último pedaço */
    if (n === 'moof') caixas(a, z, (n2, a2, z2) => { if (n2 !== 'traf') return; let id = 0; caixas(a2, z2, (n3, a3) => { if (n3 === 'tfhd') id = v.getUint32(a3 + 4); if (n3 === 'tfdt') { const e = escala.get(id) || padrao; if (e) maior = Math.max(maior, (u[a3] === 1 ? Number(v.getBigUint64(a3 + 4)) : v.getUint32(a3 + 4)) / e); } }); });
  });
  return maior || null;
}
function durWebm(u) {
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength), fim = Math.min(u.length, 4096);
  for (let p = 0; p + 12 < fim; p++) if (u[p] === 0x44 && u[p + 1] === 0x89) { if (u[p + 2] === 0x88) return v.getFloat64(p + 3) / 1000; if (u[p + 2] === 0x84) return v.getFloat32(p + 3) / 1000; }
  /* sem a duração no cabeçalho: vale o tempo do último bloco */
  let t = null;
  for (let p = u.indexOf(0x1f); p >= 0 && p + 24 < u.length; p = u.indexOf(0x1f, p + 1)) {
    if (u[p + 1] !== 0x43 || u[p + 2] !== 0xb6 || u[p + 3] !== 0x75) continue;
    for (let q = p + 5; q < p + 14; q++) if (u[q] === 0xe7 && u[q + 1] > 0x80 && u[q + 1] <= 0x88) { let x = 0; for (let i = 0; i < (u[q + 1] & 0x7f); i++) x = x * 256 + u[q + 2 + i]; t = Math.max(t || 0, x / 1000); break; }
  }
  return t;
}

const OFC = 'unirad';
/* de quem é a cota: atuando como UniRad, da conta UniRad; senão, da conta pessoal */
export const contaVideo = (user) => (user.rxId === OFC ? OFC : user.id);
/* vídeos publicados e ainda no ar desta conta nas últimas 24 h (status apagado sai da tabela e libera a vaga) */
export const usados = async (env, conta) => {
  const d = Date.now() - DIA, a = (await env.DB.prepare('SELECT COUNT(*) AS n FROM stories INDEXED BY idx_stories_user WHERE user_id = ? AND created_at > ? AND video IS NOT NULL').bind(conta, d).first()).n;
  /* anúncio em vídeo conta igual (índice idx_anuncios_dono) */
  return a + ((await hasAnuncios(env)) ? (await env.DB.prepare("SELECT COUNT(*) AS n FROM anuncios WHERE user_id = ? AND criado_em > ? AND tipo = 'video'").bind(conta, d).first()).n : 0);
};
/* limite do dia pelo plano (os números ficam em limites.js). null = sem limite: o fundador, pessoal ou atuando como UniRad.
   Plano vencido: temPlano já devolve falso e volta ao limite de quem não tem plano. */
export const limiteVideo = (user, conta) => (conta === OFC || ehFundador(user) ? null : temPlano(user, 'plus') ? VIDEO_DIA_PLUS : temPlano(user, 'basico') ? VIDEO_DIA_BASICO : VIDEO_DIA_MAX);
const aviso = (user, max) => `Você já enviou ${max} vídeos nas últimas 24 horas${temPlano(user, 'basico') ? ', o limite do seu plano' : ''}. Foto e texto continuam liberados.${temPlano(user, 'plus') ? '' : ' Com o plano você posta mais vídeos por dia.'}`;
/* teto de ENVIOS por pessoa em 24 h (publicados ou não), só contra abuso de armazenamento: o uso normal nunca chega perto */
const ENVIOS_DIA = 12;

/* GET: quantos já foram hoje; POST ?seg=N: envia o vídeo já reduzido pelo celular */
export async function videoRota(req, env, user, url, { json, HttpError }) {
  if (!(await hasVideo(env))) throw new HttpError(409, 'O vídeo no status chega em breve.');
  const conta = contaVideo(user);
  const lim = limiteVideo(user, conta);
  if (req.method === 'GET') { const n = await usados(env, conta); return json({ usados: n, max: lim, ...(lim != null && n >= lim ? { aviso: aviso(user, lim) } : {}) }); }
  /* a pessoa cancelou: apaga o vídeo que já tinha chegado e não foi publicado (busca pela chave da tabela) */
  if (req.method === 'DELETE') {
    const key = url.searchParams.get('key') || '';
    if (!VIDEO_KEY.test(key)) throw new HttpError(400, 'Vídeo inválido.');
    const meu = await env.DB.prepare('SELECT 1 AS x FROM story_videos WHERE key = ? AND user_id = ?').bind(key, user.id).first();
    if (!meu || (await env.DB.prepare('SELECT 1 AS x FROM stories WHERE video = ? LIMIT 1').bind(key).first())) return json({ ok: true });
    await env.PHOTOS.delete(r2(key));
    await env.DB.prepare('DELETE FROM story_videos WHERE key = ?').bind(key).run();
    return json({ ok: true });
  }
  if (req.method !== 'POST') throw new HttpError(405, 'Ação inválida.');
  const max = VIDEO_MB_MAX * 1024 * 1024, grande = () => new HttpError(413, `O vídeo passou de ${VIDEO_MB_MAX} MB. Corte um pedaço e tente de novo.`), longo = () => new HttpError(400, `O vídeo pode ter até ${VIDEO_SEG_MAX} segundos.`);
  const seg = Math.round(Number(url.searchParams.get('seg')));
  if (!(seg >= 1)) throw new HttpError(400, 'Vídeo inválido.');
  if (seg > VIDEO_SEG_MAX) throw longo();
  if (Number(req.headers.get('content-length') || 0) > max) throw grande();
  if (lim != null && (await usados(env, conta)) >= lim) throw new HttpError(429, aviso(user, lim));
  const buf = await req.arrayBuffer();
  if (buf.byteLength > max) throw grande();
  const u = new Uint8Array(buf), k = u.length > 32 && tipo(u);
  if (!k) throw new HttpError(400, 'Envie um vídeo MP4 ou WEBM.');
  if ((duracaoVideo(u) || 0) > VIDEO_SEG_MAX + 1.5) throw longo();
  const key = `${crypto.randomUUID()}.${k[1]}`, agora = Date.now();
  /* teto contra abuso, contado e gravado num comando só (envios ao mesmo tempo não passam); o limite de 3 é conferido ao publicar */
  const g = await env.DB.prepare('INSERT INTO story_videos (key, user_id, bytes, seg, created_at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM story_videos WHERE user_id = ?2 AND created_at > ?6) < ?7')
    .bind(key, user.id, u.length, seg, agora, agora - DIA, lim == null ? 1e9 : ENVIOS_DIA).run(); /* sem limite (fundador): sem teto também */
  if (!g.meta.changes) throw new HttpError(429, 'Muitos envios de vídeo hoje. Publique os que já enviou ou tente mais tarde.');
  try { await env.PHOTOS.put(r2(key), buf, { httpMetadata: { contentType: k[0] } }); }
  catch { await env.DB.prepare('DELETE FROM story_videos WHERE key = ?').bind(key).run(); throw new HttpError(503, 'Não consegui guardar o vídeo. Tente de novo.'); }
  return json({ key }, 201);
}

/* na hora de publicar: o vídeo é desta pessoa, foi enviado agora há pouco e não está em outro status */
export async function videoDoStatus(env, user, owner, key, HttpError) {
  const r = typeof key === 'string' && VIDEO_KEY.test(key) && (await hasVideo(env)) ? await env.DB.prepare('SELECT seg, created_at FROM story_videos WHERE key = ? AND user_id = ?').bind(key, user.id).first() : null;
  if (!r) throw new HttpError(400, 'Vídeo inválido. Escolha de novo.');
  if (r.created_at < Date.now() - PUBLICAR_ATE) throw new HttpError(410, 'Este vídeo ficou parado muito tempo. Escolha de novo.');
  if (await env.DB.prepare('SELECT 1 AS x FROM stories WHERE user_id = ? AND video = ?').bind(owner, key).first()) throw new HttpError(409, 'Este vídeo já foi publicado.');
  const lim = limiteVideo(user, owner); /* a mesma conta e o mesmo plano do número da janela */
  if (lim != null && (await usados(env, owner)) >= lim) throw new HttpError(429, aviso(user, lim));
  return { key, seg: r.seg };
}

/* entrega em pedaços (Range), direto do R2; o navegador guarda só até o vídeo vencer */
export async function serveVideo(req, env, key, HttpError) {
  const nao = () => new HttpError(404, 'Este vídeo não está mais disponível.');
  if (!VIDEO_KEY.test(key)) throw nao();
  const m = /^bytes=(\d*)-(\d*)$/.exec((req.headers.get('range') || '').trim()), faixa = m && (m[1] || m[2]);
  let range;
  if (faixa) {
    if (!m[1]) range = { suffix: Math.max(1, Math.min(PEDACO, Number(m[2]))) };
    else { const a = Number(m[1]), z = m[2] ? Number(m[2]) : Infinity; if (z < a) throw nao(); range = { offset: a, length: Math.min(PEDACO, z - a + 1) }; }
  }
  let o = null;
  try { o = await env.PHOTOS.get(r2(key), range ? { range } : {}); }
  catch (e) { const h = await env.PHOTOS.head(r2(key)); if (h && range) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${h.size}` } }); if (h) throw e; }
  if (!o) throw nao();
  const resta = o.customMetadata && o.customMetadata.an ? DIA / 1000 : Math.floor((o.uploaded.getTime() + DIA - Date.now()) / 1000);
  const h = { 'content-type': o.httpMetadata?.contentType || 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': resta > 60 ? `private, max-age=${resta}, immutable` : 'no-store', 'x-content-type-options': 'nosniff' };
  if (!range) return new Response(o.body, { headers: { ...h, 'content-length': String(o.size) } });
  const ini = range.suffix ? Math.max(0, o.size - range.suffix) : range.offset, n = range.suffix ? o.size - ini : Math.min(range.length, o.size - ini);
  if (n <= 0) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${o.size}` } });
  return new Response(o.body, { status: 206, headers: { ...h, 'content-length': String(n), 'content-range': `bytes ${ini}-${ini + n - 1}/${o.size}` } });
}

/* anúncio em vídeo: fica enquanto o anúncio existir. Guarda uma cópia com chave própria, que a limpeza das 27 h não alcança
   (ela só apaga o que está em story_videos); o arquivo enviado segue o caminho de sempre e some sozinho */
export async function guardaVideo(env, key, HttpError) {
  const o = await env.PHOTOS.get(r2(key)); if (!o) throw new HttpError(400, 'Vídeo inválido. Escolha de novo.');
  const nova = crypto.randomUUID() + key.slice(36);
  await env.PHOTOS.put(r2(nova), o.body, { httpMetadata: o.httpMetadata, customMetadata: { an: '1' } });
  return nova;
}

/* status apagado ou vencido: o arquivo sai na hora (a linha fica até a limpeza, só para o teto de envios) */
export const tiraVideo = async (env, key) => { if (key && VIDEO_KEY.test(key)) await env.PHOTOS.delete(r2(key)); };
/* conta apagada: arquivos e linhas */
export async function videosDaConta(env, uid) {
  if (!(await hasVideo(env))) return;
  const l = (await env.DB.prepare('SELECT key FROM story_videos WHERE user_id = ?').bind(uid).all()).results.map((x) => r2(x.key));
  if (l.length) { await env.PHOTOS.delete(l); await env.DB.prepare('DELETE FROM story_videos WHERE user_id = ?').bind(uid).run(); }
}
/* rotina: arquivo e linha de todo vídeo antigo (inclusive o que nunca foi publicado). A tabela nunca passa de ~27 h de linhas */
export async function limpaVideos(env, agora = Date.now()) {
  if (!(await hasVideo(env))) return 0;
  let n = 0;
  for (let i = 0; i < 40; i++) {
    const l = (await env.DB.prepare('SELECT key FROM story_videos WHERE created_at < ? ORDER BY created_at LIMIT 90').bind(agora - GUARDA).all()).results.map((x) => x.key);
    if (!l.length) break;
    await env.PHOTOS.delete(l.map(r2)); /* primeiro o arquivo: se falhar, a linha fica e a próxima rodada tenta de novo */
    await env.DB.prepare(`DELETE FROM story_videos WHERE key IN (${l.map(() => '?').join(',')})`).bind(...l).run();
    n += l.length; if (l.length < 90) break;
  }
  return n;
}
