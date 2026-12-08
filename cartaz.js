/* Imagens dos posts oficiais programados (1080 x 1080), desenhadas no navegador do fundador quando ele agenda.
   Um modelo por tipo: dica (terça), curiosidade (quarta), direitos (quinta), colega (sexta), leve (sábado),
   convite (domingo). Cada um com cor própria, fundo de exame (raio-x, tomografia ou ressonância), o emblema
   oficial e "UniRad" na fonte da marca. O texto se ajusta (letra menor) para nunca ser cortado.
   No título, "|" marca o destaque: "Os raios X nasceram em|1895" ou "Converse|com quem vive|a radiologia". */
import { emblem } from './emblem.js';

const NAVY = '#0b1f3a', GOLD = '#ffc400', WHITE = '#ffffff';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "DejaVu Sans", sans-serif';
export const MODELOS = {
  dica: { tag: 'DICA DO DIA', bg: ['#0c2350', '#163f86'], exame: 'rx', destaque: 'caixa', bolha: 'esq', cta: 'Salve e mande para a sua equipe.' },
  curiosidade: { tag: 'VOCÊ SABIA?', bg: ['#6a2bd0', '#2a1170'], exame: 'tc', destaque: 'grande', bolha: 'dir', cta: 'Sem a nossa profissão, o diagnóstico não chega ao paciente.' },
  direitos: { tag: 'SEUS DIREITOS', bg: ['#0b7d88', '#06365a'], exame: 'rm', destaque: 'grande', depois: 'pilula', bolha: 'esq', cta: 'Conte aí, sem citar o nome da empresa.' },
  colega: { tag: 'COMUNIDADE', bg: ['#e2307e', '#6c1470'], exame: 'tc', destaque: 'caixa', bolha: 'esq', cta: 'Quer aparecer? Conte sua história no UniRad.' },
  leve: { tag: 'PLANTÃO', bg: ['#ffd02a', '#ffb000'], exame: 'rm', destaque: 'caixa', bolha: 'esq', cta: 'Marque o colega que fala isso todo dia.', claro: true },
  novidade: { tag: 'NOVIDADE DO UNIRAD', bg: ['#0f7a4a', '#06342a'], exame: 'rx', destaque: 'caixa', bolha: 'esq', cta: 'Novidade no app. Conte o que achou!' },
  convite: { tag: 'RESUMO DA SEMANA', bg: ['#2a6cf0', '#0b1f3a'], exame: 'rx', destaque: 'caixa', bolha: 'esq', cta: '' }
};

let emImg = null;
function loadImg(src) { return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function emblema() { if (!emImg) emImg = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false }))); return emImg; }

