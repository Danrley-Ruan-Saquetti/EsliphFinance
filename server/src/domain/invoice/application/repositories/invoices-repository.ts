import { LocalDate } from '@core/value-objects/local-date'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'

export abstract class InvoicesRepository {
  abstract create(invoice: Invoice): Promise<void>
  abstract findByAccountIdAndDate(accountId: string, date: LocalDate): Promise<Invoice | null>
  abstract findLastClosingBefore(accountId: string, date: LocalDate): Promise<Invoice | null>
  abstract findFirstStartingAfter(accountId: string, date: LocalDate): Promise<Invoice | null>
  abstract deleteManyStartingAfter(accountId: string, date: LocalDate): Promise<void>
}
