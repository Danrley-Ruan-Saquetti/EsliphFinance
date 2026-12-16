import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Tag } from '@domain/tag/enterprise/entities/tag'
import { tags } from '@infra/database/drizzle/schemas'

export class DrizzleTagMapper {
  static toDomain(record: typeof tags.$inferSelect): Tag {
    return Tag.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        name: record.name,
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(tag: Tag): typeof tags.$inferInsert {
    return {
      id: tag.id.toString(),
      ownerId: tag.ownerId.toString(),
      name: tag.name,
      createdAt: tag.createdAt,
    }
  }
}
