# Aviso de versão nova, "Atualizado às" no Painel e comentários de 600 caracteres

Capturas **reais** do app (servidor local, iPhone 13 simulado, claro e escuro). Contas e textos **inventados**.
A pasta `previas/` não vai para o site.
Refazer: `node previas/atualizacao/capturar.cjs <pasta>` com o servidor local ligado.

## Capturas
| Arquivo | O que mostra |
|---|---|
| `01-comentario-ver-mais-contador-*` | Comentário de 600 caracteres com até 4 linhas e "ver mais"; contador "600/600" na caixa de comentar |
| `02-comentario-aberto-*` | O mesmo comentário depois de tocar em "ver mais" |
| `03-configuracoes-versao-*` | Fim de Perfil › Configurações: "Versão 227" e "Procurar atualização" |
| `04-procurar-ja-mais-recente-*` | Resposta: "Você já está na versão mais recente" |
| `05-faixa-versao-nova-*` | Faixa "Nova versão do UniRad pronta" com "Atualizar", acima da barra de baixo |
| `06-unirad-atualizado-*` | Depois de tocar em "Atualizar": "UniRad atualizado" por 3 segundos |
| `07-painel-atualizando-*` | Painel › Visão: "Atualizar" com carregando |
| `08-painel-atualizado-as-*` | Painel › Visão: "Atualizado às 17:54" (hora de Manaus) ao lado do título |

## Como o app descobre a versão nova
- O app confere se o arquivo de versão mudou nestes momentos:
  - ao abrir;
  - ao voltar depois de 2 minutos fora;
  - ao puxar para atualizar;
  - ao tocar em "Procurar atualização".
- Se mudou, a versão nova é baixada em segundo plano e **fica esperando**. Aí aparece a faixa.
- "Atualizar" manda a versão nova assumir e recarrega o app.
- Ignorando a faixa, a versão nova assume na próxima vez que o app for aberto do zero.
- "UniRad atualizado" só aparece quando o número da versão mudou desde a última abertura.

## Custo no banco (D1)
Nenhuma leitura ou gravação nova.
- A versão é conferida só no arquivo do app, sem tocar no banco.
- "Atualizar" do Painel é a mesma consulta que já existia, com resultado guardado 1 minuto. Ela usa a chave do cadastro.
- Comentários maiores só ocupam um pouco mais de espaço. A coluna não tem limite de tamanho e nenhum índice mudou.
