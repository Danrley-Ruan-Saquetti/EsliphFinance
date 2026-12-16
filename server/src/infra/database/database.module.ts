import { Module } from '@nestjs/common'

import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleAccountGroupsRepository } from '@infra/database/drizzle/repositories/drizzle-account-groups-repository'
import { DrizzleCategoriesRepository } from '@infra/database/drizzle/repositories/drizzle-categories-repository'
import { DrizzleRefreshTokensRepository } from '@infra/database/drizzle/repositories/drizzle-refresh-tokens-repository'
import { DrizzleTagsRepository } from '@infra/database/drizzle/repositories/drizzle-tags-repository'
import { DrizzleUsersRepository } from '@infra/database/drizzle/repositories/drizzle-users-repository'
import { EnvModule } from '@infra/env/env.module'

@Module({
  imports: [EnvModule],
  providers: [
    DrizzleService,
    { provide: UsersRepository, useClass: DrizzleUsersRepository },
    { provide: RefreshTokensRepository, useClass: DrizzleRefreshTokensRepository },
    { provide: AccountGroupsRepository, useClass: DrizzleAccountGroupsRepository },
    { provide: CategoriesRepository, useClass: DrizzleCategoriesRepository },
    { provide: TagsRepository, useClass: DrizzleTagsRepository },
  ],
  exports: [DrizzleService, UsersRepository, RefreshTokensRepository, AccountGroupsRepository, CategoriesRepository, TagsRepository],
})
export class DatabaseModule {}
