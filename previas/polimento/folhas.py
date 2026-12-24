"""Monta as folhas antes/depois lado a lado a partir de antes/ e depois/. Uso: python3 previas/polimento/folhas.py"""
import glob, os
from PIL import Image, ImageDraw, ImageFont
B = os.path.dirname(os.path.abspath(__file__)); W = 400; G = 24; F = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
f = lambda p, t: ImageFont.truetype(F % p, t)
T = [('16', 'Divulgar evento', 'Título no meio; rodapé encosta no fim e nada mais aparece por baixo dele'), ('10', 'Pessoas', 'Fotos maiores e alinhadas; mais gente por tela'), ('07', 'Avisos', 'Linhas inteiras; botão no formato padrão'),
     ('23', 'Apagar conta', 'Botão de perigo vermelho, em vez de igual ao de publicar'), ('28', 'Compartilhar', 'Linhas simples no lugar de seis caixas'), ('31', 'Denunciar', 'Mesma janela das outras: alça, título e Cancelar'),
     ('17', 'Comunidades', 'Botão principal na largura toda; campo de busca único'), ('15', 'Agenda', 'Botão principal e abas no padrão'), ('13', 'Cursos', 'Dois botões alinhados e do mesmo tamanho'),
     ('33', 'Posts salvos', 'Itens da mesma largura'), ('44', 'Mensagens vazia', 'Tela vazia padrão'), ('47', 'Perfil novo', 'Cartões da mesma largura; vazio padrão'), ('35', 'Atrasos', 'Abas sem o espaço sobrando; vazio padrão'),
     ('01', 'Início', 'Abas mais juntas; cartões com o mesmo canto'), ('18', 'Comunidade', 'Os três pontinhos cabem na tela'), ('49', 'Carregando', 'Desenho de espera do tamanho da lista'), ('41', 'Entrar', '“Esqueci minha senha” legível')]
os.makedirs(B + '/folhas', exist_ok=True)
for k, (n, nome, txt) in enumerate(T, 1):
    linhas = []
    for l in ('390', '360'):
        ims = []
        for t in ('claro', 'escuro'):
            for d in ('antes', 'depois'):
                m = Image.open(glob.glob(f'{B}/{d}/{l}-{t}/{n}-*.jpg')[0]); w = W if l == '390' else W * 360 // 390
                ims.append((d, t, m.resize((w, w * m.height // m.width), Image.LANCZOS)))
        linhas.append((l, ims))
    H = 120 + sum(max(i[2].height for i in ims) + 64 for _, ims in linhas)
    o = Image.new('RGB', (4 * W + 5 * G, H), '#e9edf4'); dr = ImageDraw.Draw(o)
    dr.text((G, 22), nome, fill='#0b1f3a', font=f('Bold', 40)); dr.text((G, 74), txt, fill='#5f6b80', font=f('Regular', 24)); y = 120
    for l, ims in linhas:
        for i, (d, t, m) in enumerate(ims):
            x = G + i * (W + G); c = '#5f6b80' if d == 'antes' else '#1b7f4b'
            dr.text((x, y + 6), f'{d.upper()} · {t} · {l}', fill=c, font=f('Bold', 20)); o.paste(m, (x, y + 38))
        y += max(i[2].height for i in ims) + 64
    o.save(f'{B}/folhas/{k:02d}-{glob.glob(f"{B}/antes/390-claro/{n}-*.jpg")[0].split("/")[-1][3:]}', quality=82)
# inventário: todas as telas de hoje, por aparelho e tema
for c in ('390-claro', '390-escuro', '360-claro', '360-escuro'):
    fs = sorted(glob.glob(f'{B}/antes/{c}/*.jpg')); w = 220; n = 9; h = max(Image.open(x).height * w // Image.open(x).width for x in fs) + 30
    o = Image.new('RGB', (n * (w + 10) + 10, ((len(fs) + n - 1) // n) * h + 10), '#e9edf4'); dr = ImageDraw.Draw(o)
    for i, x in enumerate(fs):
        m = Image.open(x); p = (10 + i % n * (w + 10), 10 + i // n * h); dr.text(p, os.path.basename(x)[:-4], fill='#0b1f3a', font=f('Bold', 13)); o.paste(m.resize((w, w * m.height // m.width), Image.LANCZOS), (p[0], p[1] + 18))
    o.save(f'{B}/folhas/inventario-{c}.jpg', quality=82)
