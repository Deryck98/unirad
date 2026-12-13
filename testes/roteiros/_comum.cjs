// Auxiliar dos roteiros: caminhos e fotos de teste.
// RAIZ    = pasta do repositório (onde o wrangler roda os comandos no banco local)
// CAPTURAS = pasta temporária para as capturas de tela dos roteiros
// fotos() = cria (uma vez) as 3 fotos usadas no roteiro foto.cjs, desenhadas no próprio Chromium:
//           empe.jpg (3000x4000), deitada.jpg (4000x3000) e print.png (1170x2532, leve)
const path = require('path'), os = require('os'), fs = require('fs');
const RAIZ = path.resolve(__dirname, '..', '..');
const BASE = path.join(os.tmpdir(), 'unirad-roteiros');
const CAPTURAS = path.join(BASE, 'capturas') + path.sep;
const FOTOS = path.join(BASE, 'fotos') + path.sep;
fs.mkdirSync(CAPTURAS, { recursive: true });
fs.mkdirSync(FOTOS, { recursive: true });

async function fotos(browser) {
  const lista = [['empe.jpg', 3000, 4000, 'image/jpeg'], ['deitada.jpg', 4000, 3000, 'image/jpeg'], ['print.png', 1170, 2532, 'image/png']];
  if (lista.every(([f]) => fs.existsSync(FOTOS + f))) return FOTOS;
  const pg = await browser.newPage();
  for (const [f, w, h, tipo] of lista) {
    const b64 = await pg.evaluate(async ({ w, h, tipo }) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      if (tipo === 'image/png') {
        // print de tela: fundo liso com faixas, fica leve
        x.fillStyle = '#f4f6fb'; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? '#0b1f3a' : '#f5b301'; x.fillRect(60, 120 + i * 60, w - 120, 24); }
      } else {
        // foto de câmera: ruído colorido, fica pesada como uma foto real (vários MB)
        const img = x.createImageData(w, h), d = img.data;
        for (let i = 0; i < d.length; i += 4) { d[i] = Math.random() * 255; d[i + 1] = Math.random() * 255; d[i + 2] = Math.random() * 255; d[i + 3] = 255; }
        x.putImageData(img, 0, 0);
      }
      const blob = await new Promise((r) => c.toBlob(r, tipo, 0.92));
      const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return btoa(s);
    }, { w, h, tipo });
    fs.writeFileSync(FOTOS + f, Buffer.from(b64, 'base64'));
  }
  await pg.close();
  return FOTOS;
}

module.exports = { RAIZ, CAPTURAS, FOTOS, fotos };
