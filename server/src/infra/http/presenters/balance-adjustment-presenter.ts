import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class BalanceAdjustmentPresenter {
  static toHTTP(balanceAdjustment: BalanceAdjustment) {
    return {
      id: balanceAdjustment.id.toString(),
      accountId: balanceAdjustment.accountId.toString(),
      amount: MoneyPresenter.toHTTP(balanceAdjustment.amount),
      date: balanceAdjustment.date.toString(),
      createdAt: balanceAdjustment.createdAt.toISOString(),
    }
  }
}
