import { Module } from '@nestjs/common'

import { UnitOfWork } from '@core/unit-of-work'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { DRIZZLE_CLIENT } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleUnitOfWork } from '@infra/database/drizzle/drizzle-unit-of-work'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleAccountGroupsRepository } from '@infra/database/drizzle/repositories/drizzle-account-groups-repository'
import { DrizzleAccountsRepository } from '@infra/database/drizzle/repositories/drizzle-accounts-repository'
import { DrizzleBalanceAdjustmentsRepository } from '@infra/database/drizzle/repositories/drizzle-balance-adjustments-repository'
import { DrizzleBudgetsRepository } from '@infra/database/drizzle/repositories/drizzle-budgets-repository'
import { DrizzleCategoriesRepository } from '@infra/database/drizzle/repositories/drizzle-categories-repository'
import { DrizzleDebitCardsRepository } from '@infra/database/drizzle/repositories/drizzle-debit-cards-repository'
import { DrizzleGoalsRepository } from '@infra/database/drizzle/repositories/drizzle-goals-repository'
import { DrizzleInvoicePaymentsRepository } from '@infra/database/drizzle/repositories/drizzle-invoice-payments-repository'
import { DrizzleInvoiceTotalsRepository } from '@infra/database/drizzle/repositories/drizzle-invoice-totals-repository'
import { DrizzleInvoicesRepository } from '@infra/database/drizzle/repositories/drizzle-invoices-repository'
import { DrizzleRecurrencesRepository } from '@infra/database/drizzle/repositories/drizzle-recurrences-repository'
import { DrizzleRefundsRepository } from '@infra/database/drizzle/repositories/drizzle-refunds-repository'
import { DrizzleRefreshTokensRepository } from '@infra/database/drizzle/repositories/drizzle-refresh-tokens-repository'
import { DrizzleTagsRepository } from '@infra/database/drizzle/repositories/drizzle-tags-repository'
import { DrizzleTransactionsRepository } from '@infra/database/drizzle/repositories/drizzle-transactions-repository'
import { DrizzleUsersRepository } from '@infra/database/drizzle/repositories/drizzle-users-repository'
import { EnvModule } from '@infra/env/env.module'

@Module({
  imports: [EnvModule],
  providers: [
    DrizzleService,
    { provide: DRIZZLE_CLIENT, useFactory: (drizzle: DrizzleService) => drizzle.db, inject: [DrizzleService] },
    { provide: UnitOfWork, useClass: DrizzleUnitOfWork },
    { provide: UsersRepository, useClass: DrizzleUsersRepository },
    { provide: RefreshTokensRepository, useClass: DrizzleRefreshTokensRepository },
    { provide: AccountGroupsRepository, useClass: DrizzleAccountGroupsRepository },
    { provide: AccountsRepository, useClass: DrizzleAccountsRepository },
    { provide: DebitCardsRepository, useClass: DrizzleDebitCardsRepository },
    { provide: CategoriesRepository, useClass: DrizzleCategoriesRepository },
    { provide: TagsRepository, useClass: DrizzleTagsRepository },
    { provide: TransactionsRepository, useClass: DrizzleTransactionsRepository },
    { provide: InvoicesRepository, useClass: DrizzleInvoicesRepository },
    { provide: InvoiceTotalsRepository, useClass: DrizzleInvoiceTotalsRepository },
    { provide: InvoicePaymentsRepository, useClass: DrizzleInvoicePaymentsRepository },
    { provide: RefundsRepository, useClass: DrizzleRefundsRepository },
    { provide: BalanceAdjustmentsRepository, useClass: DrizzleBalanceAdjustmentsRepository },
    { provide: RecurrencesRepository, useClass: DrizzleRecurrencesRepository },
    { provide: GoalsRepository, useClass: DrizzleGoalsRepository },
    { provide: BudgetsRepository, useClass: DrizzleBudgetsRepository },
  ],
  exports: [
    DrizzleService,
    DRIZZLE_CLIENT,
    UnitOfWork,
    UsersRepository,
    RefreshTokensRepository,
    AccountGroupsRepository,
    AccountsRepository,
    DebitCardsRepository,
    CategoriesRepository,
    TagsRepository,
    TransactionsRepository,
    InvoicesRepository,
    InvoiceTotalsRepository,
    InvoicePaymentsRepository,
    RefundsRepository,
    BalanceAdjustmentsRepository,
    RecurrencesRepository,
    GoalsRepository,
    BudgetsRepository,
  ],
})
export class DatabaseModule {}
