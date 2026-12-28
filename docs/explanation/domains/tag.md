# Tags

> **Cobre** `server/src/domain/tag` · **Requisitos** RF-0007 · RN-0010 · RN-0011 · RN-0036 · RN-0038 · RN-0115 · RN-0140

A _Tag_ é um rótulo livre que o _Usuário_ cria para marcar as suas _Transações_. Ela só tem nome e dono. Não tem vínculo com _Categoria_ (RN-0038): a entidade não guarda categoria nem natureza, e nenhuma regra de categoria passa por ela.

## Cadastro e edição

`POST /tags` cadastra e `PATCH /tags/:tagId` renomeia. O nome é obrigatório (RN-0036). O schema HTTP tira os espaços das pontas e recusa o nome vazio com `422 VALIDATION_FAILED`. A entidade `Tag` repete a checagem e lança `InvariantError` para o nome só com espaços, no cadastro e no `rename`.

O nome é único entre as _Tags_ do _Usuário_, sem distinção de maiúsculas (RN-0140). `Viagem` e `VIAGEM` são o mesmo nome. O nome repetido responde `409 TAG_NAME_ALREADY_IN_USE`. A comparação fica em `Tag.hasName` no repositório em memória e em `lower(name)` no Drizzle. O nome é guardado como o usuário escreveu: a caixa só é ignorada na comparação.

Duas situações não contam como repetição:

- o mesmo nome numa _Tag_ de outro _Usuário_;
- a troca só de caixa na própria _Tag_ (`viagem` para `Viagem`). O `EditTagUseCase` ignora a _Tag_ que está sendo editada ao procurar o nome.

A tabela `tags` tem o índice único `tags_owner_id_lower_name_unique` em `(owner_id, lower(name))`. Ele impede o duplicado quando dois cadastros com o mesmo nome chegam juntos, mas nesse caso o segundo responde 500, e não 409, como no e-mail do _Usuário_.

## Consulta e listagem

`GET /tags/:tagId` devolve uma _Tag_. `GET /tags` devolve todas as _Tags_ do _Usuário_ do token, sem paginação, da mais antiga para a mais nova (`created_at`, com o `id` como desempate). Nenhuma RN define a ordem; ela foi escolhida por ser estável e igual no PostgreSQL e no repositório em memória.

A resposta traz `id`, `name` e `createdAt`. O dono não sai: ele é sempre o _Usuário_ do token.

## Propriedade

O dono vem do token (RN-0010). _Tag_ de outro _Usuário_ responde `404`, igual à _Tag_ inexistente, na consulta, na edição e na exclusão (RN-0011, ADR-0007). A listagem filtra pelo dono no próprio repositório.

## Exclusão

`DELETE /tags/:tagId` apaga a linha da tabela, e o nome fica livre para uma _Tag_ nova. As RNs da seção "Tags" não dizem se a exclusão é lógica ou física. A física segue a RN-0115, que manda a exclusão remover a _Tag_ das _Transações_.

A exclusão tira a _Tag_ de todas as _Transações_ que a possuem, e as _Transações_ continuam gravadas com as demais _Tags_ (RN-0115). A série de _Repetição_ que a possui também a perde, porque a _Ocorrência_ não gravada é uma _Transação_ (RN-0204). O `DeleteTagUseCase` chama `removeTagFromAll` no `TransactionsRepository` e no `RecurrencesRepository` e depois apaga a _Tag_, tudo na mesma `UnitOfWork`. A remoção dos vínculos é do caso de uso, como a dos _Estornos_ na exclusão da _Transação_: a chave estrangeira de `transaction_tags` para `tags` não tem `ON DELETE CASCADE`, para que a regra fique no domínio e no unitário. O contexto de _Tags_ passa a depender do de _Transações_ só por essa porta, como o de contas já depende dela na exclusão do _Cartão de Débito_.

O uso da _Tag_ na _Transação_ está em [Transações](transaction.md#tags).
