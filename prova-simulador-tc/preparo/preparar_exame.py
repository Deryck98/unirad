"""Prepara o exame da prova de conceito (não roda no app).
Entrada: duas pastas DICOM do mesmo exame público (filtro de cérebro e filtro de osso).
Saída: pasta "exame" com blocos JPEG-LS sem perda + exame.json.
Uso: python preparar_exame.py PASTA_CEREBRO PASTA_OSSO SAIDA
Precisa de: pydicom numpy scipy imagecodecs pillow
"""
import sys, glob, json, os, struct, hashlib
import numpy as np, pydicom, scipy.ndimage as nd, imagecodecs as ic
from concurrent.futures import ThreadPoolExecutor

JUNTAR = 3            # média de 3 cortes de 0,3 mm -> passo de 0,9 mm
INI, FIM = 9, 239     # do pescoço (para dar para marcar baixo demais) até acima do vértice
POR_BLOCO = 10
DESLOC = 2048         # HU + 2048 para caber em inteiro sem sinal
ROSTO_LINHA = 118     # a origem já removeu o rosto à frente desta linha; repetimos a remoção nas duas séries
ROSTO_CORTE = 135     # corte (já contado a partir de INI) abaixo do qual o rosto é removido

def ler(pasta):
    fs = [pydicom.dcmread(f) for f in glob.glob(os.path.join(pasta, '*'))]
    fs.sort(key=lambda f: float(f.ImagePositionPatient[2]))
    v = np.stack([f.pixel_array * float(f.RescaleSlope) + float(f.RescaleIntercept) for f in fs]).astype(np.int16)
    return v, fs

def juntar(v):
    n = len(v) // JUNTAR
    return np.rint(v[:n*JUNTAR].reshape(n, JUNTAR, 512, 512).astype(np.float32).mean(1)).astype(np.int16)

def mascara_cabeca(a):
    m = nd.binary_opening(a > -500, iterations=2)
    l, _ = nd.label(m); s = np.bincount(l.ravel()); s[0] = 0
    m = nd.binary_dilation(l == s.argmax(), iterations=6)
    for i in range(len(m)): m[i] = nd.binary_fill_holes(m[i])
    return m

def topogramas(v, info, saida):
    """Topograma calculado: soma da atenuação do próprio exame, de lado e de frente (não é a imagem original do aparelho)."""
    from PIL import Image
    px, _, dz = info['passo']; mu = np.clip(v, -1000, 3000).astype(np.float32)/1000 + 1; alt = int(round(len(v)*dz/px))
    for nome, eixo in (('lateral', 2), ('frontal', 1)):
        p = np.asarray(Image.fromarray(mu.sum(eixo)[::-1]*px*.02).resize((512, alt), Image.BICUBIC))
        q = p + 1.2*(p - nd.gaussian_filter(p, 6)); lo, hi = np.percentile(p[p > .05], 2)*.35, np.percentile(p, 99.7)
        Image.fromarray((np.clip((q-lo)/(hi-lo), 0, 1)**.85*255).astype(np.uint8)).save(f'{saida}/topo-{nome}.png', optimize=True)
    # cantos em mm: borda da frente (y), da direita do paciente (x) e de cima (z)
    return dict(larg=512*px, alt=len(v)*dz, x0=info['origem'][0]-px/2, y0=info['origem'][1]-px/2, topo=info['origem'][2]+(len(v)-.5)*dz)

def main(pc, po, saida):
    with ThreadPoolExecutor(2) as e: (c, fc), (o, fo) = e.map(ler, (pc, po))
    zc, zo = ([float(f.ImagePositionPatient[2]) for f in x] for x in (fc, fo)); assert np.allclose(zc, zo, atol=.01)
    a = juntar(c); m = mascara_cabeca(a)
    os.makedirs(saida, exist_ok=True)
    esp = float(fc[0].PixelSpacing[0]); dz = (zc[-1]-zc[0])/(len(zc)-1)
    x, y, _ = map(float, fc[0].ImagePositionPatient)
    info = dict(dim=[512, 512, FIM-INI], passo=[esp, esp, round(dz*JUNTAR, 4)],
                origem=[x, y, zc[0] + dz*(INI*JUNTAR + (JUNTAR-1)/2)], desloc=DESLOC, porBloco=POR_BLOCO, series={})
    for nome, v in (('cerebro', a), ('osso', juntar(o))):
        v = np.where(m, v, -1024)[INI:FIM].astype(np.int16)
        v[:ROSTO_CORTE, :ROSTO_LINHA] = -1024
        v = np.maximum(v, -DESLOC); tam = []
        with ThreadPoolExecutor(4) as e: enc = list(e.map(lambda s: ic.jpegls_encode((s.astype(np.int32)+DESLOC).astype(np.uint16)), v))
        for s, b in zip(v, enc):
            assert np.array_equal(ic.jpegls_decode(b).astype(np.int32)-DESLOC, s), 'perda!'
        for k in range(0, len(enc), POR_BLOCO):
            p = enc[k:k+POR_BLOCO]
            d = struct.pack('<%dI' % (len(p)+1), len(p), *map(len, p)) + b''.join(p)
            open(f'{saida}/{nome}-{k//POR_BLOCO:02d}.bin', 'wb').write(d); tam.append(len(d))
        info['series'][nome] = dict(bytes=tam, min=int(v.min()), max=int(v.max()), sha256=hashlib.sha256(v.tobytes()).hexdigest())
        np.save(os.path.join(os.path.dirname(os.path.abspath(saida)), f'conferir_{nome}.npy'), v)
        print(nome, round(sum(tam)/1e6, 2), 'MB', v.min(), v.max())
    info['topo'] = topogramas(np.load(os.path.join(os.path.dirname(os.path.abspath(saida)), 'conferir_cerebro.npy')), info, saida)
    json.dump(info, open(f'{saida}/exame.json', 'w'))
    print(info['passo'], info['origem'])

main(*sys.argv[1:4])
