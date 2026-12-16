import { Injectable } from '@nestjs/common'
import { and, asc, eq, sql } from 'drizzle-orm'

import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { Tag } from '@domain/tag/enterprise/entities/tag'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleTagMapper } from '@infra/database/drizzle/mappers/drizzle-tag-mapper'
import { tags } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleTagsRepository extends TagsRepository {
  constructor(private readonly drizzle: DrizzleService) {
    super()
  }

  async create(tag: Tag): Promise<void> {
    await this.drizzle.db.insert(tags).values(DrizzleTagMapper.toPersistence(tag))
  }

  async save(tag: Tag): Promise<void> {
    await this.drizzle.db.update(tags).set(DrizzleTagMapper.toPersistence(tag)).where(eq(tags.id, tag.id.toString()))
  }

  async delete(tag: Tag): Promise<void> {
    await this.drizzle.db.delete(tags).where(eq(tags.id, tag.id.toString()))
  }

  async findById(id: string): Promise<Tag | null> {
    const [record] = await this.drizzle.db.select().from(tags).where(eq(tags.id, id))

    return record ? DrizzleTagMapper.toDomain(record) : null
  }

  async findByOwnerIdAndName(ownerId: string, name: string): Promise<Tag | null> {
    const [record] = await this.drizzle.db
      .select()
      .from(tags)
      .where(and(eq(tags.ownerId, ownerId), eq(sql`lower(${tags.name})`, name.toLowerCase())))

    return record ? DrizzleTagMapper.toDomain(record) : null
  }

  async findManyByOwnerId(ownerId: string): Promise<Tag[]> {
    const records = await this.drizzle.db.select().from(tags).where(eq(tags.ownerId, ownerId)).orderBy(asc(tags.createdAt), asc(tags.id))

    return records.map(record => DrizzleTagMapper.toDomain(record))
  }
}
