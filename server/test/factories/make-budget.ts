import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Budget, BudgetProps } from '@domain/budget/enterprise/entities/budget'

export function makeBudget(override: Partial<BudgetProps> = {}, id?: UniqueEntityID): Budget {
  return Budget.create(
    {
      ownerId: new UniqueEntityID(),
      categoryId: new UniqueEntityID(),
      startMonth: LocalDate.parse('2026-01-01'),
      initialLimitAmount: Money.fromCents(80000),
      ...override,
    },
    id,
  )
}
