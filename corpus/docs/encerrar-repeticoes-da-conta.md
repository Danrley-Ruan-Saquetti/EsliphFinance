---
id: encerrar-repeticoes-da-conta
title: Encerrar todas as repetições de uma Conta de uma vez
type: task
surface: app
tags: [encerrar repetições, encerramento, repetições da conta, data final, parcelas previstas, parcelas futuras, arquivar conta, ação de risco, confirmação]
entities: [Encerramento das repetições, Repetição, Parcelamento, Conta, Arquivamento, Ação de risco]
language: pt-BR
---

# Encerrar todas as repetições de uma Conta de uma vez

No EsliphFinance, a pessoa pode encerrar, numa só operação, todas as repetições ligadas a uma Conta.

## O que o encerramento faz

- As repetições do tipo "Padrão" da Conta passam a ter data final na data em que o encerramento é feito.
- As parcelas "Previstas" da Conta com data futura são excluídas.

## Confirmação

O encerramento das repetições é uma ação de risco: o app pede a confirmação explícita da pessoa antes de executá-lo.

## Encerramento e arquivamento da Conta

Uma Conta não pode ser arquivada enquanto tiver Transações "Previstas" ou repetições do tipo "Padrão" sem data final ou com data final futura. O encerramento das repetições não arquiva a Conta: ele só destrava o arquivamento, que continua sendo feito à parte.
