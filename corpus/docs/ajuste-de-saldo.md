---
id: ajuste-de-saldo
title: Ajustar o saldo de uma Conta para o saldo real
type: task
surface: app
tags: [ajuste de saldo, ajustar saldo, saldo real, saldo calculado, diferença no saldo, saldo negativo, conta, open finance, ajuste que eu não fiz, alterar ajuste, excluir ajuste]
entities: [Ajuste de saldo, Conta, Grupo de Contas, Saldo, Saldo inicial, Orçamento, Conexão]
language: pt-BR
---

# Ajustar o saldo de uma Conta para o saldo real

No EsliphFinance, quando o saldo que o app calcula para uma Conta de grupo "Padrão" é diferente do saldo real dela, a pessoa pode informar o saldo real. O app registra um ajuste de saldo com a diferença entre o saldo real e o saldo calculado.

Só as Contas de grupo "Padrão" têm ajuste de saldo. As Contas de cartão de crédito não têm saldo.

## O que o ajuste de saldo guarda

| Campo | Conteúdo |
| --- | --- |
| Data | A data do ajuste. |
| Conta | A Conta ajustada. |
| Valor | A diferença entre o saldo real informado e o saldo calculado. |

## Como o ajuste de saldo se comporta

- O ajuste entra no saldo da Conta.
- O ajuste não muda o saldo inicial da Conta.
- O ajuste não é receita nem despesa: ele não entra nos totais de receita e de despesa dos relatórios e não tem Categoria.
- O ajuste não consome Orçamento.
- O saldo de uma Conta de grupo "Padrão" pode ficar negativo.
- Uma Conta que tem ajustes de saldo não pode ser excluída. Ela pode ser arquivada.

## Alterar ou excluir um ajuste de saldo

Um ajuste de saldo pode ser alterado e excluído. Os valores que dependem dele são recalculados.

## Ajuste ao conectar a Conta ao banco

Quando uma Conta é conectada ao banco pelo Open Finance, ao terminar a primeira importação o app registra um ajuste de saldo com a diferença entre o saldo que o banco informa e o saldo calculado pelo app.
