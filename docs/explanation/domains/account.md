# Grupos de Contas, Contas e Cartões de Débito

> **Cobre** `server/src/domain/account` · **Requisitos** RF-0003 · RF-0004 · RF-0005 · RNF-0004 · RN-0010 · RN-0011 · RN-0015 · RN-0016 · RN-0017 · RN-0018 · RN-0019 · RN-0020 · RN-0022 · RN-0024 · RN-0025 · RN-0026 · RN-0027 · RN-0085 · RN-0103 · RN-0104 · RN-0105 · RN-0106 · RN-0107 · RN-0108 · RN-0109 · RN-0137 · RN-0138 · RN-0139 · RN-0180 · RN-0182 · RN-0183 · RN-0185 · RN-0186 · RN-0188 · RN-0204 · RN-0212 · RN-0213

O _Grupo de Contas_ define a natureza operacional das _Contas_ que ficam nele: com saldo, no tipo "Padrão", ou com limite e _Faturas_, no tipo "Cartão de Crédito" (RN-0015). Este contexto guarda o grupo (nome, tipo e dono), as _Contas_ que ficam nele e os _Cartões de Débito_ vinculados a elas.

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

O grupo com _Contas_ não troca de tipo (RN-0085), e a tentativa responde `409 ACCOUNT_GROUP_HAS_ACCOUNTS`. Informar o tipo que o grupo já tem não é troca, então o `PATCH` com o tipo atual é aceito. A checagem vem antes de qualquer alteração: se o tipo é recusado, o nome enviado junto também não muda.

O vínculo é consultado pela porta `AccountsRepository.existsByGroupId`, que usa o índice `accounts_group_id_index`. A consulta e a gravação não estão na mesma transação. Uma _Conta_ cadastrada no grupo entre as duas não é vista, e fica com os dados do tipo antigo. Nenhuma restrição do banco impede esse caso.

## Consulta e listagem

`GET /account-groups` lista os grupos do usuário do token, por ordem de criação (`created_at`), com o id como desempate. A ordem é a mesma nas duas implementações da porta. `GET /account-groups/:accountGroupId` devolve um grupo. O `AccountGroupPresenter` não expõe o dono.

## Propriedade

O dono vem sempre do token (RN-0010). Grupo de outro usuário responde `404`, como o grupo inexistente, na consulta, na edição e na exclusão (RN-0011, ADR-0007). O id que não é UUID responde `422` antes de chegar ao caso de uso.

## Exclusão

`DELETE /account-groups/:accountGroupId` apaga a linha e responde `204`. A exclusão é física: nenhuma RN pede exclusão lógica do grupo. O grupo com _Contas_ não é excluído (RN-0017) e responde `409 ACCOUNT_GROUP_HAS_ACCOUNTS`, pela mesma consulta da troca de tipo. Se uma _Conta_ é cadastrada no grupo entre a consulta e a exclusão, a chave estrangeira `accounts.group_id` impede a exclusão, mas nesse caso a resposta é 500, e não 409.

## Contas

A _Conta_ é onde o dinheiro está. O tipo do seu grupo decide o que ela guarda além do nome, do ícone e da cor (RN-0018): a _Conta_ de grupo "Padrão" tem o **saldo inicial** (RN-0180), e a de grupo "Cartão de Crédito" tem o **limite**, o **dia de fechamento** e o **dia de vencimento** (RN-0019), sem **saldo** (RN-0022).

### Modelo

A entidade `Account` guarda `initialBalance` (`Money`) ou `creditCardTerms` (`CreditCardTerms`), nunca os dois e nunca nenhum: `Account.create` lança `InvariantError` nos dois casos. O tipo da _Conta_ (`account.groupType`) é derivado de qual dos dois ela tem, e não de uma consulta ao grupo. Isso vale porque o grupo com _Contas_ não troca de tipo (RN-0085).

