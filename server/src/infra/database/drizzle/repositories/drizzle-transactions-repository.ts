import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, getTableColumns, gt, gte, inArray, isNotNull, lte, or, SQL, sql } from 'drizzle-orm'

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
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleTransactionMapper, TransactionRecord } from '@infra/database/drizzle/mappers/drizzle-transaction-mapper'
import { recurrences, transactions, transactionTags } from '@infra/database/drizzle/schemas'

function involvesAccount(accountId: string): SQL | undefined {
  return or(eq(transactions.accountId, accountId), eq(transactions.destinationAccountId, accountId))
}

function involvesAnyAccount(accountIds: string[]): SQL | undefined {
  return or(inArray(transactions.accountId, accountIds), inArray(transactions.destinationAccountId, accountIds))
}

function signedAmountFor(accountIds: string[]): SQL {
  const inflow = sql`case when ${transactions.type} = 'income' or ${inArray(transactions.destinationAccountId, accountIds)} then ${transactions.amount} else 0 end`
  const outflow = sql`case when ${transactions.type} <> 'income' and ${inArray(transactions.accountId, accountIds)} then ${transactions.amount} else 0 end`

  return sql`${inflow} - ${outflow}`
}

function sumAmountsWhere(type: TransactionRecord['type'], status: TransactionRecord['status']): SQL<number> {
  return sql<number>`coalesce(sum(${transactions.amount}) filter (where ${transactions.type} = ${type} and ${transactions.status} = ${status}), 0)::bigint`.mapWith(Number)
}

const transactionMonth = sql<LocalDate>`to_char(${transactions.date}, 'YYYY-MM-01')`.mapWith((text: string) => LocalDate.parse(text))