function wrap(x, text, maxW) {
  const out = [];
  for (const para of String(text || '').replace(/\r/g, '').split('\n')) {
    if (!para.trim()) continue;
    let line = '';
    for (let w of para.split(/\s+/).filter(Boolean)) {
      while (x.measureText(w).width > maxW && w.length > 1) { let k = w.length - 1; while (k > 1 && x.measureText(w.slice(0, k)).width > maxW) k--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, k)); w = w.slice(k); }
      const t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    if (line) out.push(line);
  }
  return out;
}
function rr(x, X, Y, w, h, r) { r = Math.min(r, h / 2, w / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
const font = (w, px) => `${w} ${Math.round(px)}px ${SANS}`;

/* fundos de exame, em traço claro e transparente */
function exame(x, tipo, cor) {
  x.save(); x.strokeStyle = cor; x.fillStyle = cor; x.lineCap = 'round';
  if (tipo === 'rx') { /* tórax: coluna, costelas e clavículas */
    x.globalAlpha = 0.13; x.lineWidth = 18;
    x.beginPath(); x.moveTo(540, 170); x.lineTo(540, 900); x.stroke();
    for (let i = 0; i < 8; i++) { const y = 300 + i * 70, w = 250 + Math.sin(i / 2.2) * 70; x.lineWidth = 15 - i; for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(540 + sd * 20, y); x.bezierCurveTo(540 + sd * (w * 0.6), y - 70, 540 + sd * (w + 40), y + 10, 540 + sd * (w - 20), y + 120); x.stroke(); } }
    x.lineWidth = 16; for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(560 * 1 + sd * 30 - 20 * (sd < 0 ? 1 : -1), 250); x.quadraticCurveTo(540 + sd * 200, 210, 540 + sd * 330, 260); x.stroke(); }
    x.globalAlpha = 0.08; x.lineWidth = 6; x.beginPath(); x.ellipse(540, 560, 380, 420, 0, 0, Math.PI * 2); x.stroke();
  } else if (tipo === 'tc') { /* tomografia: anéis do aparelho e o corte do crânio */
    x.globalAlpha = 0.12; x.lineWidth = 10;
    for (const r of [470, 400]) { x.beginPath(); x.arc(560, 560, r, 0, Math.PI * 2); x.stroke(); }
    x.lineWidth = 4; for (let a = 0; a < 48; a++) { const t = (a / 48) * Math.PI * 2; x.beginPath(); x.moveTo(560 + Math.cos(t) * 430, 560 + Math.sin(t) * 430); x.lineTo(560 + Math.cos(t) * 452, 560 + Math.sin(t) * 452); x.stroke(); }
    x.lineWidth = 14; x.beginPath(); x.ellipse(560, 560, 250, 300, 0, 0, Math.PI * 2); x.stroke();
    x.lineWidth = 8; x.beginPath(); x.ellipse(560, 560, 200, 250, 0, 0, Math.PI * 2); x.stroke();
    x.globalAlpha = 0.1; for (let i = 0; i < 140; i++) { const t = i * 2.39996, r = 20 + (i % 37) * 5; x.beginPath(); x.arc(560 + Math.cos(t) * r, 560 + Math.sin(t) * r * 1.2, 3, 0, Math.PI * 2); x.fill(); }
  } else { /* ressonância: contorno do cérebro com dobras */
    x.globalAlpha = 0.13; x.lineWidth = 10;
    x.beginPath(); x.arc(560, 560, 440, 0, Math.PI * 2); x.stroke();
    x.lineWidth = 8;
    for (let k = 0; k < 7; k++) {
      x.beginPath();
      for (let a = 0; a <= 120; a++) { const t = (a / 120) * Math.PI * 2, r = 330 - k * 42 + Math.sin(t * (9 + k)) * (14 + k * 2); const px = 560 + Math.cos(t) * r * 0.92, py = 560 + Math.sin(t) * r * 1.08; if (a) x.lineTo(px, py); else x.moveTo(px, py); }
      x.closePath(); x.stroke();
    }
    x.beginPath(); x.moveTo(560, 210); x.bezierCurveTo(530, 400, 590, 700, 560, 900); x.stroke();
  }
  x.restore();
}
function pontos(x, X, Y, cols, rows, cor) { x.save(); x.fillStyle = cor; x.globalAlpha = 0.35; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { x.beginPath(); x.arc(X + i * 34, Y + j * 34, 3.5, 0, Math.PI * 2); x.fill(); } x.restore(); }
function trevo(x, cx, cy, r, cor) {
  x.save(); x.fillStyle = cor; x.globalAlpha = 0.28;
  for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * (2 * Math.PI / 3); x.beginPath(); x.arc(cx, cy, r, a - Math.PI / 6, a + Math.PI / 6); x.arc(cx, cy, r * 0.32, a + Math.PI / 6, a - Math.PI / 6, true); x.closePath(); x.fill(); }
  x.beginPath(); x.arc(cx, cy, r * 0.2, 0, Math.PI * 2); x.fill();
  x.restore();
}
function sombra(x, fn) { x.save(); x.fillStyle = 'rgba(0,0,0,.28)'; x.translate(0, 8); fn(); x.fill(); x.restore(); }

