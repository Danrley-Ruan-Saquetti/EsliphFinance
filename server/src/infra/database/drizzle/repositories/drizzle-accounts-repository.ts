import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, sql } from 'drizzle-orm'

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

  async save(account: Account): Promise<void> {
    await this.txHost.tx.update(accounts).set(DrizzleAccountMapper.toPersistence(account)).where(eq(accounts.id, account.id.toString()))
  }

  async delete(account: Account): Promise<void> {
    await this.txHost.tx.delete(accounts).where(eq(accounts.id, account.id.toString()))
  }

  async findById(id: string): Promise<Account | null> {
    const [record] = await this.txHost.tx.select().from(accounts).where(eq(accounts.id, id))

    return record ? DrizzleAccountMapper.toDomain(record) : null
  }

  async findByIdForUpdate(id: string): Promise<Account | null> {
    const [record] = await this.txHost.tx.select().from(accounts).where(eq(accounts.id, id)).for('update')

    return record ? DrizzleAccountMapper.toDomain(record) : null
  }

  async findByIdForNoKeyUpdate(id: string): Promise<Account | null> {
    const [record] = await this.txHost.tx.select().from(accounts).where(eq(accounts.id, id)).for('no key update')

    return record ? DrizzleAccountMapper.toDomain(record) : null
  }

  async findByOwnerIdAndName(ownerId: string, name: string): Promise<Account | null> {
    const [record] = await this.txHost.tx
      .select()
      .from(accounts)
      .where(and(eq(accounts.ownerId, ownerId), eq(sql`lower(${accounts.name})`, sql`lower(${name})`)))

    return record ? DrizzleAccountMapper.toDomain(record) : null
  }

  async existsByGroupId(groupId: string): Promise<boolean> {
    const records = await this.txHost.tx.select({ id: accounts.id }).from(accounts).where(eq(accounts.groupId, groupId)).limit(1)

    return records.length > 0
  }

  async findManyByOwnerId(ownerId: string): Promise<Account[]> {
    const records = await this.txHost.tx
      .select()
      .from(accounts)
      .where(eq(accounts.ownerId, ownerId))
      .orderBy(asc(accounts.createdAt), asc(accounts.id))

    return records.map(record => DrizzleAccountMapper.toDomain(record))
  }
}
