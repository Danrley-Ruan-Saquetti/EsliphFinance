import { Money } from '@core/value-objects/money'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'

export class InMemoryBalanceAdjustmentsRepository extends BalanceAdjustmentsRepository {
  readonly items: BalanceAdjustment[] = []

  create(balanceAdjustment: BalanceAdjustment): Promise<void> {
    this.items.push(balanceAdjustment)

    return Promise.resolve()
  }

  save(balanceAdjustment: BalanceAdjustment): Promise<void> {
    const index = this.items.findIndex(item => item.equals(balanceAdjustment))

    this.items[index] = balanceAdjustment

    return Promise.resolve()
  }

  delete(balanceAdjustment: BalanceAdjustment): Promise<void> {
    const index = this.items.findIndex(item => item.equals(balanceAdjustment))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<BalanceAdjustment | null> {
    return Promise.resolve(this.items.find(balanceAdjustment => balanceAdjustment.id.toString() === id) ?? null)
  }

  existsByAccountId(accountId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(balanceAdjustment => balanceAdjustment.accountId.toString() === accountId))
  }

  sumAmountsByAccountIds(accountIds: string[]): Promise<Money> {
    const accountAdjustments = this.items.filter(balanceAdjustment => accountIds.includes(balanceAdjustment.accountId.toString()))

    return Promise.resolve(accountAdjustments.reduce((total, balanceAdjustment) => total.add(balanceAdjustment.amount), Money.zero()))
  }
}
