import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { eq, inArray, sql } from 'drizzle-orm'

import { Money } from '@core/value-objects/money'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleBalanceAdjustmentMapper } from '@infra/database/drizzle/mappers/drizzle-balance-adjustment-mapper'
import { balanceAdjustments } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleBalanceAdjustmentsRepository extends BalanceAdjustmentsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(balanceAdjustment: BalanceAdjustment): Promise<void> {
    await this.txHost.tx.insert(balanceAdjustments).values(DrizzleBalanceAdjustmentMapper.toPersistence(balanceAdjustment))
  }

  async save(balanceAdjustment: BalanceAdjustment): Promise<void> {
    await this.txHost.tx
      .update(balanceAdjustments)
      .set(DrizzleBalanceAdjustmentMapper.toPersistence(balanceAdjustment))
      .where(eq(balanceAdjustments.id, balanceAdjustment.id.toString()))
  }

  async delete(balanceAdjustment: BalanceAdjustment): Promise<void> {
    await this.txHost.tx.delete(balanceAdjustments).where(eq(balanceAdjustments.id, balanceAdjustment.id.toString()))
  }

  async findById(id: string): Promise<BalanceAdjustment | null> {
    const [record] = await this.txHost.tx.select().from(balanceAdjustments).where(eq(balanceAdjustments.id, id))

    return record ? DrizzleBalanceAdjustmentMapper.toDomain(record) : null
  }

  async existsByAccountId(accountId: string): Promise<boolean> {
    const records = await this.txHost.tx.select({ id: balanceAdjustments.id }).from(balanceAdjustments).where(eq(balanceAdjustments.accountId, accountId)).limit(1)

    return records.length > 0
  }

  async sumAmountsByAccountIds(accountIds: string[]): Promise<Money> {
    const [totals] = await this.txHost.tx
      .select({ adjusted: sql<number>`coalesce(sum(${balanceAdjustments.amount}), 0)::bigint`.mapWith(Number) })
      .from(balanceAdjustments)
      .where(inArray(balanceAdjustments.accountId, accountIds))

    return Money.fromCents(totals.adjusted)
  }
}
