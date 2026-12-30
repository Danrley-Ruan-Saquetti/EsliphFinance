import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { asc, eq, inArray } from 'drizzle-orm'

import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { Budget } from '@domain/budget/enterprise/entities/budget'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleBudgetMapper } from '@infra/database/drizzle/mappers/drizzle-budget-mapper'
import { budgetLimits, budgets } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleBudgetsRepository extends BudgetsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(budget: Budget): Promise<void> {
    await this.txHost.tx.insert(budgets).values(DrizzleBudgetMapper.toPersistence(budget))
    await this.insertLimits(budget)
  }

  async save(budget: Budget): Promise<void> {
    await this.txHost.tx.update(budgets).set(DrizzleBudgetMapper.toPersistence(budget)).where(eq(budgets.id, budget.id.toString()))
    await this.deleteLimits(budget)
    await this.insertLimits(budget)
  }

  async delete(budget: Budget): Promise<void> {
    await this.deleteLimits(budget)
    await this.txHost.tx.delete(budgets).where(eq(budgets.id, budget.id.toString()))
  }

  async findById(id: string): Promise<Budget | null> {
    const records = await this.txHost.tx.select().from(budgets).where(eq(budgets.id, id))
    const [budget] = await this.toDomainWithLimits(records)

    return budget ?? null
  }

  async findByIdForUpdate(id: string): Promise<Budget | null> {
    const records = await this.txHost.tx.select().from(budgets).where(eq(budgets.id, id)).for('update')
    const [budget] = await this.toDomainWithLimits(records)

    return budget ?? null
  }

  async findByCategoryId(categoryId: string): Promise<Budget | null> {
    const records = await this.txHost.tx.select().from(budgets).where(eq(budgets.categoryId, categoryId))
    const [budget] = await this.toDomainWithLimits(records)

    return budget ?? null
  }

  async findManyByOwnerId(ownerId: string): Promise<Budget[]> {
    const records = await this.txHost.tx.select().from(budgets).where(eq(budgets.ownerId, ownerId)).orderBy(asc(budgets.createdAt), asc(budgets.id))

    return this.toDomainWithLimits(records)
  }

  private async insertLimits(budget: Budget): Promise<void> {
    const limitRecords = DrizzleBudgetMapper.toLimitsPersistence(budget)

    if (limitRecords.length > 0) {
      await this.txHost.tx.insert(budgetLimits).values(limitRecords)
    }
  }

  private async deleteLimits(budget: Budget): Promise<void> {
    await this.txHost.tx.delete(budgetLimits).where(eq(budgetLimits.budgetId, budget.id.toString()))
  }

  private async toDomainWithLimits(records: (typeof budgets.$inferSelect)[]): Promise<Budget[]> {
    const limitsByBudgetId = await this.findLimitsByBudgetIds(records.map(record => record.id))

    return records.map(record => DrizzleBudgetMapper.toDomain(record, limitsByBudgetId.get(record.id)))
  }

  private async findLimitsByBudgetIds(budgetIds: string[]): Promise<Map<string, (typeof budgetLimits.$inferSelect)[]>> {
    const limitsByBudgetId = new Map<string, (typeof budgetLimits.$inferSelect)[]>()

    if (budgetIds.length === 0) {
      return limitsByBudgetId
    }

    const records = await this.txHost.tx.select().from(budgetLimits).where(inArray(budgetLimits.budgetId, budgetIds))

    for (const record of records) {
      limitsByBudgetId.set(record.budgetId, [...(limitsByBudgetId.get(record.budgetId) ?? []), record])
    }

    return limitsByBudgetId
  }
}
