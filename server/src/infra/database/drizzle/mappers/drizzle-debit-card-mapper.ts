import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'
import { debitCards } from '@infra/database/drizzle/schemas'

export class DrizzleDebitCardMapper {
  static toDomain(record: typeof debitCards.$inferSelect): DebitCard {
    return DebitCard.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        accountId: new UniqueEntityID(record.accountId),
        name: record.name,
        archivedAt: record.archivedAt ?? undefined,
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(debitCard: DebitCard): typeof debitCards.$inferInsert {
    return {
      id: debitCard.id.toString(),
      ownerId: debitCard.ownerId.toString(),
      accountId: debitCard.accountId.toString(),
      name: debitCard.name,
      archivedAt: debitCard.archivedAt ?? null,
      createdAt: debitCard.createdAt,
    }
  }
}
