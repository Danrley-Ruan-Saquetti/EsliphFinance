# Blocos de `core/`

> **Cobre** `server/src/core` · **Requisitos** RNF-0004 · RNF-0008 · RN-0065 · RN-0001 · RN-0128 · RN-0129 · RN-0114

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

### `RiskyAction<Request, L, R>` — `risky-action.ts`

Classe abstrata que implementa `UseCase`. O caso de uso que a estende é uma **ação de risco** (RN-0114).

| Membro | Comportamento |
| ------ | ------------- |
| `execute(request)` | Recebe `RiskyActionRequest<Request>`, que é `Request & { confirmed: boolean }`. Com `confirmed: false`, devolve `left(RiskyActionNotConfirmedError)` sem chamar a operação; com `true`, devolve o que `executeConfirmed` devolver |
| `protected executeConfirmed(request)` | Abstrato: a operação, que devolve `Promise<Either<L, R>>` |

| Tipo | Definição |
| ---- | --------- |
| `RiskyActionRequest<Request>` | `Request & { confirmed: boolean }` |
| `RiskyActionResponse<L, R>` | `Either<L \| RiskyActionNotConfirmedError, R>` |

O corpo HTTP que traz a confirmação é o `riskyActionBodySchema`, em [Pipeline HTTP](http-pipeline.md#validação-de-entrada).

### `UnitOfWork` — `unit-of-work.ts`

Classe abstrata, porta da operação atômica entre repositórios (RNF-0008, ADR-0011). O caso de uso que grava em mais de uma tabela a recebe pelo construtor.

| Membro | Comportamento |
| ------ | ------------- |
| `run(work)` | Abstrato. Executa `work: () => Promise<Either<L, R>>` numa transação e devolve o mesmo `Either`: `right` confirma; `left` desfaz e é devolvido; exceção desfaz e é relançada. Um `run` dentro de outro reaproveita a transação externa, e o `left` do interno não desfaz nada sozinho |

| Implementação | Arquivo | Uso |
| ------------- | ------- | --- |
| `DrizzleUnitOfWork` | `src/infra/database/drizzle/drizzle-unit-of-work.ts` | Produção: transação do `@nestjs-cls/transactional`. Ligado à porta no `DatabaseModule` |
| `InMemoryUnitOfWork` | `src/infra/database/in-memory/in-memory-unit-of-work.ts` | Testes unitários: só executa `work()`, sem desfazer nada; não é registrado em módulo |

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

## Datas e fuso horário

Dois tipos de tempo, que não se convertem um no outro (ADR-0012): o instante (`Date`, em UTC) e a data de calendário (`LocalDate`). A data atual só sai do `Clock`.

### `LocalDate` — `value-objects/local-date.ts`

Estende `ValueObject<{ year: number; month: number; day: number }>`. Imutável. Data de calendário, sem horário e sem fuso (RN-0128).

| Membro | Comportamento |
| ------ | ------------- |
| `LocalDate.parse(text)` | Aceita só `AAAA-MM-DD`; lança `InvariantError` para entrada com horário, outro formato ou data inexistente (`2026-02-30`) |
| `LocalDate.isValid(text)` | `true` se `parse(text)` aceitaria o texto |
| `LocalDate.create({ year, month, day })` | Cria a partir dos números; lança `InvariantError` se a data não existir ou o ano estiver fora de 1–9999 |
| `year`, `month`, `day` | Os componentes; `month` e `day` começam em 1 |
| `addDays(n)` | Nova data `n` dias depois (antes, se negativo); lança `InvariantError` se `n` não for inteiro |
| `addMonths(n)` | Nova data `n` meses depois (antes, se negativo), com o dia ajustado para o último dia do mês de destino quando ele não existir (`2026-01-31 + 1 → 2026-02-28`); lança `InvariantError` se `n` não for inteiro |
| `startOfMonth()` | O primeiro dia do mês da data (`2026-12-17 → 2026-12-01`) |
| `endOfMonth()` | O último dia do mês da data (`2026-02-10 → 2026-02-28`, `2028-02-10 → 2028-02-29`) |
| `daysUntil(other)` | Dias desta data até `other`; negativo se `other` for anterior |
| `calendarMonthsUntil(other)` | Diferença entre os meses do calendário, sem olhar o dia (`2026-12-31 → 2027-01-01` dá 1); negativa se `other` for de um mês anterior |
| `isWeekend()` | `true` no sábado e no domingo |
| `isBefore(other)`, `isAfter(other)` | Ordem do calendário; a mesma data não é antes nem depois |
| `toString()` | `AAAA-MM-DD`, com zeros à esquerda |

`addMonths` parte sempre da data original: somar 1, 2 e 3 meses a `2026-01-31` dá `02-28`, `03-31` e `04-30`. Somar um mês de cada vez a partir do resultado anterior acumula o ajuste (`02-28 → 03-28`).

### `TimeZone` — `value-objects/time-zone.ts`

Estende `ValueObject<{ id: string }>`. Fuso IANA do _Usuário_ (RN-0001).

| Membro | Comportamento |
| ------ | ------------- |
| `TimeZone.create(id)` | Lança `InvariantError` se `id` não for identificador IANA conhecido pelo runtime (`Mars/Olympus`) ou for deslocamento fixo (`+03:00`) |
| `TimeZone.isValid(id)` | `true` se `create(id)` aceitaria o identificador |
| `id`, `toString()` | O identificador na forma canônica do runtime: a caixa é normalizada (`america/sao_paulo → America/Sao_Paulo`) |
| `localDateAt(instant)` | A `LocalDate` do instante neste fuso (RN-0129): `2026-12-04T01:30Z` é `2026-12-03` em `America/Sao_Paulo` e `2026-12-04` em `UTC` |

### `Clock` — `clock.ts`

Classe abstrata, porta do relógio. Nenhuma regra lê `new Date()` direto.

| Membro | Comportamento |
| ------ | ------------- |
| `now()` | Abstrato: o instante atual |
| `today(timeZone)` | `timeZone.localDateAt(this.now())`, a data atual no fuso do _Usuário_ (RN-0129). Concreto, para que nenhuma implementação derive a data de outro jeito |

| Implementação | Arquivo | Uso |
| ------------- | ------- | --- |
| `SystemClock` | `src/infra/clock/system-clock.ts` | Produção: `now()` é `new Date()`. Ligado à porta `Clock` no `ClockModule`, importado pelo `HttpModule` |
| `FakeClock` | `test/fakes/fake-clock.ts` | Testes: recebe o instante no construtor e o troca com `setNow(instant)`; não é registrado em módulo |

### Bordas de `LocalDate` e `TimeZone`

| Peça | Arquivo | Comportamento |
| ---- | ------- | ------------- |
| `localDateSchema` | `src/infra/http/schemas/local-date-schema.ts` | Schema Zod: aceita texto `AAAA-MM-DD` e devolve `LocalDate`; o resto falha com `A data deve existir no calendário e estar no formato AAAA-MM-DD, sem horário` |
| `monthSchema` | `src/infra/http/schemas/month-schema.ts` | Schema Zod: aceita texto `AAAA-MM` e devolve a `LocalDate` do primeiro dia do mês; o resto falha com `O mês deve existir no calendário e estar no formato AAAA-MM` |
| `MonthPresenter.toHTTP(month)` | `src/infra/http/presenters/month-presenter.ts` | O caminho de volta: a `LocalDate` como texto `AAAA-MM` |
| `timeZoneSchema` | `src/infra/http/schemas/time-zone-schema.ts` | Schema Zod: aceita identificador IANA e devolve `TimeZone`; o resto falha com `O fuso horário deve ser um identificador IANA válido` |

## Utilitários

| Tipo | Arquivo | Definição |
| ---- | ------- | --------- |
| `Optional<T, K>` | `types/optional.ts` | `T` com as chaves `K` opcionais |
