---
id: orcamentos
title: Orçamento por Categoria - valor limite, consumo e alerta
type: concept
surface: app
tags: [orçamento, orçamentos, limite de gastos, teto de gastos, valor limite, alerta, percentual, estourou o orçamento, categoria]
entities: [Orçamento, Categoria, Subcategoria, Transação, Transferência]
language: pt-BR
---

# Orçamento por Categoria: valor limite, consumo e alerta

No EsliphFinance, o Orçamento é um valor limite de gasto para uma Categoria em um período.

## O que o cadastro pede

| Campo | Regra |
| --- | --- |
| Categoria | Obrigatória. |
| Período | Obrigatório. |
| Valor limite | Obrigatório. |

## O que consome o Orçamento

O Orçamento é consumido pelas Transações do tipo "Despesa" da Categoria e das subcategorias dela, dentro do período.

As Transferências não consomem Orçamento.

## Alertas

O Orçamento gera um alerta quando o consumo atinge um percentual do valor limite, e outro quando o valor limite é ultrapassado. O percentual pode ser configurado. A pessoa recebe uma notificação nos dois casos.
