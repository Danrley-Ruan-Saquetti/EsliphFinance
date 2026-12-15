import { Module } from '@nestjs/common'

import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleUsersRepository } from '@infra/database/drizzle/repositories/drizzle-users-repository'
import { EnvModule } from '@infra/env/env.module'

@Module({
  imports: [EnvModule],
  providers: [DrizzleService, { provide: UsersRepository, useClass: DrizzleUsersRepository }],
  exports: [DrizzleService, UsersRepository],
})
export class DatabaseModule {}
