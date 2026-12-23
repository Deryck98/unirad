# Prévia: compra do selo verde (Pix manual)

Capturas reais, 390 × 844, claro e escuro, dados fictícios.
Neste ramo há pequenas mudanças de tela só para a prévia: nada foi para a main e o banco não mudou.

## O que já existia (main)
- Tela do plano, mês grátis, tela do Pix, "Já paguei", estado "aguardando conferência" e "Ativo até".
- Painel › Selos com fila, Renovar, Lembrar, Tirar selo, Conversar e a chave Pix guardada no banco (`config`, chave `pix:chave`).
- Avisos no sino 5 dias antes, no dia e depois, com Renovar.
- Mesmo selo verde da conta oficial. Ativar soma 1 mês a partir do fim do prazo atual.

## O que muda (feito na prévia)
- O botão do Perfil passa a se chamar "Planos UniRad".
- O botão do plano passa a dizer "Começar 1 mês grátis".
- O código do pedido aparece antes do Pix, grande e com "Copiar código", e entra na descrição do Pix.
- O nome que aparece no Pix vira opcional.
- O botão do Painel muda de "Confirmar pagamento" para "Ativar".
- O Plus fica fechado de verdade.
  - Hoje, na produção, o Plus aparece aberto porque a tabela do currículo existe: link na tela do Básico e uma linha no Perfil de quem tem o selo verde.
  - Nenhum pedido do Plus foi feito até agora.

## Capturas
1. Perfil com o botão "Planos UniRad" (técnico com selo azul).
2. Plano Básico com o botão "Começar 1 mês grátis".
3. "Ativo até 22/01" e o botão "Renovar por mais 30 dias".
4. Pagar por Pix: valor, chave, código UR-XXXX, nome opcional e "Já paguei".
5. "Pagamento aguardando conferência", com o mesmo código.
6. Perfil de quem já tem plano: selo verde, Renovar e nenhuma linha do Plus.
7. Painel › Selos: Ativar, Recusar e Conversar.
8. Painel › Selos: campo da chave Pix.

Para Cortesia e Fundador valem as capturas que já existem em `previas/selos/06-*` e `07-*`: o próprio plano aparece, sem botão de compra.

## Banco
Nenhum SQL novo. As tabelas `pedidos` e `assinaturas` e a chave Pix em `config` já existem.
