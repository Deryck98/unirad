# UniRad Cursos, fase 1: varredura e prévia (nada construído nesta rodada)

As capturas desta pasta foram feitas em celular de 390 px, nos temas claro e escuro, com dados de exemplo fictícios no servidor local.

## 1. O que já existe (está no ar, com 0 cursos no banco de produção)

**Tabelas** (migração 0047, já aplicada na produção):
- `cursos`;
- `curso_cliques`;
- `vendedores`, com selo "Vendedor conferido", data de fim do Destaque e marca do mês grátis já usado;
- preço do plano guardado em `config`.

**Vitrine:**
- filtros Todos / Online / Presencial / E-books;
- cartão **Em destaque**: maior, com borda amarela e etiqueta, aparece primeiro;
- cartão **compacto** para os demais;
- preço vazio aparece "A combinar"; 0 aparece "Grátis".

**Tela do curso:**
- foto, modalidade, preço, descrição;
- quem vende, com selo e "Vendedor conferido";
- botões "Ver curso" (link externo, conta 1 clique por pessoa por dia) e "Compartilhar".

**Link curto:**
- `unirad.app.br/curso/nome`, com prévia no WhatsApp;
- quem não tem conta vê o curso, mas não vê o link de compra.

**"Divulgar meu curso":**
- campos: título, descrição, modalidade, cidade (presencial), preço opcional, link https e foto;
- todo curso vai para a análise do fundador.

**Painel do vendedor ("Meus cursos"):**
- situação de cada curso e cliques por curso;
- Destaque ativo até a data, com botão Renovar (Pix manual já existe);
- editar e apagar.

**Painel do fundador, aba Cursos:**
- fila com Aprovar / Pedir correção / Recusar; o motivo vai para o sino de quem vende;
- preço do Plano Destaque, que o fundador edita;
- lista de vendedores com cliques;
- botões de dar e tirar o selo e de ativar o Destaque (o 1º mês é grátis).

**Estudante não vende:**
- a vitrine mostra "Estudante acompanha os cursos";
- o servidor recusa curso de estudante.

## 2. O que falta para bater com as decisões

| Decisão | Situação hoje | O que faltaria |
|---|---|---|
| Loja do vendedor (perfil com os cursos dele) | Não existe; o nome do vendedor abre o perfil normal | Tela nova "Loja", aberta pelo nome do vendedor no curso e por um botão no perfil (prévia montada: `3-loja-do-vendedor-PREVIA`) |
| Plano vence → curso **pausado** (sai da vitrine) | Hoje o curso continua na vitrine e só perde o topo | Precisa da sua confirmação (ponto em aberto nº 1). É só filtro na consulta, sem tabela nova |
| Vender sem CRTR (professores, escolas) | Só quem tem conta com CRTR vende | Precisa de um tipo de conta "escola ou professor" (ponto em aberto nº 2) |
| Contador de cliques só para Destaque | Todo vendedor vê os cliques | Esconder para quem não tem Destaque (ponto em aberto nº 3) |
| Aba Cursos na barra de baixo | A vitrine abre como janela (pela busca, aba Cursos, e pelo link) | Decidir se ganha lugar fixo na barra (ponto em aberto nº 4) |

Detalhe visto na captura: no formulário, o campo **Cidade** aparece com * mesmo com "Online" marcado. O servidor só exige a cidade no presencial. É uma correção pequena para a próxima rodada.

## 3. Banco (SQL aditivo, só mostrar: NÃO aplicado)

Para a loja do vendedor e o curso pausado, **não precisa de tabela nova**. Basta um índice novo, para a loja abrir rápido:

```sql
CREATE INDEX IF NOT EXISTS idx_cursos_user_estado ON cursos (user_id, estado);
```

Só se você quiser contas de escola ou professor sem CRTR (ponto nº 2):

```sql
ALTER TABLE vendedores ADD COLUMN tipo TEXT;     -- 'pessoa' | 'escola'
ALTER TABLE vendedores ADD COLUMN nome_loja TEXT;
```

## 4. Custo estimado no D1 por mês, com 5.000 pessoas

Suposição: 30% abrem a vitrine 4 vezes por mês.

| Uso | Conta | Leituras por mês | Gravações por mês |
|---|---|---|---|
| Vitrine | ~6.000 aberturas × ~35 linhas | ~210 mil | — |
| Tela do curso | ~4.000 × 3 | ~12 mil | — |
| Loja do vendedor | ~1.000 × ~10 | ~10 mil | — |
| "Ver curso" | ~1.500 cliques | — | ~3.000 (2 por clique) |
| Painel do vendedor e do fundador | — | menos de 20 mil | — |
| **Total** | | **~250 mil** | **~3 mil** |

Isso fica bem dentro do plano grátis do D1 (5 milhões de leituras e 100 mil gravações por dia).

## 5. Pontos em aberto (dependem do dono)

1. **Curso pausado quando o plano vence:** isso vale só para quem tinha **Destaque** (e então quem não tem Destaque não aparece na vitrine)? Ou o Destaque é opcional e, ao vencer, o curso volta a ser compacto, que é o que acontece hoje?
2. **Professor ou escola sem CRTR:** podem criar conta só para vender? Hoje só entra quem tem CRTR ou é estudante.
3. **Cliques no painel do vendedor:** para todos ou só para quem tem Destaque?
4. **Aba Cursos fixa na barra de baixo:** sim ou não? Se sim, ela entra no lugar de qual?
5. **Valor do Plano Destaque:** hoje está "a definir". O valor que está no Painel agora (R$ 29,90) é só o do banco local de teste.
