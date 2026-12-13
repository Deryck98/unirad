# Prévia: Cursos (não é código de produção, dados fictícios)

## Decisões do dono (13/12/2026)
- Qualquer pessoa que possa dar o curso pode anunciar. **Cada curso passa por aprovação manual do fundador.**
- O plano (Premium, Destaque ou Básico) é **liberado manualmente pelo fundador** por enquanto. O pagamento é feito fora do app até a chegada do Mercado Pago.
- **O anúncio vence em 30 dias.**
- **Foto opcional** no Premium e no Destaque. O Básico fica sem foto.
- **A pílula "Cursos" do feed abre a aba de Cursos.** A prévia já faz isso.

## O que muda em relação às capturas
- Formulário (3-formulario): o vendedor **pede** um plano, e quem libera é o fundador. Texto do plano: "Plano pedido (o UniRad libera depois de combinar o pagamento)". Ganha o campo "Foto (opcional)", visível só quando o plano pedido é Premium ou Destaque.
- Painel do vendedor (4-painel-vendedor): cada anúncio publicado mostra "Vence em dd/mm/aaaa" e o botão "Renovar por mais 30 dias", que volta para a fila do fundador.
- Fila do fundador (5-fila-fundador): o fundador escolhe o plano na hora de aprovar (Básico, Destaque ou Premium) e vê o plano que o vendedor pediu.
- Lista e detalhe: anúncio vencido some da aba sozinho.

## Custo D1 estimado
- Abrir a aba: 1 leitura (anúncios aprovados e não vencidos).
- Clique em "Falar com quem anuncia": 1 gravação, um contador por curso por dia, com UPSERT.
- Painel do vendedor: até 7 linhas por curso.
- Fila do fundador: 1 leitura.

## Divisão em PRs pequenos
1. Tabelas (`courses` e `course_clicks`) e fila do fundador com escolha do plano (precisa de migração).
2. Formulário do vendedor (com foto opcional).
3. Aba Cursos e detalhe (a pílula abre a aba; vencimento em 30 dias).
4. Contador de cliques, painel do vendedor e "Renovar".
