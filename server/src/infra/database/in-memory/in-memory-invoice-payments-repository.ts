import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'

export class InMemoryInvoicePaymentsRepository extends InvoicePaymentsRepository {
  readonly items: InvoicePayment[] = []

  constructor(private readonly invoicesRepository: InMemoryInvoicesRepository) {
    super()
  }

  create(payment: InvoicePayment): Promise<void> {
    this.items.push(payment)

    return Promise.resolve()
  }

  save(payment: InvoicePayment): Promise<void> {
    const index = this.items.findIndex(item => item.equals(payment))

    this.items[index] = payment

    return Promise.resolve()
  }

  delete(payment: InvoicePayment): Promise<void> {
    const index = this.items.findIndex(item => item.equals(payment))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<InvoicePayment | null> {
    return Promise.resolve(this.items.find(payment => payment.id.toString() === id) ?? null)
  }

  findManyByInvoiceId(invoiceId: string): Promise<InvoicePayment[]> {
    return Promise.resolve(this.itemsOf(invoiceId).sort(compareByDateThenCreationThenId))
  }

  findInvoiceReferenceDatesAfter(creditCardAccountId: string, date: LocalDate): Promise<LocalDate[]> {
    const dates = this.items
      .filter(payment => payment.creditCardAccountId.toString() === creditCardAccountId && payment.invoiceReferenceDate.isAfter(date))
      .map(payment => payment.invoiceReferenceDate.toString())

    return Promise.resolve([...new Set(dates)].sort().map(text => LocalDate.parse(text)))
  }

  existsInvolvingAccountId(accountId: string): Promise<boolean> {
    return Promise.resolve(
      this.items.some(payment => payment.accountId.toString() === accountId || payment.creditCardAccountId.toString() === accountId),
    )
  }

  sumAmountsByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>> {
    const totals = new Map<string, Money>()

    for (const invoiceId of invoiceIds) {
      const payments = this.itemsOf(invoiceId)

      if (payments.length > 0) {
        totals.set(invoiceId, sumAmounts(payments))
      }
    }

    return Promise.resolve(totals)
  }

  sumAmountsByAccountIds(accountIds: string[]): Promise<Money> {
    return Promise.resolve(sumAmounts(this.items.filter(payment => accountIds.includes(payment.accountId.toString()))))
  }

  private itemsOf(invoiceId: string): InvoicePayment[] {
    const invoice = this.invoicesRepository.items.find(({ id }) => id.toString() === invoiceId)

    if (!invoice) {
      return []
    }

    return this.items.filter(
      ({ creditCardAccountId, invoiceReferenceDate }) => creditCardAccountId.equals(invoice.accountId) && invoice.period.contains(invoiceReferenceDate),
    )
  }
}

function compareByDateThenCreationThenId(a: InvoicePayment, b: InvoicePayment): number {
  if (!a.date.equals(b.date)) {
    return a.date.isBefore(b.date) ? -1 : 1
  }

  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}

function sumAmounts(payments: InvoicePayment[]): Money {
  return payments.reduce((total, payment) => total.add(payment.amount), Money.zero())
}
