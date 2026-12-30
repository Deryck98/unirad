"""PRÉVIA: junta as capturas numa imagem por ideia. Uso: monta.py <pasta das capturas> <pasta de saída>"""
import sys
from PIL import Image, ImageDraw, ImageFont
C, O = sys.argv[1:3]; W, H = 390, 844; B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; f = lambda n: ImageFont.truetype(B, n)
def img(n):
    try: i = Image.open(f'{C}/{n}.png')
    except FileNotFoundError: i = Image.open(f'{C}/{n}.jpg')
    i = i.convert('RGB'); return i.resize((W, H)) if i.height / i.width > 2 else i.resize((W, W * i.height // i.width))
def folha(arq, tit, cols, linhas, fmt):
    n = max(len(l[1]) for l in linhas); o = Image.new('RGB', (n * (W + 22) + 22, 70 + len(linhas) * (H + 62) + 10), '#dfe5ee'); d = ImageDraw.Draw(o); d.text((22, 18), tit, font=f(28), fill='#0b1f3a'); y = 70
    for nome, its in linhas:
        for k, (a, r) in enumerate(its): x = 22 + k * (W + 22); d.text((x, y + 6), r, font=f(16), fill='#0b1f3a'); i = img(a); o.paste(i, (x, y + 34 + (H - i.height) // 2))
        y += H + 62
    o.save(f'{O}/{arq}.jpg', quality=88)
def dois(arq, tit, its): folha(arq, tit, 0, [(t, [(f'{a}-{t}', f'{i + 1}. {r}') for i, (a, r) in enumerate(its)]) for t in ('escuro', 'claro')], 0)
dois('1-termometro', '1. Termômetro do plantão', [('1a', 'Antes de votar'), ('1b', 'Depois do toque'), ('1c', 'Ainda com poucos votos'), ('1d', 'Falhou: volta e avisa')])
dois('2-temas-escolha', '2. Temas: a escolha, em Configurações', [('2-escolha', 'Logo abaixo de Aparência'), ('2-escolha2', 'Tocou: muda na hora')])
for t in ('escuro', 'claro'): folha(f'2-temas-{t}', f'2. Temas da radiologia ({t})', 0, [(p, [(f'2-{k}-{p}-{t}', f'{n}: {r}') for k, n in (('unirad', 'UniRad'), ('negatoscopio', 'Negatoscópio'), ('chumbo', 'Chumbo'), ('fluoro', 'Fluoroscopia'))]) for p, r in (('inicio', 'Início'), ('perfil', 'Perfil'), ('chat', 'Chat'))], 0)
dois('3-titulos', '3. Títulos e Minha coleção', [('3a', 'Minha coleção (alto)'), ('3b', 'Minha coleção (fim)'), ('3c', 'Tocou num título ganho'), ('3d', 'No perfil'), ('3e', 'Ao lado do nome, no post')])
dois('4-duvida-dificil', '4. Dúvida difícil', [('4a', 'Publicar (anônimo ligado)'), ('4b', 'No Início'), ('4c', 'Quem perguntou escolhe'), ('4d', 'Melhor resposta no alto'), ('4e', 'O post, já respondido')])
dois('5-voce-sabia', '5. Você sabia? (textos de EXEMPLO)', [('5a', 'No Início'), ('5b', 'Compartilhar'), ('5d', 'Outro exemplo'), ('5e', 'Outro exemplo')])
dois('6-regiao', '6. Região da semana', [('6a', 'Outra região'), ('6b', 'Quando é a da pessoa')])
