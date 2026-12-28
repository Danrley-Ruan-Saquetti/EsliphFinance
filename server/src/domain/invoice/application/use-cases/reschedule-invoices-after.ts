import { LocalDate } from '@core/value-objects/local-date'
import { Account } from '@domain/account/enterprise/entities/account'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'

export async function rescheduleInvoicesAfter(
  invoicesRepository: InvoicesRepository,
  invoicePaymentsRepository: InvoicePaymentsRepository,
  account: Account,
  openInvoice: Invoice,
  laterEntryDates: LocalDate[],
): Promise<void> {
  const accountId = account.id.toString()
  const { closingDate } = openInvoice.period

  await invoicesRepository.deleteManyStartingAfter(accountId, closingDate)

  const paidInvoiceDates = await invoicePaymentsRepository.findInvoiceReferenceDatesAfter(accountId, closingDate)

  for (const date of [...laterEntryDates, ...paidInvoiceDates]) {
    await findOrOpenInvoice(invoicesRepository, account, date)
  }
}
