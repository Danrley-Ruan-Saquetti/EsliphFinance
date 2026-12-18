# Transações

> **Cobre** `server/src/domain/transaction` · **Requisitos** RF-0008 · RNF-0004 · RN-0010 · RN-0011 · RN-0039 · RN-0040 · RN-0041 · RN-0042 · RN-0043 · RN-0048 · RN-0049 · RN-0128 · RN-0129 · RN-0130 · RN-0131 · RN-0155 · RN-0156

A _Transação_ é o lançamento que move o dinheiro de uma _Conta_. Este contexto cobre, por enquanto, a criação, a consulta e a listagem de _Transações_ de "Receita" e "Despesa". A edição, a exclusão, a efetivação, a reversão e a _Transferência_ entram nas tasks seguintes do épico.

## Modelo

A entidade `Transaction` guarda o dono, a **conta**, a **categoria**, o **tipo**, o **valor**, a **descrição** opcional, a **data**, a **situação** e a **origem** (RN-0040). Os três enums usam o valor em inglês na API e no banco:

| Na regra | Enum | Valores na API e no banco |
| -------- | ---- | ------------------------- |
| Tipo (RN-0039) | `TransactionType` | `income`, `expense`, `transfer` |
| Situação (RN-0048) | `TransactionStatus` | `planned` ("Prevista"), `settled` ("Efetivada") |
| Origem (RN-0155) | `TransactionOrigin` | `manual`, `assistant`, `open_finance` |

`Transaction.create` lança `InvariantError` quando:

- o valor não é maior que zero (RN-0041);
- a descrição informada é vazia ou só tem espaços;
- a "Receita" ou a "Despesa" não tem categoria (RN-0042), ou a _Transferência_ tem (RN-0043).

O valor é sempre positivo, em centavos (`Money`, RNF-0004), e o sinal vem do tipo (RN-0041). Nada no modelo guarda valor negativo.

A entidade não tem método que altere a origem: ela é fixada na criação (RN-0156).

## Criação

`POST /transactions` recebe `accountId`, `categoryId`, `type`, `amount`, `date` e, opcionalmente, `description`. A situação e a origem não vêm do cliente: o schema descarta os campos que não declara, então um `origin` enviado é ignorado.

| Situação | Resposta |
| -------- | -------- |
| `type` fora de `income` e `expense` | `422 VALIDATION_FAILED` |
| `amount` não inteiro | `422 VALIDATION_FAILED` |
| `amount` zero ou negativo | `422 INVARIANT_VIOLATION` (RN-0041) |
| `date` fora de `AAAA-MM-DD` ou inexistente | `422 VALIDATION_FAILED` (RN-0128) |
| Conta ou categoria inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Natureza da categoria incompatível com o tipo | `422 INCOMPATIBLE_CATEGORY_NATURE` (RN-0042) |

O tipo `transfer` existe no enum, mas a rota ainda o recusa: a _Transferência_ precisa da conta de destino (RN-0044) e entra na T23.

### Natureza compatível

`Transaction.isCategoryNatureCompatible` decide a RN-0042: a "Receita" aceita a categoria de natureza "Receita" ou "Ambas", e a "Despesa" aceita "Despesa" ou "Ambas". A subcategoria é uma _Categoria_ como outra, e a regra olha a natureza dela, não a da pai.

A exceção da RN-0042 para a _Transação_ importada "A classificar" não existe ainda: a importação é de outro épico.

### Situação inicial

`Transaction.statusOnCreation` decide a situação com a data da _Transação_ e a data atual no fuso do _Usuário_ (RN-0129), obtida por `clock.today(user.timeZone)`:

| Data | Preferência `createPastTransactionsAsPlanned` | Situação |
| ---- | --------------------------------------------- | -------- |
| Futura | qualquer | `planned` (RN-0049, RN-0131) |
| Hoje ou passada | desligada | `settled` (RN-0049) |
| Hoje ou passada | ligada | `planned` (RN-0130) |

A data futura nunca nasce `settled`, com ou sem a preferência (RN-0131). Por isso o caso de uso lê o _Usuário_: ele dá o fuso e a preferência.

## Consulta

`GET /transactions/:transactionId` devolve uma _Transação_. A de outro usuário responde `404`, como a inexistente (RN-0011, ADR-0007). O id que não é UUID responde `422` antes de chegar ao caso de uso. O `TransactionPresenter` não expõe o dono, devolve o valor como `{ amountInCents, formatted }` e a data como `AAAA-MM-DD`.

## Listagem

`GET /transactions?from=AAAA-MM-DD&to=AAAA-MM-DD` devolve as _Transações_ do _Usuário_ com **data** no intervalo, incluindo os dois extremos. O intervalo é obrigatório e a data final não pode ser anterior à inicial. O filtro opcional `accountId` restringe a uma _Conta_.

| Situação | Resposta |
| -------- | -------- |
| `from` ou `to` ausente ou fora de `AAAA-MM-DD` | `422 VALIDATION_FAILED` (RN-0128) |
| `to` anterior a `from` | `422 VALIDATION_FAILED`, no campo `to` |
| `accountId` que não é UUID | `422 VALIDATION_FAILED` |
| `accountId` inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |

O dono vem do token, e o repositório filtra por ele: nenhuma _Transação_ de outro _Usuário_ entra na lista (RN-0010, RN-0011). A _Conta_ do filtro é conferida antes, para que a _Conta_ alheia responda `404` como na criação, em vez de uma lista vazia que não diferencia "sem lançamentos" de "conta errada".

A ordem é a do extrato: **data** crescente, depois o instante de criação e, no empate, o id, para que a ordem seja estável entre chamadas. Não há paginação: o intervalo é o que limita o tamanho da resposta.

## Persistência

A tabela `transactions` tem `amount` em `moneyAmount` (centavos), `date` do tipo `date`, sem horário (ADR-0012), e os enums `transaction_type`, `transaction_status` e `transaction_origin`. `category_id` aceita nulo por causa da _Transferência_. As chaves estrangeiras apontam para `users`, `accounts` e `categories`.

## O que ainda não existe

- A recusa de _Conta_ ou _Categoria_ arquivada (RN-0188, RN-0189): o arquivamento ainda não existe.
- O **cartão de débito** da "Despesa" (RN-0102), as _Tags_ (RN-0037) e os **anexos** (RN-0051).
- A atribuição do lançamento em _Conta_ de cartão à _Fatura_, que entra na T28.
- A efetivação automática da "Prevista" do cartão (RN-0187).
