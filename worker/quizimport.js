/* Quiz: leitura do texto colado no Painel ("Importar várias") e download protegido das radiografias.
   Funções puras (sem banco), para poderem ser testadas sozinhas. Nada aqui grava: quem grava é quiz.js. */

export const QUIZ_TEMAS = ['Anatomia', 'Posicionamento e incidências', 'Física e técnica', 'Proteção radiológica', 'Direitos e legislação', 'Outro'];
export const QUIZ_LICENCAS = ['Domínio público', 'CC0', 'CC-BY'];
export const IMPORT_MAX = 100; /* perguntas por vez */
export const IMPORT_TEXTO_MAX = 200000; /* letras coladas */
export const IMG_HOST = 'upload.wikimedia.org';
export const IMG_MAX = 1500000; /* o mesmo limite das fotos do app */
export const IMG_LARGURA = 1080; /* o tamanho usado no app */

/* sem acento, minúsculas, espaços únicos: para comparar campos, temas e achar perguntas repetidas */
export const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const limpa = (s) => String(s || '').replace(/\s+/g, ' ').trim();

const CAMPOS = { tema: 'tema', pergunta: 'pergunta', enunciado: 'pergunta', a: 'a', b: 'b', c: 'c', d: 'd', certa: 'certa', resposta: 'certa', explica: 'explica', explicacao: 'explica',
  imagem: 'imagem', fonte: 'fonte', licenca: 'licenca', credito: 'credito' };
const LIC = { 'dominio publico': 'Domínio público', cc0: 'CC0', 'cc-by': 'CC-BY', 'cc by': 'CC-BY', 'cc-by 4.0': 'CC-BY', 'cc by 4.0': 'CC-BY' };
const TEMA = new Map(QUIZ_TEMAS.map((t) => [norm(t), t]));

/* chave para achar pergunta repetida: o enunciado (e, nas com radiografia, também o endereço da imagem) */
export const chaveDe = (q) => (q.tipo === 'texto' ? norm(q.enunciado) : `${norm(q.enunciado)}|${String(q.imagem || q.img || '').trim()}`).slice(0, 400);

/* lê o texto colado: perguntas separadas por uma linha com ---; cada linha "CAMPO: valor"; linhas em branco e
   maiúsculas/minúsculas não importam; uma linha sem "CAMPO:" continua o campo anterior */
export function leQuizTexto(texto) {
  const linhas = String(texto || '').replace(/\r\n?/g, '\n').split('\n');
  const blocos = []; let cur = null, ult = null;
  const fecha = () => { if (cur && Object.keys(cur.campos).length + cur.erros.length) blocos.push(cur); cur = null; ult = null; };
  linhas.forEach((l, i) => {
    const n = i + 1, t = l.trim();
    if (/^-{3,}$/.test(t)) return fecha();
    if (!t) return;
    if (!cur) cur = { linha: n, campos: {}, erros: [] };
    const m = /^([A-Za-zÀ-ÿ ]{1,20}?)\s*:\s*(.*)$/.exec(t), k = m && CAMPOS[norm(m[1]).replace(/ /g, '')];
    if (m && k) {
      if (cur.campos[k] !== undefined) cur.erros.push(`linha ${n}: o campo ${m[1].trim().toUpperCase()} aparece duas vezes`);
      cur.campos[k] = m[2].trim(); ult = k; return;
    }
    if (m && !/^https?$/i.test(m[1].trim())) { cur.erros.push(`linha ${n}: campo "${limpa(m[1]).slice(0, 20)}" desconhecido`); ult = null; return; }
    if (ult) cur.campos[ult] += ' ' + t; else cur.erros.push(`linha ${n}: texto fora de um campo`);
  });
  fecha();
  return blocos.map((b, i) => confere(b, i + 1));
}

/* confere uma pergunta lida e diz o que falta (com a linha onde ela começa) */
function confere(b, n) {
  const c = b.campos, erros = [...b.erros];
  const imagem = limpa(c.imagem), comImg = !!imagem || c.fonte !== undefined || c.licenca !== undefined || c.credito !== undefined;
  const tipo = comImg ? 'img' : 'texto';
  let tema = 'Outro';
  if (c.tema !== undefined) { tema = TEMA.get(norm(c.tema)); if (!tema) { erros.push(`TEMA "${limpa(c.tema).slice(0, 40)}" não existe (use: ${QUIZ_TEMAS.join(', ')})`); tema = ''; } }
  const enunciado = limpa(c.pergunta);
  if (tipo === 'texto' && (enunciado.length < 10 || enunciado.length > 300)) erros.push(enunciado ? 'PERGUNTA precisa ter de 10 a 300 letras' : 'falta a PERGUNTA');
  if (tipo === 'img' && enunciado.length > 300) erros.push('PERGUNTA passa de 300 letras');
  const ops = ['a', 'b', 'c', 'd'].map((k) => limpa(c[k]));
  ops.forEach((o, i) => { const L = 'ABCD'[i]; if (!o) erros.push(`falta a opção ${L}`); else if (o.length > 60) erros.push(`a opção ${L} passa de 60 letras`); });
  if (ops.every(Boolean) && new Set(ops.map(norm)).size !== 4) erros.push('as 4 opções precisam ser diferentes');
  const cl = limpa(c.certa).toUpperCase().replace(/[^A-D]/g, ''), certa = cl.length === 1 ? 'ABCD'.indexOf(cl) : -1;
  if (certa < 0) erros.push(c.certa ? 'CERTA tem de ser A, B, C ou D' : 'falta a CERTA (A, B, C ou D)');
  const explica = limpa(c.explica);
  if (explica.length < 10 || explica.length > 400) erros.push(explica ? 'EXPLICA precisa ter de 10 a 400 letras' : 'falta a EXPLICA');
  let fonte = '', licenca = '', credito = '';
  if (tipo === 'img') {
    if (!imagem) erros.push('falta a IMAGEM (endereço https://upload.wikimedia.org/...)');
    else if (!imgUrlOk(imagem)) erros.push('IMAGEM: só endereços https://upload.wikimedia.org/...');
    fonte = limpa(c.fonte); let fu = null; try { fu = new URL(fonte); } catch { fu = null; }
    if (!fonte) erros.push('falta a FONTE'); else if (!fu || fu.protocol !== 'https:' || fonte.length > 300) erros.push('FONTE tem de ser um endereço https:// (até 300 letras)');
    licenca = LIC[norm(c.licenca)] || '';
    if (!limpa(c.licenca)) erros.push('falta a LICENCA'); else if (!licenca) erros.push('LICENCA: só Domínio público, CC0 ou CC-BY');
    credito = limpa(c.credito);
    if (!credito) erros.push('falta o CREDITO'); else if (credito.length < 2 || credito.length > 120) erros.push('CREDITO precisa ter de 2 a 120 letras');
  }
  const q = { n, linha: b.linha, tipo, tema, enunciado, ops, certa, explica, imagem, fonte, licenca, credito, erros };
  q.chave = chaveDe(q);
  return q;
}

