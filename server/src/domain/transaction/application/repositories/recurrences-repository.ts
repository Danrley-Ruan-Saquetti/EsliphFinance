import { LocalDate } from '@core/value-objects/local-date'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'

export interface StandardRecurrencesFilter {
  ownerId: string
  from?: LocalDate
  to: LocalDate
  accountId?: string
}

export abstract class RecurrencesRepository {
  abstract create(recurrence: Recurrence): Promise<void>
  abstract save(recurrence: Recurrence): Promise<void>
  abstract delete(recurrence: Recurrence): Promise<void>
  abstract findById(id: string): Promise<Recurrence | null>
  abstract findManyByOriginId(originId: string): Promise<Recurrence[]>
  abstract findManyByOriginIdForUpdate(originId: string): Promise<Recurrence[]>
  abstract findManyStandard(filter: StandardRecurrencesFilter): Promise<Recurrence[]>
  abstract findManyStandardByAccountId(accountId: string): Promise<Recurrence[]>
  abstract findManyStandardByCategoryId(categoryId: string): Promise<Recurrence[]>
  abstract existsByDebitCardId(debitCardId: string): Promise<boolean>
  abstract endAllStandardByAccountId(accountId: string, date: LocalDate): Promise<void>
  abstract removeTagFromAll(tagId: string): Promise<void>
}
