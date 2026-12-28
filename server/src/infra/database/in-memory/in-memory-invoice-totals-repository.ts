import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'

export class InMemoryInvoiceTotalsRepository extends InvoiceTotalsRepository {
  constructor(
    private readonly invoicesRepository: InMemoryInvoicesRepository,
    private readonly transactionsRepository: InMemoryTransactionsRepository,
    private readonly refundsRepository: InMemoryRefundsRepository,
  ) {
    super()
  }

  async sumByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>> {
    const totals = new Map<string, Money>()

    for (const invoice of this.invoicesRepository.items) {
      if (invoiceIds.includes(invoice.id.toString())) {
        await this.addTotalOf(invoice, totals)
      }
    }

    return totals
  }

  sumInstallmentsByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>> {
    const totals = new Map<string, Money>()

    for (const invoice of this.invoicesRepository.items) {
      const installments = this.transactionsOf(invoice).filter(({ installment }) => installment !== null)

      if (invoiceIds.includes(invoice.id.toString()) && installments.length > 0) {
        totals.set(invoice.id.toString(), sumCharges(installments, invoice.accountId))
      }
    }

    return Promise.resolve(totals)
  }

  private async addTotalOf(invoice: Invoice, totals: Map<string, Money>): Promise<void> {
    const { accountId, period } = invoice
    const transactions = this.transactionsOf(invoice)
    const refunds = await this.refundsRepository.findManyByAccountIdAndDateRange(accountId.toString(), period.start, period.closingDate)

    if (transactions.length === 0 && refunds.length === 0) {
      return
    }

    const charged = sumCharges(transactions, accountId)

    totals.set(
      invoice.id.toString(),
      refunds.reduce((total, refund) => total.subtract(refund.amount), charged),
    )
  }

  private transactionsOf({ accountId, period }: Invoice): Transaction[] {
    return this.transactionsRepository.items.filter(transaction => transaction.accountId.equals(accountId) && period.contains(transaction.date))
  }
}

function sumCharges(transactions: Transaction[], accountId: UniqueEntityID): Money {
  return transactions.reduce((total, transaction) => total.subtract(transaction.signedAmountFor(accountId)), Money.zero())
}
