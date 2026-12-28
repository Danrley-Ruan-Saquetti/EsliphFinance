import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'

export interface InvoiceSummary {
  invoice: Invoice
  totalAmount: Money
  status: InvoiceStatus
}

export async function summarizeInvoices(invoiceTotalsRepository: InvoiceTotalsRepository, invoices: Invoice[], today: LocalDate): Promise<InvoiceSummary[]> {
  const totals = await invoiceTotalsRepository.sumByInvoiceIds(invoices.map(invoice => invoice.id.toString()))

  return invoices.map(invoice => {
    const totalAmount = totals.get(invoice.id.toString()) ?? Money.zero()
    const amountDue = totalAmount

    return { invoice, totalAmount, status: invoice.statusOn(today, amountDue) }
  })
}
