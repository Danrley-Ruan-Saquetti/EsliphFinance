---
id: parcelamento
title: Parcelar uma Transação - quantidade de parcelas, arredondamento e antecipação
type: concept
surface: app
tags: [parcelar, parcelas, parcelamento, compra parcelada, quantidade de parcelas, arredondamento, centavo, antecipar parcelas, quitar parcelas]
entities: [Parcelamento, Repetição, Transação]
language: pt-BR
---

# Parcelar uma Transação: quantidade de parcelas, arredondamento e antecipação

No EsliphFinance, parcelar é marcar uma Transação para repetir com o tipo de repetição "Parcelas".

## Como o parcelamento funciona

- É preciso informar a quantidade de parcelas, que é no mínimo 2.
- Cada parcela vira uma Transação, identificada pelo número da parcela e pelo total de parcelas.

## Arredondamento

Quando o valor não se divide em partes iguais, a diferença de centavos fica na primeira parcela. Por exemplo, R$ 100,00 em 3 parcelas fica R$ 33,34 na primeira e R$ 33,33 em cada uma das outras duas.

## Antecipar parcelas

As parcelas podem ser antecipadas, o que permite quitar o valor que falta.
