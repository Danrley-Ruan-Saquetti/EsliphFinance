import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'

export interface BudgetLimit {
  month: LocalDate
  amount: Money
}

export interface BudgetProps {
  ownerId: UniqueEntityID
  categoryId: UniqueEntityID
  startMonth: LocalDate
  initialLimitAmount: Money
  limitChanges: BudgetLimit[]
  specificLimits: BudgetLimit[]
  createdAt: Date
}

export class Budget extends Entity<BudgetProps> {
  static create(props: Optional<BudgetProps, 'limitChanges' | 'specificLimits' | 'createdAt'>, id?: UniqueEntityID): Budget {
    Budget.assertValidLimitAmount(props.initialLimitAmount)

    return new Budget(
      {
        ...props,
        startMonth: props.startMonth.startOfMonth(),
        limitChanges: props.limitChanges ?? [],
        specificLimits: props.specificLimits ?? [],
        createdAt: props.createdAt ?? new Date(),
      },
      id,
    )
  }

  private static assertValidLimitAmount(amount: Money): void {
    if (amount.amountInCents <= 0) {
      throw new InvariantError('O valor limite do orçamento deve ser maior que zero')
    }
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

  get initialLimitAmount(): Money {
    return this.props.initialLimitAmount
  }

  get limitChanges(): readonly BudgetLimit[] {
    return this.props.limitChanges
  }

  get specificLimits(): readonly BudgetLimit[] {
    return this.props.specificLimits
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

  firstMonthInEffectFrom(date: LocalDate): LocalDate {
    return this.isInEffectIn(date) ? date.startOfMonth() : this.props.startMonth
  }

  hasSpecificLimitIn(month: LocalDate): boolean {
    return this.findSpecificLimit(month) !== undefined
  }

  limitAmountIn(month: LocalDate): Money {
    this.assertInEffectIn(month)

    const limit = this.findSpecificLimit(month) ?? this.findLatestLimitChange(month)

    return limit?.amount ?? this.props.initialLimitAmount
  }

  changeLimitAmountFrom(month: LocalDate, amount: Money): void {
    Budget.assertValidLimitAmount(amount)

    const firstMonth = month.startOfMonth()
    const previousChanges = this.props.limitChanges.filter(change => change.month.isBefore(firstMonth))

    this.props.limitChanges = [...previousChanges, { month: firstMonth, amount }]
  }

  changeLimitAmountOnlyIn(month: LocalDate, amount: Money): void {
    this.assertInEffectIn(month)
    Budget.assertValidLimitAmount(amount)

    const onlyMonth = month.startOfMonth()
    const otherLimits = this.props.specificLimits.filter(limit => !limit.month.equals(onlyMonth))

    this.props.specificLimits = [...otherLimits, { month: onlyMonth, amount }]
  }

  changeStartMonth(startMonth: LocalDate): void {
    this.props.startMonth = startMonth.startOfMonth()
  }

  assignTo(categoryId: UniqueEntityID): void {
    this.props.categoryId = categoryId
  }

  private assertInEffectIn(month: LocalDate): void {
    if (!this.isInEffectIn(month)) {
      throw new InvariantError('O orçamento não vale em um mês anterior ao mês de início')
    }
  }

  private findSpecificLimit(month: LocalDate): BudgetLimit | undefined {
    return this.props.specificLimits.find(limit => limit.month.equals(month.startOfMonth()))
  }

  private findLatestLimitChange(month: LocalDate): BudgetLimit | undefined {
    return this.props.limitChanges
      .filter(change => !change.month.isAfter(month))
      .reduce<BudgetLimit | undefined>((latest, change) => (latest?.month.isAfter(change.month) ? latest : change), undefined)
  }
}
