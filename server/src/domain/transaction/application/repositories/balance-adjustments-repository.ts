import { Money } from '@core/value-objects/money'
import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'

export abstract class BalanceAdjustmentsRepository {
  abstract create(balanceAdjustment: BalanceAdjustment): Promise<void>
  abstract save(balanceAdjustment: BalanceAdjustment): Promise<void>
  abstract delete(balanceAdjustment: BalanceAdjustment): Promise<void>
  abstract findById(id: string): Promise<BalanceAdjustment | null>
  abstract existsByAccountId(accountId: string): Promise<boolean>
  abstract sumAmountsByAccountIds(accountIds: string[]): Promise<Money>
}
