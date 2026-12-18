import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface AccountTransactionTotals {
  settled: Money
  plannedUntil: Money
}

export abstract class TransactionsRepository {
  abstract create(transaction: Transaction): Promise<void>
  abstract findById(id: string): Promise<Transaction | null>
  abstract sumSignedAmountsByAccountId(accountId: string, plannedUntil: LocalDate): Promise<AccountTransactionTotals>
}
