---
id: contas
title: Contas, saldo, saldo inicial e arquivamento
type: concept
surface: app
tags: [conta, contas, criar conta bancária, saldo, saldo inicial, saldo projetado, arquivar conta, excluir conta, ícone, cor]
entities: [Conta, Grupo de Contas, Saldo, Saldo inicial, Saldo projetado, Arquivamento, Transação]
language: pt-BR
---

# Contas, saldo, saldo inicial e arquivamento

No EsliphFinance, uma Conta é onde o dinheiro está. Toda Conta pertence a um Grupo de Contas, e o tipo do grupo ("Padrão" ou "Cartão de Crédito") define como ela funciona.

## O que o cadastro pede

| Campo | Regra |
| --- | --- |
| Nome | Obrigatório. |
| Grupo | O Grupo de Contas da Conta. Obrigatório. |
| Saldo inicial | Quando não é informado, é 0. |
| Ícone | Obrigatório. |
| Cor | Obrigatória. |

Uma Conta de grupo "Cartão de Crédito" pede também o limite, o dia de fechamento e o dia de vencimento da Fatura.

## Como o saldo é calculado

O saldo de uma Conta de grupo "Padrão" é o saldo inicial somado às Transações efetivadas da Conta. Transações "Previstas" não entram no saldo: elas entram no saldo projetado.

Contas de grupo "Cartão de Crédito" não têm saldo. Elas são controladas pelo limite e pelas Faturas.

## Excluir ou arquivar uma Conta

- Uma Conta que tem Transações não pode ser excluída. Ela pode ser arquivada.
- Uma Conta arquivada não aparece para seleção em novos lançamentos, e as Transações que ela já tem continuam no histórico.
