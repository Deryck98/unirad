"""PRÉVIA: aplica a ideia numa CÓPIA do app (nunca no app de verdade). Uso: python3 aplica.py <pasta-da-copia>"""
import sys, re, json, shutil, glob, os
D, A = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
L = re.findall(r"^  (an[a-z]+): \['([^']+)'", open(A + '/gera.cjs').read(), re.M)[:12]
def sub(f, *p):
    t = open(f'{D}/{f}').read()
    for a, b in p:
        assert t.count(a) == 1, (f, a, t.count(a)); t = t.replace(a, b)
    open(f'{D}/{f}', 'w').write(t)
for k, _ in L: shutil.copy(f'{A}/fig/{k}.svg', f'{D}/fig/rad/')
J = json.dumps([list(x) for x in L], ensure_ascii=False)
sub('app.js',
 ("const FIG6 = [", f"/* figurinhas da temporada: grátis para todos; só aparecem na bandeja durante a data. As já enviadas continuam aparecendo */\nconst FIG_TEMP = {{ 'ano-novo': {J} }}, FIG_TEMP_T = Object.values(FIG_TEMP).flat();\nconst figTemp = () => {{ const T = tmpDe(); return (T && FIG_TEMP[T.id]) || []; }};\nconst figTempH = (cls, a, d) => {{ const l = figTemp(); return l.length ? `<h4 class=\"sxradh figtemp\">Ano Novo <small>grátis para todos</small></h4><div class=\"sxrad${{cls}}\">${{l.map(([k, n]) => `<button type=\"button\" class=\"sxradb\" data-action=\"${{a}}\" ${{d(k)}} aria-label=\"${{esc(n)}}\"><img src=\"/fig/rad/${{k}}.svg\" alt=\"\" loading=\"lazy\"></button>`).join('')}}</div>` : ''; }};\nconst FIG6 = ["),
 ("const figLivre = (k) => FIG6.includes(k)", "const figLivre = (k) => FIG_TEMP_T.some((x) => x[0] === k) || FIG6.includes(k)"),
 ("const radLivre = (k) => temPlanoC()", "const radLivre = (k) => temPlanoC() || FIG_TEMP_T.some((x) => x[0] === k)"),
 ('<div class="figscroll">\n    <h4', '<div class="figscroll">${figTempH(\' figg\', \'fig-pick\', (k) => `data-k="${k}" data-ctx="${ctx}"`)}\n    <h4'),
 ("RAD_PLUS.find((x) => x[0] === k) || [0, '']", "RAD_PLUS.find((x) => x[0] === k) || FIG_TEMP_T.find((x) => x[0] === k) || [0, '']"),
 ("const radFigHtml = () => `<h4", "const radFigHtml = () => `${figTempH('', 'sx-rad', (k) => `data-r=\"${k}\"`)}<h4"))
sub('worker/figs.js', ("nota10: 'Técnico nota 10'\n", "nota10: 'Técnico nota 10',\n" + ''.join(f"  {k}: '{n}',\n" for k, n in L)), ("'unida', 'cafe'];", "'unida', 'cafe', " + ', '.join(f"'{k}'" for k, _ in L) + "];"))
open(D + '/styles.css', 'a').write('\n.sxfigl>.figtemp{flex:0 0 100%;margin-bottom:-4px}\n') # título em linha própria no status
K = '|'.join(k for k, _ in L)
sub('worker/index.js', ("const RAD_FIG = /^rad:(", f"const RAD_FIG = /^rad:({K}|"), ("const RAD_GRATIS = /^rad:(", f"const RAD_GRATIS = /^rad:({K}|"))
print(len(L), 'figurinhas na cópia')
