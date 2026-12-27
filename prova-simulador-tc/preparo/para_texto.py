"""Copia a página e o exame para uma pasta em que os blocos vão em texto (base64), para endereços que não aceitam .bin.
Uso: python para_texto.py PASTA_EXAME SAIDA"""
import sys, os, glob, json, base64, shutil
ex, out = sys.argv[1:3]; pag = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'pagina')
shutil.copytree(pag, out, dirs_exist_ok=True, ignore=shutil.ignore_patterns('_headers', '*.txt')); os.makedirs(out + '/exame', exist_ok=True)
for f in glob.glob(ex + '/*.bin'): json.dump(base64.b64encode(open(f, 'rb').read()).decode(), open(out + '/exame/' + os.path.basename(f)[:-4] + '.json', 'w'))
for f in glob.glob(ex + '/*.png'): shutil.copy(f, out + '/exame/')
json.dump({**json.load(open(ex + '/exame.json')), 'texto': True}, open(out + '/exame/exame.json', 'w'))
