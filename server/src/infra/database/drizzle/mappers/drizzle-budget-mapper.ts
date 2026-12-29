import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Budget } from '@domain/budget/enterprise/entities/budget'
import { budgets } from '@infra/database/drizzle/schemas'

export class DrizzleBudgetMapper {
  static toDomain(record: typeof budgets.$inferSelect): Budget {
    return Budget.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        categoryId: new UniqueEntityID(record.categoryId),
        startMonth: LocalDate.parse(record.startMonth),
        limitAmount: Money.fromCents(record.limitAmount),
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(budget: Budget): typeof budgets.$inferInsert {
    return {
      id: budget.id.toString(),
      ownerId: budget.ownerId.toString(),
      categoryId: budget.categoryId.toString(),
      startMonth: budget.startMonth.toString(),
      limitAmount: budget.limitAmount.amountInCents,
      createdAt: budget.createdAt,
    }
  }
}
