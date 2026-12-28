import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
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

  statusOn(today: LocalDate): InvoiceStatus {
    return today.isAfter(this.props.period.closingDate) ? InvoiceStatus.Closed : InvoiceStatus.Open
  }
}
