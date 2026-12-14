# Prévia: notificações no estilo Instagram (diagnóstico)

## Como funciona hoje
- Cada aviso é uma linha na tabela `notifications`. Ela guarda quem recebe, o tipo, quem fez (`actor_id`), o post (`ref`), o trecho, a contagem (`n`), a hora e se foi lido.
- Raios iguais ainda não lidos viram uma linha só, com `n` = quantos. A linha guarda só a primeira pessoa.
- Comentários no mesmo post também viram uma linha só, que guarda a última pessoa e o último texto.
- O raio é anônimo na tela ("Alguém deu raio"). Quem deu o raio fica guardado, mas o servidor esconde.
- Abrir a lista faz uma leitura de 40 avisos, junto com o nome e a foto de quem fez, mais uma leitura dos posts para pegar o trecho do texto.
- O que falta: a foto do post nessa leitura, o selo verificado, a segunda pessoa dos grupos e se você já segue a pessoa.

## Custo no D1 medido em produção (só leitura)
- Lista de hoje, para um usuário com muitos avisos: 76 linhas. Não muda.
- Miniatura do post e selo verificado: 0 linhas a mais, porque vêm nas mesmas leituras de hoje.
- Primeira pessoa e foto do raio: 0 linhas a mais, porque já estão guardadas.
- Segunda pessoa de um grupo (as 2 fotos): 2 linhas por grupo, no máximo 10 grupos. Só quando a tela de notificações abre.
- "Seguir de volta" ou "Seguindo": 28 linhas para 24 avisos de seguir (cerca de 1 por aviso). Só quando a tela de notificações abre.
- Ao abrir o app, incluindo a coluna "Avisos" do computador: 0 linhas a mais.
- Linhas novas: nenhuma. Não precisa de migração.

## Servidor
A mesma rota ganha `?full=1`, que só a tela de notificações pede.

## Telas que não podem mudar
Comparei 20 telas pixel a pixel com a main: início, post, comentários, perfil e mensagens, no celular e no computador, claro e escuro. O layout não mudou. Sobra só um ruído de até 5/256 dentro de uma foto, que aparece igual comparando a main com ela mesma.
