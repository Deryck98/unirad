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
