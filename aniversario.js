/* ANIVERSÁRIO: os desenhos (balões, confete, letras), feitos por código, sem imagem de fora. As telas ficam em app.js. */
import { linhas, sorte, tela, SANS } from './temporadas.js';
const COR = ['#f5b301', '#ffffff', '#5aa2ff', '#ff7eb0', '#7ee0b8'];
function balao(x, cx, cy, r, cor, claro, marca) {
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = r / 34; x.beginPath(); x.moveTo(cx, cy + r * 1.2); x.bezierCurveTo(cx + r * 0.35, cy + r * 2, cx - r * 0.4, cy + r * 2.7, cx + r * 0.1, cy + r * 3.6); x.stroke();
  const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.05, cx, cy, r * 1.25); g.addColorStop(0, claro); g.addColorStop(0.55, cor); g.addColorStop(1, 'rgba(0,0,0,.55)');
  const f = (c) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx, cy + r * 1.18); x.bezierCurveTo(cx - r * 0.75, cy + r * 0.85, cx - r * 1.02, cy + r * 0.3, cx - r, cy - r * 0.12); x.bezierCurveTo(cx - r * 0.98, cy - r * 0.8, cx - r * 0.5, cy - r * 1.1, cx, cy - r * 1.1); x.bezierCurveTo(cx + r * 0.5, cy - r * 1.1, cx + r * 0.98, cy - r * 0.8, cx + r, cy - r * 0.12); x.bezierCurveTo(cx + r * 1.02, cy + r * 0.3, cx + r * 0.75, cy + r * 0.85, cx, cy + r * 1.18); x.fill(); };
  f(cor); f(g); x.fillStyle = cor; x.beginPath(); x.moveTo(cx, cy + r * 1.12); x.lineTo(cx - r * 0.13, cy + r * 1.32); x.lineTo(cx + r * 0.13, cy + r * 1.32); x.fill();
  if (marca) x.drawImage(marca, cx - r * 0.62, cy - r * 0.7, r * 1.24, r * 1.24);
  x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.ellipse(cx - r * 0.48, cy - r * 0.6, r * 0.1, r * 0.24, 0.6, 0, 7); x.fill();
}
function fundo(x, W, H, n) {
  const g = x.createLinearGradient(0, 0, W * 0.3, H), q = sorte(31); g.addColorStop(0, '#0b1f3a'); g.addColorStop(0.45, '#3a2a86'); g.addColorStop(0.8, '#b13a7c'); g.addColorStop(1, '#f08a4b'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) { x.save(); x.translate(q() * W, q() * H); x.rotate(q() * 6); x.globalAlpha = 0.55 + q() * 0.45; x.fillStyle = COR[i % 5]; const t = W / 120 * (0.7 + q()); if (i % 4) x.fillRect(-t, -t / 2.6, t * 2, t * 0.8); else { x.beginPath(); x.arc(0, 0, t * 0.6, 0, 7); x.fill(); } x.restore(); }
}
function baloes(x, W, H, marca) {
  const k = W / 1080, fd = H / W < 1.5, r = (fd ? 118 : 150) * k, b = fd ? 0.16 : 0.17, Y = (v) => H * v;
  balao(x, W * 0.14, Y(b + 0.09), r * 0.86, '#2f6df0', '#a9c8ff'); balao(x, W * 0.86, Y(b + 0.07), r * 0.9, '#e2488f', '#ffc0dc'); balao(x, W * 0.31, Y(b - 0.03), r * 0.92, '#e9a800', '#ffe9a6'); balao(x, W * 0.69, Y(b - 0.045), r * 0.86, '#24b28a', '#b9f5df'); balao(x, W * 0.5, Y(b + 0.045), r * 1.28, '#f7f8fb', '#ffffff', marca);
}
/* uma linha que sempre cabe: diminui a letra (nome comprido) */
function cabe(x, t, peso, tam, max) { x.font = `${peso} ${tam}px ${SANS}`; const w = x.measureText(t).width; if (w > max) x.font = `${peso} ${tam * max / w}px ${SANS}`; }
function titulo(x, W, y, k) {
  x.textAlign = 'center'; x.shadowColor = 'rgba(11,31,58,.6)'; x.shadowBlur = 24 * k; x.fillStyle = '#fff'; x.font = `800 ${104 * k}px ${SANS}`; x.fillText('Feliz', W / 2, y);
  const g = x.createLinearGradient(0, y, 0, y + 170 * k); g.addColorStop(0, '#fff3c4'); g.addColorStop(1, '#f5b301'); x.fillStyle = g; cabe(x, 'aniversário', 900, 166 * k, W * 0.94); x.fillText('aniversário', W / 2, y + 158 * k); x.fillStyle = '#fff';
}
/* tela de parabéns em três camadas, para os balões se mexerem sozinhos: [fundo, balões, letras] */
export function arteParabens({ W, H, nome, frases, marca }) {
  const k = W / 1080, [a, x] = tela(W, H), [b, y] = tela(W, H), [c, z] = tela(W, H), t = H * 0.55;
  fundo(x, W, H, 130); baloes(y, W, H, marca); titulo(z, W, t, k);
  cabe(z, nome + '!', 800, 84 * k, W * 0.9); z.fillText(nome + '!', W / 2, t + 288 * k); frases.forEach((l, i) => { cabe(z, l, 600, 46 * k, W * 0.92); z.fillText(l, W / 2, t + (392 + i * 60) * k); });
  return [a.toDataURL('image/jpeg', 0.9), b.toDataURL(), c.toDataURL()];
}
/* o cartão: 9:16 para o status e 4:5 para o feed. Sem nome; a idade só entra se a pessoa ligar a chave */
export function arteNiver({ frase, formato, marca, idade }) {
  const fd = formato === 'feed', W = 1080, H = fd ? 1350 : 1920, [c, x] = tela(W, H), t = fd ? (idade ? 730 : 800) : idade ? 1020 : 1066;
  fundo(x, W, H, fd ? 90 : 130); baloes(x, W, H, marca); titulo(x, W, t, 1);
  if (idade) { x.font = `800 84px ${SANS}`; x.fillText(`${idade} anos`, W / 2, t + 270); }
  let r = linhas(x, frase, 560, 46); if (r.f < 46 || r.l.length > 2) r = linhas(x, frase, 760, 46); /* frase curta: duas linhas parecidas */
  const { l, f } = r; x.fillStyle = '#fff'; x.textAlign = 'center'; l.forEach((s, i) => x.fillText(s, W / 2, t + (idade ? 352 : 290) + i * f * 1.3));
  x.font = `700 34px ${SANS}`; const y = fd ? H - 62 : 1660, w = x.measureText('unirad.app.br').width; x.shadowBlur = 0; if (marca) x.drawImage(marca, W / 2 - (w + 72) / 2, y - 40, 56, 56); x.fillText('unirad.app.br', W / 2 + 36, y);
  return c;
}
/* confete parado da faixa do Início */
export function confeteFixo() { const q = sorte(77); return Array.from({ length: 46 }, (_, i) => `<i style="left:${(q() * 100).toFixed(1)}%;top:${(q() * 78).toFixed(1)}%;background:${COR[i % 5]};transform:rotate(${Math.round(q() * 360)}deg)"></i>`).join(''); }
/* chuva de confete: uma vez, uns 5 segundos, só transform e opacity; não recebe toque e some sozinha */
export function chuva() {
  const c = document.createElement('div'), r = Math.random; c.className = 'nvchuva'; c.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 54; i++) { const e = document.createElement('i'), w = 7 + r() * 6; e.style.cssText = `left:${(r() * 100).toFixed(1)}%;width:${w.toFixed(1)}px;height:${(i % 4 ? w * 0.45 : w).toFixed(1)}px;border-radius:${i % 4 ? 1 : 9}px;background:${COR[i % 5]}`; c.appendChild(e); }
  document.body.appendChild(c);
  Promise.all([...c.children].map((e) => { const d = r() * 90 - 45, g = (r() < 0.5 ? -1 : 1) * (360 + r() * 540); return e.animate([{ transform: 'translate(0,-20px)', opacity: 1 }, { transform: `translate(${d}px,${innerHeight * 0.55}px) rotate(${g * 0.6}deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${-d / 2}px,${innerHeight + 30}px) rotate(${g}deg)`, opacity: 0.4 }], { duration: 2400 + r() * 1600, delay: r() * 1300, fill: 'both' }).finished; })).catch(() => {}).then(() => c.remove());
  return c;
}
