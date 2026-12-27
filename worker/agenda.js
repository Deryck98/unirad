import { buscaDoPost } from './busca.js';
/* Posts oficiais programados ("agenda" do painel do fundador).
   O fundador cola uma lista (CSV: data, horario, tipo, titulo, texto, opcoes, fonte). Cada linha vira um item guardado
   na tabela config (chave "agd:<id>"), sem tabela nova. A cada 10 minutos o servidor publica, como UniRad, os itens
   cujo horário (de Manaus) já chegou. A imagem de cada item é desenhada no navegador do fundador quando ele agenda
   (modelos por tipo, em cartaz.js) e fica guardada como foto comum; sem imagem, o post sai só com texto. */

export const TIPOS = ['dica', 'curiosidade', 'direitos', 'colega', 'leve', 'convite', 'enquete', 'texto', 'novidade'];
/* tipo em branco: modelo do dia da semana (0 = domingo). Segunda não tem modelo: sai só com texto. */
export const TIPO_DO_DIA = ['convite', 'texto', 'dica', 'curiosidade', 'direitos', 'colega', 'leve'];
const MANAUS = 4 * 3600 * 1000; /* UTC-4, sem horário de verão */
const LIM = { titulo: 90, texto: 600, fonte: 120, opcao: 40, linhas: 100 };

