import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'

export interface BalanceAdjustmentProps {
  ownerId: UniqueEntityID
  accountId: UniqueEntityID
  amount: Money
  date: LocalDate
  createdAt: Date
}

export class BalanceAdjustment extends Entity<BalanceAdjustmentProps> {
  static create(props: Optional<BalanceAdjustmentProps, 'createdAt'>, id?: UniqueEntityID): BalanceAdjustment {
    return new BalanceAdjustment({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get accountId(): UniqueEntityID {
    return this.props.accountId
  }

  get amount(): Money {
    return this.props.amount
  }

  get date(): LocalDate {
    return this.props.date
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  changeAmount(amount: Money): void {
    this.props.amount = amount
  }

  changeDate(date: LocalDate): void {
    this.props.date = date
  }
}
