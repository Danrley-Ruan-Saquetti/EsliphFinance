---
id: pagar-fatura
title: Pagar a Fatura do cartão de crédito - pagamento parcial e antecipado
type: concept
surface: app
tags: [pagar fatura, pagamento de fatura, pagamento parcial, pagar adiantado, pagamento antecipado, quitar fatura, cartão de crédito, saldo devedor, pagar a mais, saldo anterior, alterar pagamento, excluir pagamento]
entities: [Pagamento de Fatura, Fatura, Situação da Fatura, Saldo devedor, Saldo anterior, Conta, Grupo de Contas, Transferência]
language: pt-BR
---

# Pagar a Fatura do cartão de crédito: pagamento parcial e antecipado

No EsliphFinance, a pessoa pode ver e pagar as Faturas do cartão de crédito.

## Como o pagamento funciona

O pagamento de Fatura é uma operação própria: ele tira o dinheiro de uma Conta de grupo "Padrão" e diminui o que falta pagar da Fatura, o saldo devedor. O valor pago sai do saldo dessa Conta.

O pagamento de Fatura não é uma Transferência.

## A situação da Fatura depois do pagamento

- Uma Fatura fechada que recebeu pagamento e ainda tem saldo devedor positivo fica "Parcialmente Paga".
- Uma Fatura fechada com saldo devedor igual a zero ou negativo fica "Paga".

## Pagar mais do que o valor da Fatura

Quando o pagamento passa do valor total, o saldo devedor da Fatura fica negativo. Quando a Fatura vence, esse valor entra na Fatura seguinte como saldo anterior, como um crédito.

## Alterar ou excluir um pagamento

O pagamento de uma Fatura pode ser alterado e excluído. Os valores que dependem dele são recalculados.

## Pagamento parcial e antecipado

- A Fatura pode ser paga em parte (pagamento parcial).
- A Fatura pode ser paga antecipadamente (pagamento antecipado).
