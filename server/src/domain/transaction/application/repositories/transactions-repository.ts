import { LocalDate } from '@core/value-objects/local-date'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface TransactionsListFilter {
  ownerId: string
  from: LocalDate
  to: LocalDate
  accountId?: string
}

export abstract class TransactionsRepository {
  abstract create(transaction: Transaction): Promise<void>
  abstract save(transaction: Transaction): Promise<void>
  abstract delete(transaction: Transaction): Promise<void>
  abstract findById(id: string): Promise<Transaction | null>
  abstract findMany(filter: TransactionsListFilter): Promise<Transaction[]>
}