/* CSV simples: vírgula ou ponto e vírgula, aspas para campos com vírgula/quebra de linha, "" dentro de aspas. */
export function lerCsv(txt) {
  const s = String(txt || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const first = s.split('\n').find((l) => l.trim()) || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"' && cell.trim() === '') { cell = ''; q = true; } else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x));
}

const COLS = ['data', 'horario', 'tipo', 'titulo', 'texto', 'opcoes', 'fonte'];
const norm = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/* Confere a lista. Devolve { itens, erros } — erros com o número da linha, em português simples. */
export function conferirLista(csv, agora = Date.now()) {
  const rows = lerCsv(csv); const itens = [], erros = [];
  let idx = COLS.map((_, i) => i), start = 0;
  if (rows.length && norm(rows[0][0]) === 'data') { idx = COLS.map((c) => rows[0].findIndex((h) => norm(h) === c)); start = 1; }
  if (rows.length - start > LIM.linhas) erros.push({ linha: 0, erro: `A lista tem ${rows.length - start} linhas. Cole no máximo ${LIM.linhas} de cada vez.` });
  for (let r = start; r < rows.length && r - start < LIM.linhas; r++) {
    const g = (c) => { const i = idx[COLS.indexOf(c)]; return i >= 0 ? String(rows[r][i] || '').trim() : ''; };
    const linha = r + 1, err = (e) => erros.push({ linha, erro: e });
    const dm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(g('data')) || null, im = /^(\d{4})-(\d{2})-(\d{2})$/.exec(g('data'));
    const [y, mo, d] = dm ? [+dm[3], +dm[2], +dm[1]] : im ? [+im[1], +im[2], +im[3]] : [0, 0, 0];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (!y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) { err(`data "${g('data')}" inválida. Use 25/12/2026.`); continue; }
    const hm = /^(\d{1,2})[:h](\d{2})$/.exec(g('horario').replace(/\s/g, ''));
    if (!hm || +hm[1] > 23 || +hm[2] > 59) { err(`horário "${g('horario')}" inválido. Use 09:30.`); continue; }
    const when = Date.UTC(y, mo - 1, d, +hm[1], +hm[2]) + MANAUS;
    if (when <= agora) { err(`${g('data')} ${g('horario')} já passou.`); continue; }
    let tipo = norm(g('tipo'));
    if (!tipo) tipo = TIPO_DO_DIA[dt.getUTCDay()];
    if (!TIPOS.includes(tipo)) { err(`tipo "${g('tipo')}" não existe. Use: ${TIPOS.join(', ')} (ou deixe em branco para o modelo do dia).`); continue; }
    const titulo = g('titulo'), texto = g('texto'), fonte = g('fonte');
    const opcoes = g('opcoes') ? g('opcoes').split('|').map((x) => x.trim()).filter(Boolean) : [];
    if (!titulo && !texto) { err('falta o título ou o texto.'); continue; }
    if (titulo.length > LIM.titulo) { err(`título com ${titulo.length} letras (máximo ${LIM.titulo}).`); continue; }
    if (texto.length > LIM.texto) { err(`texto com ${texto.length} letras (máximo ${LIM.texto}).`); continue; }
    if (tipo === 'novidade' && fonte) { err('novidade do UniRad não leva fonte: deixe a coluna fonte vazia.'); continue; }
    if (fonte.length > LIM.fonte) { err(`fonte com ${fonte.length} letras (máximo ${LIM.fonte}).`); continue; }
    if (tipo === 'enquete' && (opcoes.length < 2 || opcoes.length > 4)) { err('enquete precisa de 2 a 4 opções separadas por | (ex.: Sim | Não).'); continue; }
    if (opcoes.some((o) => o.length > LIM.opcao)) { err(`cada opção pode ter até ${LIM.opcao} letras.`); continue; }
    if (opcoes.length && tipo !== 'enquete') { err('opções só valem para o tipo enquete.'); continue; }
    itens.push({ linha, when, data: `${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}/${y}`, horario: `${hm[1].padStart(2, '0')}:${hm[2]}`, tipo, titulo, texto, opcoes, fonte, imagem: !['enquete', 'texto'].includes(tipo) });
  }
  return { itens, erros };
}

/* texto do post: título, texto e fonte ("|" no título só marca o destaque da imagem) */
export function textoDoPost(it) {
  const t = it.titulo.replace(/\s*\|\s*/g, ' ').trim();
  if (it.tipo === 'enquete') return (t ? t + (it.texto ? '\n\n' + it.texto : '') : it.texto).slice(0, 800);
  const tx = it.tipo === 'leve' ? it.texto.split('|').map((x) => x.trim()).filter(Boolean).join('\n') : it.texto; /* leve: "|" separa as falas */
  return [t, tx, it.fonte && it.tipo !== 'novidade' ? `Fonte: ${it.fonte}` : ''].filter(Boolean).join('\n\n').slice(0, 800);
}

const KEY = 'agd:';
export async function listarAgenda(env) {
  const r = await env.DB.prepare("SELECT v FROM config WHERE k LIKE 'agd:%'").all();
  return r.results.map((x) => { try { return JSON.parse(x.v); } catch { return null; } }).filter(Boolean).sort((a, b) => a.when - b.when);
}
export async function lerItem(env, id) {
  const r = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(KEY + id).first();
  return r ? JSON.parse(r.v) : null;
}
export async function salvarItem(env, it) {
  await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(KEY + it.id, JSON.stringify(it)).run();
}
/* cid: id da tentativa. A mesma lista enviada de novo (a resposta se perdeu) usa os mesmos ids e não é agendada duas vezes */
export async function guardarLista(env, itens, by, cid = null) {
  const out = [];
  const st = itens.map((x, i) => { const it = { id: cid ? cid.slice(0, 24) + (i + 1).toString(16).padStart(12, '0') : crypto.randomUUID(), when: x.when, data: x.data, horario: x.horario, tipo: x.tipo, titulo: x.titulo, texto: x.texto, opcoes: x.opcoes, fonte: x.fonte, imagem: x.imagem, image: null, status: 'pending', by, created: Date.now() }; out.push(it); return env.DB.prepare('INSERT OR IGNORE INTO config (k, v) VALUES (?, ?)').bind(KEY + it.id, JSON.stringify(it)); });
  if (st.length) await env.DB.batch(st);
  return out;
}
export async function apagarItem(env, id) { await env.DB.prepare('DELETE FROM config WHERE k = ?').bind(KEY + id).run(); }

/* Publica os itens que já chegaram na hora (ou um item, com `id`, pelo botão "Publicar agora").
   Cada item é "reservado" antes (pending → sending) para nunca sair duas vezes. */
export async function publicarAgenda(env, { id = null, agora = Date.now(), aoPublicar } = {}) {
  const adm = await env.DB.prepare('SELECT id, region FROM users WHERE is_admin = 1 AND suspended = 0 ORDER BY created_at ASC LIMIT 1').first();
  if (!adm) return { publicados: 0 };
  const lista = id ? [await lerItem(env, id)].filter(Boolean) : (await listarAgenda(env)).filter((x) => x.status === 'pending' && x.when <= agora).slice(0, 10);
  let n = 0;
  for (const it of lista) {
    const ok = await env.DB.prepare("UPDATE config SET v = json_set(v, '$.status', 'sending') WHERE k = ? AND json_extract(v, '$.status') IN ('pending', 'error')").bind(KEY + it.id).run();
    if (!ok.meta.changes) continue;
    try {
      const pid = crypto.randomUUID(), text = textoDoPost(it), poll = it.tipo === 'enquete' ? JSON.stringify(it.opcoes) : null;
      const img = it.image && (await env.DB.prepare('SELECT 1 AS x FROM uploads WHERE key = ?').bind(it.image).first()) ? it.image : null;
      await env.DB.prepare('INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, place, salary, created_at, poll, image, community_id, official) VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL, NULL, ?, ?, ?, NULL, 1)')
        .bind(pid, adm.id, poll ? 'enquete' : it.tipo === 'novidade' ? 'novidade' : 'geral', 'brasil', adm.region, 'UniRad', text, Date.now(), poll, img).run();
      await buscaDoPost(env, pid, text);
      await salvarItem(env, { ...it, status: 'done', postId: pid, posted: Date.now(), err: null });
      n++;
      /* o post com imagem também vira status oficial (o cartão do post, como "Compartilhar no status"); some em 24 h */
      if (img) {
        try {
          const q = (await env.DB.prepare("SELECT COUNT(*) AS n FROM stories WHERE user_id = 'unirad' AND created_at > ?").bind(Date.now() - 86400000).first()).n;
          if (q < 10) {
            const corpo = text.replace(/\s+/g, ' ').trim(), who = ' — UniRad', room = 200 - who.length;
            await env.DB.prepare("INSERT INTO stories (id, user_id, text, bg, image, anon, region, created_at, post_id) VALUES (?, 'unirad', ?, 0, NULL, 0, 0, ?, ?)")
              .bind(crypto.randomUUID(), (corpo.length > room ? corpo.slice(0, room - 1).trimEnd() + '…' : corpo) + who, Date.now(), pid).run();
          }
        } catch { /* o status é extra: o post já saiu */ }
      }
      if (aoPublicar) { try { await aoPublicar(pid, text, adm.id); } catch { /* aviso é opcional */ } }
    } catch (e) {
      await salvarItem(env, { ...it, status: 'error', err: String((e && e.message) || e).slice(0, 200) });
    }
  }
  return { publicados: n };
}
