# Como adicionar um caso de uso

Este guia monta uma fatia vertical completa: entidade, porta de repositório, caso de uso, as duas implementações do repositório, controller e testes. Ele pressupõe que a regra que o caso de uso implementa já está escrita em `docs/requirements/` e que você conhece o ID dela.

O exemplo é um caso de uso que busca uma conta do usuário. Os nomes (`Account`, `GetAccountUseCase`, a tabela `accounts`) servem só para ilustrar a forma: substitua pelos do seu contexto e pelas regras que a RN dele define.

Por que cada peça existe está em [Como a API é organizada](../explanation/architecture.md) e em [Persistência](../explanation/persistence.md). Onde cada arquivo fica está em [Estrutura do projeto](../reference/project-structure.md#onde-entra-um-contexto-de-domínio).

## 1. Crie a entidade

Em `server/src/domain/account/enterprise/entities/account.ts`:

```ts
import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { Money } from '@core/value-objects/money'

export interface AccountProps {
  ownerId: UniqueEntityID
  name: string
  initialBalance: Money
  createdAt: Date
}

export class Account extends Entity<AccountProps> {
  static create(props: Optional<AccountProps, 'createdAt'>, id?: UniqueEntityID): Account {
    if (!props.name.trim()) {
      throw new InvariantError('O nome da conta não pode ser vazio')
    }

    return new Account({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get name(): string {
    return this.props.name
  }

  get initialBalance(): Money {
    return this.props.initialBalance
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }
}
```

A invariante de negócio fica na entidade, mesmo que o schema HTTP também a cheque.

## 2. Declare a porta do repositório

Em `server/src/domain/account/application/repositories/accounts-repository.ts`:

```ts
import { Account } from '@domain/account/enterprise/entities/account'

export abstract class AccountsRepository {
  abstract create(account: Account): Promise<void>
  abstract findById(id: string): Promise<Account | null>
}
```

É uma classe abstrata, e não uma interface, porque ela também é o token de injeção.

## 3. Escreva o caso de uso

Em `server/src/domain/account/application/use-cases/get-account.ts`:

```ts
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'

export interface GetAccountRequest {
  accountId: string
  ownerId: string
}

export type GetAccountResponse = Either<ResourceNotFoundError, { account: Account }>

export class GetAccountUseCase implements UseCase<GetAccountRequest, GetAccountResponse> {
  constructor(private readonly accountsRepository: AccountsRepository) {}

  async execute({ accountId, ownerId }: GetAccountRequest): Promise<GetAccountResponse> {
    const account = await this.accountsRepository.findById(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }

    return right({ account })
  }
}
```

- Sem `@Injectable()` e sem nenhum import de `@nestjs/*`.
- Erro esperado volta em `left`; a mensagem é a frase inteira, em português.
- Registro de outro usuário responde como inexistente (RN-0011).

## 4. Implemente o repositório em memória

Em `server/src/infra/database/in-memory/in-memory-accounts-repository.ts`:

```ts
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'

export class InMemoryAccountsRepository extends AccountsRepository {
  readonly items: Account[] = []

  create(account: Account): Promise<void> {
    this.items.push(account)

    return Promise.resolve()
  }

  findById(id: string): Promise<Account | null> {
    return Promise.resolve(this.items.find(account => account.id.toString() === id) ?? null)
  }
}
```

## 5. Teste o caso de uso

Crie a factory em `server/test/factories/make-account.ts`:

```ts
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { Account, AccountProps } from '@domain/account/enterprise/entities/account'

export function makeAccount(override: Partial<AccountProps> = {}, id?: UniqueEntityID): Account {
  return Account.create({ ownerId: new UniqueEntityID(), name: 'Carteira', initialBalance: Money.zero(), ...override }, id)
}
```

E o teste em `server/test/units/domain/account/application/use-cases/get-account.spec.ts`:

```ts
import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetAccountUseCase } from '@domain/account/application/use-cases/get-account'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'

describe('GetAccountUseCase', () => {
  let accountsRepository: InMemoryAccountsRepository
  let sut: GetAccountUseCase

  beforeEach(() => {
    accountsRepository = new InMemoryAccountsRepository()
    sut = new GetAccountUseCase(accountsRepository)
  })

  it('deve devolver a conta do próprio usuário (RN-0010)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('account-1')))

    const result = await sut.execute({ accountId: 'account-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
  })

  it('deve responder como inexistente a conta de outro usuário (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('account-1')))

    const result = await sut.execute({ accountId: 'account-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
```

Todo caso de uso que lê ou altera registro tem o teste de acesso cruzado entre dois usuários. Rode com `./spur -C server test-file test/units/domain/account`.

## 6. Crie a tabela, o mapper e o repositório Drizzle

Crie a tabela e a migration seguindo [Como alterar o schema do banco](change-database-schema.md). O mapper fica em `server/src/infra/database/drizzle/mappers/drizzle-account-mapper.ts`:

```ts
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { Account } from '@domain/account/enterprise/entities/account'
import { accounts } from '@infra/database/drizzle/schemas'

export class DrizzleAccountMapper {
  static toDomain(record: typeof accounts.$inferSelect): Account {
    return Account.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        name: record.name,
        initialBalance: Money.fromCents(record.initialBalance),
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(account: Account): typeof accounts.$inferInsert {
    return {
      id: account.id.toString(),
      ownerId: account.ownerId.toString(),
      name: account.name,
      initialBalance: account.initialBalance.amountInCents,
      createdAt: account.createdAt,
    }
  }
}
```

E o repositório em `server/src/infra/database/drizzle/repositories/drizzle-accounts-repository.ts`:

```ts
import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { eq } from 'drizzle-orm'

import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleAccountMapper } from '@infra/database/drizzle/mappers/drizzle-account-mapper'
import { accounts } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleAccountsRepository extends AccountsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(account: Account): Promise<void> {
    await this.txHost.tx.insert(accounts).values(DrizzleAccountMapper.toPersistence(account))
  }

  async findById(id: string): Promise<Account | null> {
    const [record] = await this.txHost.tx.select().from(accounts).where(eq(accounts.id, id))

    return record ? DrizzleAccountMapper.toDomain(record) : null
  }
}
```

Ordenação e filtros de uma consulta precisam se comportar igual nas duas implementações.

O repositório consulta por `this.txHost.tx`, nunca pelo `db` do `DrizzleService`: é o que o faz participar da transação de uma `UnitOfWork` (passo 8). Importar o `DrizzleService` num repositório reprova no lint.

## 7. Ligue a porta à implementação

Em `server/src/infra/database/database.module.ts`, registre a implementação Drizzle da porta e exporte a porta:

```ts
import { Module } from '@nestjs/common'

import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleAccountsRepository } from '@infra/database/drizzle/repositories/drizzle-accounts-repository'
import { EnvModule } from '@infra/env/env.module'

@Module({
  imports: [EnvModule],
  providers: [DrizzleService, { provide: AccountsRepository, useClass: DrizzleAccountsRepository }],
  exports: [DrizzleService, AccountsRepository],
})
export class DatabaseModule {}
```

O trecho mostra só a linha que entra; o módulo real também provê o `DRIZZLE_CLIENT`, a `UnitOfWork` e as outras portas.

## 8. Quando o caso de uso grava em mais de uma tabela

Se a operação grava em dois repositórios (ou duas vezes no mesmo), ela precisa ser atômica (RNF-0008): receba a porta `UnitOfWork` no construtor e envolva a operação inteira num `run`.

```ts
export class TransferBetweenAccountsUseCase implements UseCase<TransferBetweenAccountsRequest, TransferBetweenAccountsResponse> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute(request: TransferBetweenAccountsRequest): Promise<TransferBetweenAccountsResponse> {
    return this.unitOfWork.run(async () => {
      const origin = await this.accountsRepository.findById(request.originAccountId)
      if (!origin || !origin.isOwnedBy(request.ownerId)) return left(new ResourceNotFoundError('Conta não encontrada'))

      const transaction = Transaction.create({ ownerId: origin.ownerId, amount: request.amount })

      await this.transactionsRepository.create(transaction)
      await this.accountsRepository.save(origin)

      return right(null)
    })
  }
}
```

`right` confirma, `left` desfaz e é devolvido, exceção desfaz e é relançada. No `http.module.ts`, a `UnitOfWork` entra no `inject` como qualquer porta; no teste unitário, passe um `InMemoryUnitOfWork`, que só executa o trabalho. Que o `left` desfaz as escritas, só o e2e prova. Ver [Persistência](../explanation/persistence.md#transação-entre-repositórios).

O caso de uso que grava uma tabela só não precisa da porta.

## 9. Quando a operação é uma ação de risco

Se a RN diz que a operação é uma **ação de risco** (RN-0114), o caso de uso estende `RiskyAction` em vez de implementar `UseCase`, e a operação vai em `executeConfirmed`. No encerramento das repetições de uma _Conta_ (RN-0113), a forma é esta, reduzida ao essencial (o caso de uso real também calcula a data atual, exclui as parcelas e grava numa `UnitOfWork`):

```ts
export class EndAccountRecurrencesUseCase extends RiskyAction<EndAccountRecurrencesRequest, ResourceNotFoundError, null> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {
    super()
  }

  protected async executeConfirmed({ accountId, ownerId }: EndAccountRecurrencesRequest): Promise<Either<ResourceNotFoundError, null>> {
    const account = await this.accountsRepository.findById(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }

    await this.recurrencesRepository.endAllByAccountId(accountId)

    return right(null)
  }
}
```

Não declare `confirmed` no `EndAccountRecurrencesRequest` nem sobrescreva o `execute`: a classe base acrescenta o campo e confere a confirmação. No controller, receba o corpo com o `riskyActionBodySchema` e repasse-o:

```ts
@Body(new ZodValidationPipe(riskyActionBodySchema)) body: RiskyActionBody
```

```ts
const result = await this.endAccountRecurrences.execute({ ...body, accountId, ownerId: currentUser.id })
```

Teste no caso de uso que, com `confirmed: false`, nada é gravado. Ver [Segurança](../explanation/security.md#o-que-exige-confirmação-ação-de-risco).

## 10. Exponha a rota

O presenter, em `server/src/infra/http/presenters/account-presenter.ts`:

```ts
import { Account } from '@domain/account/enterprise/entities/account'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class AccountPresenter {
  static toHTTP(account: Account) {
    return {
      id: account.id.toString(),
      name: account.name,
      initialBalance: MoneyPresenter.toHTTP(account.initialBalance),
      createdAt: account.createdAt.toISOString(),
    }
  }
}
```

O controller, em `server/src/infra/http/controllers/account.controller.ts`. Há um por entidade: se o da sua já existe, acrescente o caso de uso ao construtor e um método para a rota, em vez de criar outro arquivo.

```ts
import { Controller, Get, Param } from '@nestjs/common'
import { z } from 'zod'

import { GetAccountUseCase } from '@domain/account/application/use-cases/get-account'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { AccountPresenter } from '@infra/http/presenters/account-presenter'

const accountIdParamSchema = z.uuid()

@Controller('/accounts')
export class AccountController {
  constructor(private readonly getAccount: GetAccountUseCase) {}

  @Get('/:accountId')
  async get(@Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getAccount.execute({ accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { account: AccountPresenter.toHTTP(result.value.account) }
  }
}
```

- O dono vem de `@CurrentUser()`, nunca do corpo, da query ou do caminho.
- Num corpo, monte a entrada como `{ ...body, ownerId: currentUser.id }`, com o spread antes.
- O controller não monta status: lança o erro do `left`, e o filtro global responde.
- Uma interface usada como tipo de parâmetro de um handler entra com `import type`. Sem isso, a compilação falha com `TS1272`.
- Uma rota acessível sem credencial (cadastro, login) leva `@Public()` no método, não na classe: na classe, a marca abriria também as outras rotas da entidade.

Registre o controller, se ele for novo, e o caso de uso no `server/src/infra/http/http.module.ts`. O caso de uso entra por `useFactory`, porque não tem `@Injectable()`:

```ts
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'

import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { GetAccountUseCase } from '@domain/account/application/use-cases/get-account'
import { DatabaseModule } from '@infra/database/database.module'
import { AccountController } from '@infra/http/controllers/account.controller'
import { HealthController } from '@infra/http/controllers/health.controller'
import { AllExceptionsFilter } from '@infra/http/filters/all-exceptions-filter'
import { CorsMiddleware } from '@infra/http/middlewares/cors-middleware'
import { HttpsRedirectMiddleware } from '@infra/http/middlewares/https-redirect-middleware'
import { RequestIdMiddleware } from '@infra/http/middlewares/request-id-middleware'
import { SecurityHeadersMiddleware } from '@infra/http/middlewares/security-headers-middleware'

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController, AccountController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: GetAccountUseCase,
      useFactory: (accountsRepository: AccountsRepository) => new GetAccountUseCase(accountsRepository),
      inject: [AccountsRepository],
    },
  ],
})
export class HttpModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorsMiddleware, SecurityHeadersMiddleware, RequestIdMiddleware, HttpsRedirectMiddleware).forRoutes('*')
  }
}
```

A ordem de `inject` precisa ser a ordem dos parâmetros da fábrica.

O `JwtAuthGuard` global exige o token de acesso em toda rota sem `@Public()`. No e2e, cadastre um usuário, faça login em `POST /sessions` e envie `Authorization: Bearer <accessToken>`. Ver [Segurança](../explanation/security.md).

## 11. Confira

```sh
./spur -C server check
```

O e2e da rota fica em `server/test/e2e/infra/http/controllers/account.controller.e2e-spec.ts`, no mesmo caminho do controller, num `describe` por rota que chama `cleanDatabase(app)` no seu `beforeAll`. O teste de acesso cruzado entra também no e2e.

Por último, atualize a documentação no mesmo PR: a rota nova em [Pipeline HTTP](../reference/http-pipeline.md#rotas) e, se o caso de uso trouxer um `code` de erro novo, o mapa em [Erros da API](../reference/api-errors.md#mapa-code--status).
