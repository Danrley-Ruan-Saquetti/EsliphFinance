---
id: cartao-de-debito
title: Cartão de Débito no EsliphFinance
type: concept
surface: app
tags: [cartão de débito, débito, cadastrar cartão de débito, meio de pagamento, conta vinculada]
entities: [Cartão de Débito, Conta, Grupo de Contas, Saldo, Transação]
language: pt-BR
---

# Cartão de Débito no EsliphFinance

No EsliphFinance, o Cartão de Débito é um meio de pagamento ligado a uma Conta de um Grupo de Contas do tipo "Padrão". Ele não é uma Conta.

## O que o cadastro pede

| Campo | Regra |
| --- | --- |
| Nome | Obrigatório. |
| Conta vinculada | A Conta de grupo "Padrão" à qual o cartão pertence. Obrigatória. |

## Como ele afeta o saldo

Uma Transação feita com o Cartão de Débito afeta diretamente o saldo da Conta vinculada a ele.
