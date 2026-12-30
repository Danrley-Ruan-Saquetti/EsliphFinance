# Categorias

> **Cobre** `server/src/domain/category` · **Requisitos** RF-0006 · RN-0010 · RN-0011 · RN-0029–RN-0035 · RN-0083 · RN-0141 · RN-0184 · **Em aberto** DA-0035 · DA-0043

A _Categoria_ classifica os lançamentos de Receita e Despesa e é a espinha dos relatórios. Ela tem nome, natureza, ícone e cor (RN-0029), e pode estar vinculada a outra _Categoria_, como subcategoria (RN-0031). Toda _Categoria_ pertence a um _Usuário_ (RN-0010).

Este contexto cobre o cadastro, a consulta, a listagem, a edição, o arquivamento e a exclusão.

## Natureza

A natureza é `income` ("Receita"), `expense` ("Despesa") ou `both` ("Ambas") (RN-0030). Na API ela trafega com esses valores em inglês, e o enum do domínio é `CategoryNature`. No banco, a coluna `nature` é o enum `category_nature`. Uma natureza fora das três responde `422 VALIDATION_FAILED`.

## Hierarquia

A hierarquia tem um único nível (RN-0032). Uma _Categoria_ sem pai é raiz, e uma com pai é subcategoria. O `CreateCategoryUseCase` e o `UpdateCategoryUseCase` recusam com `422 CATEGORY_DEPTH_EXCEEDED`:

- cadastrar ou mover uma _Categoria_ para baixo de uma subcategoria;
- mover para baixo de outra uma _Categoria_ que já tem subcategorias, porque as filhas virariam subcategorias de subcategoria;
- tornar uma _Categoria_ subcategoria de si mesma.

No `PATCH /categories/:categoryId`, `parentId` ausente mantém a posição, `parentId: null` torna a subcategoria raiz e um identificador move a _Categoria_ para baixo dele.

A categoria pai inexistente ou de outro _Usuário_ responde `404 RESOURCE_NOT_FOUND`, como a própria _Categoria_ de outro _Usuário_ (RN-0011, ADR-0007).

## Compatibilidade de natureza

A natureza da subcategoria é igual à da categoria pai. Se a pai é "Ambas", a subcategoria aceita qualquer natureza (RN-0033). Por isso uma subcategoria "Ambas" sob uma pai "Despesa" é recusada. `Category.isSubcategoryNatureCompatible` decide a regra, e a violação responde `422 INCOMPATIBLE_CATEGORY_NATURE`.

A regra é checada nos três momentos em que a combinação pode mudar:

| Momento | Regra |
| ------- | ----- |
| Cadastrar subcategoria | A natureza dela é compatível com a da pai (RN-0033) |
| Trocar a natureza ou a pai de uma subcategoria | A natureza final é compatível com a da pai final (RN-0033) |
| Trocar a natureza de uma _Categoria_ com subcategorias | Toda subcategoria é compatível com a nova natureza (RN-0184) |

A RN-0184 também bloqueia a troca quando há _Transações_ incompatíveis (RN-0042). A conferência das _Transações_ ainda não existe, então hoje só as subcategorias são conferidas.

A _Categoria_ que possui _Orçamento_ pode mudar para "Receita", embora o _Orçamento_ não possa ser criado nela (RN-0217). É uma resposta provisória (DA-0035). Ver [Orçamentos](budget.md).

## Nome

O nome é único entre as irmãs: entre as subcategorias da mesma pai, ou entre as raízes do _Usuário_, sem distinguir maiúsculas e minúsculas (RN-0141). O mesmo nome sob pais diferentes, ou como raiz e como subcategoria, é aceito. O repetido responde `409 CATEGORY_NAME_ALREADY_IN_USE`.

No banco, dois índices únicos parciais sobre `lower(name)` guardam a regra: um por (`owner_id`) entre as raízes e um por (`parent_id`) entre as subcategorias. Eles impedem o duplicado quando dois cadastros chegam juntos, mas nesse caso o segundo responde 500, e não 409.

## Consulta e listagem

