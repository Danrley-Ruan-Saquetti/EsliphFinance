# Grupos de Contas

> **Cobre** `server/src/domain/account` · **Requisitos** RF-0003 · RN-0010 · RN-0011 · RN-0015 · RN-0016 · RN-0138

O _Grupo de Contas_ define a natureza operacional das _Contas_ que ficam nele: com saldo, no tipo "Padrão", ou com limite e _Faturas_, no tipo "Cartão de Crédito" (RN-0015). Este contexto guarda, por enquanto, só o grupo: nome, tipo e dono. As _Contas_ ainda não existem.

## Tipo

O tipo é `AccountGroupType`, com dois valores. A API e o banco usam o valor em inglês:

| Tipo na regra | Valor na API e no banco |
| ------------- | ----------------------- |
| Padrão | `default` |
| Cartão de Crédito | `credit_card` |

Sem tipo no cadastro, o grupo nasce `default` (RN-0016). Um valor fora dos dois responde `422 VALIDATION_FAILED`, pelo `accountGroupTypeSchema`. No banco, a coluna `type` é o enum `account_group_type`, então nenhum outro valor é gravado.

## Cadastro e edição

`POST /account-groups` recebe o nome e, opcionalmente, o tipo. `PATCH /account-groups/:accountGroupId` altera um dos dois ou os dois, e campo ausente fica como está. O schema HTTP tira os espaços das pontas do nome e recusa o nome vazio com `422`. A entidade faz a mesma checagem e lança `InvariantError`.

O nome é único entre os grupos do mesmo usuário, sem distinguir maiúsculas (RN-0138). "bancos" é recusado quando o usuário já tem "Bancos", e responde `409 ACCOUNT_GROUP_NAME_ALREADY_IN_USE`. O mesmo nome em grupo de outro usuário é aceito. Na edição, o grupo pode trocar o próprio nome por outra combinação de maiúsculas ("Bancos" para "BANCOS"), porque o grupo achado com o mesmo nome é ele mesmo.

A porta `AccountGroupsRepository.findByOwnerIdAndName` compara os nomes em minúsculas: o Drizzle usa `lower()` do PostgreSQL nos dois lados, e o in-memory usa `toLowerCase()`. A tabela tem o índice único `account_groups_owner_id_lower_name_unique` em `(owner_id, lower(name))`. Ele impede o duplicado quando dois cadastros com o mesmo nome chegam juntos, mas nesse caso o segundo responde 500, e não 409, como no e-mail do _Usuário_.

A troca de tipo ainda não tem bloqueio. A RN-0085 proíbe trocar o tipo do grupo com _Contas_ vinculadas, e entra junto com as _Contas_.

## Consulta e listagem

`GET /account-groups` lista os grupos do usuário do token, por ordem de criação (`created_at`), com o id como desempate. A ordem é a mesma nas duas implementações da porta. `GET /account-groups/:accountGroupId` devolve um grupo. O `AccountGroupPresenter` não expõe o dono.

## Propriedade

O dono vem sempre do token (RN-0010). Grupo de outro usuário responde `404`, como o grupo inexistente, na consulta, na edição e na exclusão (RN-0011, ADR-0007). O id que não é UUID responde `422` antes de chegar ao caso de uso.

## Exclusão

`DELETE /account-groups/:accountGroupId` apaga a linha e responde `204`. A exclusão é física: nenhuma RN pede exclusão lógica do grupo, e a RN-0017, que bloqueia a exclusão do grupo com _Contas_ vinculadas, entra junto com as _Contas_.
