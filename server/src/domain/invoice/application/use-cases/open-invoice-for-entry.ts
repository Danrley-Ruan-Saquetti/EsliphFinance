import { LocalDate } from '@core/value-objects/local-date'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'

export async function openInvoiceForEntry(
  accountsRepository: AccountsRepository,
  invoicesRepository: InvoicesRepository,
  accountId: string,
  date: LocalDate,
): Promise<void> {
  const account = await accountsRepository.findById(accountId)

  if (account) {
    await findOrOpenInvoice(invoicesRepository, account, date)
  }
}