O value object `CreditCardTerms` junta o limite e os dois dias e lança `InvariantError` quando o limite não é maior que zero (RN-0183) ou quando um dia não é inteiro de 1 a 31 (RN-0020). O ajuste ao último dia do mês, para os meses sem o dia informado, é da _Fatura_: ver [Faturas](invoice.md#período).

Na tabela `accounts`, as colunas do outro tipo ficam nulas: `initial_balance` na _Conta_ de cartão, e `credit_limit`, `closing_day` e `due_day` na _Conta_ "Padrão". Os valores em dinheiro são `moneyAmount`, inteiros em centavos (RNF-0004).

### Cadastro

`POST /accounts` recebe `groupId`, `name`, `icon` e `color`, obrigatórios, e os campos do tipo do grupo: `initialBalance` na _Conta_ "Padrão", e `limit`, `closingDay` e `dueDay` na _Conta_ de cartão. Valores em dinheiro chegam como inteiros em centavos.

| Situação | Resposta |
| -------- | -------- |
| Grupo inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| _Conta_ "Padrão" sem `initialBalance` | grava 0 (RN-0180) |
| _Conta_ de cartão sem `limit`, `closingDay` ou `dueDay` | `422 CREDIT_CARD_TERMS_REQUIRED` (RN-0019) |
| _Conta_ de cartão com `initialBalance` | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0180) |
| _Conta_ "Padrão" com `limit`, `closingDay` ou `dueDay` | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0185) |
| Dia fora de 1–31, ou `limit` menor ou igual a zero | `422 VALIDATION_FAILED`, pelos schemas `creditCardDaySchema` e `creditCardLimitSchema` (RN-0020, RN-0183) |

O nome é único entre as _Contas_ do usuário, sem distinguir maiúsculas (RN-0137), e o repetido responde `409 ACCOUNT_NAME_ALREADY_IN_USE`. A comparação segue a do grupo: `lower()` no Drizzle, `toLowerCase()` no in-memory, e o índice único `accounts_owner_id_lower_name_unique` em `(owner_id, lower(name))` para os cadastros simultâneos, que nesse caso respondem 500.

### Edição

`PATCH /accounts/:accountId` aceita os mesmos campos, todos opcionais, e o ausente fica como está. Na _Conta_ de cartão, mudar um só dos três dados mantém os outros dois. Os campos do outro tipo respondem `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE`, como no cadastro.

