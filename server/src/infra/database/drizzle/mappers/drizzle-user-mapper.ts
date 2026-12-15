import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { TimeZone } from '@core/value-objects/time-zone'
import { User } from '@domain/user/enterprise/entities/user'
import { users } from '@infra/database/drizzle/schemas'

export class DrizzleUserMapper {
  static toDomain(record: typeof users.$inferSelect): User {
    return User.create(
      {
        name: record.name,
        email: record.email,
        passwordHash: record.passwordHash,
        timeZone: TimeZone.create(record.timeZone),
        createPastTransactionsAsPlanned: record.createPastTransactionsAsPlanned,
        createdAt: record.createdAt,
        deletedAt: record.deletedAt ?? undefined,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(user: User): typeof users.$inferInsert {
    return {
      id: user.id.toString(),
      name: user.name,
      email: user.email,
      passwordHash: user.passwordHash,
      timeZone: user.timeZone.id,
      createPastTransactionsAsPlanned: user.createPastTransactionsAsPlanned,
      createdAt: user.createdAt,
      deletedAt: user.deletedAt ?? null,
    }
  }
}
