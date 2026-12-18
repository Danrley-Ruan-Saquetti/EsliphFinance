import { Module } from '@nestjs/common'

import { UnitOfWork } from '@core/unit-of-work'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { DRIZZLE_CLIENT } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleUnitOfWork } from '@infra/database/drizzle/drizzle-unit-of-work'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleAccountGroupsRepository } from '@infra/database/drizzle/repositories/drizzle-account-groups-repository'
import { DrizzleAccountsRepository } from '@infra/database/drizzle/repositories/drizzle-accounts-repository'
import { DrizzleCategoriesRepository } from '@infra/database/drizzle/repositories/drizzle-categories-repository'
import { DrizzleDebitCardsRepository } from '@infra/database/drizzle/repositories/drizzle-debit-cards-repository'
import { DrizzleInvoicesRepository } from '@infra/database/drizzle/repositories/drizzle-invoices-repository'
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
  ],
})
export class DatabaseModule {}
