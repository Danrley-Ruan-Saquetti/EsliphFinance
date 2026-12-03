---
id: cartao-de-debito
title: Cartão de Débito no EsliphFinance
type: concept
surface: app
tags: [cartão de débito, débito, cadastrar cartão de débito, meio de pagamento, conta vinculada, despesa no débito, arquivar cartão, desarquivar cartão, excluir cartão, nome repetido]
entities: [Cartão de Débito, Conta, Grupo de Contas, Saldo, Transação, Arquivamento]
language: pt-BR
---

# Cartão de Débito no EsliphFinance

No EsliphFinance, o Cartão de Débito é um meio de pagamento ligado a uma Conta de um Grupo de Contas do tipo "Padrão". Ele não é uma Conta.

## O que o cadastro pede

| Campo | Regra |
| --- | --- |
| Nome | Obrigatório. Não pode repetir o nome de outro Cartão de Débito seu, mesmo com maiúsculas e minúsculas diferentes. |
| Conta vinculada | A Conta de grupo "Padrão" à qual o cartão pertence. Obrigatória. |

## Como ele afeta o saldo

Uma Transação feita com o Cartão de Débito afeta diretamente o saldo da Conta vinculada a ele.

## Usar o Cartão de Débito numa despesa

Uma Transação do tipo "Despesa" lançada numa Conta de grupo "Padrão" pode indicar o Cartão de Débito vinculado a essa Conta.

## Excluir, arquivar e desarquivar

- Um Cartão de Débito que tem Transações não pode ser excluído. Ele pode ser arquivado.
- Um Cartão de Débito arquivado não aparece para seleção em novos lançamentos, e as Transações que ele já tem continuam no histórico.
- Um Cartão de Débito arquivado pode ser desarquivado e volta a aparecer para seleção em novos lançamentos.
