import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Budget, BudgetLimit } from '@domain/budget/enterprise/entities/budget'
import { budgetLimits, budgets } from '@infra/database/drizzle/schemas'

type BudgetLimitRecord = typeof budgetLimits.$inferSelect

export class DrizzleBudgetMapper {
  static toDomain(record: typeof budgets.$inferSelect, limitRecords: BudgetLimitRecord[] = []): Budget {
    return Budget.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        categoryId: new UniqueEntityID(record.categoryId),
        startMonth: LocalDate.parse(record.startMonth),
        initialLimitAmount: Money.fromCents(record.limitAmount),
        limitChanges: toLimits(limitRecords, 'from_month'),
        specificLimits: toLimits(limitRecords, 'only_month'),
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
      limitAmount: budget.initialLimitAmount.amountInCents,
      createdAt: budget.createdAt,
    }
  }

  static toLimitsPersistence(budget: Budget): (typeof budgetLimits.$inferInsert)[] {
    const budgetId = budget.id.toString()

    return [...toLimitRecords(budgetId, budget.limitChanges, 'from_month'), ...toLimitRecords(budgetId, budget.specificLimits, 'only_month')]
  }
}

function toLimits(records: BudgetLimitRecord[], scope: BudgetLimitRecord['scope']): BudgetLimit[] {
  return records.filter(record => record.scope === scope).map(({ month, amount }) => ({ month: LocalDate.parse(month), amount: Money.fromCents(amount) }))
}

function toLimitRecords(budgetId: string, limits: readonly BudgetLimit[], scope: BudgetLimitRecord['scope']): BudgetLimitRecord[] {
  return limits.map(({ month, amount }) => ({ budgetId, month: month.toString(), scope, amount: amount.amountInCents }))
}
