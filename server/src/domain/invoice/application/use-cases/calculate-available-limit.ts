import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'

export interface AvailableLimitRepositories {
  invoicesRepository: InvoicesRepository
  invoiceTotalsRepository: InvoiceTotalsRepository
  invoicePaymentsRepository: InvoicePaymentsRepository
  recurrencesRepository: RecurrencesRepository
}

export interface AvailableLimitInput {
  ownerId: string
  accountId: string
  limit: Money
  today: LocalDate
}

export async function calculateAvailableLimit(
  { invoicesRepository, invoiceTotalsRepository, invoicePaymentsRepository, recurrencesRepository }: AvailableLimitRepositories,
  { ownerId, accountId, limit, today }: AvailableLimitInput,
): Promise<Money> {
  const invoices = await invoicesRepository.findManyByAccountId(accountId)

  const summaries = await summarizeInvoices(
    { invoiceTotalsRepository, invoicePaymentsRepository, recurrencesRepository },
    { ownerId, accountId, invoices, today },
  )

  const futureInvoiceIds = invoices.filter(invoice => invoice.isFutureOn(today)).map(({ id }) => id.toString())
  const futureInstallments = await invoiceTotalsRepository.sumInstallmentsByInvoiceIds(futureInvoiceIds)

  const committedAmount = summaries
    .filter(({ invoice }) => !invoice.isOverdueOn(today))
    .map(({ invoice, previousBalance, amountDue, paidAmount }) => {
      const installmentsAmount = futureInstallments.get(invoice.id.toString()) ?? Money.zero()

      return invoice.isFutureOn(today) ? installmentsAmount.add(previousBalance).subtract(paidAmount) : amountDue
    })
    .reduce((sum, amount) => sum.add(amount), Money.zero())

  return limit.subtract(committedAmount)
}
