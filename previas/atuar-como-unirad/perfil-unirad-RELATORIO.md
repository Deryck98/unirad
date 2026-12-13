# Prévia: Perfil do UniRad (modo "Atuando como UniRad")

Prévia sem PR. A main não foi alterada e nenhum dado de produção foi mudado (só leituras SELECT para medir).
O código está em `perfil-unirad-prototipo.diff`.

## O que muda

Com o modo ligado, a aba **Perfil** mostra o perfil do UniRad em vez da conta pessoal:
- a faixa verde em cima;
- a capa, o logo, o nome "UniRad" com o selo verde e a seta do seletor (troca de conta), e a linha "Conta oficial";
- os números **posts** e **seguidores**, a bio e os links;
- os botões **Publicar aviso** e **Editar perfil** (bio e links);
- os atalhos **Caixa do UniRad** (com o número de não lidos), **Compartilhar o perfil do UniRad** e **Sair do modo UniRad**;
- **Publicações do UniRad**, do post mais novo para o mais antigo, 20 por vez, com o botão "Ver mais publicações".

Ao sair do modo, o Perfil volta a ser o da conta pessoal, como hoje (captura 3).

## O que não dá para ter sem criar um usuário

| Item | Situação | O que aparece no lugar |
|---|---|---|
| Seguidores | Dá: quem segue o UniRad já está salvo | Número de seguidores |
| Seguindo | Não faz sentido: o UniRad não segue ninguém | Oculto; no lugar aparece o número de posts oficiais |
| Seguir pessoas como UniRad | Não dá sem um usuário | Nada |
| Mensagens como UniRad | Não dá: as mensagens são entre usuários | "Fale com o UniRad" continua indo para o feedback do Painel |
| Foto e capa próprias | Não dá sem uma coluna nova | Logo e capa fixos |
| Selos e conquistas | Não se aplica | Nada |

## Custo no D1 (produção, só leitura)

| Consulta | Hoje | Na prévia |
|---|---|---|
| Lista de posts do UniRad (21 itens) | 163 linhas lidas (varre a tabela) | 31 linhas lidas (índice idx_posts_user + LIMIT) |
| Contagem de posts oficiais | 166 linhas lidas | 17 linhas lidas |

O custo cresce com o número de posts do fundador, não com o tamanho da tabela.

Ressalva: um post oficial cujo autor deixe de ser admin sai da lista. Hoje os 14 posts oficiais são do admin atual.

## Quem não é fundador

Comparei a main e a prévia pixel a pixel: o Perfil completo e o perfil público do UniRad, no celular e no computador, nos temas claro e escuro.
Resultado: **8 de 8 telas idênticas**. Não houve erros no console.
