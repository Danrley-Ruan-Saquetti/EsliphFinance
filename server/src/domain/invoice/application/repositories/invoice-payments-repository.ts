import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'

export abstract class InvoicePaymentsRepository {
  abstract create(payment: InvoicePayment): Promise<void>
  abstract save(payment: InvoicePayment): Promise<void>
  abstract delete(payment: InvoicePayment): Promise<void>
  abstract findById(id: string): Promise<InvoicePayment | null>
  abstract findManyByInvoiceId(invoiceId: string): Promise<InvoicePayment[]>
  abstract findInvoiceReferenceDatesAfter(creditCardAccountId: string, date: LocalDate): Promise<LocalDate[]>
  abstract existsInvolvingAccountId(accountId: string): Promise<boolean>
  abstract sumAmountsByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>>
  abstract sumAmountsByAccountIds(accountIds: string[]): Promise<Money>
}
