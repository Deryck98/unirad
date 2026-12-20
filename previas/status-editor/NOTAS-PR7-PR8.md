# Anotações do dono para os PRs 7 e 8 do editor de status

(As fotos de referência do Instagram que vieram com esta anotação não entram no repositório, porque mostram pessoas reais.)

## PR 7 (votar e salvar)
- Quem vê o status vota tocando numa opção; depois de votar aparecem as porcentagens nas barras. Um voto por pessoa; trocar de opção substitui.
- O dono vê uma tela de resultados (como no Instagram): "Resultados da enquete", cada opção com barra, porcentagem e número de votos, e a lista "Votantes" mostrando quem votou em quê. SÓ o dono vê quem votou. Mais ninguém.
- Até 4 opções, "Sim" e "Não" como padrão.
- Salvar também: posição, tamanho e giro dos adesivos, texto, marcações e legenda. O SQL (colunas e a tabela de votos) deve ser mostrado de novo para o dono aprovar antes de aplicar.

## PR 8 (compartilhar resultados)
- Na tela de resultados do dono, botão azul "Compartilhar resultados".
- Ele NÃO cria uma imagem nova: abre o editor de status com a MESMA imagem do status original e a enquete como adesivo já com o resultado (pergunta, barras e só as porcentagens, sem número de votos e sem nomes).
- O dono pode mexer no adesivo (arrastar, aumentar, girar), escrever texto e publicar como um status novo.
- Nunca aparece o nome de quem votou, em nenhum lugar fora da tela de resultados do dono.

## Observação do dono sobre "Salvar rascunho"
- A opção "Salvar rascunho" do Instagram vale para quando a pessoa publica a própria foto no status. No compartilhar um post no status (este editor) ela não entra.

## Como ficou o PR 7b (votar, resultados e marcação)
- Banco: a tabela `story_votes` (status, pessoa, opção, hora; um voto por pessoa por status) foi aplicada na produção com aprovação do dono. Nada mais mudou no banco.
- **Quem vê o status** toca numa opção. O voto vai na hora e as porcentagens aparecem nas barras; dá para trocar de opção. O status não passa para o próximo com esse toque. Quem não votou não vê porcentagem nenhuma. Quem não é dono nunca recebe nomes nem número de votos, só as porcentagens.
- **O dono**:
  - ao abrir o próprio status, vê as porcentagens;
  - deslizando para cima, vê "Resultados da enquete" (barra, porcentagem e número de votos), depois "Votantes" (quem votou em quê) e, abaixo, "Quem viu";
  - no status anônimo, quem publicou também vê os votantes;
  - o dono não vota.
- **O servidor recusa o voto**:
  - em status vencido ou apagado;
  - de quem não pode ver o status: perfil privado sem pedido aprovado, bloqueio nos dois sentidos, ou status anônimo de outra região;
  - acima de 20 votos ou trocas por minuto por pessoa.
- **Os votos somem** quando o status é apagado, quando vence (na limpeza) e quando a conta é apagada.
- **Marcação**:
  - quem foi marcado recebe no sino "Fulano marcou você num status", ou "UniRad marcou você num status";
  - no status anônimo, o aviso fica "Marcaram você num status anônimo", sem quem marcou e só com a hora cheia;
  - não há aviso se um bloqueou o outro, nem para quem não pode ver o status;
  - no máximo 10 marcados por status;
  - tocar no aviso abre o status, se ele ainda estiver no ar.
- **Hora do status anônimo**: para quem vê o status de outra pessoa, aparece só a hora cheia ("há menos de 1 h", "há 3 h"), como já acontece nos posts anônimos. O minuto exato não sai do servidor. Quem publicou continua vendo a hora exata do próprio status.
