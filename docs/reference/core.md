# Blocos de `core/`

> **Cobre** `server/src/core` · **Requisitos** RNF-0004 · RN-0065

Importados por `@core/<caminho>`. Nada em `core/` importa NestJS, Drizzle ou Zod.

## Identidade e igualdade

### `UniqueEntityID` — `entities/unique-entity-id.ts`

| Membro | Comportamento |
| ------ | ------------- |
| `new UniqueEntityID(value?)` | Usa `value`; sem argumento, gera um UUID (`randomUUID()`) |
| `toString()`, `toValue()` | Devolvem o valor (`string`) |
| `equals(id)` | `true` se os valores forem iguais |

### `Entity<Props>` — `entities/entity.ts`

| Membro | Comportamento |
| ------ | ------------- |
| `protected constructor(props, id?)` | Sem `id`, gera um `UniqueEntityID` |
| `id` | `UniqueEntityID`, somente leitura |
| `protected props` | Mutável |
| `equals(entity)` | `true` se for a mesma instância ou se os `id` forem iguais; os `props` não entram na comparação |

### `AggregateRoot<Props>` — `entities/aggregate-root.ts`

Estende `Entity<Props>`.

| Membro | Comportamento |
| ------ | ------------- |
| `domainEvents` | `readonly DomainEvent[]` acumulados |
| `protected addDomainEvent(event)` | Acrescenta um evento à lista |
| `clearDomainEvents()` | Esvazia a lista |

### `DomainEvent` — `events/domain-event.ts`

Interface: `occurredAt: Date` e `getAggregateId(): UniqueEntityID`.

### `ValueObject<Props>` — `value-objects/value-object.ts`

| Membro | Comportamento |
| ------ | ------------- |
| `protected constructor(props)` | — |
| `protected readonly props` | Imutável na referência |
| `equals(other?)` | `false` para `null` e `undefined`; senão compara `JSON.stringify(props)` dos dois lados, o que torna a ordem das chaves significativa |

## Retorno de caso de uso

### `Either<L, R>` — `either.ts`

| Membro | Comportamento |
| ------ | ------------- |
| `Either<L, R>` | `Left<L, R> \| Right<L, R>` |
| `left(value)` | Cria um `Left`, que representa erro |
| `right(value)` | Cria um `Right`, que representa sucesso |
| `isLeft()`, `isRight()` | Type guards; depois deles, `value` tem o tipo do lado testado |
| `value` | O valor carregado, somente leitura |

### `UseCase<Request, Response>` — `use-case.ts`

Interface com um método: `execute(request: Request): Promise<Response>`.

## Erros

`BaseError` (`errors/base-error.ts`) é abstrata, estende `Error`, exige `readonly code: string` e preenche `name` com o nome da subclasse. As subclasses e o status HTTP de cada `code` estão em [Erros da API](api-errors.md).

## Dinheiro

### `Money` — `value-objects/money.ts`

Estende `ValueObject<{ amountInCents: number }>`. Imutável.

| Membro | Comportamento |
| ------ | ------------- |
| `Money.fromCents(n)` | Cria o valor; lança `InvariantError` se `n` não for inteiro seguro (`Number.isSafeInteger`) |
| `Money.zero()` | `Money.fromCents(0)` |
| `amountInCents` | O valor em centavos |
| `add(other)`, `subtract(other)` | Novo `Money`; o resultado pode ser negativo |
| `multiply(factor)` | Novo `Money`; aceita fator fracionário e arredonda para o centavo mais próximo, com o meio afastado do zero (`166.5 → 167`, `-166.5 → -167`) |
| `allocate(parts)` | `parts` valores cuja soma é o total; a sobra da divisão vai para o primeiro (RN-0065); lança `InvariantError` se `parts` não for inteiro ≥ 1 |
| `toString()` | Duas casas com ponto, sem símbolo nem separador de milhar (`123456 → "1234.56"`, `-5 → "-0.05"`) |
| `Money.CENTS_IN_UNIT`, `Money.FRACTION_DIGITS` | `100` e `2` |

### Bordas de `Money`

| Peça | Arquivo | Comportamento |
| ---- | ------- | ------------- |
| `moneySchema` | `src/infra/http/schemas/money-schema.ts` | Schema Zod: aceita inteiro e devolve `Money`; não inteiro falha com `O valor deve ser um número inteiro em centavos` |
| `moneyAmount(name)` | `src/infra/database/drizzle/schemas/money-amount.ts` | Coluna `bigint` com `mode: 'number'` |
| `MoneyPresenter.toHTTP(money)` | `src/infra/http/presenters/money-presenter.ts` | `{ amountInCents, formatted }`, com `formatted = money.toString()` |

## Utilitários

| Tipo | Arquivo | Definição |
| ---- | ------- | --------- |
| `Optional<T, K>` | `types/optional.ts` | `T` com as chaves `K` opcionais |
