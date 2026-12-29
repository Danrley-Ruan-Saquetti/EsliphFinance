import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'

export interface BudgetProps {
  ownerId: UniqueEntityID
  categoryId: UniqueEntityID
  startMonth: LocalDate
  limitAmount: Money
  createdAt: Date
}

export class Budget extends Entity<BudgetProps> {
  static create(props: Optional<BudgetProps, 'createdAt'>, id?: UniqueEntityID): Budget {
    if (props.limitAmount.amountInCents <= 0) {
      throw new InvariantError('O valor limite do orçamento deve ser maior que zero')
    }

    return new Budget({ ...props, startMonth: props.startMonth.startOfMonth(), createdAt: props.createdAt ?? new Date() }, id)
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get categoryId(): UniqueEntityID {
    return this.props.categoryId
  }

  get startMonth(): LocalDate {
    return this.props.startMonth
  }

  get limitAmount(): Money {
    return this.props.limitAmount
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  isInEffectIn(month: LocalDate): boolean {
    return !month.startOfMonth().isBefore(this.props.startMonth)
  }

  changeStartMonth(startMonth: LocalDate): void {
    this.props.startMonth = startMonth.startOfMonth()
  }

  assignTo(categoryId: UniqueEntityID): void {
    this.props.categoryId = categoryId
  }
}
