import { LocalDate } from '@core/value-objects/local-date'
import { Account } from '@domain/account/enterprise/entities/account'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'

export async function findOrOpenInvoice(invoicesRepository: InvoicesRepository, account: Account, date: LocalDate): Promise<Invoice | null> {
  const terms = account.creditCardTerms

  if (terms === null) {
    return null
  }

  const accountId = account.id.toString()
  const existing = await invoicesRepository.findByAccountIdAndDate(accountId, date)

  if (existing) {
    return existing
  }

  const previous = await invoicesRepository.findLastClosingBefore(accountId, date)
  const next = await invoicesRepository.findFirstStartingAfter(accountId, date)
  const period = InvoicePeriod.containing(date, terms.closingDay).clampedBetween(previous?.period.closingDate ?? null, next?.period.start ?? null)
  const invoice = Invoice.create({ ownerId: account.ownerId, accountId: account.id, period, dueDate: period.dueDateFor(terms.dueDay) })

  await invoicesRepository.create(invoice)

  return invoice
}
