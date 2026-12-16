import { Module } from '@nestjs/common'

import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleCategoriesRepository } from '@infra/database/drizzle/repositories/drizzle-categories-repository'
import { DrizzleRefreshTokensRepository } from '@infra/database/drizzle/repositories/drizzle-refresh-tokens-repository'
import { DrizzleUsersRepository } from '@infra/database/drizzle/repositories/drizzle-users-repository'
import { EnvModule } from '@infra/env/env.module'

@Module({
  imports: [EnvModule],
  providers: [
    DrizzleService,
    { provide: UsersRepository, useClass: DrizzleUsersRepository },
    { provide: RefreshTokensRepository, useClass: DrizzleRefreshTokensRepository },
    { provide: CategoriesRepository, useClass: DrizzleCategoriesRepository },
  ],
  exports: [DrizzleService, UsersRepository, RefreshTokensRepository, CategoriesRepository],
})
export class DatabaseModule {}
