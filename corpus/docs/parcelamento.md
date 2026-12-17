---
id: parcelamento
title: Parcelar uma Transação - quantidade de parcelas, arredondamento e antecipação
type: concept
surface: app
tags: [parcelar, parcelas, parcelamento, compra parcelada, quantidade de parcelas, arredondamento, centavo, antecipar parcelas, quitar parcelas, data das parcelas, desconto, editar parcelas]
entities: [Parcelamento, Repetição, Transação]
language: pt-BR
---

# Parcelar uma Transação: quantidade de parcelas, arredondamento e antecipação

No EsliphFinance, parcelar é marcar uma Transação para repetir com o tipo de repetição "Parcelas".

## Como o parcelamento funciona

- É preciso informar a quantidade de parcelas, que é no mínimo 2.
- Cada parcela vira uma Transação, identificada pelo número da parcela e pelo total de parcelas.

## Data das parcelas

A primeira parcela tem a data da Transação. Cada parcela seguinte tem o mesmo dia do mês seguinte ao da anterior. Quando o mês não tem esse dia, vale o último dia daquele mês.

## Arredondamento

Quando o valor não se divide em partes iguais, a diferença de centavos fica na primeira parcela. Por exemplo, R$ 100,00 em 3 parcelas fica R$ 33,34 na primeira e R$ 33,33 em cada uma das outras duas.

## Editar o valor das parcelas

Ao editar o valor das parcelas, o valor informado é o de cada parcela alcançada pela mudança, e não o total. A diferença de arredondamento não é dividida de novo, e o total do parcelamento passa a ser a soma das parcelas.

## Antecipar parcelas

As parcelas podem ser antecipadas, o que permite quitar o valor que falta.

- As parcelas escolhidas passam a ter a data em que a antecipação é feita e continuam como Transações separadas.
- Numa Conta de cartão de crédito, as parcelas antecipadas passam para a Fatura dessa data.
- A antecipação pode ter desconto, que diminui o valor das parcelas antecipadas.
