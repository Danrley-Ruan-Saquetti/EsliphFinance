# Estrutura do projeto

> **Cobre** `server/`

## Repositório

| Caminho | Conteúdo |
| ------- | -------- |
| `server/` | API (NestJS + PostgreSQL), com `package.json`, lockfile, `Spurfile` e `docker-compose.yml` próprios |
| `spur` | Executor dos alvos do `Spurfile`, copiado de [esliph/spur](https://github.com/esliph/spur); não se edita aqui |
| `docs/` | Documentação; o mapa está em [`docs/README.md`](../README.md) |
| `.github/workflows/server-tests.yml` | CI dos testes unitários do `server/` |
| `.claude/` | Skills e agentes do projeto para o Claude Code |

## `server/src`

```
src/
  app.module.ts                  # módulo raiz: ClsModule (transação), EnvModule, DatabaseModule, HttpModule
  main.ts                        # bootstrap: shutdown hooks e listen na PORT
  core/                          # blocos de construção, sem framework
    entities/                    #   Entity, AggregateRoot, UniqueEntityID
    errors/                      #   BaseError, InvariantError, ResourceNotFoundError, NotAllowedError, RiskyActionNotConfirmedError
    events/                      #   DomainEvent
    types/                       #   Optional
    value-objects/               #   ValueObject, Money, LocalDate, TimeZone
    clock.ts                     #   Clock, porta do relógio
    either.ts                    #   Either, left, right
    risky-action.ts              #   RiskyAction, caso de uso que exige confirmação explícita
    unit-of-work.ts              #   UnitOfWork, porta da operação atômica entre repositórios
    use-case.ts                  #   UseCase
  infra/
    auth/                        # JwtAuthGuard, @Public(), @CurrentUser(), UnauthenticatedError
    clock/                       # SystemClock e ClockModule, que liga a porta Clock
    cryptography/                # BcryptHasher, JwtAccessTokenSigner, CryptoRefreshTokenGenerator e o CryptographyModule
    database/
      database.module.ts         # provê e exporta o DrizzleService, o DRIZZLE_CLIENT, a UnitOfWork e os repositórios
      drizzle/
        drizzle.service.ts       #   pool pg e instância do Drizzle
        drizzle-transactional-adapter.ts  # token DRIZZLE_CLIENT e alias DrizzleTransactionalAdapter
        drizzle-unit-of-work.ts  #   DrizzleUnitOfWork, sobre o TransactionHost
      in-memory/                 #   InMemory<Agregado>Repository e InMemoryUnitOfWork, só para testes
        schemas/                 #   tabelas Drizzle; index.ts exporta todas
        migrations/              #   SQL gerado pelo Drizzle Kit e meta/_journal.json
    env/                         # envSchema, validateEnv, EnvService, EnvModule
    http/
      controllers/               # HealthController, UserController, SessionController, AccountGroupController, AccountController, DebitCardController, CategoryController, TagController, TransactionController, RecurrenceController, RefundController, BalanceAdjustmentController, InvoiceController, InvoicePaymentController, GoalController, DashboardController
      errors/                    # corpo de erro, mapa code → status, ValidationError, InsecureTransportError
      filters/                   # AllExceptionsFilter
      middlewares/               # CORS, headers de segurança, x-request-id, redirecionamento HTTPS
      pipes/                     # ZodValidationPipe
      presenters/                # MoneyPresenter, UserPresenter, AccountGroupPresenter, AccountPresenter, DebitCardPresenter, CategoryPresenter, TagPresenter, TransactionPresenter, RefundPresenter, BalanceAdjustmentPresenter, InvoicePresenter, InvoicePaymentPresenter, GoalPresenter, BudgetPresenter, BudgetConsumptionPresenter, MonthPresenter, StatusTotalsPresenter, MonthlyTotalsPresenter, CategorySpendingPresenter
      schemas/                   # moneySchema, localDateSchema, monthSchema, timeZoneSchema, accountGroupTypeSchema, creditCardLimitSchema, creditCardDaySchema, categoryNatureSchema, incomeOrExpenseTypeSchema, riskyActionBodySchema, listSelectionQuerySchema
      http.module.ts             # controllers, casos de uso, APP_FILTER, cadeia de middlewares
```

Contextos de domínio em `src/domain/`:

| Contexto | O que tem | Página |
| -------- | --------- | ------ |
| `user` | `User`, `RefreshToken`, `Password`, `UsersRepository`, `RefreshTokensRepository`, `Hasher`, `AccessTokenSigner`, `RefreshTokenGenerator`, `TokenPairIssuer`, `RegisterUserUseCase`, `AuthenticateUserUseCase`, `RefreshSessionUseCase`, `EndSessionUseCase`, `GetProfileUseCase`, `UpdateProfileUseCase` | [Usuários](../explanation/domains/user.md) |
| `account` | `AccountGroup`, `AccountGroupType`, `Account`, `CreditCardTerms`, `DebitCard`, `AccountGroupsRepository`, `AccountsRepository`, `DebitCardsRepository`, `CreateAccountGroupUseCase`, `ListAccountGroupsUseCase`, `GetAccountGroupUseCase`, `UpdateAccountGroupUseCase`, `DeleteAccountGroupUseCase`, `CreateAccountUseCase`, `ListAccountsUseCase`, `GetAccountUseCase`, `UpdateAccountUseCase`, `ArchiveAccountUseCase`, `UnarchiveAccountUseCase`, `DeleteAccountUseCase`, `CreateDebitCardUseCase`, `ListDebitCardsUseCase`, `GetDebitCardUseCase`, `UpdateDebitCardUseCase` | [Grupos de Contas, Contas e Cartões de Débito](../explanation/domains/account.md) |
| `category` | `Category`, `CategoryNature`, `CategoriesRepository`, `CreateCategoryUseCase`, `GetCategoryUseCase`, `ListCategoriesUseCase`, `UpdateCategoryUseCase`, `ArchiveCategoryUseCase`, `UnarchiveCategoryUseCase`, `DeleteCategoryUseCase` | [Categorias](../explanation/domains/category.md) |
| `tag` | `Tag`, `TagsRepository`, `TagNameAlreadyInUseError`, `CreateTagUseCase`, `GetTagUseCase`, `ListTagsUseCase`, `EditTagUseCase`, `DeleteTagUseCase` | [Tags](../explanation/domains/tag.md) |
| `transaction` | `Transaction`, `TransactionType`, `TransactionStatus`, `TransactionOrigin`, `Recurrence`, `RecurrenceType`, `RecurrenceFrequency`, `RecurrenceEditScope`, `Installment`, `listOccurrenceDates`, `countOccurrenceDates`, `isOccurrenceDate`, `validateRecurrenceStart`, `createRecurrence`, `planEntries`, `findTransactionEntries`, `lockActiveAccounts`, `lockRecurrenceSeries`, `saveOccurrence`, `settleOnDate`, `TransactionEditor`, `SeriesEditor`, `SeriesRemover`, `findSeriesTarget`, `TransactionsRepository`, `RecurrencesRepository`, `CreateTransactionUseCase`, `CreateTransferUseCase`, `GetTransactionUseCase`, `ListTransactionsUseCase`, `EditTransactionUseCase`, `EditOccurrenceUseCase`, `SettleOccurrenceUseCase`, `DeleteTransactionUseCase`, `DeleteOccurrenceUseCase`, `SettleTransactionUseCase`, `RevertTransactionUseCase`, `Refund`, `RefundsRepository`, `RegisterRefundUseCase`, `EndAccountRecurrencesUseCase`, `GetAccountBalanceUseCase`, `calculateAccountBalance`, `calculateSettledBalance`, `sumExpensesByCategory`, `BalanceAdjustment`, `BalanceAdjustmentsRepository`, `RegisterBalanceAdjustmentUseCase`, `EditBalanceAdjustmentUseCase`, `DeleteBalanceAdjustmentUseCase` | [Transações](../explanation/domains/transaction.md) |
| `invoice` | `Invoice`, `InvoicePeriod`, `InvoiceStatus`, `InvoicePayment`, `InvoicesRepository`, `InvoiceTotalsRepository`, `InvoicePaymentsRepository`, `findOrOpenInvoice`, `openInvoiceForEntry`, `rescheduleInvoicesAfter`, `summarizeInvoices`, `findPayerAccount`, `calculateAvailableLimit`, `ListInvoicesUseCase`, `GetInvoiceUseCase`, `GetAvailableLimitUseCase`, `RegisterInvoicePaymentUseCase`, `EditInvoicePaymentUseCase`, `DeleteInvoicePaymentUseCase` | [Faturas](../explanation/domains/invoice.md) |
| `goal` | `Goal`, `GoalProgress`, `GoalsRepository`, `GoalProgressCalculator`, `findAccountAvailableForGoal`, `AccountAlreadyHasGoalError`, `CreateGoalUseCase`, `ListGoalsUseCase`, `GetGoalUseCase`, `EditGoalUseCase`, `DeleteGoalUseCase` | [Metas](../explanation/domains/goal.md) |
| `budget` | `Budget`, `BudgetsRepository`, `MonthlyBudget`, `findCategoryAvailableForBudget`, `findToday`, `CategoryAlreadyHasBudgetError`, `BudgetNotInEffectError`, `CreateBudgetUseCase`, `ListBudgetsUseCase`, `ListBudgetConsumptionUseCase`, `GetBudgetUseCase`, `EditBudgetUseCase`, `ChangeBudgetLimitUseCase`, `ChangeBudgetMonthLimitUseCase`, `DeleteBudgetUseCase` | [Orçamentos](../explanation/domains/budget.md) |
| `dashboard` | `GetConsolidatedBalanceUseCase`, `GetMonthlyTotalsUseCase`, `GetMonthlyEvolutionUseCase`, `GetCategorySpendingUseCase`, `GetCashFlowProjectionUseCase` | [Painel](../explanation/domains/dashboard.md) |

## `server/test`

```
test/
  database/clean-database.ts     # trunca as tabelas do barril de schemas
  factories/                     # make-<coisa>.ts
  fakes/                         # implementações fake de portas que não são repositório (FakeClock, FakeHasher, FakeAccessTokenSigner, FakeRefreshTokenGenerator, FakeTransactionHost) e a FakeRiskyAction
  units/                         # espelha src/; coletado por vitest.config.js
  e2e/                           # espelha src/; coletado por vitest.config.e2e.js
```

## Onde entra um contexto de domínio

```
src/domain/<contexto>/
  enterprise/
    entities/                    # entidades e agregados
    value-objects/
    events/
    services/                    # funções puras de domínio que não pertencem a uma entidade
  application/
    use-cases/                   # um caso de uso por arquivo
    repositories/                # portas de repositório (classes abstratas)
    services/                    # portas de serviços externos e serviços da aplicação compartilhados entre casos de uso

src/infra/database/
  drizzle/schemas/               # tabela do contexto, exportada no index.ts
  drizzle/mappers/               # registro ↔ entidade
  drizzle/repositories/          # Drizzle<Agregado>Repository
  in-memory/                     # InMemory<Agregado>Repository, só para testes
src/infra/http/
  controllers/                   # um controller por entidade, com um método por rota
  presenters/                    # entidade → JSON
```

## Arquivos de configuração do `server/`

| Arquivo | Para quê |
| ------- | -------- |
| `Spurfile` | Todos os comandos; `./spur -C server` lista os alvos |
| `docker-compose.yml` | Serviços `workspace`, `database` e `migrate` |
| `.env.example` | Variáveis com valores de desenvolvimento |
| `drizzle.config.ts` | Configuração do Drizzle Kit |
| `vitest.config.js`, `vitest.config.e2e.js` | Testes unitários e e2e |
| `tsconfig.json`, `tsconfig.build.json`, `nest-cli.json` | Compilação |
| `.prettierrc`, `eslint.config.mjs` | Formatação e lint |

## Serviços do Compose

Rede `esliph-network`; nome do projeto `esliph-finance${STACK_SUFFIX}`.

| Serviço | Imagem | Sobe com | Papel |
| ------- | ------ | -------- | ----- |
| `workspace` | `node:22-bookworm` | `./spur -C server up`, e cada alvo que roda `docker compose run` | O projeto montado em `/workspace`; onde todo comando de desenvolvimento roda. Não publica porta |
| `database` | `postgres:17-alpine` | `./spur -C server up`, `./spur -C server db`, e como dependência dos outros dois | PostgreSQL com healthcheck `pg_isready`; dados no volume `postgres-data`; publica `POSTGRES_PORT` |
| `migrate` | `node:22-bookworm` | só `./spur -C server db-migrate` (perfil `migration`) | Aplica as migrations pendentes e termina |

Dentro da rede, o host do banco é `database`, não `localhost`.
