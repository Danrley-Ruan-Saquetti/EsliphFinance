import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { asc, eq } from 'drizzle-orm'

import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { Budget } from '@domain/budget/enterprise/entities/budget'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleBudgetMapper } from '@infra/database/drizzle/mappers/drizzle-budget-mapper'
import { budgets } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleBudgetsRepository extends BudgetsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(budget: Budget): Promise<void> {
    await this.txHost.tx.insert(budgets).values(DrizzleBudgetMapper.toPersistence(budget))
  }

  async save(budget: Budget): Promise<void> {
    await this.txHost.tx.update(budgets).set(DrizzleBudgetMapper.toPersistence(budget)).where(eq(budgets.id, budget.id.toString()))
  }

  async delete(budget: Budget): Promise<void> {
    await this.txHost.tx.delete(budgets).where(eq(budgets.id, budget.id.toString()))
  }

  async findById(id: string): Promise<Budget | null> {
    const [record] = await this.txHost.tx.select().from(budgets).where(eq(budgets.id, id))

    return record ? DrizzleBudgetMapper.toDomain(record) : null
  }

  async findByCategoryId(categoryId: string): Promise<Budget | null> {
    const [record] = await this.txHost.tx.select().from(budgets).where(eq(budgets.categoryId, categoryId))

    return record ? DrizzleBudgetMapper.toDomain(record) : null
  }

  async findManyByOwnerId(ownerId: string): Promise<Budget[]> {
    const records = await this.txHost.tx.select().from(budgets).where(eq(budgets.ownerId, ownerId)).orderBy(asc(budgets.createdAt), asc(budgets.id))

    return records.map(record => DrizzleBudgetMapper.toDomain(record))
  }
}
