import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Goal } from '@domain/goal/enterprise/entities/goal'
import { goals } from '@infra/database/drizzle/schemas'

export class DrizzleGoalMapper {
  static toDomain(record: typeof goals.$inferSelect): Goal {
    return Goal.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        accountId: new UniqueEntityID(record.accountId),
        name: record.name,
        targetAmount: Money.fromCents(record.targetAmount),
        targetDate: record.targetDate === null ? null : LocalDate.parse(record.targetDate),
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(goal: Goal): typeof goals.$inferInsert {
    return {
      id: goal.id.toString(),
      ownerId: goal.ownerId.toString(),
      accountId: goal.accountId.toString(),
      name: goal.name,
      targetAmount: goal.targetAmount.amountInCents,
      targetDate: goal.targetDate?.toString() ?? null,
      createdAt: goal.createdAt,
    }
  }
}
