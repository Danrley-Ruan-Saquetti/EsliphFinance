import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePayment, InvoicePaymentProps } from '@domain/invoice/enterprise/entities/invoice-payment'

export function makeInvoicePayment(override: Partial<InvoicePaymentProps> = {}, id?: UniqueEntityID): InvoicePayment {
  return InvoicePayment.create(
    {
      ownerId: new UniqueEntityID(),
      creditCardAccountId: new UniqueEntityID(),
      invoiceReferenceDate: LocalDate.parse('2026-11-18'),
      accountId: new UniqueEntityID(),
      amount: Money.fromCents(1000),
      date: LocalDate.parse('2026-12-08'),
      ...override,
    },
    id,
  )
}
