import { InvoiceSummary } from '@domain/invoice/application/use-cases/summarize-invoices'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class InvoicePresenter {
  static toHTTP({ invoice, previousBalance, totalAmount, paidAmount, amountDue, status }: InvoiceSummary) {
    return {
      id: invoice.id.toString(),
      accountId: invoice.accountId.toString(),
      periodStart: invoice.period.start.toString(),
      closingDate: invoice.period.closingDate.toString(),
      dueDate: invoice.dueDate.toString(),
      previousBalance: MoneyPresenter.toHTTP(previousBalance),
      totalAmount: MoneyPresenter.toHTTP(totalAmount),
      paidAmount: MoneyPresenter.toHTTP(paidAmount),
      amountDue: MoneyPresenter.toHTTP(amountDue),
      status,
    }
  }
}
