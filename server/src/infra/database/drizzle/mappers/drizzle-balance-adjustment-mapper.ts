import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'
import { balanceAdjustments } from '@infra/database/drizzle/schemas'

export class DrizzleBalanceAdjustmentMapper {
  static toDomain(record: typeof balanceAdjustments.$inferSelect): BalanceAdjustment {
    return BalanceAdjustment.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        accountId: new UniqueEntityID(record.accountId),
        amount: Money.fromCents(record.amount),
        date: LocalDate.parse(record.date),
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(balanceAdjustment: BalanceAdjustment): typeof balanceAdjustments.$inferInsert {
    return {
      id: balanceAdjustment.id.toString(),
      ownerId: balanceAdjustment.ownerId.toString(),
      accountId: balanceAdjustment.accountId.toString(),
      amount: balanceAdjustment.amount.amountInCents,
      date: balanceAdjustment.date.toString(),
      createdAt: balanceAdjustment.createdAt,
    }
  }
}
