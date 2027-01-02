/* REAÇÕES: uma por pessoa em cada item.
   Publicação e comentário guardam texto: 'raio', 'haha', 'apoio', 'util' e 'revolta' (de sempre) ou o próprio emoji ('❤️').
   Status guarda número em story_views.zap: 0 = nada, 1 = raio, 2 = 😂 (de sempre) ou o código do emoji; negativo não é reação (ver VIEWER_OK).
   Nenhuma coluna nova, e o que já está gravado continua valendo. */
const NOME = { '⚡': 'raio', '😂': 'haha', '🤝': 'apoio', '💡': 'util', '😠': 'revolta' };
const EMOJI_DE = Object.fromEntries(Object.entries(NOME).map(([e, n]) => [n, e]));
/* qualquer emoji único (com variações, tom de pele, bandeira); nada de texto */
export const EMOJI_RE = /^(?:\p{RI}\p{RI}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)$/u;
/* ❤ e ❤️ são o mesmo emoji: guarda sempre o colorido */
const colorido = (e) => (/^\p{Extended_Pictographic}$/u.test(e) && !/^\p{Emoji_Presentation}$/u.test(e) ? e + '\uFE0F' : e);
/* a reação como fica guardada, ou null se não for uma reação */
export function rxDe(v) {
  if (typeof v !== 'string' || !v || v.length > 24) return null;
  if (Object.hasOwn(EMOJI_DE, v)) return v;
  if (!EMOJI_RE.test(v)) return null;
  const e = colorido(v); return NOME[e] || e;
}
/* status: o número da reação. null = emoji de mais de um sinal (bandeira, tom de pele), que não cabe num número */
export function rxNum(k) {
  if (k === 'raio') return 1; if (k === 'haha') return 2;
  const l = [...String(EMOJI_DE[k] || k).replace(/\uFE0F$/, '')]; return l.length === 1 && l[0].codePointAt(0) > 2 ? l[0].codePointAt(0) : null;
}
export function rxDoNum(n) {
  if (!(n > 0)) return null; if (n === 1) return 'raio'; if (n === 2) return 'haha';
  try { return rxDe(String.fromCodePoint(n)) || 'raio'; } catch { return 'raio'; }
}
