import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Category } from '@domain/category/enterprise/entities/category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { categories } from '@infra/database/drizzle/schemas'

export class DrizzleCategoryMapper {
  static toDomain(record: typeof categories.$inferSelect): Category {
    return Category.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        name: record.name,
        nature: record.nature as CategoryNature,
        icon: record.icon,
        color: record.color,
        parentId: record.parentId === null ? undefined : new UniqueEntityID(record.parentId),
        archivedAt: record.archivedAt ?? undefined,
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(category: Category): typeof categories.$inferInsert {
    return {
      id: category.id.toString(),
      ownerId: category.ownerId.toString(),
      parentId: category.parentId?.toString() ?? null,
      name: category.name,
      nature: category.nature,
      icon: category.icon,
      color: category.color,
      createdAt: category.createdAt,
      archivedAt: category.archivedAt ?? null,
    }
  }
}
