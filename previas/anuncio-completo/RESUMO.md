# Prévia: anúncio "Patrocinado" como publicação completa

Nada foi construído. As telas são o app de verdade rodando numa cópia de teste descartável, com contas, textos e números inventados.
Nomes dos arquivos: assunto, largura (390 ou 360) e tema (claro ou escuro).

## O que já existe hoje
- Anúncio que é uma **publicação** já tem reagir, comentar, compartilhar e salvar (captura 06).
- Falta a barra no **produto da Loja** e no **curso**, e faltam o botão fixo nos comentários, o menu maior e os números no Painel.
- Reagir, comentar com o nome e abrir os comentários já contam como "interagiu". Falta salvar e compartilhar.
- O que o dono faz no próprio anúncio já fica fora de aparições, toques e alcance.

## Ajustes sobre a proposta
1. Produto e curso ficam sem o ⟳ (compartilhar com quem segue você). Ele espalharia o anúncio sem a etiqueta e sem o limite de 3 por dia. O número de "Compartilhamentos" conta quem enviou no chat ou para fora.
2. Comentário apagado por quem anuncia deixa a linha "Comentário removido por quem anuncia".
3. "Tenho interesse" entrou no menu: conta como "interagiu", sem nada novo no banco.
4. "Interações" no Painel é o total desde o começo, e não 7 dias: a reação não guarda a data.
5. No status, a barra ocupa o lugar de "Ocultar anúncio", que passa para o menu de três pontos.

## Custo no banco
Medido na cópia de teste, em linhas lidas e gravadas por pedido. Três gravações de cada pedido são do controle contra abuso, que vale para o app todo.
A "aparição" aqui dá 5: são as 2 já conhecidas mais essas 3.

| Ação | Lê | Grava hoje | Com a redução (estimado) |
|---|---|---|---|
| Aparição do anúncio | 7 | 5 | 5 |
| Reação | 13 a 19 | 11 a 14, mais 4 do "interagiu" | 10 |
| Comentário | 25 a 46 | 9 a 13, mais 4 do "interagiu" | 11 |
| Salvar | 16 | 9, mais 4 do "interagiu" e 1 do índice novo | 11 |
| Compartilhar | 21 | 11, mais 4 do "interagiu" | 7 |
| Abrir os comentários (com 3 comentários) | 35 a 48 | 0 | 0 |

Conta do mês, supondo 5 aparições por pessoa por dia (o máximo) e, a cada 100 aparições, 4 reações, 1 comentário, 1 salvo e meio compartilhamento:

| Por mês | Aparições | Gravações hoje | Interações, sem reduzir | Interações, com redução |
|---|---|---|---|---|
| 19 pessoas por dia | 2.850 | 14 mil | +3,1 mil (22%) | +1,9 mil (13%) |
| 5.000 pessoas por dia | 750 mil | 3,75 milhões | +829 mil (22%) | +491 mil (13%) |

Como reduzir:
- marcar "interagiu" no mesmo pedido da reação, sem um segundo pedido;
- não mandar aviso a cada reação em anúncio de produto ou curso (comentário continua avisando);
- guardar os totais do anúncio por 3 minutos na memória, junto da lista de anúncios que já fica lá. Sem isso, um anúncio com 80 interações leria umas 80 linhas a cada aparição (60 milhões por mês com 5.000 pessoas). Com isso, são cerca de 3 por aparição (2,3 milhões), mais a atualização da memória.

## Banco (SQL testado só na cópia de teste; NÃO aplicado)
```sql
ALTER TABLE anuncios ADD COLUMN sem_com INTEGER NOT NULL DEFAULT 0; -- 1 = comentários desligados
ALTER TABLE comments ADD COLUMN tirado_por TEXT;                    -- vazio = normal; 'anunciante' ou 'unirad'
CREATE INDEX IF NOT EXISTS idx_saves_post ON saves (post_id);       -- contar os salvos de um anúncio
```
Nenhuma tabela nova. Reações, comentários, salvos e compartilhamentos usam as tabelas da publicação normal, com o número do anúncio no lugar do número da publicação.
"Não tenho interesse" cabe na lista de ocultos que cada pessoa já tem (anuncio_pessoas).
Índices usados nas contas: chave de likes, chave de reposts, idx_comments_post e idx_saves_post.

## Riscos e o que proponho
- **Anunciante apagando crítica:** permitir, com a linha no lugar. Quem escreveu vê o próprio texto com "removido por quem anuncia". Uma cópia do apagado fica para o fundador.
- **Comentário denunciado:** vale a regra de hoje. Apagar não tira a denúncia do Painel.
- **Anônimo:** quem anuncia vê só "Profissional anônimo", inclusive ao apagar. O aviso também não mostra quem foi.
- **Spam:** hoje o limite é de 60 comentários por dia por pessoa. Proponho 5 por anúncio por dia.
- **Dado de paciente:** mesma denúncia de sempre. O fundador ganha "Apagar" em comentário de anúncio, que hoje não existe.
- **Anúncio pausado ou vencido:** os comentários ficam guardados, ninguém vê, e voltam se ele voltar. Excluído: somem junto.
- **Anúncio de uma publicação:** ela continua no perfil com os comentários. Desligar os comentários vale para a publicação em todo lugar enquanto o anúncio existir.
- **Salvo que saiu do ar:** aparece "Este anúncio saiu do ar" nos Salvos.

## Reaproveitamento
Estimativa: cerca de 80% já existe (barra, reações, janela de comentários, respostas, figurinhas, denúncia, tabelas).
A busca das publicações do Início não muda: produto e curso continuam chegando pelo caminho separado dos anúncios. É isso que deixa o risco baixo.
Novo: aceitar anúncio nos caminhos de reagir, comentar, salvar e enviar no chat; botão fixo; liga e desliga; apagar com aviso; 4 números; Salvos mostrando anúncio.
Se preferir dois pedidos: primeiro o Início e o Painel; depois o status.
