/* Vídeo no status: o que roda no próprio celular (ler, cortar, reduzir e gravar). Sem biblioteca de fora: usa só o que o
   navegador já tem (canvas + MediaRecorder). Os limites ficam em limites.js. */
import { VIDEO_SEG_MAX } from './limites.js';
const LADO_MAIOR = 1280, LADO_MENOR = 720; /* 720p */
export const BITS_VIDEO = 1500000, BITS_SOM = 96000;
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

/* MP4 primeiro: é o que abre em iPhone e Android */
const TIPOS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export function tipoGravacao() {
  if (typeof MediaRecorder === 'undefined') return '';
  const seguro = (t) => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } };
  return TIPOS.find(seguro) || (seguro('video/mp4') ? 'video/mp4' : '');
}
export const podeReduzir = () => !!(tipoGravacao() && HTMLCanvasElement.prototype.captureStream);
const limpo = (t) => String(t || '').split(';')[0];

export function abreVideo(url, video = document.createElement('video')) {
  return new Promise((res, rej) => {
    const erro = () => rej(new Error('Não consegui abrir este vídeo. Tente outro.')), t = setTimeout(erro, 15000);
    video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto';
    video.onerror = () => { clearTimeout(t); erro(); };
    video.onloadeddata = async () => {
      clearTimeout(t); video.onloadeddata = null;
      /* arquivo sem duração no cabeçalho: ir até o fim faz o navegador descobrir */
      if (!Number.isFinite(video.duration)) { try { await vaiPara(video, 1e7); } catch { /* segue sem */ } }
      if (!Number.isFinite(video.duration) || !video.videoWidth) return erro();
      res(video);
    };
    video.src = url; video.load();
  });
}
export function vaiPara(video, s) {
  return new Promise((res) => {
    if (Math.abs(video.currentTime - s) < 0.02 && video.readyState >= 2) return res();
    const fim = () => { clearTimeout(t); video.removeEventListener('seeked', fim); res(); }, t = setTimeout(fim, 4000);
    video.addEventListener('seeked', fim); video.currentTime = s;
  });
}
const medida = (v) => {
  const M = Math.max(v.videoWidth, v.videoHeight), m = Math.min(v.videoWidth, v.videoHeight), k = Math.min(1, LADO_MAIOR / M, LADO_MENOR / m);
  return { w: Math.max(2, Math.round(v.videoWidth * k / 2) * 2), h: Math.max(2, Math.round(v.videoHeight * k / 2) * 2) };
};
/* capa: um quadro do começo do trecho (é a imagem que aparece antes de o vídeo carregar) */
export async function capaVideo(url, ini = 0) {
  const v = await abreVideo(url); await vaiPara(v, Math.min(ini + 0.25, Math.max(0, v.duration - 0.05))); await dorme(60);
  const { w, h } = medida(v), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h);
  v.removeAttribute('src'); v.load();
  const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82)); if (!b) throw new Error('Não consegui ler este vídeo.');
  return { blob: b, w, h };
}

/* o navegador grava WEBM sem dizer a duração (a barra não funcionaria): escreve a duração no cabeçalho */
export async function comDuracao(blob, seg) {
  if (!/webm/.test(blob.type)) return blob;
  const cab = new Uint8Array(await blob.slice(0, 4096).arrayBuffer());
  for (let p = 0; p < cab.length - 14; p++) {
    if (cab[p] !== 0x15 || cab[p + 1] !== 0x49 || cab[p + 2] !== 0xa9 || cab[p + 3] !== 0x66) continue;
    let n = 1; while (n <= 8 && !(cab[p + 4] & (0x80 >> (n - 1)))) n++;
    let tam = cab[p + 4] & (0xff >> n); for (let i = 1; i < n; i++) tam = tam * 256 + cab[p + 4 + i];
    const a = p + 4 + n, corpo = cab.slice(a, a + tam);
    for (let q = 0; q < corpo.length - 2; q++) if (corpo[q] === 0x44 && corpo[q + 1] === 0x89) return blob; /* já tem */
    const d = new Uint8Array(11), t = tam + 11; d.set([0x44, 0x89, 0x88]); new DataView(d.buffer).setFloat64(3, seg * 1000);
    const cabN = new Uint8Array(8); cabN[0] = 1; new DataView(cabN.buffer).setUint32(4, t);
    return new Blob([cab.slice(0, p + 4), cabN, corpo, d, blob.slice(a + tam)], { type: blob.type });
  }
  return blob;
}