/* endereço da imagem: só https e só o host exato upload.wikimedia.org (sem usuário, senha nem porta) */
export function imgUrlOk(u) {
  let x = null; try { x = new URL(u); } catch { return false; }
  return x.protocol === 'https:' && x.hostname === IMG_HOST && !x.port && !x.username && !x.password && String(u).length <= 600;
}

/* o mesmo arquivo já reduzido pelo próprio Wikimedia (miniatura de 1080 px de largura) */
export function miniaturaDe(u) {
  const x = new URL(u), m = /^\/wikipedia\/([a-z-]+)\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)$/.exec(x.pathname);
  if (!m || !/\.(jpe?g|png|webp)$/i.test(m[4])) return null;
  return `https://${IMG_HOST}/wikipedia/${m[1]}/thumb/${m[2]}/${m[3]}/${m[4]}/${IMG_LARGURA}px-${m[4]}`;
}

export function sniffImg(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['image/jpeg', 'jpg'];
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return ['image/png', 'png'];
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return ['image/webp', 'webp'];
  return null;
}

/* lê o corpo até o limite (para no meio se passar: nunca guarda um arquivo grande inteiro na memória) */
async function leAte(res, max) {
  const len = Number(res.headers.get('content-length') || 0);
  if (len > max) throw new Error('a imagem passa do tamanho permitido');
  if (!res.body) { const b = new Uint8Array(await res.arrayBuffer()); if (b.byteLength > max) throw new Error('a imagem passa do tamanho permitido'); return b; }
  const rd = res.body.getReader(), partes = []; let tot = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    tot += value.byteLength; if (tot > max) { try { await rd.cancel(); } catch { /* ok */ } throw new Error('a imagem passa do tamanho permitido'); }
    partes.push(value);
  }
  const out = new Uint8Array(tot); let o = 0; for (const p of partes) { out.set(p, o); o += p.byteLength; } return out;
}

/* busca um endereço sem seguir redirecionamento sozinho: um redirecionamento só é aceito se for para o mesmo host */
async function buscaSegura(u, fetchFn) {
  let atual = u;
  for (let i = 0; i < 3; i++) {
    if (!imgUrlOk(atual)) throw new Error('redirecionamento para outro endereço recusado');
    const res = await fetchFn(atual, { redirect: 'manual', headers: { 'user-agent': 'UniRadQuiz/1.0 (importacao do quiz)', accept: 'image/jpeg,image/png,image/webp' } });
    if (res.status >= 300 && res.status < 400) { const loc = res.headers.get('location'); if (!loc) throw new Error('redirecionamento sem destino'); atual = new URL(loc, atual).href; continue; }
    return res;
  }
  throw new Error('redirecionamentos demais');
}

/* baixa a radiografia: miniatura de 1080 px (se o Wikimedia tiver); senão o original, dentro do limite.
   Aceita só JPG, PNG ou WEBP, conferindo o cabeçalho e os bytes do arquivo. Devolve { buf, tipo, ext } ou lança o erro. */
export async function baixaImagem(u, fetchFn = fetch) {
  if (!imgUrlOk(u)) throw new Error('só endereços https://upload.wikimedia.org/...');
  const tentativas = [miniaturaDe(u), u].filter(Boolean);
  let ultimo = 'não foi possível baixar a imagem';
  for (const t of tentativas) {
    let res; try { res = await buscaSegura(t, fetchFn); } catch (e) { ultimo = e.message; if (/redirecionamento/.test(e.message)) throw e; continue; }
    if (res.status !== 200) { ultimo = `o endereço respondeu ${res.status}`; continue; }
    const ct = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(ct)) throw new Error('o arquivo não é JPG, PNG nem WEBP');
    const buf = await leAte(res, IMG_MAX);
    const k = sniffImg(buf.subarray(0, 16));
    if (!k) throw new Error('o conteúdo do arquivo não é uma imagem JPG, PNG ou WEBP');
    return { buf, tipo: k[0], ext: k[1] };
  }
  throw new Error(ultimo);
}
