---
id: faturas-do-cartao-de-credito
title: Faturas do cartão de crédito - em qual Fatura cai a compra e situações
type: concept
surface: app
tags: [fatura, faturas, cartão de crédito, compra no cartão, fechamento, vencimento, fatura aberta, fatura fechada, fatura paga, parcialmente paga, estorno, valor total, saldo devedor, saldo anterior, data de vencimento, receita no cartão]
entities: [Fatura, Situação da Fatura, Saldo devedor, Saldo anterior, Conta, Dia de fechamento, Dia de vencimento, Estorno, Transação]
language: pt-BR
---

# Faturas do cartão de crédito: em qual Fatura cai a compra e situações

No EsliphFinance, a Fatura reúne os lançamentos de uma Conta de cartão de crédito em um período de fechamento.

## Lançamento no cartão de crédito

Uma Transação lançada em uma Conta de cartão de crédito não mexe em saldo: ela entra em uma Fatura.

## Em qual Fatura a Transação entra

A Transação entra na Fatura cujo período de fechamento contém a data dela. Um lançamento com data depois do dia de fechamento entra na Fatura seguinte.

## O que a Fatura mostra

- O período.
- O valor total.
- A data de vencimento.

## Quando a Fatura vence

A data de vencimento é o primeiro dia de vencimento que vem depois da data de fechamento da Fatura. Quando o dia de vencimento é menor ou igual ao dia de fechamento, a Fatura vence no mês seguinte ao do fechamento. Por exemplo, com fechamento no dia 25 e vencimento no dia 5, a Fatura que fecha em 25 de março vence em 5 de abril.

## Situações da Fatura

| Situação | Quando |
| --- | --- |
| Aberta | Até o dia de fechamento do período da Fatura. |
| Fechada | A partir do dia seguinte ao dia de fechamento. |
| Parcialmente Paga | A Fatura fechada recebeu pagamento e ainda tem saldo devedor positivo. |
| Paga | A Fatura fechada tem saldo devedor igual a zero ou negativo. |

## Saldo devedor e saldo anterior

O saldo devedor da Fatura é o valor total menos os pagamentos feitos. Ele fica negativo quando o pagamento passa do valor total.

Quando a Fatura vence, o saldo devedor dela, positivo ou negativo, entra no valor total da Fatura seguinte como saldo anterior: uma dívida, quando positivo, ou um crédito, quando negativo. O saldo anterior não é uma Transação.

## Mudar lançamentos de uma Fatura fechada

Os lançamentos de uma Fatura fechada ainda podem ser incluídos, alterados ou excluídos. O valor total e a situação da Fatura são recalculados.

## Receita no cartão de crédito

Uma Transação do tipo "Receita" lançada em uma Conta de cartão de crédito diminui o valor total da Fatura em que ela entra. Ela continua no total de receitas.

## Estorno

O estorno de uma Transação lançada em uma Conta de cartão de crédito diminui o valor total da Fatura cujo período contém a data do estorno.
