import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { makeInvoice } from '@tests/factories/make-invoice'

class StubInvoiceTotalsRepository extends InvoiceTotalsRepository {
  sumByInvoiceIds(): Promise<Map<string, Money>> {
    return Promise.resolve(new Map([['invoice-1', Money.fromCents(4590)]]))
  }
}

describe('Resumir faturas', () => {
  it('deve juntar a cada Fatura o seu valor total, zero quando não há lançamentos, e a situação na data (RN-0054, RN-0090, RN-0092)', async () => {
    const invoices = [makeInvoice({}, new UniqueEntityID('invoice-1')), makeInvoice({}, new UniqueEntityID('invoice-2'))]

    const summaries = await summarizeInvoices(new StubInvoiceTotalsRepository(), new InMemoryRecurrencesRepository(), {
      ownerId: 'owner-a',
      accountId: 'account-1',
      invoices,
      today: LocalDate.parse('2026-12-04'),
    })

    expect(summaries.map(({ totalAmount }) => totalAmount.amountInCents)).toEqual([4590, 0])
    expect(summaries.map(({ status }) => status)).toEqual([InvoiceStatus.Closed, InvoiceStatus.Paid])
  })
})
