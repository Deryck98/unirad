# Prévias do lote 3 (SÓ PRÉVIA, nada construído)

Capturas de iPhone 13, claro e escuro, desenhadas sobre o app real. O selo "PRÉVIA" fica no canto.
- Nome inventado: "Renata Exemplo".
- O "vídeo" é um desenho, sem foto de pessoa.
- A pasta `previas/` não é servida no site: está no `.assetsignore`.

Este ramo não muda o app, a versão nem o banco.

---

## a) Selo pontilhado no próprio perfil

| Tela | O que mostra |
|---|---|
| a1 | Perfil: depois do nome e do selo azul, o selo "fantasma": contorno ondulado pontilhado com o certo dentro, em cinza quase apagado, como no Instagram |
| a2 | O selo de perto: sem plano (pontilhado cinza, com o brilho passando) → com plano (verde cheio) |
| a3 | Ao tocar, abre a tela real "Planos UniRad" (Plano Básico) |

### Regras
- **Onde aparece:** só no PRÓPRIO perfil. Ninguém mais vê.
- **Quem vê:** só técnico ou tecnólogo com selo azul e sem plano. É a mesma regra que hoje mostra o botão "Planos UniRad" no perfil.
- **Quando some:** assim que a pessoa assina.
- **Cor:** cinza claro no tema claro e cinza médio no escuro, quase apagado.
- **O brilho:** uma faixa clara passa pelo próprio desenho (pontilhado e certo) a cada ~4 segundos. Para quem usa "reduzir movimento" no celular, fica parado.
- **Custo no banco:** nenhum. Usa dados que o app já tem.

> Ajustado depois do print do Instagram enviado pelo dono: pontilhado cinza ao redor, certo dentro, quase apagado.

---

## b) Vídeo no status

| Tela | O que mostra |
|---|---|
| b1 | Escolher: "Gravar vídeo", "Escolher da galeria" ou "Foto", com o limite à vista: até 30 s, até 15 MB, "2 de 3 hoje" |
| b2 | Gravando: anel do tempo e "0:12 / 0:30"; para sozinho em 30 s |
| b3 | Comprimindo no celular: barra de progresso, de 48 MB para cerca de 11 MB, e "Cancelar" |
| b4 | Assistindo: barras de progresso no topo, pausar, som e fechar; barra de voltar e avançar embaixo, como no YouTube |
| b5 | Tocar nas laterais: esquerda volta para o anterior, direita passa para o próximo |
| b6 | Segurar: pausa e esconde tudo, só o vídeo fica |
| b7 | Pausado: ▶ no meio, e a barra embaixo continua para escolher o ponto |
| b8 | Arrastando a barra: "Solte para continuar de 0:19" |

### Como funcionaria
- **Limites:**
  - até 30 segundos e 15 MB;
  - vídeo maior que 30 s: a pessoa escolhe o trecho;
  - limite de **3 vídeos por dia** por pessoa; a foto continua como hoje.
- **Compressão:** feita no próprio celular antes de enviar, em 720p e cerca de 1,5 Mbps. Um vídeo de 30 s fica perto de 6 MB.
  - Se o celular não conseguir comprimir, o vídeo só é aceito se já estiver dentro dos 15 MB.
- **Apagar:** o arquivo é apagado junto com o status, em 24 horas, pela mesma limpeza que já apaga as fotos dos status vencidos.
- **Gestos:** são os mesmos do visualizador de hoje. Deslizar para baixo fecha e o botão voltar volta um passo.

### SQL proposto (só acrescenta; NÃO aplicado)
```sql
ALTER TABLE stories ADD COLUMN video TEXT;          -- chave do arquivo no R2 (vazio = status de foto/texto)
ALTER TABLE stories ADD COLUMN video_seg INTEGER;   -- duração em segundos (até 30)
```

### Custo estimado
Com **5.000 pessoas**, supondo uns **300 vídeos por dia** e cerca de 50 visualizações por vídeo:

| Item | Uso estimado | Custo |
|---|---|---|
| Espaço no R2 | ~8 MB por vídeo, só por 24 h, ou seja, ~2,4 GB guardados ao mesmo tempo | dentro dos 10 GB grátis |
| Gravações no R2 | ~1 a 3 por vídeo, ~9 a 27 mil por mês | grátis até 1 milhão |
| Leituras no R2 | ~15 mil visualizações por dia, em ~3 pedaços cada, ~1,4 milhão por mês | grátis até 10 milhões |
| Saída de dados do R2 | | sempre grátis |
| Pedidos ao servidor (Worker) | ~45 mil por dia | cabem no plano de hoje (no plano pago, 10 milhões por mês já estão incluídos) |
| Banco D1 | o vídeo fica na mesma linha do status; o limite diário é 1 leitura por envio (pelo índice de status por pessoa e data) | ~0 a mais |

**Total:** cerca de R$ 0 por mês hoje e com 5.000 pessoas.
- No pior caso (1.000 vídeos por dia), o espaço passa um pouco dos 10 GB grátis. Ficaria em torno de US$ 0,02 por GB por mês, ou seja, centavos.
