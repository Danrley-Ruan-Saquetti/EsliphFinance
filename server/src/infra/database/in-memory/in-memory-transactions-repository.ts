import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import {
  AccountTransactionTotals,
  CategoryExpenseTotals,
  IncomeAndExpenseTotals,
  MonthlyIncomeAndExpenseTotals,
  TransactionsListFilter,
  TransactionsRepository,
} from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

export class InMemoryTransactionsRepository extends TransactionsRepository {
  readonly items: Transaction[] = []

  create(transaction: Transaction): Promise<void> {
    this.items.push(transaction)

    return Promise.resolve()
  }

  save(transaction: Transaction): Promise<void> {
    const index = this.items.findIndex(item => item.equals(transaction))

    this.items[index] = transaction

    return Promise.resolve()
  }

  delete(transaction: Transaction): Promise<void> {
    const index = this.items.findIndex(item => item.equals(transaction))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  async deletePlannedInstallmentsByAccountIdAfter(accountId: string, date: LocalDate): Promise<void> {
    const plannedInstallments = this.items.filter(
      transaction => transaction.installment !== null && transaction.status === TransactionStatus.Planned && transaction.involvesAccount(accountId),
    )

    for (const installment of plannedInstallments.filter(transaction => transaction.date.isAfter(date))) {
      await this.delete(installment)
    }
  }

  findById(id: string): Promise<Transaction | null> {
    return Promise.resolve(this.items.find(transaction => transaction.id.toString() === id) ?? null)
  }

  findByIdForUpdate(id: string): Promise<Transaction | null> {
    return this.findById(id)
  }

  findManyByRecurrenceIdsForUpdate(recurrenceIds: string[]): Promise<Transaction[]> {
    return Promise.resolve(this.items.filter(({ recurrenceId }) => recurrenceId !== null && recurrenceIds.includes(recurrenceId.toString())))
  }

  findMany({ ownerId, from, to, accountId }: TransactionsListFilter): Promise<Transaction[]> {
    const matches = this.items.filter(
      transaction =>
        transaction.isOwnedBy(ownerId) &&
        !transaction.date.isBefore(from) &&
        !transaction.date.isAfter(to) &&
        (accountId === undefined || transaction.involvesAccount(accountId)),
    )

    return Promise.resolve(matches.sort(compareByDateThenCreationThenId))
  }

  findPlannedByAccountIds(accountIds: string[], until: LocalDate): Promise<Transaction[]> {
    const ids = new Set(accountIds)

    const planned = this.items.filter(
      ({ accountId, destinationAccountId, status, date }) =>
        status === TransactionStatus.Planned && !date.isAfter(until) && [accountId, destinationAccountId].some(id => id !== null && ids.has(id.toString())),
    )

    return Promise.resolve(planned)
  }

  findDatesByAccountIdAfter(accountId: string, date: LocalDate): Promise<LocalDate[]> {
    const dates = this.items
      .filter(transaction => transaction.accountId.toString() === accountId && transaction.date.isAfter(date))
      .map(transaction => transaction.date.toString())

    return Promise.resolve([...new Set(dates)].sort().map(text => LocalDate.parse(text)))
  }

  existsByAccountId(accountId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(transaction => transaction.involvesAccount(accountId)))
  }

  existsByCategoryId(categoryId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(transaction => transaction.categoryId?.toString() === categoryId))
  }

  existsByRecurrenceId(recurrenceId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(transaction => transaction.recurrenceId?.toString() === recurrenceId))
  }

  existsByDebitCardId(debitCardId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(transaction => transaction.debitCardId?.toString() === debitCardId))
  }

  existsPlannedByAccountId(accountId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(transaction => transaction.status === TransactionStatus.Planned && transaction.involvesAccount(accountId)))
  }

  removeTagFromAll(tagId: string): Promise<void> {
    const tagEntityId = new UniqueEntityID(tagId)

    for (const transaction of this.items) {
      transaction.removeTag(tagEntityId)
    }

    return Promise.resolve()
  }

  sumSignedAmountsByAccountId(accountId: string, plannedUntil: LocalDate): Promise<AccountTransactionTotals> {
    const totals = { settled: Money.zero(), plannedUntil: Money.zero() }
    const accountEntityId = new UniqueEntityID(accountId)

    for (const transaction of this.items) {
      if (!transaction.involvesAccount(accountId)) {
        continue
      }

      const signedAmount = transaction.signedAmountFor(accountEntityId)

      if (transaction.status === TransactionStatus.Settled) {
        totals.settled = totals.settled.add(signedAmount)
      } else if (!transaction.date.isAfter(plannedUntil)) {
        totals.plannedUntil = totals.plannedUntil.add(signedAmount)
      }
    }

    return Promise.resolve(totals)
  }

  async sumIncomeAndExpensesByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<IncomeAndExpenseTotals> {
    const transactions = await this.findMany({ ownerId, from, to })

    return {
      income: {
        settled: sumAmountsWhere(transactions, TransactionType.Income, TransactionStatus.Settled),
        planned: sumAmountsWhere(transactions, TransactionType.Income, TransactionStatus.Planned),
      },
      expenses: {
        settled: sumAmountsWhere(transactions, TransactionType.Expense, TransactionStatus.Settled),
        planned: sumAmountsWhere(transactions, TransactionType.Expense, TransactionStatus.Planned),
      },
    }
  }

  async sumIncomeAndExpensesPerMonthByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<MonthlyIncomeAndExpenseTotals[]> {
    const transactions = await this.findMany({ ownerId, from, to })
    const months = new Set(transactions.map(transaction => transaction.date.startOfMonth().toString()))

    return Promise.all(
      [...months].map(async text => {
        const month = LocalDate.parse(text)
        const totals = await this.sumIncomeAndExpensesByOwnerId(ownerId, month, month.endOfMonth())

        return { month, ...totals }
      }),
    )
  }

  async sumExpensesPerCategoryByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<CategoryExpenseTotals[]> {
    const transactions = await this.findMany({ ownerId, from, to })
    const expenses = transactions.filter(transaction => transaction.type === TransactionType.Expense)
    const categoryIds = new Set(expenses.map(expense => expense.categoryId!.toString()))

    return [...categoryIds].map(categoryId => {
      const categoryExpenses = expenses.filter(expense => expense.categoryId!.toString() === categoryId)

      return {
        categoryId,
        settled: sumAmountsWhere(categoryExpenses, TransactionType.Expense, TransactionStatus.Settled),
        planned: sumAmountsWhere(categoryExpenses, TransactionType.Expense, TransactionStatus.Planned),
      }
    })
  }

  sumSettledAmountsByAccountIds(accountIds: string[]): Promise<Money> {
    const settledTransactions = this.items.filter(transaction => transaction.status === TransactionStatus.Settled)

    const signedAmounts = accountIds.flatMap(accountId =>
      settledTransactions
        .filter(transaction => transaction.involvesAccount(accountId))
        .map(transaction => transaction.signedAmountFor(new UniqueEntityID(accountId))),
    )

    return Promise.resolve(signedAmounts.reduce((sum, signedAmount) => sum.add(signedAmount), Money.zero()))
  }
}

function sumAmountsWhere(transactions: Transaction[], type: TransactionType, status: TransactionStatus): Money {
  return transactions
    .filter(transaction => transaction.type === type && transaction.status === status)
    .reduce((sum, { amount }) => sum.add(amount), Money.zero())
}

function compareByDateThenCreationThenId(a: Transaction, b: Transaction): number {
  if (!a.date.equals(b.date)) {
    return a.date.isBefore(b.date) ? -1 : 1
  }

  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}
