import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class RefundPresenter {
  static toHTTP(refund: Refund) {
    return {
      id: refund.id.toString(),
      transactionId: refund.transactionId.toString(),
      amount: MoneyPresenter.toHTTP(refund.amount),
      date: refund.date.toString(),
      createdAt: refund.createdAt.toISOString(),
    }
  }
}
