import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'

import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { Tag } from '@domain/tag/enterprise/entities/tag'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleTagMapper } from '@infra/database/drizzle/mappers/drizzle-tag-mapper'
import { tags } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleTagsRepository extends TagsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(tag: Tag): Promise<void> {
    await this.txHost.tx.insert(tags).values(DrizzleTagMapper.toPersistence(tag))
  }

  async save(tag: Tag): Promise<void> {
    await this.txHost.tx.update(tags).set(DrizzleTagMapper.toPersistence(tag)).where(eq(tags.id, tag.id.toString()))
  }

  async delete(tag: Tag): Promise<void> {
    await this.txHost.tx.delete(tags).where(eq(tags.id, tag.id.toString()))
  }

  async findById(id: string): Promise<Tag | null> {
    const [record] = await this.txHost.tx.select().from(tags).where(eq(tags.id, id))

    return record ? DrizzleTagMapper.toDomain(record) : null
  }

  async findManyByIds(ids: string[]): Promise<Tag[]> {
    if (ids.length === 0) {
      return []
    }

    const records = await this.txHost.tx.select().from(tags).where(inArray(tags.id, ids))

    return records.map(record => DrizzleTagMapper.toDomain(record))
  }

  async findByOwnerIdAndName(ownerId: string, name: string): Promise<Tag | null> {
    const [record] = await this.txHost.tx
      .select()
      .from(tags)
      .where(and(eq(tags.ownerId, ownerId), eq(sql`lower(${tags.name})`, name.toLowerCase())))

    return record ? DrizzleTagMapper.toDomain(record) : null
  }

  async findManyByOwnerId(ownerId: string): Promise<Tag[]> {
    const records = await this.txHost.tx.select().from(tags).where(eq(tags.ownerId, ownerId)).orderBy(asc(tags.createdAt), asc(tags.id))

    return records.map(record => DrizzleTagMapper.toDomain(record))
  }
}
