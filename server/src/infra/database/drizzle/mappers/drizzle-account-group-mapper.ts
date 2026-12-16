import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { accountGroups } from '@infra/database/drizzle/schemas'

export class DrizzleAccountGroupMapper {
  static toDomain(record: typeof accountGroups.$inferSelect): AccountGroup {
    return AccountGroup.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        name: record.name,
        type: record.type,
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(accountGroup: AccountGroup): typeof accountGroups.$inferInsert {
    return {
      id: accountGroup.id.toString(),
      ownerId: accountGroup.ownerId.toString(),
      name: accountGroup.name,
      type: accountGroup.type,
      createdAt: accountGroup.createdAt,
    }
  }
}
