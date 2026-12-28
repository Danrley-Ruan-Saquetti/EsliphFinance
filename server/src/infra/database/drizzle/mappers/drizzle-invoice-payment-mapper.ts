import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { invoicePayments } from '@infra/database/drizzle/schemas'

export class DrizzleInvoicePaymentMapper {
  static toDomain(record: typeof invoicePayments.$inferSelect): InvoicePayment {
    return InvoicePayment.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        creditCardAccountId: new UniqueEntityID(record.creditCardAccountId),
        invoiceReferenceDate: LocalDate.parse(record.invoiceReferenceDate),
        accountId: new UniqueEntityID(record.accountId),
        amount: Money.fromCents(record.amount),
        date: LocalDate.parse(record.date),
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(payment: InvoicePayment): typeof invoicePayments.$inferInsert {
    return {
      id: payment.id.toString(),
      ownerId: payment.ownerId.toString(),
      creditCardAccountId: payment.creditCardAccountId.toString(),
      invoiceReferenceDate: payment.invoiceReferenceDate.toString(),
      accountId: payment.accountId.toString(),
      amount: payment.amount.amountInCents,
      date: payment.date.toString(),
      createdAt: payment.createdAt,
    }
  }
}
