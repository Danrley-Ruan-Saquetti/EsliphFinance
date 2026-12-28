import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'

export interface InvoicePaymentProps {
  ownerId: UniqueEntityID
  creditCardAccountId: UniqueEntityID
  invoiceReferenceDate: LocalDate
  accountId: UniqueEntityID
  amount: Money
  date: LocalDate
  createdAt: Date
}

export type InvoicePaymentEditableProps = Pick<InvoicePaymentProps, 'accountId' | 'amount' | 'date'>

export class InvoicePayment extends Entity<InvoicePaymentProps> {
  static create(props: Optional<InvoicePaymentProps, 'createdAt'>, id?: UniqueEntityID): InvoicePayment {
    InvoicePayment.assertPositive(props.amount)

    return new InvoicePayment({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  private static assertPositive(amount: Money): void {
    if (amount.amountInCents <= 0) {
      throw new InvariantError('O valor do pagamento da fatura deve ser maior que zero')
    }
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get creditCardAccountId(): UniqueEntityID {
    return this.props.creditCardAccountId
  }

  get invoiceReferenceDate(): LocalDate {
    return this.props.invoiceReferenceDate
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

  edit({ accountId, amount, date }: InvoicePaymentEditableProps): void {
    InvoicePayment.assertPositive(amount)

    this.props.accountId = accountId
    this.props.amount = amount
    this.props.date = date
  }
}
