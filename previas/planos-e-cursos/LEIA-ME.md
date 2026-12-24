# Planos UniRad (dois cartões) e etiqueta "Cursos" no post

Capturas reais, iPhone 13 simulado, tema claro e escuro, com conta de exemplo.

1. `1-planos-cartao-basico`: a tela "Planos UniRad" com o cartão do Básico (R$ 9,90) e o botão de sempre.
2. `2-planos-cartao-plus-em-breve`: o cartão do Plus (R$ 19,90) com a etiqueta "Em breve" e sem botão de assinar.
3. `3-planos-celular-estreito-360`: a mesma tela num celular estreito (360 px).
4. `4-com-basico-seu-plano`: quem já tem o Básico vê "Seu plano" no cartão dele.
5. `5-compositor-etiqueta-curso`: ao escolher "Curso" no post aparece o aviso "Para divulgar curso, cadastre na aba Cursos", com o botão "Ir para Cursos". O botão Publicar fica desligado.

Interruptor do Plus: `PLANOS.plus.fechado` em `worker/selo.js`. Enquanto ele existir, o Plus aparece "Em breve" e não tem caminho de compra.
