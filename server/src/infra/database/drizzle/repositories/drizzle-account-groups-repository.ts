import { Injectable } from '@nestjs/common'
import { and, asc, eq, sql } from 'drizzle-orm'

import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleAccountGroupMapper } from '@infra/database/drizzle/mappers/drizzle-account-group-mapper'
import { accountGroups } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleAccountGroupsRepository extends AccountGroupsRepository {
  constructor(private readonly drizzle: DrizzleService) {
    super()
  }

  async create(accountGroup: AccountGroup): Promise<void> {
    await this.drizzle.db.insert(accountGroups).values(DrizzleAccountGroupMapper.toPersistence(accountGroup))
  }

  async save(accountGroup: AccountGroup): Promise<void> {
    await this.drizzle.db
      .update(accountGroups)
      .set(DrizzleAccountGroupMapper.toPersistence(accountGroup))
      .where(eq(accountGroups.id, accountGroup.id.toString()))
  }

  async delete(accountGroup: AccountGroup): Promise<void> {
    await this.drizzle.db.delete(accountGroups).where(eq(accountGroups.id, accountGroup.id.toString()))
  }

  async findById(id: string): Promise<AccountGroup | null> {
    const [record] = await this.drizzle.db.select().from(accountGroups).where(eq(accountGroups.id, id))

    return record ? DrizzleAccountGroupMapper.toDomain(record) : null
  }

  async findByOwnerIdAndName(ownerId: string, name: string): Promise<AccountGroup | null> {
    const [record] = await this.drizzle.db
      .select()
      .from(accountGroups)
      .where(and(eq(accountGroups.ownerId, ownerId), eq(sql`lower(${accountGroups.name})`, sql`lower(${name})`)))

    return record ? DrizzleAccountGroupMapper.toDomain(record) : null
  }

  async findManyByOwnerId(ownerId: string): Promise<AccountGroup[]> {
    const records = await this.drizzle.db
      .select()
      .from(accountGroups)
      .where(eq(accountGroups.ownerId, ownerId))
      .orderBy(asc(accountGroups.createdAt), asc(accountGroups.id))

    return records.map(record => DrizzleAccountGroupMapper.toDomain(record))
  }
}
