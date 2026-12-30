/* PRÉVIA: ideias para a primeira postagem. BASE, RAIZ, CAP, LARG, TEMA */
const fs = require('fs'), path = require('path'), D = (f) => path.join(__dirname, f);
(async () => {
  const X = await require('./base.cjs')({ js: [D('mov.js'), D('telas.js')], css: [D('tela.css')], W: +process.env.LARG || 390, tema: process.env.TEMA || 'claro' }), { conta, abre, sql, sleep, CAP } = X; fs.mkdirSync(CAP, { recursive: true });
  const A = await conta('Celeste Moringa'), Z = await conta('Bento Graviola', { region: 7 }); sql(`UPDATE users SET verified=1, email_ok_at=1 WHERE id IN ('${A.id}','${Z.id}')`);
  await Z.post('/api/posts', { text: 'Oi, pessoal! Cheguei agora no UniRad. 👋', cat: 'geral', scope: 'regiao', anon: false });
  const f = (p, n) => p.screenshot({ path: path.join(CAP, `${n}-${X.W}-${X.tema}.png`) }), E = (p, k, ...a) => p.evaluate(([k, a]) => { window.__t = window.__t || window.__telas(); return window.__t[k](...a); }, [k, a]).then(() => sleep(500));
  const festa = (p, t, s, em) => p.evaluate(([t, s, em]) => { const m = window.__movs(); m.faz('confete', t, s); m.em(em); }, [t, s, em]);
  let p = await abre(A); await E(p, 'oi', 0); await f(p, '1-diga-oi-1'); await p.fim();
  p = await abre(A); await E(p, 'guia', 'Gostou? Toque no raio para dar uma força!'); await f(p, '2-primeiro-raio-1'); await E(p, 'limpa'); await p.locator('.act[data-action="like"]').first().click(); await sleep(700); await festa(p, 'Seu primeiro raio! ⚡', 'Agora é a sua vez: diga oi para a região', 700); await f(p, '2-primeiro-raio-2'); await p.fim();
  p = await abre(A); await E(p, 'chegou'); await f(p, '3-boas-vindas-1'); await p.fim();
  await A.post('/api/posts', { text: 'Sou da radiologia e meu combustível é café. ☕', cat: 'geral', scope: 'regiao', anon: false });
  p = await abre(A); await p.evaluate(() => { const e = document.querySelector('.post'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 200); }); await sleep(300); await festa(p, 'Primeira publicação!', 'A sua região já pode te dar as boas-vindas', 700); await f(p, '1-diga-oi-2'); await p.fim();
  await X.fecha();
})().catch((e) => { console.error('ERRO', e.stack); process.exit(1); });
