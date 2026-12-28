import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'

export interface InvoiceSummary {
  invoice: Invoice
  totalAmount: Money
  paidAmount: Money
  amountDue: Money
  status: InvoiceStatus
}

export async function summarizeInvoices(
  invoiceTotalsRepository: InvoiceTotalsRepository,
  invoicePaymentsRepository: InvoicePaymentsRepository,
  invoices: Invoice[],
  today: LocalDate,
): Promise<InvoiceSummary[]> {
  const invoiceIds = invoices.map(invoice => invoice.id.toString())
  const totals = await invoiceTotalsRepository.sumByInvoiceIds(invoiceIds)
  const payments = await invoicePaymentsRepository.sumAmountsByInvoiceIds(invoiceIds)

  return invoices.map(invoice => {
    const totalAmount = totals.get(invoice.id.toString()) ?? Money.zero()
    const paidAmount = payments.get(invoice.id.toString()) ?? Money.zero()
    const amountDue = totalAmount.subtract(paidAmount)

    return { invoice, totalAmount, paidAmount, amountDue, status: invoice.statusOn(today, amountDue, paidAmount) }
  })
}
