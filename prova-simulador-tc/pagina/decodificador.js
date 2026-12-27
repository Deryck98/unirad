/* Lê um bloco de cortes JPEG-LS (sem perda) fora da tela principal, para a navegação não travar. */
let pronto;
function carregar(arquivo) {
  return new Promise((ok, falha) => {
    try {
      importScripts('lib/' + arquivo + '.js');
      const f = self.CharLSWASM || self.CharLS;
      Promise.resolve(f({ locateFile: (n) => 'lib/' + n })).then(ok, falha);
    } catch (e) { falha(e); }
  });
}
// se o navegador não aceitar WebAssembly, usa a versão em JavaScript puro (mais lenta)
pronto = carregar('charlswasm_decode').catch(() => { self.CharLSWASM = undefined; return carregar('charlsjs_decode'); });

onmessage = async ({ data: { id, bloco, desloc, tam } }) => {
  try {
    const lib = await pronto;
    const cab = new DataView(bloco), n = cab.getUint32(0, true);
    const saida = new Int16Array(n * tam);
    let p = 4 * (n + 1);
    for (let s = 0; s < n; s++) {
      const t = cab.getUint32(4 * (s + 1), true);
      const d = new lib.JpegLSDecoder();
      d.getEncodedBuffer(t).set(new Uint8Array(bloco, p, t));
      d.decode();
      const b = d.getDecodedBuffer();
      const u = new Uint16Array(b.slice().buffer);
      const o = s * tam;
      for (let i = 0; i < tam; i++) saida[o + i] = u[i] - desloc;
      d.delete(); p += t;
    }
    postMessage({ id, saida }, [saida.buffer]);
  } catch (e) { postMessage({ id, erro: String(e && e.message || e) }); }
};
