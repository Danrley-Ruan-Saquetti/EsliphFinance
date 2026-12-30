import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface AccountTransactionTotals {
  settled: Money
  plannedUntil: Money
}

export interface StatusTotals {
  settled: Money
  planned: Money
}

export interface CategoryExpenseTotals extends StatusTotals {
  categoryId: string
}

export interface IncomeAndExpenseTotals {
  income: StatusTotals
  expenses: StatusTotals
}

export interface MonthlyIncomeAndExpenseTotals extends IncomeAndExpenseTotals {
  month: LocalDate
}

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
  abstract deletePlannedInstallmentsByAccountIdAfter(accountId: string, date: LocalDate): Promise<void>
  abstract findById(id: string): Promise<Transaction | null>
  abstract findByIdForUpdate(id: string): Promise<Transaction | null>
  abstract findManyByRecurrenceIdsForUpdate(recurrenceIds: string[]): Promise<Transaction[]>
  abstract findMany(filter: TransactionsListFilter): Promise<Transaction[]>
  abstract findPlannedByAccountIds(accountIds: string[], until: LocalDate): Promise<Transaction[]>
  abstract findDatesByAccountIdAfter(accountId: string, date: LocalDate): Promise<LocalDate[]>
  abstract existsByAccountId(accountId: string): Promise<boolean>
  abstract existsByCategoryId(categoryId: string): Promise<boolean>
  abstract existsByRecurrenceId(recurrenceId: string): Promise<boolean>
  abstract existsByDebitCardId(debitCardId: string): Promise<boolean>
  abstract existsPlannedByAccountId(accountId: string): Promise<boolean>
  abstract removeTagFromAll(tagId: string): Promise<void>
  abstract sumSignedAmountsByAccountId(accountId: string, plannedUntil: LocalDate): Promise<AccountTransactionTotals>
  abstract sumIncomeAndExpensesByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<IncomeAndExpenseTotals>
  abstract sumIncomeAndExpensesPerMonthByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<MonthlyIncomeAndExpenseTotals[]>
  abstract sumExpensesPerCategoryByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<CategoryExpenseTotals[]>
  abstract sumSettledAmountsByAccountIds(accountIds: string[]): Promise<Money>
}
