/* PROTÓTIPO, só para a prévia: colado por cima do app na hora da captura. Não faz parte do app. */
(() => {
  const mod = window.__modo || 'C'; /* A, B ou C */
  const css = document.createElement('style'); css.textContent = `
  .pimgwrap,.pcs,.pctrack{touch-action:pan-x pan-y!important}
  .zpin{position:fixed;inset:0;z-index:9000;pointer-events:none;background:rgba(0,0,0,0)}
  .zpin img{position:absolute;transform-origin:0 0;object-fit:cover;will-change:transform}
  .ztela{position:fixed;inset:0;z-index:9001;background:#000;touch-action:none;overflow:hidden}
  .ztela img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform-origin:0 0;will-change:transform}
  .ztela button{position:absolute;top:12px;right:12px;width:44px;height:44px;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:24px;line-height:44px;padding:0}`;
  document.head.append(css);
  const meio = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2], dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const grande = (im, src) => { const g = new Image(); g.onload = () => { im.src = src; im.dataset.grande = '1'; }; g.src = src; };
  const ALVO = '.pimgwrap:not(.pcar),.pcs,.pvimg,.pgi,.cudet,.qzimg,.bub';
  /* status: amplia o próprio elemento (o vídeo não para); escala e posição por fora do lugar e do giro que ele já tem */
  let v = null;
  const stMidia = (e) => { const ov = e.target.closest && e.target.closest('#stv'); if (!ov || !e.target.closest('#stcanvas')) return null; return ov.querySelector('.stad-img,.stimg,.sed-cartao img.sed-img,.sed-cartao img:not(.avatar)'); };
  const stComeca = (e) => {
    const el = !v && e.touches.length === 2 && stMidia(e); if (!el) return false; const m = meio(e.touches), ov = document.getElementById('stv'); if (el.matches('.sed-cartao img')) { const w = el.offsetWidth, h = el.offsetHeight; el.style.width = w + 'px'; el.style.height = h + 'px'; } const a = el.getBoundingClientRect(); el.style.scale = '2'; const b = el.getBoundingClientRect(); el.style.scale = '';
    v = { el, ov, m, d: dist(e.touches), ox: 2 * a.left - b.left, oy: 2 * a.top - b.top }; for (let p2 = el; p2 && p2 !== ov.querySelector('#stcanvas'); p2 = p2.parentElement) if (p2 !== el) p2.style.overflow = 'visible';
    if (el.matches('.sed-cartao img')) { el.style.position = 'relative'; el.style.zIndex = '5'; grande(el, el.src.replace('?t=1', '')); }
    const c = document.getElementById('stcanvas'); c.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })); ov.classList.remove('segura'); ov.classList.toggle('paused', !el.matches('.stad-vid')); return true; };
  document.addEventListener('pointermove', (e) => { if (v) e.stopPropagation(); }, true); document.addEventListener('pointerup', (e) => { if (v) e.stopPropagation(); }, true);
  /* A: pinça no lugar; ao soltar volta */
  let p = null;
  const comeca = (e) => {
    if (stComeca(e)) return; if (mod === 'B' || e.touches.length !== 2 || p) return; const b = e.target.closest && e.target.closest(ALVO); if (!b || b.closest('.ztela')) return;
    const im = b.querySelector('img.bimg,img.cudimg') || b.querySelector('img'); if (!im || b.closest('.stv')) return; ['pointercancel', 'pointerup'].forEach((t) => e.target.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'touch' }))); e.target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: -999, clientY: -999 })); e.target.dispatchEvent(new Event('touchcancel', { bubbles: true })); const r = im.getBoundingClientRect(), l = document.createElement('div'), c = im.cloneNode(); l.className = 'zpin'; c.className = '';
    c.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;object-fit:${getComputedStyle(im).objectFit}`; l.append(c); document.body.append(l); im.style.visibility = 'hidden';
    const m = meio(e.touches); p = { im, l, c, r, d: dist(e.touches), mx: m[0] - r.left, my: m[1] - r.top }; grande(c, b.dataset.src || im.src);
  };
  const anda = (e) => {
    if (v) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); if (e.touches.length < 2) return; const s = Math.min(4, Math.max(1, dist(e.touches) / v.d)), m = meio(e.touches); v.el.style.scale = s; v.el.style.translate = `${m[0] - v.ox - s * (v.m[0] - v.ox)}px ${m[1] - v.oy - s * (v.m[1] - v.oy)}px`; return; }
    if (!p) return; if (e.cancelable) e.preventDefault(); e.stopPropagation(); if (e.touches.length < 2) return;
    const s = Math.min(4, Math.max(1, dist(e.touches) / p.d)), m = meio(e.touches);
    p.c.style.transform = `translate(${m[0] - p.r.left - p.mx * s}px,${m[1] - p.r.top - p.my * s}px) scale(${s})`; p.l.style.background = `rgba(0,0,0,${Math.min(.65, (s - 1) * .6)})`;
  };
  const solta = (e) => { if (v && e.touches.length < 2) { const q = v; v = null; q.el.style.transition = 'scale .22s,translate .22s'; q.el.style.scale = '1'; q.el.style.translate = '0px 0px'; q.ov._gesto = Date.now(); setTimeout(() => { q.el.style.transition = q.el.style.scale = q.el.style.translate = ''; q.ov.classList.remove('paused'); }, 240); return; } if (!p || e.touches.length > 1) return; const q = p; p = null; q.c.style.transition = 'transform .22s ease-out'; q.l.style.transition = 'background .22s'; q.c.style.transform = 'none'; q.l.style.background = 'rgba(0,0,0,0)'; setTimeout(() => { q.im.style.visibility = ''; q.l.remove(); }, 230); };
  document.addEventListener('touchstart', comeca, { capture: true, passive: true }); document.addEventListener('touchmove', anda, { capture: true, passive: false });
  ['touchend', 'touchcancel'].forEach((t) => document.addEventListener(t, solta, true));
  /* B: tela cheia com zoom que fica */
  const abre = (src) => {
    const t = document.createElement('div'), im = new Image(), x = document.createElement('button'); t.className = 'ztela'; im.src = src; x.textContent = '✕'; x.setAttribute('aria-label', 'Fechar'); t.append(im, x); document.body.append(t);
    let s = 1, tx = 0, ty = 0, g = null, ult = 0; const W = innerWidth, H = innerHeight;
    const poe = (an) => { const k = im.naturalWidth ? Math.min(W / im.naturalWidth, H / im.naturalHeight) : 0, iw = im.naturalWidth * k, ih = im.naturalHeight * k;
      const lim = (v, tam, f) => { const sobra = (tam - f) / 2 * s, larg = f * s; return larg <= tam ? (tam - tam * s) / 2 : Math.min(-sobra, Math.max(tam - larg - sobra, v)); };
      if (s > 1) { tx = lim(tx, W, iw); ty = lim(ty, H, ih); } else tx = ty = 0;
      im.style.transition = an ? 'transform .2s' : 'none'; im.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; };
    const fim = () => t.remove(); x.addEventListener('click', fim);
    t.addEventListener('touchstart', (e) => { if (e.target === x) return; e.stopPropagation(); const m = e.touches.length > 1 ? meio(e.touches) : [e.touches[0].clientX, e.touches[0].clientY]; g = { n: e.touches.length, m, s, tx, ty, d: e.touches.length > 1 ? dist(e.touches) : 0, dy: 0, mov: false }; });
    t.addEventListener('touchmove', (e) => { if (!g) return; e.preventDefault(); e.stopPropagation(); if (e.touches.length !== g.n) return;
      if (g.n > 1) { const m = meio(e.touches); s = Math.min(4, Math.max(1, g.s * dist(e.touches) / g.d)); tx = m[0] - (g.m[0] - g.tx) * s / g.s; ty = m[1] - (g.m[1] - g.ty) * s / g.s; g.mov = true; return poe(); }
      const dx = e.touches[0].clientX - g.m[0], dy = e.touches[0].clientY - g.m[1]; if (Math.hypot(dx, dy) > 8) g.mov = true;
      if (s > 1) { tx = g.tx + dx; ty = g.ty + dy; return poe(); }
      g.dy = Math.max(0, dy); im.style.transition = 'none'; im.style.transform = `translateY(${g.dy}px) scale(${1 - g.dy / 2400})`; t.style.background = `rgba(0,0,0,${1 - g.dy / 420})`; }, { passive: false });
    t.addEventListener('touchend', (e) => { if (!g) return; e.stopPropagation(); const f = g; g = null; if (s <= 1.02 && f.dy > 100) return fim(); if (f.dy) { t.style.background = ''; return poe(true); }
      if (f.mov || f.n > 1) return poe(true); const c = e.changedTouches[0], n = Date.now(); if (n - ult < 320) { ult = 0; if (s > 1) s = 1; else { s = 2.5; tx = c.clientX * (1 - s); ty = c.clientY * (1 - s); } return poe(true); } ult = n; });
  };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-action="zoom"][data-src],[data-action="chat-zoom"]'); if (!b || mod === 'A') return; if (mod === 'C' && b.closest('.post') && !b.closest('.pvpost,.pvph')) return; e.preventDefault(); e.stopImmediatePropagation(); abre(b.dataset.src); }, true);
})();