@Injectable()
export class DrizzleTransactionsRepository extends TransactionsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(transaction: Transaction): Promise<void> {
    await this.txHost.tx.insert(transactions).values(DrizzleTransactionMapper.toPersistence(transaction))
    await this.insertTags(transaction)
  }

  async save(transaction: Transaction): Promise<void> {
    await this.txHost.tx
      .update(transactions)
      .set(DrizzleTransactionMapper.toPersistence(transaction))
      .where(eq(transactions.id, transaction.id.toString()))
    await this.txHost.tx.delete(transactionTags).where(eq(transactionTags.transactionId, transaction.id.toString()))
    await this.insertTags(transaction)
  }

  async delete(transaction: Transaction): Promise<void> {
    await this.txHost.tx.delete(transactionTags).where(eq(transactionTags.transactionId, transaction.id.toString()))
    await this.txHost.tx.delete(transactions).where(eq(transactions.id, transaction.id.toString()))
  }

  async deletePlannedInstallmentsByAccountIdAfter(accountId: string, date: LocalDate): Promise<void> {
    const records = await this.txHost.tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          involvesAccount(accountId),
          isNotNull(transactions.installmentNumber),
          eq(transactions.status, TransactionStatus.Planned),
          gt(transactions.date, date.toString()),
        ),
      )
      .orderBy(asc(transactions.id))
      .for('update')

    if (records.length === 0) {
      return
    }

    const ids = records.map(record => record.id)

    await this.txHost.tx.delete(transactionTags).where(inArray(transactionTags.transactionId, ids))
    await this.txHost.tx.delete(transactions).where(inArray(transactions.id, ids))
  }

  async findById(id: string): Promise<Transaction | null> {
    const [record] = await this.selectRecords().where(eq(transactions.id, id))

    return record ? this.toDomainWithTags(record) : null
  }

  async findByIdForUpdate(id: string): Promise<Transaction | null> {
    const [record] = await this.selectRecords().where(eq(transactions.id, id)).for('update', { of: transactions })

    return record ? this.toDomainWithTags(record) : null
  }

  async findManyByRecurrenceIdsForUpdate(recurrenceIds: string[]): Promise<Transaction[]> {
    if (recurrenceIds.length === 0) {
      return []
    }

    const records = await this.selectRecords()
      .where(inArray(transactions.recurrenceId, recurrenceIds))
      .orderBy(asc(transactions.id))
      .for('update', { of: transactions })

    return this.toDomainListWithTags(records)
  }

  async findMany({ ownerId, from, to, accountId }: TransactionsListFilter): Promise<Transaction[]> {
    const records = await this.selectRecords()
      .where(
        and(
          eq(transactions.ownerId, ownerId),
          gte(transactions.date, from.toString()),
          lte(transactions.date, to.toString()),
          accountId === undefined ? undefined : involvesAccount(accountId),
        ),
      )
      .orderBy(asc(transactions.date), asc(transactions.createdAt), asc(transactions.id))

    return this.toDomainListWithTags(records)
  }

  async findPlannedByAccountIds(accountIds: string[], until: LocalDate): Promise<Transaction[]> {
    const records = await this.selectRecords().where(
      and(involvesAnyAccount(accountIds), eq(transactions.status, TransactionStatus.Planned), lte(transactions.date, until.toString())),
    )

    return this.toDomainListWithTags(records)
  }

  async findDatesByAccountIdAfter(accountId: string, date: LocalDate): Promise<LocalDate[]> {
    const records = await this.txHost.tx
      .selectDistinct({ date: transactions.date })
      .from(transactions)
      .where(and(eq(transactions.accountId, accountId), gt(transactions.date, date.toString())))
      .orderBy(asc(transactions.date))

    return records.map(record => LocalDate.parse(record.date))
  }

  async existsByAccountId(accountId: string): Promise<boolean> {
    const records = await this.txHost.tx.select({ id: transactions.id }).from(transactions).where(involvesAccount(accountId)).limit(1)

    return records.length > 0
  }

  async existsByCategoryId(categoryId: string): Promise<boolean> {
    const records = await this.txHost.tx.select({ id: transactions.id }).from(transactions).where(eq(transactions.categoryId, categoryId)).limit(1)

    return records.length > 0
  }

  async existsByRecurrenceId(recurrenceId: string): Promise<boolean> {
    const records = await this.txHost.tx.select({ id: transactions.id }).from(transactions).where(eq(transactions.recurrenceId, recurrenceId)).limit(1)

    return records.length > 0
  }

  async existsByDebitCardId(debitCardId: string): Promise<boolean> {
    const records = await this.txHost.tx.select({ id: transactions.id }).from(transactions).where(eq(transactions.debitCardId, debitCardId)).limit(1)

    return records.length > 0
  }

  async existsPlannedByAccountId(accountId: string): Promise<boolean> {
    const records = await this.txHost.tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(and(eq(transactions.status, 'planned'), involvesAccount(accountId)))
      .limit(1)

    return records.length > 0
  }

  async removeTagFromAll(tagId: string): Promise<void> {
    await this.txHost.tx.delete(transactionTags).where(eq(transactionTags.tagId, tagId))
  }

  async sumSignedAmountsByAccountId(accountId: string, plannedUntil: LocalDate): Promise<AccountTransactionTotals> {
    const signedAmount = signedAmountFor([accountId])

    const [totals] = await this.txHost.tx
      .select({
        settled: sql<number>`coalesce(sum(${signedAmount}) filter (where ${transactions.status} = 'settled'), 0)::bigint`.mapWith(Number),
        plannedUntil: sql<number>`coalesce(sum(${signedAmount}) filter (where ${transactions.status} = 'planned' and ${transactions.date} <= ${plannedUntil.toString()}), 0)::bigint`.mapWith(Number),
      })
      .from(transactions)
      .where(involvesAccount(accountId))

    return { settled: Money.fromCents(totals.settled), plannedUntil: Money.fromCents(totals.plannedUntil) }
  }

  async sumIncomeAndExpensesByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<IncomeAndExpenseTotals> {
    const [totals] = await this.txHost.tx
      .select({
        settledIncome: sumAmountsWhere('income', 'settled'),
        plannedIncome: sumAmountsWhere('income', 'planned'),
        settledExpenses: sumAmountsWhere('expense', 'settled'),
        plannedExpenses: sumAmountsWhere('expense', 'planned'),
      })
      .from(transactions)
      .where(and(eq(transactions.ownerId, ownerId), gte(transactions.date, from.toString()), lte(transactions.date, to.toString())))

    return {
      income: { settled: Money.fromCents(totals.settledIncome), planned: Money.fromCents(totals.plannedIncome) },
      expenses: { settled: Money.fromCents(totals.settledExpenses), planned: Money.fromCents(totals.plannedExpenses) },
    }
  }

  async sumIncomeAndExpensesPerMonthByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<MonthlyIncomeAndExpenseTotals[]> {
    const records = await this.txHost.tx
      .select({
        month: transactionMonth,
        settledIncome: sumAmountsWhere('income', 'settled'),
        plannedIncome: sumAmountsWhere('income', 'planned'),
        settledExpenses: sumAmountsWhere('expense', 'settled'),
        plannedExpenses: sumAmountsWhere('expense', 'planned'),
      })
      .from(transactions)
      .where(and(eq(transactions.ownerId, ownerId), gte(transactions.date, from.toString()), lte(transactions.date, to.toString())))
      .groupBy(transactionMonth)

    return records.map(({ month, settledIncome, plannedIncome, settledExpenses, plannedExpenses }) => ({
      month,
      income: { settled: Money.fromCents(settledIncome), planned: Money.fromCents(plannedIncome) },
      expenses: { settled: Money.fromCents(settledExpenses), planned: Money.fromCents(plannedExpenses) },
    }))
  }

  async sumExpensesPerCategoryByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<CategoryExpenseTotals[]> {
    const records = await this.txHost.tx
      .select({
        categoryId: sql<string>`${transactions.categoryId}`,
        settled: sumAmountsWhere('expense', 'settled'),
        planned: sumAmountsWhere('expense', 'planned'),
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.ownerId, ownerId),
          eq(transactions.type, TransactionType.Expense),
          gte(transactions.date, from.toString()),
          lte(transactions.date, to.toString()),
        ),
      )
      .groupBy(transactions.categoryId)

    return records.map(({ categoryId, settled, planned }) => ({
      categoryId,
      settled: Money.fromCents(settled),
      planned: Money.fromCents(planned),
    }))
  }

  async sumSettledAmountsByAccountIds(accountIds: string[]): Promise<Money> {
    const [totals] = await this.txHost.tx
      .select({ settled: sql<number>`coalesce(sum(${signedAmountFor(accountIds)}), 0)::bigint`.mapWith(Number) })
      .from(transactions)
      .where(and(involvesAnyAccount(accountIds), eq(transactions.status, TransactionStatus.Settled)))

    return Money.fromCents(totals.settled)
  }

  private selectRecords() {
    return this.txHost.tx
      .select({ ...getTableColumns(transactions), installmentCount: recurrences.installmentCount })
      .from(transactions)
      .leftJoin(recurrences, eq(recurrences.id, transactions.recurrenceId))
  }

  private async insertTags(transaction: Transaction): Promise<void> {
    const records = DrizzleTransactionMapper.toTagsPersistence(transaction)

    if (records.length > 0) {
      await this.txHost.tx.insert(transactionTags).values(records)
    }
  }

  private async toDomainWithTags(record: TransactionRecord): Promise<Transaction> {
    const tagIdsByTransactionId = await this.findTagIdsByTransactionIds([record.id])

    return DrizzleTransactionMapper.toDomain(record, tagIdsByTransactionId.get(record.id))
  }

  private async toDomainListWithTags(records: TransactionRecord[]): Promise<Transaction[]> {
    const tagIdsByTransactionId = await this.findTagIdsByTransactionIds(records.map(record => record.id))

    return records.map(record => DrizzleTransactionMapper.toDomain(record, tagIdsByTransactionId.get(record.id)))
  }

  private async findTagIdsByTransactionIds(transactionIds: string[]): Promise<Map<string, string[]>> {
    const tagIdsByTransactionId = new Map<string, string[]>()

    if (transactionIds.length === 0) {
      return tagIdsByTransactionId
    }

    const records = await this.txHost.tx
      .select()
      .from(transactionTags)
      .where(inArray(transactionTags.transactionId, transactionIds))
      .orderBy(asc(transactionTags.tagId))

    for (const { transactionId, tagId } of records) {
      tagIdsByTransactionId.set(transactionId, [...(tagIdsByTransactionId.get(transactionId) ?? []), tagId])
    }

    return tagIdsByTransactionId
  }
}
