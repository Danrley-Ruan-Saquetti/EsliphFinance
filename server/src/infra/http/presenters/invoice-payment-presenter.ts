import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class InvoicePaymentPresenter {
  static toHTTP(payment: InvoicePayment) {
    return {
      id: payment.id.toString(),
      creditCardAccountId: payment.creditCardAccountId.toString(),
      accountId: payment.accountId.toString(),
      amount: MoneyPresenter.toHTTP(payment.amount),
      date: payment.date.toString(),
      createdAt: payment.createdAt.toISOString(),
    }
  }
}
