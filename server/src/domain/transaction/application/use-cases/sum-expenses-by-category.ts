import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { CategoryExpenseTotals, StatusTotals, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

export interface ExpenseRepositories {
  transactionsRepository: TransactionsRepository
  refundsRepository: RefundsRepository
  recurrencesRepository: RecurrencesRepository
}

export interface ExpensesInput {
  ownerId: string
  from: LocalDate
  to: LocalDate
}

export async function sumExpensesByCategory(repositories: ExpenseRepositories, input: ExpensesInput): Promise<Map<string, StatusTotals>> {
  const { ownerId, from, to } = input

  const expenses = await repositories.transactionsRepository.sumExpensesPerCategoryByOwnerId(ownerId, from, to)
  const refunds = await findRefundsAsNegativeExpenses(repositories.refundsRepository, input)
  const occurrences = await findExpenseOccurrences(repositories.recurrencesRepository, input)

  const totalsByCategoryId = new Map<string, StatusTotals>()

  for (const { categoryId, settled, planned } of [...expenses, ...refunds, ...occurrences]) {
    const totals = totalsByCategoryId.get(categoryId)

    totalsByCategoryId.set(categoryId, totals ? addStatusTotals(totals, { settled, planned }) : { settled, planned })
  }

  return totalsByCategoryId
}

export function addStatusTotals(totals: StatusTotals, other: StatusTotals): StatusTotals {
  return { settled: totals.settled.add(other.settled), planned: totals.planned.add(other.planned) }
}

async function findRefundsAsNegativeExpenses(refundsRepository: RefundsRepository, { ownerId, from, to }: ExpensesInput): Promise<CategoryExpenseTotals[]> {
  const refunds = await refundsRepository.sumAmountsPerCategoryByOwnerId(ownerId, from, to)

  return refunds.map(({ categoryId, refunded }) => ({ categoryId, settled: Money.zero().subtract(refunded), planned: Money.zero() }))
}

async function findExpenseOccurrences(recurrencesRepository: RecurrencesRepository, { ownerId, from, to }: ExpensesInput): Promise<CategoryExpenseTotals[]> {
  const recurrences = await recurrencesRepository.findManyStandard({ ownerId, from, to })

  return recurrences
    .flatMap(recurrence => recurrence.listOccurrences({ from, to }))
    .filter(({ type }) => type === TransactionType.Expense)
    .map(({ categoryId, amount }) => ({ categoryId: categoryId!.toString(), settled: Money.zero(), planned: amount }))
}
