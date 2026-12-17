---
id: transacoes
title: Transações - receita, despesa e transferência
type: concept
surface: app
tags: [transação, transações, lançamento, lançar, registrar gasto, receita, despesa, transferência, valor, descrição, data, editar transação, excluir transação, cartão de débito, origem, open finance, a classificar, ignorada, conta arquivada, categoria arquivada, mudar tipo]
entities: [Transação, Tipo da Transação, Categoria, Natureza, Tag, Conta, Cartão de Débito, Situação da Transação, Valor monetário, Data de calendário, Estorno, Origem da Transação, A classificar, Transação ignorada]
language: pt-BR
---

# Transações: receita, despesa e transferência

No EsliphFinance, uma Transação é um lançamento de dinheiro que entra, sai ou passa de uma Conta para outra.

## Os três tipos de Transação

| Tipo | O que é |
| --- | --- |
| Receita | Dinheiro que entra. |
| Despesa | Dinheiro que sai. |
| Transferência | Dinheiro que passa de uma Conta para outra Conta sua. |

## O que a Transação pede

| Campo | Regra |
| --- | --- |
| Data | Obrigatória. É um dia do calendário, sem horário. |
| Valor | Obrigatório e maior que zero. |
| Descrição | Opcional. |
| Conta | Obrigatória. |
| Tipo | "Receita", "Despesa" ou "Transferência". |
| Situação | "Prevista" ou "Efetivada". |
| Origem | O caminho por onde a Transação foi registrada: "Manual" (pela pessoa no app), "Assistente" (pelo assistente) ou "Open Finance" (trazida do banco). É definida quando a Transação é criada e não pode ser alterada. |
| Categoria | Obrigatória em Receita e em Despesa, exceto na Transação trazida do banco pelo Open Finance que chegou sem Categoria: ela fica "A classificar" até a pessoa escolher a Categoria. A Transferência não tem Categoria. |
| Cartão de Débito | Opcional, só numa Despesa lançada em Conta de grupo "Padrão": o Cartão de Débito vinculado a essa Conta. |

O valor é sempre informado como um número positivo: é o tipo que diz se ele entra ou sai. Os valores aparecem com duas casas decimais.

A Categoria de uma Receita ou de uma Despesa precisa ter uma natureza compatível com o tipo da Transação: "Receita", "Despesa" ou "Ambas".

Uma Transação também pode ter nenhuma, uma ou várias Tags, e pode ter comprovantes anexados.

## Mudar o tipo de uma Transação

Ao editar uma Transação, não é possível trocar o tipo de "Transferência" para outro tipo, nem de outro tipo para "Transferência". Nesse caso, exclua a Transação e crie um lançamento novo.

O tipo de uma Transação que tem estornos também não pode ser alterado.

## Conta, Categoria ou Cartão de Débito arquivado

- Não é possível criar uma Transação com uma Conta, uma Categoria ou um Cartão de Débito arquivado, nem alterar uma Transação para passar a usar um deles.
- A mesma restrição vale para as subcategorias de uma Categoria arquivada, mesmo que elas mesmas não estejam arquivadas.
- Uma Transação que já usa um item arquivado ainda pode ter os outros dados alterados.

## Excluir uma Transação

A exclusão de uma Transação é definitiva. Os estornos e os anexos dela também são excluídos.

A exceção é a Transação trazida do banco pelo Open Finance, e a Transação que o app uniu a uma trazida do banco: excluída, ela fica ignorada. Uma Transação ignorada não entra no saldo nem nos relatórios, e não é trazida do banco de novo.
