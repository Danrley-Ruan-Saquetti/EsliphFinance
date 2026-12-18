import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { eq } from 'drizzle-orm'

import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { User } from '@domain/user/enterprise/entities/user'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleUserMapper } from '@infra/database/drizzle/mappers/drizzle-user-mapper'
import { users } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleUsersRepository extends UsersRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(user: User): Promise<void> {
    await this.txHost.tx.insert(users).values(DrizzleUserMapper.toPersistence(user))
  }

  async save(user: User): Promise<void> {
    await this.txHost.tx.update(users).set(DrizzleUserMapper.toPersistence(user)).where(eq(users.id, user.id.toString()))
  }

  async findById(id: string): Promise<User | null> {
    const [record] = await this.txHost.tx.select().from(users).where(eq(users.id, id))

    return record ? DrizzleUserMapper.toDomain(record) : null
  }

  async findByEmail(email: string): Promise<User | null> {
    const [record] = await this.txHost.tx.select().from(users).where(eq(users.email, email))

    return record ? DrizzleUserMapper.toDomain(record) : null
  }
}
