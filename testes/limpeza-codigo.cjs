/* Revisão etapa 2, PR 8: limpeza de código sem mudar nada para quem usa.
   - o app não tem mais o caminho morto do post aberto antigo (Store.viewPost / ui.viewed);
   - o CSS não tem regras idênticas repetidas (a cópia que sobra é a que já valia, então o visual não muda);
   - as telas afetadas pelas regras removidas continuam com as mesmas cores e tamanhos (celular, iPhone SE).
   Roda igual antes e depois (antes: falha nas repetições; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/limpeza-codigo.cjs */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const B = 'http://127.0.0.1:8787', R = __dirname + '/..';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
/* regras de CSS (fora e dentro de @media), sem comentários */
function rules(css) {
  const t = css.replace(/\/\*[\s\S]*?\*\//g, ''); const out = [];
  const walk = (s, ctx) => {
    let i = 0;
    while (i < s.length) {
      const j = s.indexOf('{', i); if (j < 0) break;
      const sel = s.slice(i, j).trim(); let d = 1, k = j + 1;
      while (d && k < s.length) { if (s[k] === '{') d++; else if (s[k] === '}') d--; k++; }
      const body = s.slice(j + 1, k - 1);
      if (/^@(media|supports)/.test(sel)) walk(body, ctx + sel + '|'); else out.push(ctx + sel + '{' + body.trim() + '}');
      i = k;
    }
  };
  walk(t, ''); return out;
}
(async () => {
  console.log('\n— código morto —');
  const app = fs.readFileSync(R + '/app.js', 'utf8'), store = fs.readFileSync(R + '/store.js', 'utf8');
  check('app.js não usa mais ui.viewed', !/ui\.viewed/.test(app));
  check('store.js não tem mais viewPost (nunca era chamado)', !/viewPost/.test(store));
  check('o app não chama a rota antiga /view de post', !/\/posts\/\$\{[^}]+\}\/view/.test(app + store));
  const wk = fs.readFileSync(R + '/worker/index.js', 'utf8');
  check('o servidor não tem mais a rota /view de post (busca de comentários repetida)', !/action === 'view' && m === 'GET'/.test(wk) && !/\|save\|view\|pin\)/.test(wk));

  console.log('\n— CSS sem regras repetidas —');
  const rs = rules(fs.readFileSync(R + '/styles.css', 'utf8'));
  const seen = new Map(); for (const r of rs) seen.set(r, (seen.get(r) || 0) + 1);
  const dup = [...seen].filter(([, n]) => n > 1).map(([r]) => r);
  const top = (sel) => rs.filter((r) => r.startsWith(sel + '{')).length;
  check('a barra de ações (.actions) tem um bloco só, em vez de 5 espalhados', top('.actions') === 1 && top('.actions .act') === 1 && top('.actions .act.liked') === 1, `.actions ${top('.actions')} · .actions .act ${top('.actions .act')} · .liked ${top('.actions .act.liked')}`);
  check('nenhuma regra idêntica aparece duas vezes', dup.length === 0, dup.length ? dup.slice(0, 4).join('  |  ') : '0');

  console.log('\n— o visual continua igual —');
  const br = await chromium.launch();
  /* o botão contornado da entrada fica sobre o fundo azul-marinho nos dois temas: transparente, letra clara e borda branca
     meio transparente. Confere o que importa (claro sobre o escuro) em vez de um tom exato, que o PR de contraste ajustou. */
  for (const tema of ['claro', 'escuro']) {
    const ctx = await br.newContext({ ...devices['iPhone SE'], serviceWorkers: 'block' });
    await ctx.addInitScript((t) => localStorage.setItem('unirad-tema', t), tema);
    const pg = await ctx.newPage();
    await pg.goto(B + '/'); await pg.waitForSelector('[data-action="go-signup"]');
    const w = await pg.evaluate(() => { const c = getComputedStyle(document.querySelector('.welcome .btn.out')); return { bg: c.backgroundColor, color: c.color, border: c.borderTopColor, bw: c.borderTopWidth }; });
    const nums = (x) => (x.match(/[\d.]+/g) || []).map(Number);
    const [cr, cg, cb] = nums(w.color), [br2, bg2, bb2, ba = 1] = nums(w.border);
    const ok = w.bg === 'rgba(0, 0, 0, 0)' && Math.min(cr, cg, cb) >= 230 && Math.min(br2, bg2, bb2) >= 230 && ba >= 0.35 && ba <= 0.65 && w.bw === '1px';
    check(`tela de boas-vindas (tema ${tema}): botão contornado transparente, letra clara e borda clara`, ok, `${w.bg} / ${w.color} / ${w.border} / ${w.bw}`);
    await ctx.close();
  }
  await br.close();

  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
