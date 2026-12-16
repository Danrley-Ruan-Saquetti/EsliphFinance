import { Injectable } from '@nestjs/common'
import { and, asc, eq, isNull, sql } from 'drizzle-orm'

import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleCategoryMapper } from '@infra/database/drizzle/mappers/drizzle-category-mapper'
import { categories } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleCategoriesRepository extends CategoriesRepository {
  constructor(private readonly drizzle: DrizzleService) {
    super()
  }

  async create(category: Category): Promise<void> {
    await this.drizzle.db.insert(categories).values(DrizzleCategoryMapper.toPersistence(category))
  }

  async save(category: Category): Promise<void> {
    await this.drizzle.db.update(categories).set(DrizzleCategoryMapper.toPersistence(category)).where(eq(categories.id, category.id.toString()))
  }

  async findById(id: string): Promise<Category | null> {
    const [record] = await this.drizzle.db.select().from(categories).where(eq(categories.id, id))

    return record ? DrizzleCategoryMapper.toDomain(record) : null
  }

  async findManyByOwnerId(ownerId: string): Promise<Category[]> {
    const records = await this.drizzle.db
      .select()
      .from(categories)
      .where(eq(categories.ownerId, ownerId))
      .orderBy(asc(categories.createdAt), asc(categories.id))

    return records.map(DrizzleCategoryMapper.toDomain)
  }

  async findManyByParentId(parentId: string): Promise<Category[]> {
    const records = await this.drizzle.db
      .select()
      .from(categories)
      .where(eq(categories.parentId, parentId))
      .orderBy(asc(categories.createdAt), asc(categories.id))

    return records.map(DrizzleCategoryMapper.toDomain)
  }

  async findByNameAmongSiblings(ownerId: string, parentId: string | null, name: string): Promise<Category | null> {
    const [record] = await this.drizzle.db
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.ownerId, ownerId),
          parentId === null ? isNull(categories.parentId) : eq(categories.parentId, parentId),
          sql`lower(${categories.name}) = lower(${name})`,
        ),
      )

    return record ? DrizzleCategoryMapper.toDomain(record) : null
  }
}
