import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, sql } from 'drizzle-orm'

import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleAccountGroupMapper } from '@infra/database/drizzle/mappers/drizzle-account-group-mapper'
import { accountGroups } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleAccountGroupsRepository extends AccountGroupsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(accountGroup: AccountGroup): Promise<void> {
    await this.txHost.tx.insert(accountGroups).values(DrizzleAccountGroupMapper.toPersistence(accountGroup))
  }

  async save(accountGroup: AccountGroup): Promise<void> {
    await this.txHost.tx
      .update(accountGroups)
      .set(DrizzleAccountGroupMapper.toPersistence(accountGroup))
      .where(eq(accountGroups.id, accountGroup.id.toString()))
  }

  async delete(accountGroup: AccountGroup): Promise<void> {
    await this.txHost.tx.delete(accountGroups).where(eq(accountGroups.id, accountGroup.id.toString()))
  }

  async findById(id: string): Promise<AccountGroup | null> {
    const [record] = await this.txHost.tx.select().from(accountGroups).where(eq(accountGroups.id, id))

    return record ? DrizzleAccountGroupMapper.toDomain(record) : null
  }

  async findByOwnerIdAndName(ownerId: string, name: string): Promise<AccountGroup | null> {
    const [record] = await this.txHost.tx
      .select()
      .from(accountGroups)
      .where(and(eq(accountGroups.ownerId, ownerId), eq(sql`lower(${accountGroups.name})`, sql`lower(${name})`)))

    return record ? DrizzleAccountGroupMapper.toDomain(record) : null
  }

  async findManyByOwnerId(ownerId: string): Promise<AccountGroup[]> {
    const records = await this.txHost.tx
      .select()
      .from(accountGroups)
      .where(eq(accountGroups.ownerId, ownerId))
      .orderBy(asc(accountGroups.createdAt), asc(accountGroups.id))

    return records.map(record => DrizzleAccountGroupMapper.toDomain(record))
  }
}
