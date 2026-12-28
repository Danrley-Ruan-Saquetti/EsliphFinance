import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { refunds } from '@infra/database/drizzle/schemas'

export class DrizzleRefundMapper {
  static toDomain(record: typeof refunds.$inferSelect): Refund {
    return Refund.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        transactionId: new UniqueEntityID(record.transactionId),
        amount: Money.fromCents(record.amount),
        date: LocalDate.parse(record.date),
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(refund: Refund): typeof refunds.$inferInsert {
    return {
      id: refund.id.toString(),
      ownerId: refund.ownerId.toString(),
      transactionId: refund.transactionId.toString(),
      amount: refund.amount.amountInCents,
      date: refund.date.toString(),
      createdAt: refund.createdAt,
    }
  }
}