/* já está pequeno e num formato que abre em qualquer aparelho? então não precisa refazer (e perder qualidade) */
export async function jaServe(file, seg) {
  if (!/^video\/(mp4|webm)$/.test(limpo(file.type)) || file.size > seg * (BITS_VIDEO * 1.4 + BITS_SOM) / 8) return false;
  if (limpo(file.type) === 'video/webm') return true;
  const u = new Uint8Array(await file.arrayBuffer());
  for (let p = u.indexOf(0x68); p >= 0 && p + 3 < u.length; p = u.indexOf(0x68, p + 1)) if ((u[p + 1] === 0x76 || u[p + 1] === 0x65) && u[p + 2] === (u[p + 1] === 0x76 ? 0x63 : 0x76) && u[p + 3] === 0x31) return false; /* hvc1/hev1: muitos aparelhos não abrem */
  return true;
}

/* Corta e reduz: toca o trecho e grava de novo em 720p. Leva mais ou menos o tempo do trecho.
   video: elemento já aberto e na tela; som e fonte: AudioContext e a saída de som do vídeo, criados no toque da pessoa
   (exigência do iPhone).
   sinal: { cancelado }. avisa(0..1). Se o app sair da tela, espera voltar. */
export async function reduzVideo(video, ini, seg, { som = null, fonte = null, avisa = () => {}, sinal = {} } = {}) {
  const tipo = tipoGravacao(), { w, h } = medida(video), c = document.createElement('canvas'), g = c.getContext('2d', { alpha: false });
  c.width = w; c.height = h; video.pause(); await vaiPara(video, ini);
  g.drawImage(video, 0, 0, w, h);
  const st = c.captureStream(30);
  if (som && fonte) {
    try { const d = som.createMediaStreamDestination(); fonte.connect(d); d.stream.getAudioTracks().forEach((t) => st.addTrack(t)); video.muted = false; video.volume = 1; }
    catch { video.muted = true; }
  } else video.muted = true;
  const rec = new MediaRecorder(st, { mimeType: tipo, videoBitsPerSecond: BITS_VIDEO, audioBitsPerSecond: BITS_SOM }), partes = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) partes.push(e.data); };
  const acabou = new Promise((r) => { rec.onstop = r; }); let falha = null; rec.onerror = () => { falha = new Error('Não consegui reduzir este vídeo.'); };
  const toca = async () => { try { await video.play(); } catch { video.muted = true; await video.play(); } };
  const vis = () => { if (document.hidden) { video.pause(); if (rec.state === 'recording') rec.pause(); } else { if (rec.state === 'paused') rec.resume(); toca().catch(() => {}); } };
  document.addEventListener('visibilitychange', vis);
  const fim = Math.min(video.duration || Infinity, ini + Math.min(seg, VIDEO_SEG_MAX));
  try {
    await toca(); rec.start(1000);
    let parado = Date.now(), ult = video.currentTime;
    await new Promise((res, rej) => {
      const passo = () => {
        if (sinal.cancelado) return rej(new Error('cancelado')); if (falha) return rej(falha);
        const t = video.currentTime;
        if (t !== ult || document.hidden) { ult = t; parado = Date.now(); } else if (Date.now() - parado > 12000) return rej(new Error('O vídeo travou ao ser reduzido. Tente de novo.'));
        if (!document.hidden) g.drawImage(video, 0, 0, w, h);
        avisa(Math.max(0, Math.min(1, (t - ini) / (fim - ini))));
        if (t >= fim - 0.02 || video.ended) return res();
        if (document.hidden) setTimeout(passo, 300); else requestAnimationFrame(passo);
      };
      passo();
    });
  } finally {
    document.removeEventListener('visibilitychange', vis); video.pause();
    if (rec.state !== 'inactive') { rec.stop(); await Promise.race([acabou, dorme(4000)]); }
    st.getTracks().forEach((t) => t.stop()); if (fonte) { try { fonte.disconnect(); } catch { /* ok */ } }
  }
  const s = fim - ini, b = new Blob(partes, { type: limpo(tipo) }); if (!b.size) throw new Error('Não consegui reduzir este vídeo.');
  return { blob: await comDuracao(b, s), seg: Math.max(1, Math.min(VIDEO_SEG_MAX, Math.round(s))) };
}

/* gravação pela câmera, já no tamanho certo */
export function gravaCamera(stream) {
  const tipo = tipoGravacao(), rec = new MediaRecorder(stream, { mimeType: tipo, videoBitsPerSecond: BITS_VIDEO, audioBitsPerSecond: BITS_SOM }), partes = [], t0 = Date.now();
  rec.ondataavailable = (e) => { if (e.data && e.data.size) partes.push(e.data); };
  const fim = new Promise((r) => { rec.onstop = r; }); rec.start(1000);
  return {
    passou: () => (Date.now() - t0) / 1000,
    async para() { const s = Math.min(VIDEO_SEG_MAX, (Date.now() - t0) / 1000); if (rec.state !== 'inactive') rec.stop(); await Promise.race([fim, dorme(4000)]); const b = new Blob(partes, { type: limpo(tipo) }); return { blob: await comDuracao(b, s), seg: Math.max(1, Math.round(s)) }; },
  };
}
