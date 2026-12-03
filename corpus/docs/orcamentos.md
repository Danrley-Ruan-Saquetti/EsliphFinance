---
id: orcamentos
title: Orçamento por Categoria - valor limite, consumo e alerta
type: concept
surface: app
tags: [orçamento, orçamentos, limite de gastos, teto de gastos, valor limite, alerta, percentual, estourou o orçamento, categoria, mensal, mês de início, mudar valor limite, excluir orçamento, estorno]
entities: [Orçamento, Categoria, Subcategoria, Transação, Transferência, Estorno, Ajuste de saldo]
language: pt-BR
---

# Orçamento por Categoria: valor limite, consumo e alerta

No EsliphFinance, o Orçamento é um valor limite mensal de gasto para uma Categoria e as subcategorias dela. Ele se repete a cada mês a partir do mês de início, e o que sobra ou excede em um mês não passa para o mês seguinte.

## O que o cadastro pede

| Campo | Regra |
| --- | --- |
| Categoria | Obrigatória. |
| Mês de início | Obrigatório. |
| Valor limite | Obrigatório. |

Uma Categoria pode ter no máximo um Orçamento.

## O que consome o Orçamento

O Orçamento é consumido pelas Transações do tipo "Despesa", "Efetivadas" e "Previstas", da Categoria e das subcategorias dela dentro do mês, incluindo as ocorrências das Transações que se repetem.

- Um estorno diminui o consumo do Orçamento da Categoria da despesa estornada, no mês da data do estorno.
- As Transferências não consomem Orçamento.
- Os ajustes de saldo não consomem Orçamento.

## Mudar o valor limite

- Uma alteração do valor limite vale a partir do mês corrente. Os meses anteriores mantêm o valor limite que tinham.
- O valor limite também pode ser alterado só para um mês específico, sem mudar os outros meses.

## Excluir um Orçamento

A exclusão de um Orçamento não mexe nas Transações da Categoria dele. Uma Categoria que tem Orçamento não pode ser excluída.

## Alertas

O Orçamento gera um alerta quando o consumo atinge um percentual do valor limite, e outro quando o valor limite é ultrapassado. O percentual pode ser configurado. A pessoa recebe uma notificação nos dois casos.
