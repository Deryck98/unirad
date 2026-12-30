/* FILTRO RAIO-X e "REVELAR A CHAPA": a conta que transforma a foto em chapa, feita inteira no aparelho (nada é enviado para converter).
   Cinza, inverte, contraste, contorno, azul frio, brilho suave e bordas escuras. As telas ficam em app.js. */
export const IC_RAIOX = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="2.5" y="2" width="19" height="20" rx="4" fill="#1277c4"/><rect x="4" y="3.5" width="16" height="17" rx="2.6" fill="#0a3f72"/><g fill="none" stroke="#eaf6ff" stroke-width="1.35" stroke-linecap="round"><path d="M12 5v14"/><path d="M11 7.6C8.6 6.7 6.8 7.7 6.3 9.6M13 7.6c2.400-.9 4.200.1 4.700 2M11 10.4c-2.500-.7-4.200.3-4.700 2.300M13 10.4c2.500-.7 4.200.3 4.700 2.300M11 13.2c-2.200-.6-3.900.4-4.300 2.500M13 13.2c2.200-.6 3.900.4 4.300 2.500M11 16c-1.500-.3-2.700.3-3.200 1.700M13 16c1.500-.3 2.700.3 3.200 1.700"/></g></svg>';
export function chapa(img, W, H) {
  W = Math.max(1, Math.round(W)); H = Math.max(1, Math.round(H));
  const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d'); x.drawImage(img, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H), p = d.data, L = new Float32Array(W * H), V = W * 3 + 3; let mi = 255, ma = 0;
  for (let i = 0, j = 0; i < p.length; i += 4, j++) { const v = 255 - (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11); L[j] = v; if (j % 97 === 0) { if (v < mi) mi = v; if (v > ma) ma = v; } }
  for (let i = 0, j = 0; i < p.length; i += 4, j++) {
    const b = j >= V && j % W >= 3 ? Math.abs(L[j] - L[j - V]) / 90 : 0; /* contorno */
    const v = Math.min(1, Math.pow(Math.max(0, Math.min(1, (L[j] - mi) / (ma - mi || 1))), 1.5) * 0.92 + b * 0.6) * 255;
    p[i] = v * 0.84; p[i + 1] = v * 0.95; p[i + 2] = v * 1.02 + 10; p[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  const m = document.createElement('canvas'); m.width = Math.max(1, Math.round(W / 24)); m.height = Math.max(1, Math.round(H / 24)); m.getContext('2d').drawImage(o, 0, 0, m.width, m.height);
  x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.5; x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, W, H); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  const v = x.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, Math.max(W, H) * 0.68); v.addColorStop(0, 'rgba(0,4,12,0)'); v.addColorStop(1, 'rgba(0,4,12,.8)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(235,245,255,.9)'; x.font = `800 ${W * 0.07}px system-ui,sans-serif`; x.fillText('D', W * 0.87, Math.max(H * 0.17, (H - W * 1.25) / 2 + W * 0.13)); /* a letra do lado, como na chapa; em foto alta, dentro da parte que aparece no Início */
  return o;
}
/* a foto pronta para publicar vira outra foto pronta para publicar (mesmo tamanho e mesmo limite de peso). A de antes fica só na memória */
export async function chapaFoto(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const c = chapa(im, im.naturalWidth, im.naturalHeight);
    for (let q = 0.85; q >= 0.35; q -= 0.1) { const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= 1400000) { b._w = c.width; b._h = c.height; b._orig = blob; return b; } }
  } catch { /* cai no aviso abaixo */ } finally { URL.revokeObjectURL(url); }
  throw new Error('Não consegui aplicar o filtro nesta foto. Tente outra.');
}
