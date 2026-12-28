import { LocalDate } from '@core/value-objects/local-date'
import { Account } from '@domain/account/enterprise/entities/account'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'

export async function rescheduleInvoicesAfter(
  invoicesRepository: InvoicesRepository,
  account: Account,
  openInvoice: Invoice,
  laterEntryDates: LocalDate[],
): Promise<void> {
  await invoicesRepository.deleteManyStartingAfter(account.id.toString(), openInvoice.period.closingDate)

  for (const date of laterEntryDates) {
    await findOrOpenInvoice(invoicesRepository, account, date)
  }
}
