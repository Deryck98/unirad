/* PRÉVIA: 4 capturas do movimento (e os quadros para o vídeo curto). BASE, RAIZ, CAP, LARG, TEMA; VIDEO=1 guarda os quadros */
const fs = require('fs'), path = require('path'), D = (f) => path.join(__dirname, f);
(async () => {
  const X = await require('./base.cjs')({ js: [D('mov.js')], css: [D('tela.css')], W: +process.env.LARG || 390, tema: process.env.TEMA || 'claro' }), { conta, abre, sql, sleep, CAP } = X;
  const A = await conta('Celeste Moringa'), Z = await conta('Bento Graviola'); sql(`UPDATE users SET verified=1, email_ok_at=1 WHERE id IN ('${A.id}','${Z.id}')`);
  await Z.post('/api/posts', { text: 'Passagem de plantão com pão de queijo é outro nível. Quem levou hoje foi a equipe da noite!', cat: 'geral', scope: 'regiao', anon: false }); await Z.post('/api/stories', { text: 'Bom plantão, gente!', bg: 2, anon: false });
  const grava = async (nome, p, args, fr) => { const m = await p.evaluate((a) => { window.__m = window.__movs(); return window.__m.faz(...a); }, args), q = async (t, f) => { await p.evaluate((t) => window.__m.em(t), t); await p.screenshot({ path: f, clip: m.clip }); }; for (let i = 0; i < 4; i++) await q(m.dur * fr[i], path.join(CAP, `${nome}-${i + 1}-${X.W}-${X.tema}.png`)); if (process.env.VIDEO) { const d = path.join(CAP, 'q', nome); fs.mkdirSync(d, { recursive: true }); for (let i = 0, t = 0; t <= m.dur; i++, t += 50) await q(t, path.join(d, String(i).padStart(3, '0') + '.png')); } await p.fim(); };
  const L = [
    async () => { const p = await abre(A); await p.locator('.act[data-action="like"]').first().scrollIntoViewIfNeeded(); await p.evaluate(() => { const y = document.querySelector('.act[data-action="like"]').getBoundingClientRect().top; scrollTo(0, scrollY + y - 420); }); await sleep(300); await grava('1-segurar-raio', p, ['segurar'], [0.05, 0.25, 0.5, 0.8]); },
    async () => { const p = await abre(A); await p.acao('view-user', { id: Z.id }); await grava('2-seguir', p, ['seguir'], [0, 0.26, 0.45, 1]); },
    async () => { const p = await abre(A); await grava('3-sino', p, ['sino'], [0.05, 0.3, 0.5, 1]); },
    async () => { const p = await abre(A); await p.acao('view-user', { id: Z.id }); await grava('4-selo', p, ['selo'], [0.1, 0.36, 0.5, 0.68]); },
    async () => { const p = await abre(A); await grava('5-confete', p, ['confete', 'Primeira publicação!', 'Agora a sua região já te conhece'], [0.08, 0.22, 0.4, 0.7]); },
    async () => { const p = await abre(A); await p.locator('.stav.ring').first().waitFor(); await grava('6-anel', p, ['anel'], [0, 0.12, 0.25, 0.4]); }];
  for (const f of L) await f().catch((e) => X.er.push(String(e).slice(0, 300)));
  await X.fecha();
})().catch((e) => { console.error('ERRO', e.stack); process.exit(1); });
