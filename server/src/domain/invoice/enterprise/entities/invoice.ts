import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'

export interface InvoiceProps {
  ownerId: UniqueEntityID
  accountId: UniqueEntityID
  period: InvoicePeriod
  dueDate: LocalDate
  createdAt: Date
}

export class Invoice extends Entity<InvoiceProps> {
  static create(props: Optional<InvoiceProps, 'createdAt'>, id?: UniqueEntityID): Invoice {
    if (!props.dueDate.isAfter(props.period.closingDate)) {
      throw new InvariantError('A data de vencimento da fatura deve ser posterior à data de fechamento')
    }

    return new Invoice({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get accountId(): UniqueEntityID {
    return this.props.accountId
  }

  get period(): InvoicePeriod {
    return this.props.period
  }

  get dueDate(): LocalDate {
    return this.props.dueDate
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  isFutureOn(today: LocalDate): boolean {
    return today.isBefore(this.props.period.start)
  }

  isOverdueOn(today: LocalDate): boolean {
    return today.isAfter(this.props.dueDate)
  }

  statusOn(today: LocalDate, amountDue: Money, paidAmount: Money): InvoiceStatus {
    if (!today.isAfter(this.props.period.closingDate)) {
      return InvoiceStatus.Open
    }

    if (amountDue.amountInCents <= 0) {
      return InvoiceStatus.Paid
    }

    return paidAmount.amountInCents > 0 ? InvoiceStatus.PartiallyPaid : InvoiceStatus.Closed
  }
}