/* blocos de conteúdo: cada um sabe medir e desenhar a si mesmo numa escala s (1 = tamanho cheio) */
function blocos(m, it) {
  const tc = m.claro ? NAVY : WHITE;
  const partes = String(it.titulo || '').split('|').map((p) => p.trim());
  const B = [];
  if (it.tipo === 'colega') { B.push({ k: 'caixa', t: 'Colega', px: 104 }, { k: 'head', t: 'da semana', px: 104, c: tc }, { k: 'foto', nome: partes.join(' ').trim() }); }
  else partes.forEach((p, i) => {
    if (!p) return;
    if (partes.length === 1) B.push({ k: 'head', t: p, px: 92, c: tc });
    else if (i === 1) B.push(m.destaque === 'grande' ? { k: 'grande', t: p } : { k: 'caixa', t: p, px: 92 });
    else if (i > 1 && m.depois === 'pilula') B.push({ k: 'pilula', t: p, px: 64 });
    else B.push({ k: 'head', t: p, px: i === 0 && m.destaque === 'grande' ? 66 : 92, c: tc });
  });
  const falas = it.tipo === 'leve' && String(it.texto || '').includes('|') ? it.texto.split('|').map((p) => p.trim()).filter(Boolean).slice(0, 2) : null;
  if (falas) { const curto = falas.every((f) => f.length <= 70); /* falas curtas: letra grande em negrito; longas: letra normal, largura toda */
    B.push({ k: 'bolha', t: falas[0], px: curto ? 54 : 42, lado: 'esq', bg: WHITE, fg: NAVY, bold: curto }); if (falas[1]) B.push({ k: 'bolha', t: falas[1], px: curto ? 54 : 42, lado: 'dir', bg: NAVY, fg: GOLD, bold: curto }); }
  else if (it.texto) B.push({ k: 'bolha', t: it.texto, px: 42, lado: m.bolha, bg: WHITE, fg: NAVY });
  if (it.tipo === 'convite') B.push({ k: 'trx' }, { k: 'botao', t: 'Entre em unirad.app.br', px: 60 });
  if (it.fonte) B.push({ k: 'fonte', t: `Fonte: ${it.fonte}`, px: 26, c: m.claro ? 'rgba(11,31,58,.75)' : 'rgba(255,255,255,.8)' });
  if (m.cta) B.push({ k: 'cta', t: m.cta, px: 38, c: m.claro ? NAVY : GOLD });
  return B;
}
const L = 70, R = 1010, W = R - L;
function medir(x, b, s) {
  const px = (b.px || 40) * s;
  if (b.k === 'head' || b.k === 'cta' || b.k === 'fonte') { x.font = font(b.k === 'fonte' ? 500 : 800, px); b.lines = wrap(x, b.t, W); b.lh = px * 1.15; return b.lines.length * b.lh; }
  if (b.k === 'caixa') { x.font = font(800, px); b.lines = wrap(x, b.t, W - 44); b.lh = px * 1.3; return b.lines.length * b.lh; }
  if (b.k === 'pilula') { x.font = font(800, px); b.lines = wrap(x, b.t, W - 60); b.lh = px * 1.2; return b.lines.length * b.lh + 30; }
  if (b.k === 'grande') { let f = 300 * s; x.font = font(800, f); const w = x.measureText(b.t).width; if (w > W) f *= W / w; b.f = f; return f * 0.86; }
  if (b.k === 'bolha') { x.font = font(b.bold ? 800 : 400, px); const bw = b.bold ? Math.min(W, Math.max(...b.t.split(/\s+/).map((w) => x.measureText(w).width)) + 72) : W; b.lines = wrap(x, b.t, (b.bold ? Math.max(bw, W * 0.55) : W) - 72); b.lh = px * 1.32; b.bw = b.bold ? Math.min(W * 0.62, Math.max(...b.lines.map((l) => x.measureText(l).width)) + 72) : W; return b.lines.length * b.lh + 64 + 24; }
  if (b.k === 'foto') { b.r = 150 * s; return b.r * 2 + (b.nome ? 70 * s : 0); }
  if (b.k === 'trx') { b.r = 56 * s; return b.r * 2; }
  if (b.k === 'botao') { x.font = font(800, px); b.h = px * 2; return b.h; }
  return 0;
}
function desenhar(x, b, y, m, s) {
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  const px = (b.px || 40) * s;
  if (b.k === 'head' || b.k === 'cta' || b.k === 'fonte') { x.font = font(b.k === 'fonte' ? 500 : 800, px); x.fillStyle = b.c; b.lines.forEach((l, i) => x.fillText(l, L, y + px * 0.9 + i * b.lh)); return; }
  if (b.k === 'caixa') {
    x.font = font(800, px);
    b.lines.forEach((l, i) => { const w = x.measureText(l).width + 44, top = y + i * b.lh; rr(x, L - 18, top, w, b.lh - 6, 22 * s); x.fillStyle = m.claro ? NAVY : GOLD; x.fill(); x.fillStyle = m.claro ? GOLD : NAVY; x.fillText(l, L + 4, top + px * 0.98); });
    return;
  }
  if (b.k === 'pilula') { x.font = font(800, px); const w = Math.max(...b.lines.map((l) => x.measureText(l).width)) + 60, h = b.lines.length * b.lh + 30; rr(x, L, y, w, h, Math.min(46 * s, h / 2)); x.fillStyle = WHITE; x.fill(); x.fillStyle = NAVY; b.lines.forEach((l, i) => x.fillText(l, L + 30, y + 15 + px * 0.92 + i * b.lh)); return; }
  if (b.k === 'grande') { x.font = font(800, b.f); x.fillStyle = GOLD; x.fillText(b.t, L - 6, y + b.f * 0.76); return; }
  if (b.k === 'bolha') {
    const h = b.lines.length * b.lh + 64, X = b.lado === 'dir' && b.bold ? R - b.bw : L;
    const forma = () => { rr(x, X, y, b.bw, h, 44 * s); const tx = b.lado === 'dir' ? X + b.bw - 90 : X + 40; x.moveTo(tx, y + h - 2); x.lineTo(tx + (b.lado === 'dir' ? 60 : -8), y + h + 34); x.lineTo(tx + (b.lado === 'dir' ? 0 : 60), y + h - 2); };
    sombra(x, forma); forma(); x.fillStyle = b.bg; x.fill();
    x.font = font(b.bold ? 800 : 400, px); x.fillStyle = b.fg; b.lines.forEach((l, i) => x.fillText(l, X + 36, y + 32 + px * 0.95 + i * b.lh));
    return;
  }
  if (b.k === 'foto') {
    const cx = 540, cy = y + b.r; x.beginPath(); x.arc(cx, cy, b.r + 12 * s, 0, Math.PI * 2); x.fillStyle = GOLD; x.fill(); x.beginPath(); x.arc(cx, cy, b.r, 0, Math.PI * 2); x.fillStyle = '#ff97c8'; x.fill();
    x.textAlign = 'center';
    if (b.nome) { const ini = b.nome.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase(); x.fillStyle = WHITE; x.font = font(800, b.r * 0.8); x.fillText(ini, cx, cy + b.r * 0.28); x.font = font(800, 54 * s); x.fillText(b.nome, cx, cy + b.r + 64 * s); }
    else { x.fillStyle = WHITE; x.fillRect(cx - 12 * s, cy - 80 * s, 24 * s, 160 * s); x.fillRect(cx - 80 * s, cy - 12 * s, 160 * s, 24 * s); }
    x.textAlign = 'left'; return;
  }
  if (b.k === 'trx') {
    [['T', '#00d6d6'], ['R', '#ff5ca8'], ['X', GOLD]].forEach(([t, c], i) => { const cx = L + b.r + 10 + i * b.r * 1.95, cy = y + b.r; x.beginPath(); x.arc(cx, cy, b.r, 0, Math.PI * 2); x.fillStyle = NAVY; x.fill(); x.beginPath(); x.arc(cx, cy, b.r - 6, 0, Math.PI * 2); x.fillStyle = c; x.fill(); x.fillStyle = NAVY; x.textAlign = 'center'; x.font = font(800, b.r * 1.05); x.fillText(t, cx, cy + b.r * 0.38); });
    x.textAlign = 'left'; x.fillStyle = WHITE; x.font = font(700, 40 * s); x.fillText('+ colegas esperando', L + b.r * 6.6, y + b.r + 14 * s); return;
  }
  if (b.k === 'botao') { const forma = () => rr(x, L, y, W, b.h, b.h / 2); sombra(x, forma); forma(); x.fillStyle = GOLD; x.fill(); x.fillStyle = NAVY; x.textAlign = 'center'; x.font = font(800, px); x.fillText(b.t, 540, y + b.h / 2 + px * 0.35); x.textAlign = 'left'; }
}

