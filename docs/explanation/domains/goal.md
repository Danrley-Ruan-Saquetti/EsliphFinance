# Metas

> **Cobre** `server/src/domain/goal` · **Requisitos** RF-0011 · RNF-0004 · RN-0010 · RN-0011 · RN-0021 · RN-0073 · RN-0074 · RN-0116 · RN-0125 · RN-0126 · **Em aberto** DA-0025 · DA-0026 · DA-0027 · DA-0028 · DA-0029

A _Meta_ é um valor que o _Usuário_ quer acumular numa _Conta_. Ela não guarda dinheiro nem lançamentos: o que já foi juntado é o **saldo** da **conta vinculada**, lido a cada consulta.

## Modelo

A entidade `Goal` guarda o dono, o `accountId` da **conta vinculada**, o nome, o `targetAmount` e o `targetDate`, nulo quando a **data alvo** não foi informada (RN-0073). Ela lança `InvariantError` para o nome vazio e para o **valor alvo** que não é maior que zero. A recusa do zero e do negativo é provisória (DA-0025): sem ela, o progresso dividiria por zero.

O progresso não é um campo da entidade. `Goal.progressFor(balance)` devolve o Value Object `GoalProgress`, calculado na hora e nunca gravado.

## Cadastro e edição

`POST /goals` recebe `accountId`, `name`, `targetAmount` em centavos e, se houver, `targetDate`. `PATCH /goals/:goalId` altera qualquer um deles, e o campo ausente fica como está. `targetDate: null` remove a **data alvo**.

| Situação | Resposta |
| -------- | -------- |
| _Meta_ ou _Conta_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| **Conta vinculada** de grupo "Cartão de Crédito" | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0125) |
| _Conta_ que já tem outra _Meta_ | `409 ACCOUNT_ALREADY_HAS_GOAL` (RN-0126) |
| **Valor alvo** zero ou negativo | `422 INVARIANT_VIOLATION` (DA-0025) |
| Corpo inválido ou id que não é UUID | `422 VALIDATION_FAILED` |

A função `findAccountAvailableForGoal` faz as três checagens da _Conta_, nesta ordem: dono, tipo do grupo e _Meta_ existente. A _Conta_ alheia responde `404` mesmo quando já tem _Meta_, para que a resposta não revele nada sobre ela (ADR-0007). A edição só chama a função quando a _Conta_ muda: informar a **conta vinculada** atual não é uma segunda _Meta_.

A **conta vinculada** continua "Padrão" depois do cadastro, porque a _Conta_ não muda de tipo de grupo (RN-0186).

O nome pode se repetir (DA-0029), a **data alvo** pode estar no passado (DA-0026) e o arquivamento da _Conta_ não é consultado (DA-0028). As três são respostas provisórias a perguntas em aberto.

## Progresso

Toda resposta com uma _Meta_ traz `progress` (RN-0074):

| Campo | Conteúdo |
| ----- | -------- |
| `progress.balance` | **Saldo** atual da **conta vinculada**, no formato do `MoneyPresenter` |
| `progress.percentage` | `balance ÷ targetAmount`, em porcentagem, com até duas casas |

O percentual é arredondado para baixo. Com o arredondamento comum, faltar um centavo para um **valor alvo** alto apareceria como 100%. Ele não tem piso nem teto: o **saldo** negativo dá um percentual negativo, e o que passa do **valor alvo** dá mais de 100 (DA-0027).

O `GoalProgressCalculator` busca a _Conta_ e chama `calculateSettledBalance`, do contexto de transações. Ela soma as mesmas parcelas que o `balance` de `GET /accounts/:accountId/balance`, então os dois números são iguais. O **saldo projetado** e as "Previstas" não contam (RN-0050). Ver [Saldo da Conta](transaction.md#saldo-da-conta).

Cada _Meta_ custa cinco consultas: a _Conta_ e as quatro parcelas do **saldo**. A listagem as repete por _Meta_. O número de _Metas_ não passa do número de _Contas_ "Padrão" do _Usuário_ (RN-0126), e por isso a soma agrupada por _Conta_ não foi feita. Nenhuma medição foi feita.

## Consulta e listagem

`GET /goals` lista as _Metas_ do usuário do token por ordem de criação, com o id como desempate, e `GET /goals/:goalId` devolve uma. A _Meta_ de outro usuário responde `404`, como a inexistente. O `GoalPresenter` não expõe o dono.

## Exclusão

`DELETE /goals/:goalId` apaga a linha e responde `204`. A _Conta_ e o **saldo** não são tocados (RN-0116), e a _Conta_ fica livre para outra _Meta_.

## Persistência

A tabela `goals` tem `account_id`, `name`, `target_amount` em `moneyAmount` e `target_date`, do tipo `date` e nulo quando ausente. As chaves estrangeiras apontam para `users` e `accounts`, sem `ON DELETE CASCADE`: o banco recusa a exclusão de uma _Conta_ com _Meta_, e o `DeleteAccountUseCase` a recusa antes, com a mensagem (RN-0024). Ver [Exclusão da Conta](account.md#exclusão-da-conta).

O índice único `goals_account_id_unique`, em `account_id`, garante a RN-0126 quando dois cadastros para a mesma _Conta_ chegam juntos. Nesse caso o segundo responde 500, e não 409, como nos nomes únicos dos outros contextos. O índice `goals_owner_id_index` atende à listagem.

## O que ainda não existe

- A notificação de _Meta_ atingida (LIPH-117).
