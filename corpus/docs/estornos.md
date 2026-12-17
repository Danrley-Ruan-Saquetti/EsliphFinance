---
id: estornos
title: Estorno de uma despesa - devolução total ou parcial
type: concept
surface: app
tags: [estorno, estornos, estornar, devolução, devolução parcial, devolução total, despesa, fatura, orçamento, saldo, alterar estorno, excluir estorno]
entities: [Estorno, Transação, Conta, Categoria, Orçamento, Fatura, Saldo, Reversão]
language: pt-BR
---

# Estorno de uma despesa: devolução total ou parcial

No EsliphFinance, o estorno registra a devolução, total ou parcial, de uma Transação do tipo "Despesa". Ele fica ligado à despesa estornada e é registrado na mesma Conta dela.

O estorno não é uma receita. Ele também não é o mesmo que reverter uma Transação: reverter só volta uma Transação de "Efetivada" para "Prevista".

## O que o estorno pede

| Campo | Regra |
| --- | --- |
| Data | Obrigatória. É um dia do calendário, sem horário. |
| Valor | Obrigatório. |
| Transação estornada | A despesa que está sendo devolvida. Obrigatória. |

## Quando é possível estornar

- Só uma despesa "Efetivada" pode ser estornada.
- A soma dos valores dos estornos de uma despesa não pode passar do valor dela.

## O que o estorno muda

- Numa Conta de grupo "Padrão", o valor do estorno é somado ao saldo da Conta.
- Numa Conta de cartão de crédito, o estorno diminui o valor total da Fatura cujo período contém a data do estorno.
- Nos relatórios, o estorno diminui o total de despesas da Categoria da despesa estornada, no período da data do estorno. Ele não entra no total de receitas.
- O estorno diminui o consumo do Orçamento da Categoria da despesa estornada, no mês da data do estorno.

## Alterar ou excluir um estorno

Um estorno pode ser alterado e excluído. Os valores que dependem dele são recalculados.

## Mudar a despesa estornada

Enquanto a despesa tiver estornos:

- ela não pode ser revertida para "Prevista";
- o tipo dela não pode ser alterado;
- o valor dela não pode ficar menor que a soma dos valores dos estornos.

## Excluir a despesa estornada

A exclusão de uma Transação é definitiva. Quando a despesa estornada é excluída, os estornos dela também são excluídos. Uma despesa trazida do banco pelo Open Finance não é excluída de vez: excluída, ela fica ignorada.
