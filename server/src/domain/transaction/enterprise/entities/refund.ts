import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'

export interface RefundProps {
  ownerId: UniqueEntityID
  transactionId: UniqueEntityID
  amount: Money
  date: LocalDate
  createdAt: Date
}

export class Refund extends Entity<RefundProps> {
  static create(props: Optional<RefundProps, 'createdAt'>, id?: UniqueEntityID): Refund {
    if (props.amount.amountInCents <= 0) {
      throw new InvariantError('O valor do estorno deve ser maior que zero')
    }

    return new Refund({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get transactionId(): UniqueEntityID {
    return this.props.transactionId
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
}
