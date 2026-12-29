import { LocalDate } from '@core/value-objects/local-date'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'

export abstract class InvoicesRepository {
  abstract create(invoice: Invoice): Promise<void>
  abstract findById(id: string): Promise<Invoice | null>
  abstract findByIdForUpdate(id: string): Promise<Invoice | null>
  abstract findManyByAccountId(accountId: string): Promise<Invoice[]>
  abstract findByAccountIdAndDate(accountId: string, date: LocalDate): Promise<Invoice | null>
  abstract findLastClosingBefore(accountId: string, date: LocalDate): Promise<Invoice | null>
  abstract findFirstStartingAfter(accountId: string, date: LocalDate): Promise<Invoice | null>
  abstract lockManyByAccountId(accountId: string): Promise<void>
  abstract deleteManyByAccountId(accountId: string): Promise<void>
  abstract deleteManyStartingAfter(accountId: string, date: LocalDate): Promise<void>
}
