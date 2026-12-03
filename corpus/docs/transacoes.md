---
id: transacoes
title: Transações - receita, despesa e transferência
type: concept
surface: app
tags: [transação, transações, lançamento, lançar, registrar gasto, receita, despesa, transferência, valor, descrição, editar transação]
entities: [Transação, Tipo da Transação, Categoria, Natureza, Tag, Conta, Situação da Transação, Valor monetário]
language: pt-BR
---

# Transações: receita, despesa e transferência

No EsliphFinance, uma Transação é um lançamento de dinheiro que entra, sai ou passa de uma Conta para outra.

## Os três tipos de Transação

| Tipo | O que é |
| --- | --- |
| Receita | Dinheiro que entra. |
| Despesa | Dinheiro que sai. |
| Transferência | Dinheiro que passa de uma Conta para outra Conta sua. |

## O que a Transação pede

| Campo | Regra |
| --- | --- |
| Data | Obrigatória. |
| Valor | Obrigatório e maior que zero. |
| Descrição | Opcional. |
| Conta | Obrigatória. |
| Tipo | "Receita", "Despesa" ou "Transferência". |
| Situação | "Prevista" ou "Efetivada". |
| Categoria | Obrigatória em Receita e em Despesa. A Transferência não tem Categoria. |

O valor é sempre informado como um número positivo: é o tipo que diz se ele entra ou sai. Os valores aparecem com duas casas decimais.

A Categoria de uma Receita ou de uma Despesa precisa ter uma natureza compatível com o tipo da Transação: "Receita", "Despesa" ou "Ambas".

Uma Transação também pode ter nenhuma, uma ou várias Tags, e pode ter comprovantes anexados.

## Mudar o tipo de uma Transação

Ao editar uma Transação, não é possível trocar o tipo de "Transferência" para outro tipo, nem de outro tipo para "Transferência". Nesse caso, exclua a Transação e crie um lançamento novo.
