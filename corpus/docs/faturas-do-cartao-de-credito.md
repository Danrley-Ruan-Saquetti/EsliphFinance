---
id: faturas-do-cartao-de-credito
title: Faturas do cartão de crédito - em qual Fatura cai a compra e situações
type: concept
surface: app
tags: [fatura, faturas, cartão de crédito, compra no cartão, fechamento, vencimento, fatura aberta, fatura fechada, fatura paga, estorno, valor total]
entities: [Fatura, Situação da Fatura, Conta, Dia de fechamento, Dia de vencimento, Estorno, Transação]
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

## Situações da Fatura

| Situação |
| --- |
| Aberta |
| Fechada |
| Parcialmente Paga |
| Paga |

## Estorno

Um estorno lançado em uma Conta de cartão de crédito diminui o valor total da Fatura correspondente.
