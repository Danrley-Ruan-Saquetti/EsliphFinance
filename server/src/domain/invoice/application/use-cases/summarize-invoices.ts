import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'

export interface InvoiceSummary {
  invoice: Invoice
  totalAmount: Money
  paidAmount: Money
  amountDue: Money
  status: InvoiceStatus
}

export interface InvoiceSummaryRepositories {
  invoiceTotalsRepository: InvoiceTotalsRepository
  invoicePaymentsRepository: InvoicePaymentsRepository
  recurrencesRepository: RecurrencesRepository
}

export interface AccountInvoices {
  ownerId: string
  accountId: string
  invoices: Invoice[]
  today: LocalDate
}

export async function summarizeInvoices(
  { invoiceTotalsRepository, invoicePaymentsRepository, recurrencesRepository }: InvoiceSummaryRepositories,
  { ownerId, accountId, invoices, today }: AccountInvoices,
): Promise<InvoiceSummary[]> {
  if (invoices.length === 0) {
    return []
  }

  const invoiceIds = invoices.map(invoice => invoice.id.toString())
  const totals = await invoiceTotalsRepository.sumByInvoiceIds(invoiceIds)
  const payments = await invoicePaymentsRepository.sumAmountsByInvoiceIds(invoiceIds)
  const recurrences = await recurrencesRepository.findManyStandard({ ownerId, accountId, to: lastClosingDate(invoices) })

  return invoices.map(invoice => {
    const persistedAmount = totals.get(invoice.id.toString()) ?? Money.zero()
    const totalAmount = persistedAmount.subtract(sumOccurrences(recurrences, invoice))
    const paidAmount = payments.get(invoice.id.toString()) ?? Money.zero()
    const amountDue = totalAmount.subtract(paidAmount)

    return { invoice, totalAmount, paidAmount, amountDue, status: invoice.statusOn(today, amountDue, paidAmount) }
  })
}

function lastClosingDate(invoices: Invoice[]): LocalDate {
  return invoices.map(invoice => invoice.period.closingDate).reduce((last, date) => (date.isAfter(last) ? date : last))
}

function sumOccurrences(recurrences: Recurrence[], { accountId, period }: Invoice): Money {
  const interval = { from: period.start, to: period.closingDate }

  return recurrences.reduce((sum, recurrence) => sum.add(recurrence.sumOccurrencesFor(accountId, interval)), Money.zero())
}
