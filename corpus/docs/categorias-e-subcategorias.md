---
id: categorias-e-subcategorias
title: Categorias, subcategorias e natureza (Receita, Despesa ou Ambas)
type: concept
surface: app
tags: [categoria, categorias, subcategoria, natureza, mudar natureza, receita, despesa, ambas, arquivar categoria, desarquivar categoria, excluir categoria, nome repetido]
entities: [Categoria, Subcategoria, Natureza, Arquivamento, Transação]
language: pt-BR
---

# Categorias, subcategorias e natureza (Receita, Despesa ou Ambas)

No EsliphFinance, a Categoria classifica as receitas e as despesas. Toda Transação de receita ou de despesa precisa de uma Categoria. A única exceção é a Transação trazida do banco pelo Open Finance que chegou sem Categoria: ela fica "A classificar" até a pessoa escolher a Categoria.

## O que o cadastro pede

| Campo | Regra |
| --- | --- |
| Nome | Obrigatório. Não pode repetir o nome de outra Categoria sua do mesmo nível: entre as subcategorias de uma mesma Categoria, ou entre as Categorias que não são subcategoria. Maiúsculas e minúsculas não diferenciam os nomes. |
| Natureza | "Receita", "Despesa" ou "Ambas". Obrigatória. |
| Ícone | Obrigatório. |
| Cor | Obrigatória. |

## Natureza

A natureza diz em que tipo de Transação a Categoria pode ser usada:

- "Receita": em Transações do tipo "Receita".
- "Despesa": em Transações do tipo "Despesa".
- "Ambas": nos dois tipos.

A natureza de uma Categoria não pode ser alterada quando ela tem Transações ou subcategorias incompatíveis com a nova natureza.

## Subcategorias

- Uma Categoria pode ser subcategoria de outra Categoria.
- Há um só nível: uma subcategoria não pode ter subcategorias, e uma Categoria não pode ser movida para ficar dentro de uma subcategoria.
- A natureza da subcategoria precisa ser igual à natureza da Categoria a que ela pertence. Quando a natureza da Categoria é "Ambas", a subcategoria pode ter qualquer natureza.

## Excluir, arquivar e desarquivar

- Uma Categoria que tem Transações, subcategorias ou Orçamentos não pode ser excluída. Ela pode ser arquivada.
- Uma Categoria arquivada não aparece para seleção em novos lançamentos, e as Transações que ela já tem continuam no histórico.
- Uma Categoria arquivada pode ser desarquivada e volta a aparecer para seleção em novos lançamentos.
- As subcategorias de uma Categoria arquivada também deixam de aparecer para seleção em novos lançamentos, mesmo que elas mesmas não estejam arquivadas.
