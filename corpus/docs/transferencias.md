---
id: transferencias
title: Transferência entre Contas
type: concept
surface: app
tags: [transferência, transferir, mover dinheiro, conta de origem, conta de destino, entre contas]
entities: [Transferência, Transação, Conta, Grupo de Contas, Orçamento, Pagamento de Fatura]
language: pt-BR
---

# Transferência entre Contas

No EsliphFinance, a Transferência é uma Transação que move dinheiro de uma Conta para outra Conta sua.

## O que a Transferência pede

| Campo | Regra |
| --- | --- |
| Conta de origem | Obrigatória. Precisa ser uma Conta de grupo "Padrão". |
| Conta de destino | Obrigatória. Precisa ser uma Conta de grupo "Padrão", diferente da Conta de origem. |

A Transferência não tem Categoria.

## Como a Transferência se comporta

- A Transferência acontece por inteiro ou não acontece: se algo falhar, nenhuma das duas Contas fica com o saldo alterado sem a outra.
- A Transferência não entra nos totais de receita e de despesa dos relatórios.
- A Transferência não consome Orçamento.
- Uma Transação não pode virar Transferência na edição, e uma Transferência não pode virar Receita ou Despesa. Para isso, exclua o lançamento e crie um novo.

## Transferência não paga Fatura

As duas Contas da Transferência precisam ser de grupo "Padrão", então não se transfere dinheiro para uma Conta de cartão de crédito. Pagar a Fatura do cartão de crédito é uma operação própria, o pagamento de Fatura, que não é uma Transferência.