`GET /categories/:categoryId` devolve uma _Categoria_. `GET /categories` devolve todas as do _Usuário_ numa lista plana, raízes e subcategorias juntas, em ordem de criação, com o identificador como desempate. Cada item traz `parentId`, nulo na raiz, e o cliente monta a árvore a partir dele.

Cada item traz também `archivedAt`, nulo na _Categoria_ que não está arquivada.

A tela que seleciona a _Categoria_ de um novo lançamento pede `GET /categories?selectable=true`, que omite as arquivadas (RN-0035) e as subcategorias delas, ainda que não estejam arquivadas (RN-0084). A subcategoria omitida por causa da categoria pai sai com `archivedAt` nulo na listagem completa, então o cliente não deve decidir a seleção só por esse campo. Sem o parâmetro, a listagem traz tudo, e é por ela que o _Usuário_ encontra a arquivada para desarquivar.

## Arquivamento

A _Categoria_ arquivada sai da seleção em novos lançamentos, mas o histórico dela é preservado (RN-0035), e ela pode ser desarquivada (RN-0083). `PATCH /categories/:categoryId/archive` arquiva e `PATCH /categories/:categoryId/unarchive` desarquiva; as duas respondem a _Categoria_ inteira.

O estado é o instante `archivedAt`, como no glossário: nulo quando a _Categoria_ está ativa. O instante vem do `Clock`. Arquivar de novo uma _Categoria_ já arquivada mantém o instante original, e desarquivar uma que não está arquivada não muda nada; nos dois casos a resposta é `200`, porque o estado pedido já vale.

Arquivar não apaga nem altera mais nada: a consulta e a listagem completa continuam devolvendo a _Categoria_ arquivada, marcada pelo `archivedAt`, com a mesma posição na hierarquia. As subcategorias não são arquivadas junto com a categoria pai, porque a RN-0084 trata a subcategoria de uma arquivada como uma que não está arquivada.

A _Transação_ não pode ser criada com a _Categoria_ arquivada, nem com a subcategoria de uma arquivada, nem passar a usá-las na edição (RN-0188, RN-0189): quem decide é `isCategorySelectable`, e a recusa responde `422 ARCHIVED_CATEGORY`. A listagem de seleção e a recusa usam o mesmo critério, `Category.isSelectable`, que recebe a categoria pai: `isCategorySelectable` a busca no repositório, e a listagem a encontra entre as _Categorias_ que já carregou, sem uma consulta por subcategoria.

## Exclusão

`DELETE /categories/:categoryId` apaga a linha e responde `204`. A exclusão é física: nenhuma RN pede exclusão lógica da _Categoria_. A arquivada sem vínculos também é excluída, e a exclusão da subcategoria não toca a categoria pai. A _Categoria_ de outro _Usuário_ responde `404`, como a inexistente, mesmo quando tem vínculos.

A _Categoria_ com vínculo não é excluída (RN-0034) e responde `409 CATEGORY_HAS_LINKED_RECORDS`. O `code` é um só, porque a saída é a mesma para todos os vínculos, e a mensagem diz qual deles foi encontrado e que a _Categoria_ pode ser arquivada. O `DeleteCategoryUseCase` confere nesta ordem:

| Vínculo | O que conta |
| ------- | ----------- |
| _Transações_ | as gravadas, em qualquer situação |
| _Ocorrências_ não gravadas | a _Repetição_ "Padrão" que tenha alguma: elas são _Transações_ em todas as regras (RN-0204) |
| Subcategorias | as ativas e as arquivadas |
| _Orçamento_ | o da própria _Categoria_ |

A _Repetição_ "Padrão" sem nenhuma _Ocorrência_ não gravada também aponta para `categories`, e não é vínculo da RN-0034:

- se nenhuma _Transação_ pertence mais a ela, ela é apagada junto com a _Categoria_;
- se a _Transação_ que pertence a ela mudou para outra _Categoria_, a exclusão é recusada com o mesmo `409`, de forma provisória (DA-0043).

A leitura com trava, as conferências e as exclusões ficam na mesma `UnitOfWork`, para que um lançamento simultâneo não passe entre elas. Ver [Persistência](../persistence.md#transação-entre-repositórios).
