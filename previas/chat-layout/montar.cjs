/* Junta ANTES e DEPOIS lado a lado. O teclado é um desenho, só para mostrar o espaço que ele ocupa. Saída: 390-claro/, 390-escuro/, 360-claro/ e 360-escuro/. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAW = path.join(process.env.SAIDA, 'raw'), ALT = { 360: 740, 390: 780 };
const TIT = { '01-lista': 'Lista de conversas', '02-lista-segurar': 'Segurar uma conversa', '03-pedidos': 'Aba Pedidos', '04-pedido-aberto': 'Pedido aberto', '05-conversa-poucas': 'Conversa com poucas mensagens', '06-conversa-muitas': 'Conversa com muitas mensagens', '07-nao-lidas': 'Mensagens não lidas', '08-mensagem-longa': 'Mensagem longa', '09-foto': 'Foto', '10-link': 'Link com prévia', '11-desafio': 'Cartão de desafio', '12-busca': 'Busca na conversa', '13-teclado-iphone': 'Teclado aberto no iPhone (simulado)', '13b-teclado-android': 'Teclado aberto no Android (simulado)', '14-escrevendo': 'Escrevendo várias linhas', '15-respondendo': 'Respondendo uma mensagem', '16-sem-internet': 'Sem internet', '17-carregando-conversa': 'Carregando a conversa', '18-lista-com-vistos': 'Lista com ✓✓ (precisa do servidor)', '19-carregando-lista': 'Carregando a lista', '20-lista-vazia': 'Nenhuma conversa ainda', '21-conversa-vazia': 'Conversa nova, vazia' };
const teclado = '<div class="kb">' + ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((l) => `<p>${[...l].map((c) => `<i>${c}</i>`).join('')}</p>`).join('') + '<p><i class="g">123</i><i class="e">espaço</i><i class="g">ok</i></p></div>';
(async () => {
  const br = await chromium.launch();
  const jobs = []; for (const w of [390, 360]) for (const tema of ['claro', 'escuro']) for (const n of Object.keys(TIT)) jobs.push([n, w, tema]);
  const um = async () => {
    const pg = await br.newPage({ deviceScaleFactor: 2 });
    for (let j; (j = jobs.shift());) {
      const [n, w, tema] = j, H = ALT[w], dir = path.join(__dirname, `${w}-${tema}`); fs.mkdirSync(dir, { recursive: true });
      const im = (v) => 'data:image/png;base64,' + fs.readFileSync(path.join(RAW, `${n === '18-lista-com-vistos' && v === 'antes' ? '01-lista' : n}__${v}-${w}-${tema}.png`)).toString('base64');
      const kb = n.startsWith('13') ? teclado : '', W = w * 2 + 72;
      await pg.setViewportSize({ width: W, height: H + 112 });
      await pg.setContent(`<style>*{box-sizing:border-box;margin:0}body{background:${tema === 'claro' ? '#cfd6e2' : '#2b3242'};color:${tema === 'claro' ? '#0b1f3a' : '#fff'};font-family:Inter,sans-serif;padding:16px 24px}h1{font-size:19px;height:30px;text-align:center}main{display:flex;gap:24px}section b{display:block;height:34px;line-height:34px;text-align:center;font-size:15px;letter-spacing:.6px}section div.t{width:${w}px;height:${H}px;border-radius:18px;overflow:hidden}img{display:block;width:${w}px}
        .kb{height:290px;background:${tema === 'claro' ? '#d3d6dd' : '#23272f'};padding:10px 4px;color:${tema === 'claro' ? '#111' : '#fff'}}.kb p{display:flex;justify-content:center;gap:6px;margin-bottom:11px}.kb i{font-style:normal;flex:0 1 31px;height:43px;border-radius:6px;background:${tema === 'claro' ? '#fff' : '#4a4f59'};display:grid;place-items:center;font-size:20px}.kb .e{flex:1 1 180px;font-size:15px}.kb .g{flex:0 0 74px;font-size:15px}</style>
        <h1>${TIT[n]}</h1><main>${['antes', 'depois'].map((v) => `<section><b>${v.toUpperCase()}</b><div class="t"><img src="${im(v)}">${kb}</div></section>`).join('')}</main>`);
      await pg.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth));
      await pg.screenshot({ path: path.join(dir, n + '.jpg'), type: 'jpeg', quality: 82 });
    }
  };
  await Promise.all([um(), um(), um(), um()]); await br.close(); console.log('montagens prontas');
})();