/* Desenha num canvas de 1080 x 1080. Devolve { escala } (1 = tamanho cheio; menor = texto longo, letra menor). */
export async function desenharCartaz(c, it) {
  const m = MODELOS[it.tipo] || MODELOS.dica;
  c.width = 1080; c.height = 1080; const x = c.getContext('2d');
  try { await document.fonts.load('800 80px UniBrand'); } catch { /* usa a reserva */ }
  const em = await emblema();
  const g = x.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, m.bg[0]); g.addColorStop(1, m.bg[1]); x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
  const traco = m.claro ? NAVY : WHITE;
  exame(x, m.exame, traco);
  pontos(x, 560, 40, 15, 12, m.claro ? WHITE : traco);
  trevo(x, 900, 160, 150, m.claro ? WHITE : traco);
  /* etiqueta inclinada */
  x.save(); x.translate(60, 70); x.rotate(-0.04); x.font = font(800, 40); const tw = x.measureText(m.tag).width + 64;
  const et = () => rr(x, 0, 0, tw, 76, 38); sombra(x, et); et(); x.fillStyle = m.claro ? NAVY : GOLD; x.fill(); x.fillStyle = m.claro ? GOLD : NAVY; x.textBaseline = 'middle'; x.fillText(m.tag, 32, 40); x.restore();
  /* conteúdo: encolhe até caber entre a etiqueta e o rodapé */
  const B = blocos(m, it), TOP = 190, BOT = 925, GAP = 30;
  let s = 1, total = 0;
  for (; s >= 0.36; s -= 0.02) { total = B.reduce((a, b) => a + medir(x, b, s), 0) + GAP * s * (B.length - 1); if (total <= BOT - TOP) break; }
  let y = TOP + Math.max(0, Math.min(40, (BOT - TOP - total) / 2));
  for (const b of B) { desenhar(x, b, y, m, s); y += medir(x, b, s) + GAP * s; }
  /* rodapé: emblema, UniRad na fonte da marca e o endereço */
  x.beginPath(); x.arc(110, 990, 42, 0, Math.PI * 2); x.fillStyle = WHITE; x.fill();
  if (em) x.drawImage(em, 72, 952, 76, 76);
  x.fillStyle = m.claro ? NAVY : WHITE; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.font = '800 66px UniBrand, Georgia, serif'; x.fillText('UniRad', 166, 1014);
  x.font = font(800, 36); const uw = x.measureText('unirad.app.br').width + 56; rr(x, 1010 - uw, 960, uw, 62, 31); x.fillStyle = m.claro ? NAVY : GOLD; x.fill(); x.fillStyle = m.claro ? GOLD : NAVY; x.textAlign = 'center'; x.fillText('unirad.app.br', 1010 - uw / 2, 1004); x.textAlign = 'left';
  return { escala: Math.max(0.36, Math.round(s * 100) / 100), cabe: total <= BOT - TOP };
}
export async function cartaz(it) {
  const c = document.createElement('canvas'); await desenharCartaz(c, it);
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}
