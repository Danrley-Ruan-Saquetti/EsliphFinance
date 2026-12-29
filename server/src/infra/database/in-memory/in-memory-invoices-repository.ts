import { LocalDate } from '@core/value-objects/local-date'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'

export class InMemoryInvoicesRepository extends InvoicesRepository {
  readonly items: Invoice[] = []

  create(invoice: Invoice): Promise<void> {
    this.items.push(invoice)

    return Promise.resolve()
  }

  findById(id: string): Promise<Invoice | null> {
    return Promise.resolve(this.items.find(invoice => invoice.id.toString() === id) ?? null)
  }

  findByIdForUpdate(id: string): Promise<Invoice | null> {
    return this.findById(id)
  }

  findManyByAccountId(accountId: string): Promise<Invoice[]> {
    return Promise.resolve(this.itemsOf(accountId).sort((a, b) => (a.period.closingDate.isAfter(b.period.closingDate) ? -1 : 1)))
  }

  findByAccountIdAndDate(accountId: string, date: LocalDate): Promise<Invoice | null> {
    return Promise.resolve(this.itemsOf(accountId).find(invoice => invoice.period.contains(date)) ?? null)
  }

  findLastClosingBefore(accountId: string, date: LocalDate): Promise<Invoice | null> {
    const previous = this.itemsOf(accountId).filter(invoice => invoice.period.closingDate.isBefore(date))

    return Promise.resolve(previous.sort((a, b) => (a.period.closingDate.isAfter(b.period.closingDate) ? -1 : 1))[0] ?? null)
  }

  findFirstStartingAfter(accountId: string, date: LocalDate): Promise<Invoice | null> {
    const next = this.itemsOf(accountId).filter(invoice => invoice.period.start.isAfter(date))

    return Promise.resolve(next.sort((a, b) => (a.period.start.isBefore(b.period.start) ? -1 : 1))[0] ?? null)
  }

  lockManyByAccountId(): Promise<void> {
    return Promise.resolve()
  }

  deleteManyByAccountId(accountId: string): Promise<void> {
    for (const invoice of this.itemsOf(accountId)) {
      this.items.splice(this.items.indexOf(invoice), 1)
    }

    return Promise.resolve()
  }

  deleteManyStartingAfter(accountId: string, date: LocalDate): Promise<void> {
    for (const invoice of this.itemsOf(accountId)) {
      if (invoice.period.start.isAfter(date)) {
        this.items.splice(this.items.indexOf(invoice), 1)
      }
    }

    return Promise.resolve()
  }

  private itemsOf(accountId: string): Invoice[] {
    return this.items.filter(invoice => invoice.accountId.toString() === accountId)
  }
}
