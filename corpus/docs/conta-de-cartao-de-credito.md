---
id: conta-de-cartao-de-credito
title: Cartão de crédito no EsliphFinance - limite, dia de fechamento e dia de vencimento
type: concept
surface: app
tags: [cartão de crédito, cadastrar cartão de crédito, limite, limite disponível, dia de fechamento, dia de vencimento, mudar dia de fechamento, mudar dia de vencimento, fatura]
entities: [Conta, Grupo de Contas, Limite, Limite disponível, Dia de fechamento, Dia de vencimento, Fatura]
language: pt-BR
---

# Cartão de crédito no EsliphFinance: limite, dia de fechamento e dia de vencimento

No EsliphFinance, um cartão de crédito é cadastrado como uma Conta de um Grupo de Contas do tipo "Cartão de Crédito". Ele não é um Cartão de Débito: o Cartão de Débito é só um meio de pagamento de uma Conta de grupo "Padrão".

## O que o cadastro pede

Além do nome, do grupo, do ícone e da cor de qualquer Conta, a Conta de cartão de crédito pede:

| Campo | Regra |
| --- | --- |
| Limite | Obrigatório e maior que zero. |
| Dia de fechamento | Obrigatório, de 1 a 31. É o dia em que a Fatura para de receber lançamentos. |
| Dia de vencimento | Obrigatório, de 1 a 31. É o dia em que a Fatura precisa ser paga. |

Quando o mês não tem o dia informado, por exemplo o dia 31 em um mês de 30 dias, vale o último dia daquele mês.

## Mudar o dia de fechamento ou o dia de vencimento

A mudança do dia de fechamento ou do dia de vencimento vale a partir da Fatura seguinte à "Aberta". A Fatura "Aberta" e as Faturas fechadas mantêm o período e a data de vencimento que já tinham.

## Saldo e limite disponível

A Conta de cartão de crédito não tem saldo. Ela é controlada pelo limite e pelas Faturas.

O limite disponível é o limite menos o saldo devedor da Fatura "Aberta", das Faturas fechadas que ainda não venceram e das parcelas que já foram atribuídas a Faturas futuras. O saldo devedor de uma Fatura é o valor total dela menos os pagamentos já feitos.
