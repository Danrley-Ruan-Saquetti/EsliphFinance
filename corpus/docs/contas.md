---
id: contas
title: Contas, saldo, saldo inicial e arquivamento
type: concept
surface: app
tags: [conta, contas, criar conta bancária, saldo, saldo inicial, saldo projetado, saldo negativo, saldo real, ajuste de saldo, arquivar conta, desarquivar conta, excluir conta, nome repetido, mudar conta de grupo, ícone, cor]
entities: [Conta, Grupo de Contas, Saldo, Saldo inicial, Saldo projetado, Ajuste de saldo, Arquivamento, Encerramento das repetições, Transação]
language: pt-BR
---

# Contas, saldo, saldo inicial e arquivamento

No EsliphFinance, uma Conta é onde o dinheiro está. Toda Conta pertence a um Grupo de Contas, e o tipo do grupo ("Padrão" ou "Cartão de Crédito") define como ela funciona.

## O que o cadastro pede

| Campo | Regra |
| --- | --- |
| Nome | Obrigatório. Não pode repetir o nome de outra Conta sua, mesmo com maiúsculas e minúsculas diferentes. |
| Grupo | O Grupo de Contas da Conta. Obrigatório. |
| Saldo inicial | Só na Conta de grupo "Padrão". Quando não é informado, é 0. Uma Conta de grupo "Cartão de Crédito" não aceita saldo inicial. |
| Ícone | Obrigatório. |
| Cor | Obrigatória. |

Uma Conta de grupo "Cartão de Crédito" pede também o limite, o dia de fechamento e o dia de vencimento da Fatura. Uma Conta de grupo "Padrão" não aceita esses três dados.

## Mudar o grupo de uma Conta

O grupo de uma Conta só pode ser trocado por outro do mesmo tipo. Uma Conta de grupo "Padrão" não pode passar para um grupo "Cartão de Crédito", nem o contrário.

## Como o saldo é calculado

O saldo de uma Conta de grupo "Padrão" é o saldo inicial somado às Transações efetivadas da Conta, aos estornos e aos ajustes de saldo, e subtraído dos pagamentos de Fatura debitados nela. Transações "Previstas" não entram no saldo: as que têm data até o fim do mês corrente entram no saldo projetado.

O saldo de uma Conta de grupo "Padrão" pode ficar negativo.

Quando o saldo calculado é diferente do saldo real da Conta, a pessoa pode informar o saldo real de uma Conta de grupo "Padrão". O app registra um ajuste de saldo com a diferença.

Contas de grupo "Cartão de Crédito" não têm saldo. Elas são controladas pelo limite e pelas Faturas.

## Excluir ou arquivar uma Conta

- Uma Conta que tem Transações, pagamentos de Fatura, ajustes de saldo, Cartões de Débito ou Metas vinculados não pode ser excluída. Ela pode ser arquivada.
- Uma Conta de grupo "Padrão" só pode ser arquivada com saldo igual a zero.
- Uma Conta de grupo "Cartão de Crédito" só pode ser arquivada quando o limite disponível for igual ao limite.
- Uma Conta não pode ser arquivada enquanto tiver Transações "Previstas" ou repetições do tipo "Padrão" sem data final ou com data final futura. É possível encerrar de uma vez todas as repetições de uma Conta.
- Uma Conta arquivada não aparece para seleção em novos lançamentos, e as Transações que ela já tem continuam no histórico.
- Uma Conta arquivada pode ser desarquivada e volta a aparecer para seleção em novos lançamentos.
