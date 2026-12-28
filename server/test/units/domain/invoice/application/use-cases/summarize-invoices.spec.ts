import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'

class StubInvoiceTotalsRepository extends InvoiceTotalsRepository {
  sumByInvoiceIds(): Promise<Map<string, Money>> {
    const total = Money.fromCents(4590)

    return Promise.resolve(
      new Map([
        ['invoice-1', total],
        ['invoice-3', total],
      ]),
    )
  }
}

describe('Resumir faturas', () => {
  it('deve juntar a cada Fatura o valor total, o valor pago, o saldo devedor e a situação, zero quando não há lançamentos (RN-0054, RN-0090, RN-0091, RN-0092)', async () => {
    const invoicesRepository = new InMemoryInvoicesRepository()
    const invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    const invoices = ['invoice-1', 'invoice-2', 'invoice-3'].map(id => makeInvoice({}, new UniqueEntityID(id)))

    for (const invoice of invoices) {
      await invoicesRepository.create(invoice)
    }

    await invoicePaymentsRepository.create(makeInvoicePayment({ creditCardAccountId: invoices[2].accountId, amount: Money.fromCents(1000) }))

    const summaries = await summarizeInvoices(
      { invoiceTotalsRepository: new StubInvoiceTotalsRepository(), invoicePaymentsRepository, recurrencesRepository: new InMemoryRecurrencesRepository() },
      { ownerId: 'owner-a', accountId: 'account-1', invoices, today: LocalDate.parse('2026-12-04') },
    )

    expect(summaries.map(({ totalAmount }) => totalAmount.amountInCents)).toEqual([4590, 0, 4590])
    expect(summaries.map(({ paidAmount }) => paidAmount.amountInCents)).toEqual([0, 0, 1000])
    expect(summaries.map(({ amountDue }) => amountDue.amountInCents)).toEqual([4590, 0, 3590])
    expect(summaries.map(({ status }) => status)).toEqual([InvoiceStatus.Closed, InvoiceStatus.Paid, InvoiceStatus.PartiallyPaid])
  })
})
