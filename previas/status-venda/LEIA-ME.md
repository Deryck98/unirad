# Prévia: status para quem vende (SÓ PRÉVIA, nada construído)

O app, a versão e o banco não mudaram. As telas são do app real, com o desenho novo encaixado só na hora da captura. Nomes, cursos, link, telefone e números são inventados. Cada captura existe em 360 e 390 de largura, no claro e no escuro.

## O que mudou desde a versão anterior
- **Novo:** o anunciante escolhe **onde o anúncio aparece** (17 a 22).
- **Novo:** na fileira, no máximo **5 patrocinados por vez, girando** (10a a 10d). Agora entra anúncio de quem você não segue e de fora da sua região.
- **Novo:** curso presencial patrocinado mostra a **cidade** ao lado da etiqueta (14b).
- **Novo:** a tela do plano Destaque fala de "Patrocinado", do botão e da escolha de onde aparece (23).
- **Saiu:** a opção da palavra embaixo do nome na fileira. Ficou o anel dourado.
- **Banco e custo:** mais 3 colunas e 1 índice na proposta, e o custo subiu. Está explicado abaixo.

## Capturas
| Captura | O que mostra |
|---|---|
| 01 | Editor sem plano: linha discreta com "Ver plano" |
| 02 a 05 | Editor com plano: escolher texto, destino e onde aparece; botão pronto |
| 05b | Ligou "Anônimo": o botão sai |
| 06, 07 e 08 | Visto de fora (vídeo e foto) e a confirmação ao tocar |
| 09 | Fileira de hoje |
| 10a | Fileira nova: quem a pessoa segue e, depois, os patrocinados |
| 10b e 10c | A mesma pessoa abrindo o app **duas vezes**: os patrocinados giram |
| 10d | Fim da fileira: depois dos patrocinados, segue a região, como hoje |
| 11 | Números do dono |
| 12 e 13 | Status normal; e o patrocinado depois que o plano venceu |
| 14 e 14b | Cursos: online e **presencial com a cidade** |
| 14c | O mesmo curso para quem está **fora** da região escolhida: cartão comum, sem etiqueta |
| 15 e 16 | Cartão compacto e curso aberto |
| 17 | Onde aparece: três opções, com a sugestão marcada |
| 18 | Escolher regiões, com busca por estado |
| 19 | Aviso: a região escolhida **ainda não tem ninguém** |
| 20 | Limite de **5 regiões** |
| 21 e 22 | A mesma escolha no cadastro do curso: online e presencial |
| 23 | Tela do plano Destaque. O botão diz "Em breve" só porque o app de teste não tem chave Pix |

## 1. Onde o anúncio aparece
**Como o app guarda a região hoje:** só o **número da região do CRTR**, de 1 a 19 (por exemplo, 19 = Amazonas e Roraima). O app **não guarda a cidade nem o estado** de ninguém. A cidade só existe no curso presencial, como texto que o vendedor digita.

Por isso a escolha é por **região do CRTR**, com o nome dos estados na tela. Não dá para anunciar só em uma cidade, nem separar Amazonas de Roraima. Para isso, seria preciso pedir a cidade de todo mundo: outro pedido.

- **Sugestão:** online ou e-book = Brasil todo; presencial = minha região. Pode trocar.
- **No status:** se o botão leva para o curso, vale a sugestão daquele curso. Se leva para site ou WhatsApp, sugere minha região.
- **No curso:** a escolha só aparece para quem tem Destaque. Vale na hora, sem nova análise. Fora da região escolhida, o curso continua na vitrine, sem Destaque nem etiqueta.
- **Perfil privado:** o anúncio só aparece para seguidores. O editor deve avisar. Bloqueios continuam valendo.

## 2. Fileira do Início
**Ordem:** seu status → quem você segue e o UniRad → até 5 patrocinados → sua região → resto do Brasil (só na visão "Brasil todo"). Em cada grupo de pessoas: não visto, quem tem plano, mais novo.

- **Quem entra nas 5 vagas:** só anúncio que vale para a região de quem está vendo, com plano ativo. Primeiro os que a pessoa ainda não viu e, entre eles, **os que apareceram menos vezes**.
- **Quem você segue nunca some.** O anúncio dessa pessoa fica no lugar dela, com anel dourado, e ocupa uma das 5 vagas. Se você seguir mais de 5 anunciantes, todos aparecem.
- **Quando houver mais de 5 anúncios:** o anúncio de alguém da sua região também espera a vez. Os status comuns não são afetados.
- **Como contar sem gastar muito:** gravar cada aparição seria caro. A proposta é gravar 1 em cada 20 aberturas, por sorteio, valendo 20. O giro fica justo no conjunto, mas o número é **aproximado**, por isso não aparece para o anunciante. Com 5 anúncios ou menos, não grava nada.

