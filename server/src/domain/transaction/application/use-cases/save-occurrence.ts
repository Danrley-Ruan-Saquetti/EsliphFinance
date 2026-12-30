import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { openInvoiceForEntry } from '@domain/invoice/application/use-cases/open-invoice-for-entry'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface SaveOccurrenceRepositories {
  transactionsRepository: TransactionsRepository
  recurrencesRepository: RecurrencesRepository
  accountsRepository: AccountsRepository
  invoicesRepository: InvoicesRepository
}

export async function saveOccurrence(
  { transactionsRepository, recurrencesRepository, accountsRepository, invoicesRepository }: SaveOccurrenceRepositories,
  recurrence: Recurrence,
  occurrence: Transaction,
): Promise<void> {
  recurrence.markAsSaved(occurrence)

  await recurrencesRepository.save(recurrence)
  await openInvoiceForEntry(accountsRepository, invoicesRepository, occurrence.accountId.toString(), occurrence.date)
  await transactionsRepository.create(occurrence)
}
