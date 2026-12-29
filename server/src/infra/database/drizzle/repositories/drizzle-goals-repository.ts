import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { asc, eq } from 'drizzle-orm'

import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { Goal } from '@domain/goal/enterprise/entities/goal'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleGoalMapper } from '@infra/database/drizzle/mappers/drizzle-goal-mapper'
import { goals } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleGoalsRepository extends GoalsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(goal: Goal): Promise<void> {
    await this.txHost.tx.insert(goals).values(DrizzleGoalMapper.toPersistence(goal))
  }

  async save(goal: Goal): Promise<void> {
    await this.txHost.tx.update(goals).set(DrizzleGoalMapper.toPersistence(goal)).where(eq(goals.id, goal.id.toString()))
  }

  async delete(goal: Goal): Promise<void> {
    await this.txHost.tx.delete(goals).where(eq(goals.id, goal.id.toString()))
  }

  async findById(id: string): Promise<Goal | null> {
    const [record] = await this.txHost.tx.select().from(goals).where(eq(goals.id, id))

    return record ? DrizzleGoalMapper.toDomain(record) : null
  }

  async findByAccountId(accountId: string): Promise<Goal | null> {
    const [record] = await this.txHost.tx.select().from(goals).where(eq(goals.accountId, accountId))

    return record ? DrizzleGoalMapper.toDomain(record) : null
  }

  async findManyByOwnerId(ownerId: string): Promise<Goal[]> {
    const records = await this.txHost.tx.select().from(goals).where(eq(goals.ownerId, ownerId)).orderBy(asc(goals.createdAt), asc(goals.id))

    return records.map(record => DrizzleGoalMapper.toDomain(record))
  }
}
