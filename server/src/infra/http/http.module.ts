import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'

import { Clock } from '@core/clock'
import { UnitOfWork } from '@core/unit-of-work'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { ArchiveAccountUseCase } from '@domain/account/application/use-cases/archive-account'
import { ArchiveDebitCardUseCase } from '@domain/account/application/use-cases/archive-debit-card'
import { CreateAccountUseCase } from '@domain/account/application/use-cases/create-account'
import { CreateAccountGroupUseCase } from '@domain/account/application/use-cases/create-account-group'
import { CreateDebitCardUseCase } from '@domain/account/application/use-cases/create-debit-card'
import { DeleteAccountUseCase } from '@domain/account/application/use-cases/delete-account'
import { DeleteAccountGroupUseCase } from '@domain/account/application/use-cases/delete-account-group'
import { DeleteDebitCardUseCase } from '@domain/account/application/use-cases/delete-debit-card'
import { GetAccountUseCase } from '@domain/account/application/use-cases/get-account'
import { GetAccountGroupUseCase } from '@domain/account/application/use-cases/get-account-group'
import { GetDebitCardUseCase } from '@domain/account/application/use-cases/get-debit-card'
import { ListAccountGroupsUseCase } from '@domain/account/application/use-cases/list-account-groups'
import { ListAccountsUseCase } from '@domain/account/application/use-cases/list-accounts'
import { ListDebitCardsUseCase } from '@domain/account/application/use-cases/list-debit-cards'
import { UnarchiveAccountUseCase } from '@domain/account/application/use-cases/unarchive-account'
import { UnarchiveDebitCardUseCase } from '@domain/account/application/use-cases/unarchive-debit-card'
import { UpdateAccountUseCase } from '@domain/account/application/use-cases/update-account'
import { UpdateAccountGroupUseCase } from '@domain/account/application/use-cases/update-account-group'
import { UpdateDebitCardUseCase } from '@domain/account/application/use-cases/update-debit-card'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { ChangeBudgetLimitUseCase } from '@domain/budget/application/use-cases/change-budget-limit'
import { ChangeBudgetMonthLimitUseCase } from '@domain/budget/application/use-cases/change-budget-month-limit'
import { CreateBudgetUseCase } from '@domain/budget/application/use-cases/create-budget'
import { DeleteBudgetUseCase } from '@domain/budget/application/use-cases/delete-budget'
import { EditBudgetUseCase } from '@domain/budget/application/use-cases/edit-budget'
import { GetBudgetUseCase } from '@domain/budget/application/use-cases/get-budget'
import { ListBudgetConsumptionUseCase } from '@domain/budget/application/use-cases/list-budget-consumption'
import { ListBudgetsUseCase } from '@domain/budget/application/use-cases/list-budgets'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { ArchiveCategoryUseCase } from '@domain/category/application/use-cases/archive-category'
import { CreateCategoryUseCase } from '@domain/category/application/use-cases/create-category'
import { DeleteCategoryUseCase } from '@domain/category/application/use-cases/delete-category'
import { GetCategoryUseCase } from '@domain/category/application/use-cases/get-category'
import { ListCategoriesUseCase } from '@domain/category/application/use-cases/list-categories'
import { UnarchiveCategoryUseCase } from '@domain/category/application/use-cases/unarchive-category'
import { UpdateCategoryUseCase } from '@domain/category/application/use-cases/update-category'
import { GetCashFlowProjectionUseCase } from '@domain/dashboard/application/use-cases/get-cash-flow-projection'
import { GetCategorySpendingUseCase } from '@domain/dashboard/application/use-cases/get-category-spending'
import { GetConsolidatedBalanceUseCase } from '@domain/dashboard/application/use-cases/get-consolidated-balance'
import { GetMonthlyEvolutionUseCase } from '@domain/dashboard/application/use-cases/get-monthly-evolution'
import { GetMonthlyTotalsUseCase } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { GoalProgressCalculator } from '@domain/goal/application/services/goal-progress-calculator'
import { CreateGoalUseCase } from '@domain/goal/application/use-cases/create-goal'
import { DeleteGoalUseCase } from '@domain/goal/application/use-cases/delete-goal'
import { EditGoalUseCase } from '@domain/goal/application/use-cases/edit-goal'
import { GetGoalUseCase } from '@domain/goal/application/use-cases/get-goal'
import { ListGoalsUseCase } from '@domain/goal/application/use-cases/list-goals'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { DeleteInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/delete-invoice-payment'
import { EditInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/edit-invoice-payment'
import { GetAvailableLimitUseCase } from '@domain/invoice/application/use-cases/get-available-limit'
import { GetInvoiceUseCase } from '@domain/invoice/application/use-cases/get-invoice'
import { ListInvoicesUseCase } from '@domain/invoice/application/use-cases/list-invoices'
import { RegisterInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/register-invoice-payment'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { CreateTagUseCase } from '@domain/tag/application/use-cases/create-tag'
import { DeleteTagUseCase } from '@domain/tag/application/use-cases/delete-tag'
import { EditTagUseCase } from '@domain/tag/application/use-cases/edit-tag'
import { GetTagUseCase } from '@domain/tag/application/use-cases/get-tag'
import { ListTagsUseCase } from '@domain/tag/application/use-cases/list-tags'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { SeriesEditor } from '@domain/transaction/application/services/series-editor'
import { SeriesRemover } from '@domain/transaction/application/services/series-remover'
import { TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { CreateTransactionUseCase } from '@domain/transaction/application/use-cases/create-transaction'
import { CreateTransferUseCase } from '@domain/transaction/application/use-cases/create-transfer'
import { DeleteBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/delete-balance-adjustment'
import { DeleteOccurrenceUseCase } from '@domain/transaction/application/use-cases/delete-occurrence'
import { DeleteTransactionUseCase } from '@domain/transaction/application/use-cases/delete-transaction'
import { EditBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/edit-balance-adjustment'
import { EditOccurrenceUseCase } from '@domain/transaction/application/use-cases/edit-occurrence'
import { EditTransactionUseCase } from '@domain/transaction/application/use-cases/edit-transaction'
import { EndAccountRecurrencesUseCase } from '@domain/transaction/application/use-cases/end-account-recurrences'
import { GetAccountBalanceUseCase } from '@domain/transaction/application/use-cases/get-account-balance'
import { GetTransactionUseCase } from '@domain/transaction/application/use-cases/get-transaction'
import { ListTransactionsUseCase } from '@domain/transaction/application/use-cases/list-transactions'
import { RegisterBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/register-balance-adjustment'
import { RegisterRefundUseCase } from '@domain/transaction/application/use-cases/register-refund'
import { RevertTransactionUseCase } from '@domain/transaction/application/use-cases/revert-transaction'
import { SettleOccurrenceUseCase } from '@domain/transaction/application/use-cases/settle-occurrence'
import { SettleTransactionUseCase } from '@domain/transaction/application/use-cases/settle-transaction'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { AccessTokenSigner } from '@domain/user/application/services/access-token-signer'
import { Hasher } from '@domain/user/application/services/hasher'
import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'
import { TokenPairIssuer } from '@domain/user/application/services/token-pair-issuer'
import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { EndSessionUseCase } from '@domain/user/application/use-cases/end-session'
import { GetProfileUseCase } from '@domain/user/application/use-cases/get-profile'
import { RefreshSessionUseCase } from '@domain/user/application/use-cases/refresh-session'
import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { UpdateProfileUseCase } from '@domain/user/application/use-cases/update-profile'
import { JwtAuthGuard } from '@infra/auth/jwt-auth-guard'
import { ClockModule } from '@infra/clock/clock.module'
import { CryptographyModule } from '@infra/cryptography/cryptography.module'
import { DatabaseModule } from '@infra/database/database.module'
import { EnvService } from '@infra/env/env.service'
import { AccountGroupController } from '@infra/http/controllers/account-group.controller'
import { AccountController } from '@infra/http/controllers/account.controller'
import { BalanceAdjustmentController } from '@infra/http/controllers/balance-adjustment.controller'
import { BudgetController } from '@infra/http/controllers/budget.controller'
import { CategoryController } from '@infra/http/controllers/category.controller'
import { DashboardController } from '@infra/http/controllers/dashboard.controller'
import { DebitCardController } from '@infra/http/controllers/debit-card.controller'
import { GoalController } from '@infra/http/controllers/goal.controller'
import { HealthController } from '@infra/http/controllers/health.controller'
import { InvoicePaymentController } from '@infra/http/controllers/invoice-payment.controller'
import { InvoiceController } from '@infra/http/controllers/invoice.controller'
import { RecurrenceController } from '@infra/http/controllers/recurrence.controller'
import { RefundController } from '@infra/http/controllers/refund.controller'
import { SessionController } from '@infra/http/controllers/session.controller'
import { TagController } from '@infra/http/controllers/tag.controller'
import { TransactionController } from '@infra/http/controllers/transaction.controller'
import { UserController } from '@infra/http/controllers/user.controller'
import { AllExceptionsFilter } from '@infra/http/filters/all-exceptions-filter'
import { CorsMiddleware } from '@infra/http/middlewares/cors-middleware'
import { HttpsRedirectMiddleware } from '@infra/http/middlewares/https-redirect-middleware'
import { RequestIdMiddleware } from '@infra/http/middlewares/request-id-middleware'
import { SecurityHeadersMiddleware } from '@infra/http/middlewares/security-headers-middleware'

@Module({
  imports: [ClockModule, CryptographyModule, DatabaseModule],
  controllers: [
    HealthController,
    UserController,
    SessionController,
    AccountGroupController,
    AccountController,
    DebitCardController,
    CategoryController,
    TagController,
    TransactionController,
    RecurrenceController,
    RefundController,
    BalanceAdjustmentController,
    GoalController,
    BudgetController,
    InvoiceController,
    InvoicePaymentController,
    DashboardController,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: RegisterUserUseCase,
      useFactory: (usersRepository: UsersRepository, hasher: Hasher) => new RegisterUserUseCase(usersRepository, hasher),
      inject: [UsersRepository, Hasher],
    },
    {
      provide: TokenPairIssuer,
      useFactory: (
        refreshTokensRepository: RefreshTokensRepository,
        accessTokenSigner: AccessTokenSigner,
        refreshTokenGenerator: RefreshTokenGenerator,
        clock: Clock,
        envService: EnvService,
      ) =>
        new TokenPairIssuer(refreshTokensRepository, accessTokenSigner, refreshTokenGenerator, clock, {
          accessTokenSeconds: envService.get('ACCESS_TOKEN_EXPIRES_IN_SECONDS'),
          refreshTokenSeconds: envService.get('REFRESH_TOKEN_EXPIRES_IN_SECONDS'),
        }),
      inject: [RefreshTokensRepository, AccessTokenSigner, RefreshTokenGenerator, Clock, EnvService],
    },
    {
      provide: AuthenticateUserUseCase,
      useFactory: (usersRepository: UsersRepository, hasher: Hasher, tokenPairIssuer: TokenPairIssuer) =>
        new AuthenticateUserUseCase(usersRepository, hasher, tokenPairIssuer),
      inject: [UsersRepository, Hasher, TokenPairIssuer],
    },
    {
      provide: RefreshSessionUseCase,
      useFactory: (
        refreshTokensRepository: RefreshTokensRepository,
        usersRepository: UsersRepository,
        refreshTokenGenerator: RefreshTokenGenerator,
        tokenPairIssuer: TokenPairIssuer,
        clock: Clock,
      ) => new RefreshSessionUseCase(refreshTokensRepository, usersRepository, refreshTokenGenerator, tokenPairIssuer, clock),
      inject: [RefreshTokensRepository, UsersRepository, RefreshTokenGenerator, TokenPairIssuer, Clock],
    },
    {
      provide: EndSessionUseCase,
      useFactory: (refreshTokensRepository: RefreshTokensRepository, refreshTokenGenerator: RefreshTokenGenerator) =>
        new EndSessionUseCase(refreshTokensRepository, refreshTokenGenerator),
      inject: [RefreshTokensRepository, RefreshTokenGenerator],
    },
    {
      provide: GetProfileUseCase,
      useFactory: (usersRepository: UsersRepository) => new GetProfileUseCase(usersRepository),
      inject: [UsersRepository],
    },
    {
      provide: UpdateProfileUseCase,
      useFactory: (usersRepository: UsersRepository) => new UpdateProfileUseCase(usersRepository),
      inject: [UsersRepository],
    },
    {
      provide: CreateAccountGroupUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository) => new CreateAccountGroupUseCase(accountGroupsRepository),
      inject: [AccountGroupsRepository],
    },
    {
      provide: ListAccountGroupsUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository) => new ListAccountGroupsUseCase(accountGroupsRepository),
      inject: [AccountGroupsRepository],
    },
    {
      provide: GetAccountGroupUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository) => new GetAccountGroupUseCase(accountGroupsRepository),
      inject: [AccountGroupsRepository],
    },
    {
      provide: UpdateAccountGroupUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository, accountsRepository: AccountsRepository) =>
        new UpdateAccountGroupUseCase(accountGroupsRepository, accountsRepository),
      inject: [AccountGroupsRepository, AccountsRepository],
    },
    {
      provide: DeleteAccountGroupUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository, accountsRepository: AccountsRepository) =>
        new DeleteAccountGroupUseCase(accountGroupsRepository, accountsRepository),
      inject: [AccountGroupsRepository, AccountsRepository],
    },
    {
      provide: CreateAccountUseCase,
      useFactory: (accountsRepository: AccountsRepository, accountGroupsRepository: AccountGroupsRepository) =>
        new CreateAccountUseCase(accountsRepository, accountGroupsRepository),
      inject: [AccountsRepository, AccountGroupsRepository],
    },
    {
      provide: ListAccountsUseCase,
      useFactory: (accountsRepository: AccountsRepository) => new ListAccountsUseCase(accountsRepository),
      inject: [AccountsRepository],
    },
    {
      provide: GetAccountUseCase,
      useFactory: (accountsRepository: AccountsRepository) => new GetAccountUseCase(accountsRepository),
      inject: [AccountsRepository],
    },
    {
      provide: UpdateAccountUseCase,
      useFactory: (
        accountsRepository: AccountsRepository,
        accountGroupsRepository: AccountGroupsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        invoicesRepository: InvoicesRepository,
        transactionsRepository: TransactionsRepository,
        unitOfWork: UnitOfWork,
        invoicePaymentsRepository: InvoicePaymentsRepository,
      ) =>
        new UpdateAccountUseCase(
          accountsRepository,
          accountGroupsRepository,
          usersRepository,
          clock,
          invoicesRepository,
          transactionsRepository,
          unitOfWork,
          invoicePaymentsRepository,
        ),
      inject: [
        AccountsRepository,
        AccountGroupsRepository,
        UsersRepository,
        Clock,
        InvoicesRepository,
        TransactionsRepository,
        UnitOfWork,
        InvoicePaymentsRepository,
      ],
    },
    {
      provide: ArchiveAccountUseCase,
      useFactory: (
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
        transactionsRepository: TransactionsRepository,
        recurrencesRepository: RecurrencesRepository,
        refundsRepository: RefundsRepository,
        balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
        invoicesRepository: InvoicesRepository,
        invoiceTotalsRepository: InvoiceTotalsRepository,
        invoicePaymentsRepository: InvoicePaymentsRepository,
      ) =>
        new ArchiveAccountUseCase(
          accountsRepository,
          usersRepository,
          clock,
          unitOfWork,
          transactionsRepository,
          recurrencesRepository,
          refundsRepository,
          balanceAdjustmentsRepository,
          invoicesRepository,
          invoiceTotalsRepository,
          invoicePaymentsRepository,
        ),
      inject: [
        AccountsRepository,
        UsersRepository,
        Clock,
        UnitOfWork,
        TransactionsRepository,
        RecurrencesRepository,
        RefundsRepository,
        BalanceAdjustmentsRepository,
        InvoicesRepository,
        InvoiceTotalsRepository,
        InvoicePaymentsRepository,
      ],
    },
    {
      provide: UnarchiveAccountUseCase,
      useFactory: (accountsRepository: AccountsRepository, unitOfWork: UnitOfWork) => new UnarchiveAccountUseCase(accountsRepository, unitOfWork),
      inject: [AccountsRepository, UnitOfWork],
    },
    {
      provide: DeleteAccountUseCase,
      useFactory: (
        accountsRepository: AccountsRepository,
        transactionsRepository: TransactionsRepository,
        recurrencesRepository: RecurrencesRepository,
        invoicePaymentsRepository: InvoicePaymentsRepository,
        balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
        debitCardsRepository: DebitCardsRepository,
        goalsRepository: GoalsRepository,
        invoicesRepository: InvoicesRepository,
        unitOfWork: UnitOfWork,
      ) =>
        new DeleteAccountUseCase(
          accountsRepository,
          transactionsRepository,
          recurrencesRepository,
          invoicePaymentsRepository,
          balanceAdjustmentsRepository,
          debitCardsRepository,
          goalsRepository,
          invoicesRepository,
          unitOfWork,
        ),
      inject: [
        AccountsRepository,
        TransactionsRepository,
        RecurrencesRepository,
        InvoicePaymentsRepository,
        BalanceAdjustmentsRepository,
        DebitCardsRepository,
        GoalsRepository,
        InvoicesRepository,
        UnitOfWork,
      ],
    },
    {
      provide: CreateDebitCardUseCase,
      useFactory: (debitCardsRepository: DebitCardsRepository, accountsRepository: AccountsRepository) =>
        new CreateDebitCardUseCase(debitCardsRepository, accountsRepository),
      inject: [DebitCardsRepository, AccountsRepository],
    },
    {
      provide: ListDebitCardsUseCase,
      useFactory: (debitCardsRepository: DebitCardsRepository) => new ListDebitCardsUseCase(debitCardsRepository),
      inject: [DebitCardsRepository],
    },
    {
      provide: GetDebitCardUseCase,
      useFactory: (debitCardsRepository: DebitCardsRepository) => new GetDebitCardUseCase(debitCardsRepository),
      inject: [DebitCardsRepository],
    },
    {
      provide: UpdateDebitCardUseCase,
      useFactory: (
        debitCardsRepository: DebitCardsRepository,
        accountsRepository: AccountsRepository,
        transactionsRepository: TransactionsRepository,
        recurrencesRepository: RecurrencesRepository,
      ) => new UpdateDebitCardUseCase(debitCardsRepository, accountsRepository, transactionsRepository, recurrencesRepository),
      inject: [DebitCardsRepository, AccountsRepository, TransactionsRepository, RecurrencesRepository],
    },
    {
      provide: ArchiveDebitCardUseCase,
      useFactory: (debitCardsRepository: DebitCardsRepository, clock: Clock) => new ArchiveDebitCardUseCase(debitCardsRepository, clock),
      inject: [DebitCardsRepository, Clock],
    },
    {
      provide: UnarchiveDebitCardUseCase,
      useFactory: (debitCardsRepository: DebitCardsRepository) => new UnarchiveDebitCardUseCase(debitCardsRepository),
      inject: [DebitCardsRepository],
    },
    {
      provide: DeleteDebitCardUseCase,
      useFactory: (debitCardsRepository: DebitCardsRepository, transactionsRepository: TransactionsRepository, recurrencesRepository: RecurrencesRepository) =>
        new DeleteDebitCardUseCase(debitCardsRepository, transactionsRepository, recurrencesRepository),
      inject: [DebitCardsRepository, TransactionsRepository, RecurrencesRepository],
    },
    {
      provide: CreateCategoryUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new CreateCategoryUseCase(categoriesRepository),
      inject: [CategoriesRepository],
    },
    {
      provide: GetCategoryUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new GetCategoryUseCase(categoriesRepository),
      inject: [CategoriesRepository],
    },
    {
      provide: ListCategoriesUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new ListCategoriesUseCase(categoriesRepository),
      inject: [CategoriesRepository],
    },
    {
      provide: UpdateCategoryUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new UpdateCategoryUseCase(categoriesRepository),
      inject: [CategoriesRepository],
    },
    {
      provide: ArchiveCategoryUseCase,
      useFactory: (categoriesRepository: CategoriesRepository, clock: Clock) => new ArchiveCategoryUseCase(categoriesRepository, clock),
      inject: [CategoriesRepository, Clock],
    },
    {
      provide: UnarchiveCategoryUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new UnarchiveCategoryUseCase(categoriesRepository),
      inject: [CategoriesRepository],
    },
    {
      provide: DeleteCategoryUseCase,
      useFactory: (
        categoriesRepository: CategoriesRepository,
        transactionsRepository: TransactionsRepository,
        recurrencesRepository: RecurrencesRepository,
        budgetsRepository: BudgetsRepository,
        unitOfWork: UnitOfWork,
      ) => new DeleteCategoryUseCase(categoriesRepository, transactionsRepository, recurrencesRepository, budgetsRepository, unitOfWork),
      inject: [CategoriesRepository, TransactionsRepository, RecurrencesRepository, BudgetsRepository, UnitOfWork],
    },
    {
      provide: CreateTagUseCase,
      useFactory: (tagsRepository: TagsRepository) => new CreateTagUseCase(tagsRepository),
      inject: [TagsRepository],
    },
    {
      provide: ListTagsUseCase,
      useFactory: (tagsRepository: TagsRepository) => new ListTagsUseCase(tagsRepository),
      inject: [TagsRepository],
    },
    {
      provide: GetTagUseCase,
      useFactory: (tagsRepository: TagsRepository) => new GetTagUseCase(tagsRepository),
      inject: [TagsRepository],
    },
    {
      provide: EditTagUseCase,
      useFactory: (tagsRepository: TagsRepository) => new EditTagUseCase(tagsRepository),
      inject: [TagsRepository],
    },
    {
      provide: DeleteTagUseCase,
      useFactory: (
        tagsRepository: TagsRepository,
        transactionsRepository: TransactionsRepository,
        unitOfWork: UnitOfWork,
        recurrencesRepository: RecurrencesRepository,
      ) => new DeleteTagUseCase(tagsRepository, transactionsRepository, unitOfWork, recurrencesRepository),
      inject: [TagsRepository, TransactionsRepository, UnitOfWork, RecurrencesRepository],
    },
    {
      provide: CreateTransactionUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        accountsRepository: AccountsRepository,
        categoriesRepository: CategoriesRepository,
        debitCardsRepository: DebitCardsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        invoicesRepository: InvoicesRepository,
        unitOfWork: UnitOfWork,
        tagsRepository: TagsRepository,
        recurrencesRepository: RecurrencesRepository,
      ) =>
        new CreateTransactionUseCase(
          transactionsRepository,
          accountsRepository,
          categoriesRepository,
          debitCardsRepository,
          usersRepository,
          clock,
          invoicesRepository,
          unitOfWork,
          tagsRepository,
          recurrencesRepository,
        ),
      inject: [TransactionsRepository, AccountsRepository, CategoriesRepository, DebitCardsRepository, UsersRepository, Clock, InvoicesRepository, UnitOfWork, TagsRepository, RecurrencesRepository],
    },
    {
      provide: CreateTransferUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
        tagsRepository: TagsRepository,
        recurrencesRepository: RecurrencesRepository,
      ) => new CreateTransferUseCase(transactionsRepository, accountsRepository, usersRepository, clock, unitOfWork, tagsRepository, recurrencesRepository),
      inject: [TransactionsRepository, AccountsRepository, UsersRepository, Clock, UnitOfWork, TagsRepository, RecurrencesRepository],
    },
    {
      provide: GetTransactionUseCase,
      useFactory: (transactionsRepository: TransactionsRepository) => new GetTransactionUseCase(transactionsRepository),
      inject: [TransactionsRepository],
    },
    {
      provide: ListTransactionsUseCase,
      useFactory: (transactionsRepository: TransactionsRepository, accountsRepository: AccountsRepository, recurrencesRepository: RecurrencesRepository) =>
        new ListTransactionsUseCase(transactionsRepository, accountsRepository, recurrencesRepository),
      inject: [TransactionsRepository, AccountsRepository, RecurrencesRepository],
    },
    {
      provide: TransactionEditor,
      useFactory: (
        accountsRepository: AccountsRepository,
        categoriesRepository: CategoriesRepository,
        debitCardsRepository: DebitCardsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        invoicesRepository: InvoicesRepository,
        refundsRepository: RefundsRepository,
        tagsRepository: TagsRepository,
      ) =>
        new TransactionEditor(
          accountsRepository,
          categoriesRepository,
          debitCardsRepository,
          usersRepository,
          clock,
          invoicesRepository,
          refundsRepository,
          tagsRepository,
        ),
      inject: [
        AccountsRepository,
        CategoriesRepository,
        DebitCardsRepository,
        UsersRepository,
        Clock,
        InvoicesRepository,
        RefundsRepository,
        TagsRepository,
      ],
    },
    {
      provide: SeriesEditor,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        recurrencesRepository: RecurrencesRepository,
        accountsRepository: AccountsRepository,
        transactionEditor: TransactionEditor,
      ) => new SeriesEditor(transactionsRepository, recurrencesRepository, accountsRepository, transactionEditor),
      inject: [TransactionsRepository, RecurrencesRepository, AccountsRepository, TransactionEditor],
    },
    {
      provide: EditTransactionUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        transactionEditor: TransactionEditor,
        seriesEditor: SeriesEditor,
        unitOfWork: UnitOfWork,
      ) => new EditTransactionUseCase(transactionsRepository, transactionEditor, seriesEditor, unitOfWork),
      inject: [TransactionsRepository, TransactionEditor, SeriesEditor, UnitOfWork],
    },
    {
      provide: EditOccurrenceUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        recurrencesRepository: RecurrencesRepository,
        accountsRepository: AccountsRepository,
        invoicesRepository: InvoicesRepository,
        transactionEditor: TransactionEditor,
        seriesEditor: SeriesEditor,
        unitOfWork: UnitOfWork,
      ) =>
        new EditOccurrenceUseCase(
          { transactionsRepository, recurrencesRepository, accountsRepository, invoicesRepository },
          transactionEditor,
          seriesEditor,
          unitOfWork,
        ),
      inject: [
        TransactionsRepository,
        RecurrencesRepository,
        AccountsRepository,
        InvoicesRepository,
        TransactionEditor,
        SeriesEditor,
        UnitOfWork,
      ],
    },
    {
      provide: SeriesRemover,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        recurrencesRepository: RecurrencesRepository,
        refundsRepository: RefundsRepository,
        accountsRepository: AccountsRepository,
      ) => new SeriesRemover(transactionsRepository, recurrencesRepository, refundsRepository, accountsRepository),
      inject: [TransactionsRepository, RecurrencesRepository, RefundsRepository, AccountsRepository],
    },
    {
      provide: DeleteTransactionUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        seriesRemover: SeriesRemover,
        unitOfWork: UnitOfWork,
      ) => new DeleteTransactionUseCase(transactionsRepository, refundsRepository, seriesRemover, unitOfWork),
      inject: [TransactionsRepository, RefundsRepository, SeriesRemover, UnitOfWork],
    },
    {
      provide: DeleteOccurrenceUseCase,
      useFactory: (
        recurrencesRepository: RecurrencesRepository,
        accountsRepository: AccountsRepository,
        seriesRemover: SeriesRemover,
        unitOfWork: UnitOfWork,
      ) => new DeleteOccurrenceUseCase({ recurrencesRepository, accountsRepository }, seriesRemover, unitOfWork),
      inject: [RecurrencesRepository, AccountsRepository, SeriesRemover, UnitOfWork],
    },
    {
      provide: SettleTransactionUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
        accountsRepository: AccountsRepository,
        invoicesRepository: InvoicesRepository,
      ) => new SettleTransactionUseCase(transactionsRepository, usersRepository, clock, unitOfWork, accountsRepository, invoicesRepository),
      inject: [TransactionsRepository, UsersRepository, Clock, UnitOfWork, AccountsRepository, InvoicesRepository],
    },
    {
      provide: SettleOccurrenceUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        recurrencesRepository: RecurrencesRepository,
        accountsRepository: AccountsRepository,
        invoicesRepository: InvoicesRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
      ) =>
        new SettleOccurrenceUseCase(
          { transactionsRepository, recurrencesRepository, accountsRepository, invoicesRepository },
          usersRepository,
          clock,
          unitOfWork,
        ),
      inject: [TransactionsRepository, RecurrencesRepository, AccountsRepository, InvoicesRepository, UsersRepository, Clock, UnitOfWork],
    },
    {
      provide: RevertTransactionUseCase,
      useFactory: (transactionsRepository: TransactionsRepository, refundsRepository: RefundsRepository, unitOfWork: UnitOfWork) =>
        new RevertTransactionUseCase(transactionsRepository, refundsRepository, unitOfWork),
      inject: [TransactionsRepository, RefundsRepository, UnitOfWork],
    },
    {
      provide: GetAccountBalanceUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
        invoicePaymentsRepository: InvoicePaymentsRepository,
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        recurrencesRepository: RecurrencesRepository,
      ) =>
        new GetAccountBalanceUseCase(
          transactionsRepository,
          refundsRepository,
          balanceAdjustmentsRepository,
          invoicePaymentsRepository,
          accountsRepository,
          usersRepository,
          clock,
          recurrencesRepository,
        ),
      inject: [
        TransactionsRepository,
        RefundsRepository,
        BalanceAdjustmentsRepository,
        InvoicePaymentsRepository,
        AccountsRepository,
        UsersRepository,
        Clock,
        RecurrencesRepository,
      ],
    },
    {
      provide: EndAccountRecurrencesUseCase,
      useFactory: (
        recurrencesRepository: RecurrencesRepository,
        transactionsRepository: TransactionsRepository,
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
      ) => new EndAccountRecurrencesUseCase(recurrencesRepository, transactionsRepository, accountsRepository, usersRepository, clock, unitOfWork),
      inject: [RecurrencesRepository, TransactionsRepository, AccountsRepository, UsersRepository, Clock, UnitOfWork],
    },
    {
      provide: RegisterBalanceAdjustmentUseCase,
      useFactory: (
        balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        invoicePaymentsRepository: InvoicePaymentsRepository,
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
      ) =>
        new RegisterBalanceAdjustmentUseCase(
          balanceAdjustmentsRepository,
          transactionsRepository,
          refundsRepository,
          invoicePaymentsRepository,
          accountsRepository,
          usersRepository,
          clock,
          unitOfWork,
        ),
      inject: [
        BalanceAdjustmentsRepository,
        TransactionsRepository,
        RefundsRepository,
        InvoicePaymentsRepository,
        AccountsRepository,
        UsersRepository,
        Clock,
        UnitOfWork,
      ],
    },
    {
      provide: EditBalanceAdjustmentUseCase,
      useFactory: (balanceAdjustmentsRepository: BalanceAdjustmentsRepository) => new EditBalanceAdjustmentUseCase(balanceAdjustmentsRepository),
      inject: [BalanceAdjustmentsRepository],
    },
    {
      provide: DeleteBalanceAdjustmentUseCase,
      useFactory: (balanceAdjustmentsRepository: BalanceAdjustmentsRepository) => new DeleteBalanceAdjustmentUseCase(balanceAdjustmentsRepository),
      inject: [BalanceAdjustmentsRepository],
    },
    {
      provide: GoalProgressCalculator,
      useFactory: (
        accountsRepository: AccountsRepository,
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
        invoicePaymentsRepository: InvoicePaymentsRepository,
      ) =>
        new GoalProgressCalculator(accountsRepository, {
          transactionsRepository,
          refundsRepository,
          balanceAdjustmentsRepository,
          invoicePaymentsRepository,
        }),
      inject: [AccountsRepository, TransactionsRepository, RefundsRepository, BalanceAdjustmentsRepository, InvoicePaymentsRepository],
    },
    {
      provide: CreateGoalUseCase,
      useFactory: (goalsRepository: GoalsRepository, accountsRepository: AccountsRepository, goalProgressCalculator: GoalProgressCalculator) =>
        new CreateGoalUseCase(goalsRepository, accountsRepository, goalProgressCalculator),
      inject: [GoalsRepository, AccountsRepository, GoalProgressCalculator],
    },
    {
      provide: EditGoalUseCase,
      useFactory: (goalsRepository: GoalsRepository, accountsRepository: AccountsRepository, goalProgressCalculator: GoalProgressCalculator) =>
        new EditGoalUseCase(goalsRepository, accountsRepository, goalProgressCalculator),
      inject: [GoalsRepository, AccountsRepository, GoalProgressCalculator],
    },
    {
      provide: GetGoalUseCase,
      useFactory: (goalsRepository: GoalsRepository, goalProgressCalculator: GoalProgressCalculator) =>
        new GetGoalUseCase(goalsRepository, goalProgressCalculator),
      inject: [GoalsRepository, GoalProgressCalculator],
    },
    {
      provide: ListGoalsUseCase,
      useFactory: (goalsRepository: GoalsRepository, goalProgressCalculator: GoalProgressCalculator) =>
        new ListGoalsUseCase(goalsRepository, goalProgressCalculator),
      inject: [GoalsRepository, GoalProgressCalculator],
    },
    {
      provide: DeleteGoalUseCase,
      useFactory: (goalsRepository: GoalsRepository) => new DeleteGoalUseCase(goalsRepository),
      inject: [GoalsRepository],
    },
    {
      provide: CreateBudgetUseCase,
      useFactory: (budgetsRepository: BudgetsRepository, categoriesRepository: CategoriesRepository, usersRepository: UsersRepository, clock: Clock) =>
        new CreateBudgetUseCase(budgetsRepository, categoriesRepository, usersRepository, clock),
      inject: [BudgetsRepository, CategoriesRepository, UsersRepository, Clock],
    },
    {
      provide: ListBudgetsUseCase,
      useFactory: (budgetsRepository: BudgetsRepository, usersRepository: UsersRepository, clock: Clock) =>
        new ListBudgetsUseCase(budgetsRepository, usersRepository, clock),
      inject: [BudgetsRepository, UsersRepository, Clock],
    },
    {
      provide: ListBudgetConsumptionUseCase,
      useFactory: (
        budgetsRepository: BudgetsRepository,
        categoriesRepository: CategoriesRepository,
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        recurrencesRepository: RecurrencesRepository,
        usersRepository: UsersRepository,
        clock: Clock,
      ) =>
        new ListBudgetConsumptionUseCase(
          budgetsRepository,
          categoriesRepository,
          { transactionsRepository, refundsRepository, recurrencesRepository },
          usersRepository,
          clock,
        ),
      inject: [BudgetsRepository, CategoriesRepository, TransactionsRepository, RefundsRepository, RecurrencesRepository, UsersRepository, Clock],
    },
    {
      provide: GetBudgetUseCase,
      useFactory: (budgetsRepository: BudgetsRepository, usersRepository: UsersRepository, clock: Clock) =>
        new GetBudgetUseCase(budgetsRepository, usersRepository, clock),
      inject: [BudgetsRepository, UsersRepository, Clock],
    },
    {
      provide: EditBudgetUseCase,
      useFactory: (budgetsRepository: BudgetsRepository, categoriesRepository: CategoriesRepository, usersRepository: UsersRepository, clock: Clock, unitOfWork: UnitOfWork) =>
        new EditBudgetUseCase(budgetsRepository, categoriesRepository, usersRepository, clock, unitOfWork),
      inject: [BudgetsRepository, CategoriesRepository, UsersRepository, Clock, UnitOfWork],
    },
    {
      provide: ChangeBudgetLimitUseCase,
      useFactory: (budgetsRepository: BudgetsRepository, usersRepository: UsersRepository, clock: Clock, unitOfWork: UnitOfWork) =>
        new ChangeBudgetLimitUseCase(budgetsRepository, usersRepository, clock, unitOfWork),
      inject: [BudgetsRepository, UsersRepository, Clock, UnitOfWork],
    },
    {
      provide: ChangeBudgetMonthLimitUseCase,
      useFactory: (budgetsRepository: BudgetsRepository, unitOfWork: UnitOfWork) =>
        new ChangeBudgetMonthLimitUseCase(budgetsRepository, unitOfWork),
      inject: [BudgetsRepository, UnitOfWork],
    },
    {
      provide: DeleteBudgetUseCase,
      useFactory: (budgetsRepository: BudgetsRepository, unitOfWork: UnitOfWork) =>
        new DeleteBudgetUseCase(budgetsRepository, unitOfWork),
      inject: [BudgetsRepository, UnitOfWork],
    },
    {
      provide: RegisterRefundUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
        accountsRepository: AccountsRepository,
        invoicesRepository: InvoicesRepository,
      ) => new RegisterRefundUseCase(transactionsRepository, refundsRepository, usersRepository, clock, unitOfWork, accountsRepository, invoicesRepository),
      inject: [TransactionsRepository, RefundsRepository, UsersRepository, Clock, UnitOfWork, AccountsRepository, InvoicesRepository],
    },
    {
      provide: ListInvoicesUseCase,
      useFactory: (
        invoicesRepository: InvoicesRepository,
        invoiceTotalsRepository: InvoiceTotalsRepository,
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        invoicePaymentsRepository: InvoicePaymentsRepository,
        recurrencesRepository: RecurrencesRepository,
      ) =>
        new ListInvoicesUseCase(
          invoicesRepository,
          invoiceTotalsRepository,
          accountsRepository,
          usersRepository,
          clock,
          invoicePaymentsRepository,
          recurrencesRepository,
        ),
      inject: [
        InvoicesRepository,
        InvoiceTotalsRepository,
        AccountsRepository,
        UsersRepository,
        Clock,
        InvoicePaymentsRepository,
        RecurrencesRepository,
      ],
    },
    {
      provide: GetAvailableLimitUseCase,
      useFactory: (
        invoicesRepository: InvoicesRepository,
        invoiceTotalsRepository: InvoiceTotalsRepository,
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        invoicePaymentsRepository: InvoicePaymentsRepository,
        recurrencesRepository: RecurrencesRepository,
      ) =>
        new GetAvailableLimitUseCase(
          invoicesRepository,
          invoiceTotalsRepository,
          accountsRepository,
          usersRepository,
          clock,
          invoicePaymentsRepository,
          recurrencesRepository,
        ),
      inject: [
        InvoicesRepository,
        InvoiceTotalsRepository,
        AccountsRepository,
        UsersRepository,
        Clock,
        InvoicePaymentsRepository,
        RecurrencesRepository,
      ],
    },
    {
      provide: GetInvoiceUseCase,
      useFactory: (
        invoicesRepository: InvoicesRepository,
        invoiceTotalsRepository: InvoiceTotalsRepository,
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        invoicePaymentsRepository: InvoicePaymentsRepository,
        recurrencesRepository: RecurrencesRepository,
      ) =>
        new GetInvoiceUseCase(
          invoicesRepository,
          invoiceTotalsRepository,
          transactionsRepository,
          refundsRepository,
          usersRepository,
          clock,
          invoicePaymentsRepository,
          recurrencesRepository,
        ),
      inject: [
        InvoicesRepository,
        InvoiceTotalsRepository,
        TransactionsRepository,
        RefundsRepository,
        UsersRepository,
        Clock,
        InvoicePaymentsRepository,
        RecurrencesRepository,
      ],
    },
    {
      provide: RegisterInvoicePaymentUseCase,
      useFactory: (
        invoicesRepository: InvoicesRepository,
        invoicePaymentsRepository: InvoicePaymentsRepository,
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
        unitOfWork: UnitOfWork,
      ) => new RegisterInvoicePaymentUseCase(invoicesRepository, invoicePaymentsRepository, accountsRepository, usersRepository, clock, unitOfWork),
      inject: [InvoicesRepository, InvoicePaymentsRepository, AccountsRepository, UsersRepository, Clock, UnitOfWork],
    },
    {
      provide: EditInvoicePaymentUseCase,
      useFactory: (
        invoicePaymentsRepository: InvoicePaymentsRepository,
        accountsRepository: AccountsRepository,
        usersRepository: UsersRepository,
        clock: Clock,
      ) => new EditInvoicePaymentUseCase(invoicePaymentsRepository, accountsRepository, usersRepository, clock),
      inject: [InvoicePaymentsRepository, AccountsRepository, UsersRepository, Clock],
    },
    {
      provide: DeleteInvoicePaymentUseCase,
      useFactory: (invoicePaymentsRepository: InvoicePaymentsRepository) => new DeleteInvoicePaymentUseCase(invoicePaymentsRepository),
      inject: [InvoicePaymentsRepository],
    },
    {
      provide: GetMonthlyTotalsUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        recurrencesRepository: RecurrencesRepository,
        usersRepository: UsersRepository,
        clock: Clock,
      ) => new GetMonthlyTotalsUseCase(transactionsRepository, refundsRepository, recurrencesRepository, usersRepository, clock),
      inject: [TransactionsRepository, RefundsRepository, RecurrencesRepository, UsersRepository, Clock],
    },
    {
      provide: GetCashFlowProjectionUseCase,
      useFactory: (
        accountsRepository: AccountsRepository,
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
        invoicePaymentsRepository: InvoicePaymentsRepository,
        invoicesRepository: InvoicesRepository,
        invoiceTotalsRepository: InvoiceTotalsRepository,
        recurrencesRepository: RecurrencesRepository,
        usersRepository: UsersRepository,
        clock: Clock,
      ) =>
        new GetCashFlowProjectionUseCase(
          accountsRepository,
          transactionsRepository,
          { transactionsRepository, refundsRepository, balanceAdjustmentsRepository, invoicePaymentsRepository },
          invoicesRepository,
          { invoiceTotalsRepository, invoicePaymentsRepository, recurrencesRepository },
          usersRepository,
          clock,
        ),
      inject: [
        AccountsRepository,
        TransactionsRepository,
        RefundsRepository,
        BalanceAdjustmentsRepository,
        InvoicePaymentsRepository,
        InvoicesRepository,
        InvoiceTotalsRepository,
        RecurrencesRepository,
        UsersRepository,
        Clock,
      ],
    },
    {
      provide: GetMonthlyEvolutionUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        recurrencesRepository: RecurrencesRepository,
        usersRepository: UsersRepository,
        clock: Clock,
      ) => new GetMonthlyEvolutionUseCase(transactionsRepository, refundsRepository, recurrencesRepository, usersRepository, clock),
      inject: [TransactionsRepository, RefundsRepository, RecurrencesRepository, UsersRepository, Clock],
    },
    {
      provide: GetCategorySpendingUseCase,
      useFactory: (
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        recurrencesRepository: RecurrencesRepository,
        categoriesRepository: CategoriesRepository,
        usersRepository: UsersRepository,
        clock: Clock,
      ) =>
        new GetCategorySpendingUseCase(transactionsRepository, refundsRepository, recurrencesRepository, categoriesRepository, usersRepository, clock),
      inject: [TransactionsRepository, RefundsRepository, RecurrencesRepository, CategoriesRepository, UsersRepository, Clock],
    },
    {
      provide: GetConsolidatedBalanceUseCase,
      useFactory: (
        accountsRepository: AccountsRepository,
        transactionsRepository: TransactionsRepository,
        refundsRepository: RefundsRepository,
        balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
        invoicePaymentsRepository: InvoicePaymentsRepository,
      ) =>
        new GetConsolidatedBalanceUseCase(accountsRepository, {
          transactionsRepository,
          refundsRepository,
          balanceAdjustmentsRepository,
          invoicePaymentsRepository,
        }),
      inject: [AccountsRepository, TransactionsRepository, RefundsRepository, BalanceAdjustmentsRepository, InvoicePaymentsRepository],
    },
  ],
})
export class HttpModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorsMiddleware, SecurityHeadersMiddleware, RequestIdMiddleware, HttpsRedirectMiddleware).forRoutes('*')
  }
}