Mudar o **dia de fechamento** ou o **dia de vencimento** refaz as _Faturas_ posteriores à "Aberta", na mesma `UnitOfWork` (RN-0182, RN-0213). Ver [Faturas](invoice.md#depois-de-alterar-o-dia-de-fechamento-ou-de-vencimento).

O `groupId` move a _Conta_ para outro grupo do mesmo usuário. A troca para um grupo de outro tipo responde `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0186). A edição valida tudo antes de alterar a entidade, então um erro não deixa a _Conta_ alterada pela metade.

### Consulta e listagem

`GET /accounts` lista as _Contas_ do usuário do token por ordem de criação, com o id como desempate, e `GET /accounts/:accountId` devolve uma. A _Conta_ de outro usuário responde `404`, como a inexistente (RN-0011, ADR-0007).

O `AccountPresenter` não expõe o dono. `archivedAt` sai nulo na _Conta_ ativa. `initialBalance` sai no formato do `MoneyPresenter` na _Conta_ "Padrão" e `null` na de cartão; `creditCard` sai com `limit`, `closingDay` e `dueDay` na _Conta_ de cartão e `null` na "Padrão". A _Conta_ de cartão não expõe **saldo** (RN-0022). O **saldo** calculado da "Padrão" (RN-0021) não sai aqui: ele depende das _Transações_ e tem rota própria, `GET /accounts/:accountId/balance`, descrita em [Transações](transaction.md#saldo-da-conta). O **ajuste de saldo** da _Conta_ (RN-0132) também está [lá](transaction.md#ajuste-de-saldo). O **limite disponível** da _Conta_ de cartão (RN-0023) sai das _Faturas_ e também tem rota própria, `GET /accounts/:accountId/available-limit`, descrita em [Faturas](invoice.md#limite-disponível). O encerramento das repetições da _Conta_ (RN-0110) está em [Transações](transaction.md#encerramento-das-repetições-da-conta).

A listagem traz também as _Contas_ arquivadas, porque é por ela que o _Usuário_ as encontra para desarquivar. A tela que seleciona a _Conta_ de um novo lançamento pede `GET /accounts?selectable=true`, que omite as arquivadas (RN-0025); a desarquivada volta a aparecer nela (RN-0106).

### Arquivamento da Conta

`PATCH /accounts/:accountId/archive` grava em `archivedAt` o instante do `Clock` e responde a _Conta_. `PATCH /accounts/:accountId/unarchive` limpa o campo (RN-0106), também quando ela não estava arquivada. A _Conta_ de outro usuário responde `404` nas duas rotas. A coluna `archived_at` foi criada pela migration `0022_add_archived_at_to_accounts`.

Ao contrário da _Categoria_ e do _Cartão de Débito_, a _Conta_ só é arquivada quando não há nada pendente nela. O `ArchiveAccountUseCase` confere nesta ordem:

| Situação | Resposta |
| -------- | -------- |
| _Conta_ "Padrão" com **saldo** diferente de zero, positivo ou negativo | `409 ACCOUNT_BALANCE_NOT_ZERO` (RN-0107) |
| _Conta_ de cartão com **limite disponível** diferente do **limite**, menor ou maior | `409 AVAILABLE_LIMIT_DIFFERS_FROM_LIMIT` (RN-0108) |
| _Transação_ "Prevista" gravada, também a _Transferência_ que tem a _Conta_ como destino | `409 ACCOUNT_HAS_PLANNED_TRANSACTIONS` (RN-0109) |
| _Repetição_ "Padrão" sem **data final** ou com **data final** depois de hoje, no fuso do _Usuário_ | `409 ACCOUNT_HAS_ACTIVE_RECURRENCES` (RN-0109, RN-0129) |
| _Repetição_ encerrada que tem _Ocorrência_ não gravada | `409 ACCOUNT_HAS_PLANNED_TRANSACTIONS` (RN-0109, RN-0204) |

A _Conta_ já arquivada responde `200` com o instante original, sem passar pelas condições: o estado pedido já vale. A última linha da tabela vem da RN-0204, que considera a _Ocorrência_ não gravada uma _Transação_ "Prevista" em todas as regras. O [encerramento das repetições](transaction.md#encerramento-das-repetições-da-conta) não a remove. Para arquivar a _Conta_, o _Usuário_ [exclui](transaction.md#exclusão-com-escopo) cada uma delas, ou a grava com a edição ["Somente esta"](transaction.md#escopo-na-série) e depois a efetiva.

O **saldo** e o **limite disponível** saem de `calculateAccountBalance` e `calculateAvailableLimit`, os mesmos das consultas, com o que eles têm de provisório (DA-0023, DA-0024): a dívida da _Fatura_ vencida que não tem outra depois não reduz o **limite disponível**, e por isso não impede o arquivamento.

O arquivamento preserva os lançamentos, que continuam na listagem e na consulta (RN-0025). A _Transação_ não é criada na _Conta_ arquivada nem alterada para passar a usá-la (RN-0188), como descrito em [Transações](transaction.md#conta-arquivada). As demais operações que mexem numa _Conta_ arquivada, como o **pagamento** de _Fatura_ debitado nela, não têm regra e são aceitas de forma provisória (DA-0030).

O arquivamento lê a _Conta_ com `findByIdForUpdate` e grava na mesma `UnitOfWork`, para que um lançamento simultâneo não passe entre as condições e a gravação. Ver [Persistência](../persistence.md#transação-entre-repositórios).

### Exclusão da Conta

`DELETE /accounts/:accountId` apaga a linha e responde `204`. A exclusão é física: nenhuma RN pede exclusão lógica da _Conta_. A arquivada sem vínculos também é excluída. A _Conta_ de outro usuário responde `404`, como a inexistente.

A _Conta_ com vínculo não é excluída (RN-0024) e responde `409 ACCOUNT_HAS_LINKED_RECORDS`. O `code` é um só, porque a saída é a mesma para todos os vínculos, e a mensagem diz qual deles foi encontrado e que a _Conta_ pode ser arquivada. O `DeleteAccountUseCase` confere nesta ordem:

| Vínculo | O que conta |
| ------- | ----------- |
| _Transações_ | as gravadas em qualquer situação, com a _Conta_ como **conta**, origem ou destino |
| _Ocorrências_ não gravadas | a _Repetição_ "Padrão" que tenha alguma, também com a _Conta_ como destino: elas são _Transações_ em todas as regras (RN-0204) |
| **Pagamentos** de _Fatura_ | os debitados na _Conta_ "Padrão" e os das _Faturas_ da _Conta_ de cartão |
| **Ajustes de saldo** | todos, inclusive o de valor zero |
| _Cartões de Débito_ | os ativos e os arquivados |
| _Metas_ | a que tem a _Conta_ como **conta vinculada** |

Duas tabelas apontam para `accounts` sem ser vínculo da RN-0024, e as linhas delas saem junto com a _Conta_:

- as _Faturas_ sem lançamento nem **pagamento**, que ficam gravadas depois que a _Transação_ é excluída ou muda de data ou de _Conta_. Elas só guardam **período** e **data de vencimento**;
- a _Repetição_ "Padrão" sem nenhuma _Ocorrência_ além da _Transação_ marcada, quando essa _Transação_ já foi excluída. É o caso da **data final** anterior à segunda data da série, e o da série cujas _Ocorrências_ foram todas excluídas.

Se a _Transação_ marcada dessa _Repetição_ foi levada para outra _Conta_, ela ainda guarda o `recurrenceId`, e a exclusão é recusada com o mesmo `409`, de forma provisória (DA-0034).

A leitura com trava, as conferências e as exclusões ficam na mesma `UnitOfWork`, para que um registro simultâneo não passe entre elas. A ordem das travas está em [Persistência](../persistence.md#transação-entre-repositórios).

## Cartões de Débito

O _Cartão de Débito_ é um meio de pagamento vinculado a uma _Conta_ de grupo "Padrão", e não uma _Conta_ (RN-0026): não tem saldo, ícone nem cor, só o **nome** e a **conta vinculada** (RN-0027). O uso do cartão numa _Transação_ afeta o saldo da conta vinculada (RN-0028): a "Despesa" com cartão é lançada na própria conta vinculada, descrita em [Transações](transaction.md#cartão-de-débito).

### Modelo

A entidade `DebitCard` guarda o dono, o `accountId` da conta vinculada, o nome e o instante do arquivamento (`archivedAt`, ausente no cartão ativo), e lança `InvariantError` para o nome vazio. Ela fica no contexto de contas porque só existe pendurada numa _Conta_. A tabela `debit_cards` tem a chave estrangeira `account_id` para `accounts` e o índice `debit_cards_account_id_index`, que serve à checagem de vínculo na exclusão da _Conta_ (RN-0024).

### Cadastro e edição

`POST /debit-cards` recebe `accountId` e `name`, obrigatórios. `PATCH /debit-cards/:debitCardId` aceita os dois, opcionais, e o ausente fica como está: a edição troca o nome, a conta vinculada ou os dois.

A conta vinculada passa pela função `findLinkableAccount`, a mesma no cadastro e na edição:

| Situação | Resposta |
| -------- | -------- |
| Conta inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Conta de grupo "Cartão de Crédito" | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0026) |
| `accountId` que não é UUID, ou nome vazio | `422 VALIDATION_FAILED` |

O tipo da conta vem de `account.groupType`, derivado dos dados que ela guarda. Ele não muda depois do cadastro, porque a _Conta_ não troca de grupo para outro tipo (RN-0186) e o grupo com _Contas_ não troca de tipo (RN-0085); por isso a conta vinculada continua de grupo "Padrão" enquanto o cartão existir.

O nome é único entre os _Cartões de Débito_ do usuário, sem distinguir maiúsculas (RN-0139), e o repetido responde `409 DEBIT_CARD_NAME_ALREADY_IN_USE`. A unicidade não se cruza com as _Contas_: um cartão pode ter o nome de uma _Conta_. A comparação segue a das _Contas_: `lower()` no Drizzle, `toLowerCase()` no in-memory, e o índice único `debit_cards_owner_id_lower_name_unique` em `(owner_id, lower(name))` para os cadastros simultâneos, que nesse caso respondem 500.

A edição valida tudo antes de alterar a entidade, então um erro não deixa o cartão alterado pela metade.

O cartão com _Transações_ não troca de conta vinculada (RN-0212), e a tentativa responde `409 DEBIT_CARD_HAS_TRANSACTIONS`. Para usar outra _Conta_, o _Usuário_ arquiva o cartão e cadastra outro. Informar a conta vinculada que o cartão já tem não é troca, então o `PATCH` com ela é aceito, e a troca do nome segue livre. A conta nova passa por `findLinkableAccount` antes da consulta de vínculo, então uma conta inexistente ou de grupo "Cartão de Crédito" responde `404` ou `422`, mesmo num cartão com _Transações_.

### Consulta e listagem

`GET /debit-cards` lista os cartões do usuário do token por ordem de criação, com o id como desempate, e `GET /debit-cards/:debitCardId` devolve um. O cartão de outro usuário responde `404`, como o inexistente (RN-0011, ADR-0007). O `DebitCardPresenter` expõe `id`, `accountId`, `name`, `archivedAt` (nulo no cartão ativo) e `createdAt`, sem o dono.

A listagem traz também os cartões arquivados. Como nas _Contas_, `GET /debit-cards?selectable=true` serve à seleção de um novo lançamento e os omite (RN-0104), e o desarquivado volta a aparecer nela (RN-0105). O cartão ativo de uma _Conta_ arquivada continua nessa lista, de forma provisória (DA-0031), embora a _Transação_ com ele seja recusada por causa da _Conta_. A _Transação_ também não é criada nem alterada para usar um cartão arquivado (RN-0188), como descrito em [Transações](transaction.md#cartão-de-débito).

### Arquivamento

`PATCH /debit-cards/:debitCardId/archive` grava em `archivedAt` o instante do `Clock` e responde o cartão. Arquivar de novo mantém o instante original. `PATCH /debit-cards/:debitCardId/unarchive` limpa `archivedAt` (RN-0105), também quando o cartão não estava arquivado. O arquivamento preserva o cartão e as _Transações_ que o usam (RN-0104): elas continuam com o cartão, e as que já o usam continuam editáveis nos demais campos (RN-0188). Nenhuma condição impede arquivar o cartão, e o cartão arquivado continua editável. O cartão de outro usuário responde `404` nas duas rotas.

Na tabela, a coluna é `archived_at`, `timestamp with time zone` nula, criada pela migration `0013_add_archived_at_to_debit_cards`.

### Exclusão

`DELETE /debit-cards/:debitCardId` apaga a linha e responde `204`. O cartão com _Transações_ não é excluído (RN-0103) e responde `409 DEBIT_CARD_HAS_TRANSACTIONS`, com a mensagem indicando o arquivamento. O cartão arquivado sem _Transações_ é excluído normalmente.

O vínculo é consultado pela porta `TransactionsRepository.existsByDebitCardId`, que usa o índice `transactions_debit_card_id_index`, e por `RecurrencesRepository.existsByDebitCardId`, porque a _Ocorrência_ não gravada de uma _Repetição_ também é uma _Transação_ que usa o cartão (RN-0204). As mesmas consultas decidem a troca da conta vinculada. O caso de uso do contexto de contas depende aqui de uma porta do contexto de transações, que já depende do de contas: a dependência entre os dois passa a ser nos dois sentidos, só por portas. Como na exclusão do grupo, a consulta e a exclusão não estão na mesma transação: uma _Transação_ lançada com o cartão entre as duas faz a chave estrangeira `transactions.debit_card_id` impedir a exclusão, e a resposta é 500, e não 409.
