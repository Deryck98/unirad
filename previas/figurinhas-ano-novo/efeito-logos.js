/* ---------- foguetes que explodem em logos ----------
   Uma vez só, uns 4 segundos. Até 13 mini-logos por explosão. Só transform e opacity (o celular desenha sem esforço).
   geo: onde está o "Feliz" do cartão, em px; sem geo não aparece texto. parado(): congela junto com o status. */
const OURO = '#f5b500', n1 = (v) => Math.round(v * 10) / 10;
export function fogosLogos(host, { src, focos = [[0.27, 0.27, 0], [0.75, 0.2, 900], [0.5, 0.31, 1800]], geo = null, parado = null, fim = null } = {}) {
  const W = host.clientWidth, H = host.clientHeight, z = Math.max(0.55, Math.min(1, W / 390)), c = document.createElement('div'), A = []; if (!W || !H) return fim && fim();
  c.className = 'tmplg'; c.setAttribute('aria-hidden', 'true');
  const poe = (tag, css, q, o) => { const e = document.createElement(tag); if (tag === 'img') { e.src = src; e.alt = ''; } e.style.cssText = css; c.appendChild(e); A.push(e.animate(q, { fill: 'both', ...o })); return e; };
  const SOBE = 650, L = Math.round(26 * z);
  for (const [fx, fy, at] of focos) {
    const x = fx * W, y = fy * H, cai = 64 * z, em = `left:${n1(x)}px;top:${n1(y)}px;`;
    poe('i', `${em}width:${n1(7 * z)}px;height:${n1(110 * z)}px;margin-left:${n1(-3.5 * z)}px;border-radius:9px;background:linear-gradient(#fff6d0,${OURO} 14%,rgba(245,181,0,0))`, [{ transform: `translateY(${n1(H - y)}px)`, opacity: 1 }, { transform: 'translateY(0)', opacity: 1, offset: 0.94 }, { transform: 'translateY(0)', opacity: 0 }], { duration: SOBE, delay: at, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' }).style.opacity = 0;
    const r = 70 * z; poe('i', `${em}width:${2 * r}px;height:${2 * r}px;margin:${-r}px;border-radius:50%;background:radial-gradient(circle,#fff6d0,rgba(245,181,0,.55) 40%,rgba(245,181,0,0) 70%)`, [{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.25 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 480, delay: at + SOBE - 40 });
    for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + Math.random() * 0.25, d = (i % 2 ? 62 : 104) * z * (0.9 + Math.random() * 0.2), X = Math.cos(a) * d, Y = Math.sin(a) * d, g = (i % 2 ? -1 : 1) * (200 + Math.random() * 200);
      poe('img', `${em}width:${L}px;height:${L}px;margin:${-L / 2}px`, [{ transform: 'scale(.2)', opacity: 0, easing: 'cubic-bezier(.1,.7,.3,1)' }, { transform: `translate(${n1(X * 0.45)}px,${n1(Y * 0.45)}px) rotate(${n1(g * 0.3)}deg)`, opacity: 1, offset: 0.12, easing: 'cubic-bezier(.1,.7,.3,1)' }, { transform: `translate(${n1(X)}px,${n1(Y)}px) rotate(${n1(g * 0.7)}deg)`, opacity: 1, offset: 0.55, easing: 'ease-in' }, { transform: `translate(${n1(X * 1.1)}px,${n1(Y + cai)}px) rotate(${n1(g)}deg) scale(.8)`, opacity: 0 }], { duration: 1450, delay: at + SOBE }); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + 0.2, d = (i % 2 ? 84 : 128) * z, p = Math.max(3, 5 * z); poe('i', `${em}width:${n1(p)}px;height:${n1(p)}px;margin:${n1(-p / 2)}px;border-radius:50%;background:${OURO}`, [{ transform: 'scale(.4)', opacity: 0 }, { opacity: 1, offset: 0.1 }, { transform: `translate(${n1(Math.cos(a) * d)}px,${n1(Math.sin(a) * d)}px)`, opacity: 1, offset: 0.6 }, { transform: `translate(${n1(Math.cos(a) * d * 1.1)}px,${n1(Math.sin(a) * d + cai * 0.7)}px) scale(.5)`, opacity: 0 }], { duration: 1150, delay: at + SOBE, easing: 'ease-out' }); }
  }
  if (geo) { /* "Feliz 2027" em amarelo, no lugar exato do texto do cartão */
    const pop = [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', opacity: 1, offset: 0.32 }, { transform: 'scale(1)', opacity: 1, offset: 0.86 }, { transform: 'scale(1)', opacity: 0 }];
    const letra = (t, x, y, f, w, e) => { poe('span', `left:${n1(x - w / 2)}px;top:${n1(y - f)}px;width:${n1(w)}px;height:${n1(f * 1.3)}px`, pop, { duration: 1700, delay: 2650 + e, easing: 'ease-out' }).innerHTML = `<svg width="100%" height="100%" overflow="visible" aria-hidden="true"><text x="${n1(w / 2)}" y="${n1(f)}" text-anchor="middle" font-size="${n1(f)}" stroke-width="${n1(f * 0.09)}">${t}</text></svg>`; };
    letra(geo.t1, geo.x, geo.y1, geo.f1, geo.f1 * 5, 0); const d = geo.f2 * 0.62; [...geo.t2].forEach((k, i) => letra(k, geo.x + d * (i - geo.t2.length / 2 + 0.5), geo.y2, geo.f2, d * 1.6, 60 + i * 60));
  }
  host.appendChild(c); let on = true;
  const vigia = parado && setInterval(() => { const p = parado(); if (p === on) { on = !p; A.forEach((a) => (p ? a.pause() : a.playState === 'paused' && a.play())); } }, 100);
  Promise.all(A.map((a) => a.finished)).catch(() => {}).then(() => { clearInterval(vigia); c.remove(); if (fim) fim(); }); return c;
}
