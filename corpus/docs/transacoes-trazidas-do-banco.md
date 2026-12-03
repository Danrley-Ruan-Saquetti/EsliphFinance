---
id: transacoes-trazidas-do-banco
title: Transações trazidas do banco pelo Open Finance - categoria, edição, exclusão e conciliação
type: concept
surface: app
tags: [open finance, transação importada, trazida do banco, a classificar, sem categoria, categoria sugerida, não consigo editar, editar valor, ignorada, excluir importada, duplicada, lançamento duplicado, conciliação, unir lançamentos, prevista virou efetivada, transferência entre contas, pagamento da fatura, estorno, desfazer]
entities: [Transação, Origem da Transação, A classificar, Transação ignorada, Conciliação, Categoria, Situação da Transação, Transferência, Pagamento de Fatura, Fatura, Saldo devedor, Estorno]
language: pt-BR
---

# Transações trazidas do banco pelo Open Finance: categoria, edição, exclusão e conciliação

No EsliphFinance, as Transações trazidas do banco pelo Open Finance têm a origem "Open Finance" e seguem regras próprias de categoria, edição, exclusão e conciliação.

## Categoria

- A Transação trazida do banco recebe a Categoria que você deu à última Transação com a mesma descrição e o mesmo tipo.
- Quando não há Categoria para sugerir, a Transação chega sem Categoria e fica "A classificar" até você escolher a Categoria. É a única Receita ou Despesa que pode ficar sem Categoria.
- As Transações "A classificar" aparecem à parte nos totais por Categoria.

## Edição

O valor, a data e a Conta de uma Transação trazida do banco não podem ser alterados.

## Exclusão

Uma Transação trazida do banco que você exclui fica ignorada: ela não entra no saldo nem nos relatórios, e não é trazida do banco de novo.

## Conciliação: quando o app une lançamentos

- Quando chega do banco uma Transação e já existe na mesma Conta uma Transação com o mesmo valor, o mesmo tipo e uma data com até 3 dias de diferença, o app une as duas em vez de criar outra.
- Se a Transação que já existia estava "Prevista", ela passa a "Efetivada", com a data que veio do banco.
- Depois de unida, a Transação segue as mesmas regras de edição e de exclusão de uma Transação trazida do banco.
- Um débito e um crédito trazidos do banco, de mesmo valor e mesma data, entre duas Contas suas conectadas, viram uma Transferência.
- Um débito trazido de uma Conta de grupo "Padrão" e um crédito de pagamento trazido de uma Conta de cartão de crédito, as duas conectadas, de mesmo valor e mesma data, viram o pagamento da Fatura.
- Um débito trazido do banco com valor igual ao saldo devedor de uma Fatura fechada e ainda não vencida (o valor que falta pagar nela) vira o pagamento dessa Fatura.
- Um crédito trazido de uma Conta de cartão de crédito, que não seja um pagamento, vira o estorno da despesa da mesma Conta com a mesma descrição e valor igual ou maior, quando ela existe.
- Você pode desfazer a conciliação. As Transações envolvidas voltam a ser como eram antes dela.
