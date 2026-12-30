/* VOCÊ SABIA?: as curiosidades cadastradas no Painel (migração 0074). As 65 do app ficam no próprio app (vocesabia.js).
   O app busca a lista no máximo uma vez por dia por aparelho. Quem já viu o quê nunca vem para o servidor.
   Custo: a busca lê uma linha por curiosidade ativa (índice idx_curiosidades_ativo), e a lista fica 5 minutos na memória do servidor. */
export const GRUPOS = ['historia', 'funciona', 'protecao', 'anatomia', 'tomo', 'dia', 'profissao'];
const TX_MIN = 10, TX_MAX = 220, ATIVAS_MAX = 200, GUARDA = 5 * 60000;
let ok = false, lista = null;
async function hasCurio(env) {
  if (!ok) { try { await env.DB.prepare('SELECT id FROM curiosidades LIMIT 0').all(); ok = true; } catch { /* 0074 ainda não aplicada */ } }
  return ok;
}
/* a foto está em alguma curiosidade? (quem apaga fotos confere aqui) */
export async function curioUsaImagem(env, key) { return (await hasCurio(env)) && !!(await env.DB.prepare('SELECT 1 AS x FROM curiosidades WHERE imagem = ? LIMIT 1').bind(key).first()); }
/* GET /api/curiosidades: as ativas, da mais nova para a mais antiga */
export async function curioApi(env, json) {
  if (lista && Date.now() - lista.t < GUARDA) return json({ itens: lista.itens });
  if (!(await hasCurio(env))) return json({ itens: [] });
  const r = await env.DB.prepare('SELECT id, texto, grupo, imagem FROM curiosidades WHERE ativo = 1 ORDER BY criado_em DESC LIMIT ?').bind(ATIVAS_MAX).all();
  lista = { t: Date.now(), itens: r.results.map((x) => ({ id: x.id, texto: x.texto, grupo: x.grupo, ...(x.imagem ? { img: x.imagem } : {}) })) };
  return json({ itens: lista.itens });
}
/* Painel (só is_admin, conferido em quem chama): GET lista · POST { id, texto, grupo, img } · PUT /:id · PATCH /:id { ativo } */
export async function curioAdmin(req, env, user, p, m, { json, bad, readJson, HttpError, ownUpload, dropImage, imageInUse }) {
  if (!(await hasCurio(env))) { if (m === 'GET') return json({ off: true, itens: [] }); throw new HttpError(503, 'Falta aplicar a migração das curiosidades.'); }
  const id = p.split('/')[4] || '';
  if (!id && m === 'GET') {
    const r = await env.DB.prepare('SELECT id, texto, grupo, imagem, ativo, criado_em FROM curiosidades ORDER BY criado_em DESC LIMIT 300').all();
    return json({ itens: r.results.map((x) => ({ id: x.id, texto: x.texto, grupo: x.grupo, img: x.imagem || '', ativo: !!x.ativo, t: x.criado_em })) });
  }
  if (m === 'PATCH' && id) {
    const on = (await readJson(req)).ativo ? 1 : 0, r = await env.DB.prepare('UPDATE curiosidades SET ativo = ? WHERE id = ?').bind(on, id).run();
    if (!r.meta.changes) throw new HttpError(404, 'Curiosidade não encontrada.');
    lista = null; return json({ ok: true });
  }
  if (!((m === 'POST' && !id) || (m === 'PUT' && id))) return null;
  const b = await readJson(req), texto = (typeof b.texto === 'string' ? b.texto : '').replace(/\s+/g, ' ').trim(), img = typeof b.img === 'string' ? b.img : '';
  if ([...texto].length < TX_MIN) throw bad('Escreva a curiosidade (pelo menos 10 letras).');
  if ([...texto].length > TX_MAX) throw bad(`O texto passou de ${TX_MAX} letras.`);
  if (!GRUPOS.includes(b.grupo)) throw bad('Escolha o grupo.');
  if (m === 'POST') {
    if (!/^[0-9a-f-]{36}$/.test(String(b.id || ''))) throw bad('Não deu para salvar. Tente de novo.');
    if (img) await ownUpload(env, user, img);
    /* o id vem do aparelho: "Tentar de novo" não cadastra duas vezes */
    await env.DB.prepare('INSERT INTO curiosidades (id, texto, grupo, imagem, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT(id) DO NOTHING').bind(b.id, texto, b.grupo, img || null, Date.now()).run();
    lista = null; return json({ ok: true }, 201);
  }
  const a = await env.DB.prepare('SELECT imagem FROM curiosidades WHERE id = ?').bind(id).first(); if (!a) throw new HttpError(404, 'Curiosidade não encontrada.');
  if (img && img !== a.imagem) await ownUpload(env, user, img);
  await env.DB.prepare('UPDATE curiosidades SET texto = ?, grupo = ?, imagem = ? WHERE id = ?').bind(texto, b.grupo, img || null, id).run();
  if (a.imagem && a.imagem !== img && !(await imageInUse(env, a.imagem))) await dropImage(env, a.imagem); /* a foto trocada sai do armazenamento */
  lista = null; return json({ ok: true });
}
