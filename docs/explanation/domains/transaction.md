# Transações

> **Cobre** `server/src/domain/transaction` · **Requisitos** RF-0004 · RF-0008 · RNF-0004 · RN-0010 · RN-0011 · RN-0021 · RN-0022 · RN-0039 · RN-0040 · RN-0041 · RN-0042 · RN-0043 · RN-0048 · RN-0049 · RN-0050 · RN-0128 · RN-0129 · RN-0130 · RN-0131 · RN-0136 · RN-0155 · RN-0156 · RN-0205

A _Transação_ é o lançamento que move o dinheiro de uma _Conta_. Este contexto cobre, por enquanto, a criação e a consulta de _Transações_ de "Receita" e "Despesa", e o **saldo** e o **saldo projetado** da _Conta_ que saem delas. A listagem, a edição, a exclusão, a efetivação, a reversão e a _Transferência_ entram nas tasks seguintes do épico.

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

## Saldo da Conta

`GET /accounts/:accountId/balance` devolve `{ balance, projectedBalance }`, os dois no formato do `MoneyPresenter`. A rota fica no `AccountController`, porque o recurso é a _Conta_, mas o `GetAccountBalanceUseCase` mora neste contexto: o saldo sai das _Transações_, e o contexto de transações já depende do de contas, nunca o contrário.

| Valor | Cálculo |
| ----- | ------- |
| `balance` | **saldo inicial** + "Receitas" "Efetivadas" − "Despesas" "Efetivadas" (RN-0021, RN-0050) |
| `projectedBalance` | `balance` + "Receitas" "Previstas" − "Despesas" "Previstas" com **data** até o fim do mês corrente (RN-0050, RN-0205) |

O fim do mês corrente é o de `clock.today(user.timeZone).endOfMonth()`, então o mês vira na meia-noite do fuso do _Usuário_, e não na de UTC (RN-0129). A "Prevista" com data passada, que a preferência `createPastTransactionsAsPlanned` cria, entra no projetado, porque a data dela também é anterior ao fim do mês. O saldo pode ser negativo (RN-0136): `Money` aceita centavos negativos, e nada no cálculo os recusa.

| Situação | Resposta |
| -------- | -------- |
| _Conta_ de grupo "Cartão de Crédito" | `422 ACCOUNT_WITHOUT_BALANCE` (RN-0022) |
| _Conta_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| `accountId` que não é UUID | `422 VALIDATION_FAILED` |

A _Conta_ de cartão responde erro, e não `balance: null`, porque a rota existe só para o saldo: pedir o saldo do cartão é pedir algo que a regra diz não existir, e o `422` deixa isso explícito para o cliente. O `AccountPresenter`, que mostra a _Conta_ inteira, segue com `initialBalance: null` no cartão.

A soma é feita no banco, numa consulta só: a porta `TransactionsRepository.sumSignedAmountsByAccountId(accountId, plannedUntil)` devolve `{ settled, plannedUntil }`, as somas assinadas ("Receita" positiva, "Despesa" negativa) das "Efetivadas" e das "Previstas" até a data. O Drizzle usa `sum(...) filter (where ...)` sobre a expressão `case` do sinal, e o in-memory percorre a lista. Carregar as _Transações_ para somar na aplicação custaria uma linha transferida por lançamento, a cada consulta de saldo. A _Transferência_ fica fora das duas somas: o sinal dela depende de qual ponta é a _Conta_, e ela entra na T23.

## Persistência

A tabela `transactions` tem `amount` em `moneyAmount` (centavos), `date` do tipo `date`, sem horário (ADR-0012), e os enums `transaction_type`, `transaction_status` e `transaction_origin`. `category_id` aceita nulo por causa da _Transferência_. As chaves estrangeiras apontam para `users`, `accounts` e `categories`. O índice `transactions_account_id_index`, em `account_id`, atende à soma do saldo, que filtra as _Transações_ de uma _Conta_.

## O que ainda não existe

- A recusa de _Conta_ ou _Categoria_ arquivada (RN-0188, RN-0189): o arquivamento ainda não existe.
- O **cartão de débito** da "Despesa" (RN-0102), as _Tags_ (RN-0037) e os **anexos** (RN-0051).
- A atribuição do lançamento em _Conta_ de cartão à _Fatura_, que entra na T28.
- A efetivação automática da "Prevista" do cartão (RN-0187).
- No saldo (RN-0021): os _Estornos_ (T27), os **pagamentos** de _Fatura_ (T30), os **ajustes de saldo** (T42) e a _Transferência_ (T23).
