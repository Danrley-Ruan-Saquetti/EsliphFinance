---
id: painel-e-relatorios
title: Painel e relatórios - saldo consolidado, receitas, despesas e projeção
type: concept
surface: app
tags: [painel, dashboard, relatório, relatórios, saldo consolidado, quanto eu tenho, total de receitas, total de despesas, gastos por categoria, evolução mensal, projeção, fluxo de caixa, mês selecionado, previsto, efetivado, estorno, ajuste de saldo, a classificar, sem categoria, open finance]
entities: [Saldo consolidado, Saldo, Conta, Grupo de Contas, Categoria, Transferência, Estorno, Ajuste de saldo, Projeção de fluxo de caixa, A classificar]
language: pt-BR
---

# Painel e relatórios: saldo consolidado, receitas, despesas e projeção

O EsliphFinance tem um painel com indicadores e relatórios financeiros.

## O que o painel mostra

- O saldo consolidado.
- O total de receitas e o total de despesas do mês selecionado, separando o efetivado do previsto.
- Os gastos por Categoria do mês selecionado, separando o efetivado do previsto. Os gastos das subcategorias são somados aos da Categoria a que elas pertencem, e podem ser detalhados por subcategoria.
- A evolução mensal das receitas e das despesas, no mês corrente e nos 5 meses anteriores.

## Saldo consolidado

O saldo consolidado é a soma dos saldos das Contas não arquivadas que pertencem a Grupos de Contas do tipo "Padrão". Contas de cartão de crédito não entram, porque não têm saldo.

## Transferências nos relatórios

As Transferências não entram nos totais de receita e de despesa.

## Estornos e ajustes de saldo nos relatórios

- Um estorno diminui o total de despesas da Categoria da despesa estornada, no período da data do estorno. Ele não entra no total de receitas.
- Os ajustes de saldo não entram nos totais de receita e de despesa.

## Transações "A classificar" nos relatórios

As Transações trazidas do banco pelo Open Finance que chegaram sem Categoria ficam "A classificar" até a pessoa escolher a Categoria. Enquanto isso, elas aparecem à parte nos totais por Categoria.

## Projeção de fluxo de caixa

A projeção de fluxo de caixa cobre o mês corrente e os 5 meses seguintes. Ela parte do saldo consolidado e considera as Transações "Previstas" e as próximas ocorrências das Transações que se repetem.

O cartão de crédito entra pela Fatura: o saldo devedor de cada Fatura, o valor que falta pagar nela, aparece como saída na data de vencimento. Os lançamentos das Contas de cartão de crédito não entram um a um na projeção.
