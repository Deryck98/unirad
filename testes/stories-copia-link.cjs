/* Compartilhar nos Stories: ao tocar em "Stories e outras redes" (ou no atalho da fila do post), o link /s/ID
   já vai para a área de transferência e aparece por uns 5 segundos o aviso
   "Link copiado! No Instagram, toque no adesivo, escolha Link e cole." (no topo, acima da folha, letra de 16 px).
   Se o aparelho não deixar copiar sozinho, a folha mostra "Copiar link" em destaque.
   Privacidade: post anônimo não copia nada nem mostra o aviso.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/stories-copia-link.cjs */
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
const AVISO = 'Link copiado! No Instagram, toque no adesivo, escolha Link e cole.';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let cookies = null, pub = null, anon = null;
  const abre = async (pg, id) => pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'share-out'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, id);
  for (const [dn, dev] of [['iPhone 13', devices['iPhone 13']], ['Pixel 7', devices['Pixel 7']]]) {
    for (const caso of ['copia', 'semcopia']) {
      const c = await br.newContext({ ...dev, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
      await c.addInitScript((caso) => {
        localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1');
        navigator.canShare = (d) => !!(d && d.files && d.files.length); navigator.share = async () => {};
        if (caso === 'semcopia') { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('negado')), readText: () => Promise.resolve('') } }); document.execCommand = () => false; }
      }, caso);
      const pg = await c.newPage(); await pg.goto(B + '/api/health');
      if (!cookies) {
        let okSign = false;
        for (let i = 0; i < 5 && !okSign; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `Sofia Stories ${tag}`, email: `sx${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); okSign = r.s === 201; }
        anon = (await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Post anonimo ${tag}` })).d.id;
        pub = (await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post publico para copiar ${tag}` })).d.id;
        cookies = await c.cookies();
      } else await c.addCookies(cookies);
      await pg.goto(B + '/'); await sleep(4000);
      const t = `${dn}${caso === 'semcopia' ? ' (sem permissão de copiar)' : ''}`;
      if (caso === 'copia') {
        /* toque de verdade no atalho da fila do post público */
        const btn = pg.locator(`article.post[data-pid="${pub}"] .actions [data-action="share-out"]`);
        if (!(await btn.count())) { check(`${t}: atalho dos Stories na fila do post`, false); await c.close(); continue; }
        await btn.tap(); await sleep(1200);
        const clip = await pg.evaluate(() => navigator.clipboard.readText().catch(() => ''));
        check(`${t}: o link /s/ID foi copiado sozinho`, clip === `${B}/s/${pub}`, clip || '(vazio)');
        const a = await pg.evaluate(() => { const n = document.querySelector('#sonote.show'); if (!n) return null; const r = n.getBoundingClientRect(), cs = getComputedStyle(n); const pe = n.style.pointerEvents; n.style.pointerEvents = 'auto'; const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); n.style.pointerEvents = pe; return { txt: n.textContent.trim(), fs: parseFloat(cs.fontSize), top: Math.round(r.top), w: Math.round(r.width), iw: innerWidth, cima: !!(hit && n.contains(hit)), folha: !!document.querySelector('.sheet .sobox') }; });
        check(`${t}: aparece o aviso com o texto combinado`, !!a && a.txt === AVISO, a ? a.txt : 'sem aviso');
        check(`${t}: aviso legível (letra de 16 px ou mais) e inteiro na tela`, !!a && a.fs >= 16 && a.w <= a.iw, a ? `${a.fs}px, ${a.w}/${a.iw}px` : '');
        check(`${t}: aviso fica por cima da folha de compartilhar`, !!a && a.cima && a.folha, a ? `por cima ${a.cima}, folha aberta ${a.folha}` : '');
        await sleep(2300); const ainda = !!(await pg.$('#sonote.show'));
        await sleep(3000); const sumiu = !(await pg.$('#sonote.show'));
        check(`${t}: o aviso fica uns 5 segundos e depois some`, ainda && sumiu, `aos ~3,5 s: ${ainda ? 'visível' : 'sumiu'}; aos ~6,5 s: ${sumiu ? 'sumiu' : 'visível'}`);
        /* privacidade: post anônimo não copia nem avisa */
        await pg.keyboard.press('Escape'); await sleep(400);
        await pg.evaluate(() => navigator.clipboard.writeText('nada'));
        await pg.evaluate(() => { const n = document.getElementById('sonote'); if (n) n.className = ''; });
        await abre(pg, anon); await sleep(1500);
        const clip2 = await pg.evaluate(() => navigator.clipboard.readText().catch(() => ''));
        check(`${t}: post anônimo não copia link nem mostra o aviso`, clip2 === 'nada' && !(await pg.$('#sonote.show')), clip2);
      } else {
        await abre(pg, pub); await sleep(2500);
        const r = await pg.evaluate(() => { const b = document.querySelector('.sheet .socopy'); const first = document.querySelector('.sheet .sobox .btn'); return { tem: !!b, cheio: !!b && !b.classList.contains('out'), primeiro: !!b && first === b, aviso: !!document.querySelector('#sonote.show') }; });
        check(`${t}: sem copiar sozinho, "Copiar link" aparece em destaque (primeiro botão, preenchido)`, r.tem && r.cheio && r.primeiro, JSON.stringify(r));
        check(`${t}: e não mostra "Link copiado!" sem ter copiado`, !r.aviso);
      }
      await c.close();
    }
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