## 3. Curso presencial
No cartão grande: "Patrocinado" e, ao lado, "Presencial · Manaus". No compacto: "Presencial · Manaus · Patrocinado".

## 4. O que já estava aprovado e continua
- Botão só para quem tem **Destaque** ativo, conferido no servidor. Etiqueta "Patrocinado" e anel dourado.
- **Plano venceu:** botão, etiqueta, anel e anúncio fora da região somem juntos. Se renovar em menos de 24 horas, voltam.
- **Anônimo** nunca é patrocinado.
- **3 status com botão por dia.** Denúncia de **3 pessoas diferentes** por "Golpe ou spam" tira o botão, a etiqueta e as vagas daquele status, e você é avisado.
- Números só para o dono; somem com o status em 24 horas.
- **Links:** só https e sem encurtadores conhecidos (essa trava é nova). O WhatsApp é montado a partir do número, e o editor avisa que ele fica visível.
- Curso turbinado do Plus continua "Em destaque".
- **Pagamento:** mensalidade, R$ 29,90, editável no Painel. O modelo de saldo que vai descontando fica para depois do Mercado Pago; nada dele foi feito.

## Banco: PROPOSTA, NÃO APLICAR
Só acrescenta. Testado apenas num banco descartável. O texto e o destino do botão vão no campo de figurinhas que já existe.

```sql
-- NOVO: onde o anúncio do status aparece. Vazio = não é anúncio; 'BR' = Brasil todo; ',19,14,' = essas regiões
ALTER TABLE stories ADD COLUMN anuncio_onde TEXT;
-- NOVO: quantas vezes apareceu na fileira (aproximado), para girar
ALTER TABLE stories ADD COLUMN anuncio_mostras INTEGER NOT NULL DEFAULT 0;
-- NOVO: onde o Destaque do curso aparece. Vazio = a sugestão (online: Brasil; presencial: região do vendedor)
ALTER TABLE cursos ADD COLUMN destaque_onde TEXT;
-- NOVO: achar só os anúncios no ar, sem ler os outros status
CREATE INDEX IF NOT EXISTS idx_stories_anuncio ON stories (created_at) WHERE anuncio_onde IS NOT NULL;

-- já estavam na versão anterior
ALTER TABLE story_views ADD COLUMN toque INTEGER NOT NULL DEFAULT 0;
ALTER TABLE vendedores ADD COLUMN botao_off INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS story_botao_den (
  story_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (story_id, user_id)
);
```

## Custo por mês (estimativa)
Contas feitas com: cada pessoa abre o Início 3 vezes por dia; 1 anúncio no ar por vendedor; metade de quem vê vem de fora da região; 10% de quem vê toca.

| | 800 pessoas (10 anúncios no ar, 160 viram cada) | 5.000 pessoas (50 anúncios no ar, 600 viram cada) |
|---|---|---|
| **Leituras:** achar e mostrar os anúncios | cerca de 6 milhões | cerca de 90 milhões |
| **Gravações:** "quem viu" das pessoas de fora | cerca de 48 mil | cerca de 900 mil |
| **Gravações:** toques no botão | cerca de 5 mil | cerca de 90 mil |
| **Gravações:** contagem para girar | até 18 mil | cerca de 113 mil |
| **Total de gravações** | **cerca de 70 mil** | **cerca de 1,1 milhão** |

- **Por que subiu:** na versão anterior eram até 22,5 milhões de leituras e 45 mil gravações com 5.000 pessoas. Agora o anúncio chega a mais gente, e cada pessoa nova que abre grava uma vez em "quem viu", como em todo status.
- **Consulta nova:** antes eu disse que a ordem não pedia consulta nova. Com anúncio de fora da região, passa a ter **uma consulta pequena** ao abrir o Início. Ela usa o índice novo e lê só os anúncios no ar.
- **Aba Cursos:** nenhuma consulta a mais; a região de quem vê já é conhecida.
- **Aviso de região vazia:** até 19 leituras, só ao abrir a lista, com um índice que já existe.
- Rever o vídeo ou tocar de novo não grava nada.
