import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoiceSummary, summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'

class StubInvoiceTotalsRepository extends InvoiceTotalsRepository {
  readonly totals = new Map<string, Money>()
  calls = 0

  sumByInvoiceIds(): Promise<Map<string, Money>> {
    this.calls += 1

    return Promise.resolve(this.totals)
  }

  sumInstallmentsByInvoiceIds(): Promise<Map<string, Money>> {
    return Promise.resolve(new Map())
  }
}

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('credit-card')

let invoicesRepository: InMemoryInvoicesRepository
let invoiceTotalsRepository: StubInvoiceTotalsRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let recurrencesRepository: InMemoryRecurrencesRepository

describe('Resumir faturas', () => {
  beforeEach(() => {
    invoicesRepository = new InMemoryInvoicesRepository()
    invoiceTotalsRepository = new StubInvoiceTotalsRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    recurrencesRepository = new InMemoryRecurrencesRepository()
  })

  async function addInvoice(id: string, start: string, closingDate: string, dueDate: string, entriesInCents: number): Promise<Invoice> {
    const period = InvoicePeriod.create({ start: LocalDate.parse(start), closingDate: LocalDate.parse(closingDate) })
    const invoice = makeInvoice({ ownerId, accountId, period, dueDate: LocalDate.parse(dueDate) }, new UniqueEntityID(id))

    await invoicesRepository.create(invoice)
    invoiceTotalsRepository.totals.set(id, Money.fromCents(entriesInCents))

    return invoice
  }

  function addJanuary(entriesInCents: number): Promise<Invoice> {
    return addInvoice('january', '2026-12-04', '2027-01-03', '2027-01-10', entriesInCents)
  }

  function addFebruary(entriesInCents: number): Promise<Invoice> {
    return addInvoice('february', '2027-01-04', '2027-02-03', '2027-02-10', entriesInCents)
  }

  function addMarch(entriesInCents: number): Promise<Invoice> {
    return addInvoice('march', '2027-02-04', '2027-03-03', '2027-03-10', entriesInCents)
  }

  async function pay(invoice: Invoice, amountInCents: number, date = '2027-01-08'): Promise<void> {
    await invoicePaymentsRepository.create(
      makeInvoicePayment({
        creditCardAccountId: accountId,
        invoiceReferenceDate: invoice.period.middleDate,
        amount: Money.fromCents(amountInCents),
        date: LocalDate.parse(date),
      }),
    )
  }

  async function summarizeOn(today: string): Promise<InvoiceSummary[]> {
    return summarizeInvoices(
      { invoiceTotalsRepository, invoicePaymentsRepository, recurrencesRepository },
      { ownerId: ownerId.toString(), accountId: accountId.toString(), invoices: invoicesRepository.items, today: LocalDate.parse(today) },
    )
  }

  function previousBalancesOf(summaries: InvoiceSummary[]): number[] {
    return summaries.map(({ previousBalance }) => previousBalance.amountInCents)
  }

  function totalsOf(summaries: InvoiceSummary[]): number[] {
    return summaries.map(({ totalAmount }) => totalAmount.amountInCents)
  }

  function amountsDueOf(summaries: InvoiceSummary[]): number[] {
    return summaries.map(({ amountDue }) => amountDue.amountInCents)
  }

  it('deve juntar a cada Fatura o valor total, o valor pago, o saldo devedor e a situação, da mais recente para a mais antiga (RN-0054, RN-0090, RN-0091, RN-0092)', async () => {
    const january = await addJanuary(4590)

    await addFebruary(2000)
    await pay(january, 1000)

    const summaries = await summarizeOn('2027-01-04')

    expect(summaries.map(({ invoice }) => invoice.id.toString())).toEqual(['february', 'january'])
    expect(totalsOf(summaries)).toEqual([2000, 4590])
    expect(summaries.map(({ paidAmount }) => paidAmount.amountInCents)).toEqual([0, 1000])
    expect(amountsDueOf(summaries)).toEqual([2000, 3590])
    expect(summaries.map(({ status }) => status)).toEqual([InvoiceStatus.Open, InvoiceStatus.PartiallyPaid])
  })

  it('deve resumir com valores zero a Fatura sem lançamentos nem pagamentos (RN-0054)', async () => {
    await addJanuary(0)
    invoiceTotalsRepository.totals.clear()

    const summaries = await summarizeOn('2027-01-04')

    expect(totalsOf(summaries)).toEqual([0])
    expect(amountsDueOf(summaries)).toEqual([0])
    expect(summaries[0].status).toBe(InvoiceStatus.Paid)
  })

  it.each([
    ['fechada', '2027-01-04', 0],
    ['no dia do vencimento', '2027-01-10', 0],
    ['vencida', '2027-01-11', 6000],
  ])('deve levar à Fatura seguinte o saldo devedor da Fatura %s em %s como saldo anterior de %i (RN-0094)', async (_, today, previousBalance) => {
    const january = await addJanuary(10000)

    await addFebruary(2000)
    await pay(january, 4000)

    const summaries = await summarizeOn(today)

    expect(previousBalancesOf(summaries)).toEqual([previousBalance, 0])
    expect(totalsOf(summaries)).toEqual([2000 + previousBalance, 10000])
  })

  it('deve levar à Fatura seguinte como crédito o saldo devedor negativo da vencida (RN-0094)', async () => {
    const january = await addJanuary(10000)

    await addFebruary(2000)
    await pay(january, 12500)

    const summaries = await summarizeOn('2027-01-11')

    expect(previousBalancesOf(summaries)).toEqual([-2500, 0])
    expect(totalsOf(summaries)).toEqual([-500, 10000])
  })

  it('deve manter o saldo devedor e a situação da Fatura vencida que transferiu o saldo (RN-0091, RN-0092, RN-0094)', async () => {
    const january = await addJanuary(10000)
    const february = await addFebruary(0)

    await pay(january, 4000)
    await pay(february, 6000, '2027-02-05')

    const summaries = await summarizeOn('2027-02-05')

    expect(amountsDueOf(summaries)).toEqual([0, 6000])
    expect(summaries.map(({ status }) => status)).toEqual([InvoiceStatus.Paid, InvoiceStatus.PartiallyPaid])
  })

  it('deve deixar na última de três Faturas a soma dos lançamentos menos a soma dos pagamentos (RN-0091, RN-0094)', async () => {
    const january = await addJanuary(10000)
    const february = await addFebruary(2000)
    const march = await addMarch(3500)

    await pay(january, 4000)
    await pay(february, 9000, '2027-02-08')
    await pay(march, 500, '2027-02-11')

    const summaries = await summarizeOn('2027-02-11')

    expect(previousBalancesOf(summaries)).toEqual([-1000, 6000, 0])
    expect(amountsDueOf(summaries)).toEqual([2000, -1000, 6000])
  })

  it('deve recalcular as Faturas seguintes quando a Fatura antiga é paga depois do vencimento (RN-0057, RN-0094, RN-0195)', async () => {
    const january = await addJanuary(10000)

    await addFebruary(2000)
    await addMarch(3500)

    const beforePayment = await summarizeOn('2027-02-15')

    await pay(january, 10000, '2027-02-15')

    const afterPayment = await summarizeOn('2027-02-15')

    expect(amountsDueOf(beforePayment)).toEqual([15500, 12000, 10000])
    expect(amountsDueOf(afterPayment)).toEqual([5500, 2000, 0])
  })

  it('deve levar à Fatura seguinte o saldo devedor com as ocorrências não gravadas da vencida, somado às da própria Fatura (RN-0094, RN-0204)', async () => {
    const january = await addJanuary(10000)

    await addFebruary(2000)
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, amount: Money.fromCents(1000), startDate: LocalDate.parse('2026-11-10') }))
    await pay(january, 4000)

    const summaries = await summarizeOn('2027-01-11')

    expect(previousBalancesOf(summaries)).toEqual([7000, 0])
    expect(totalsOf(summaries)).toEqual([10000, 11000])
    expect(amountsDueOf(summaries)).toEqual([10000, 7000])
  })

  it('deve responder sem Faturas quando a Conta não possui nenhuma (RN-0054)', async () => {
    const summaries = await summarizeOn('2027-01-11')

    expect(summaries).toEqual([])
  })

  it('deve somar o saldo devedor uma vez só quando a Fatura anterior vence depois da seguinte, com os dias da Conta alterados (RN-0094, RN-0182)', async () => {
    await addInvoice('january', '2026-12-04', '2027-01-03', '2027-01-31', 10000)
    await addInvoice('short', '2027-01-04', '2027-01-10', '2027-01-11', 2000)
    await addInvoice('february', '2027-01-11', '2027-02-10', '2027-02-11', 500)

    const beforeJanuaryIsDue = await summarizeOn('2027-01-31')
    const afterJanuaryIsDue = await summarizeOn('2027-02-01')

    expect(amountsDueOf(beforeJanuaryIsDue)).toEqual([2500, 2000, 10000])
    expect(amountsDueOf(afterJanuaryIsDue)).toEqual([12500, 12000, 10000])
  })

  it('deve somar os lançamentos uma vez só, qualquer que seja o número de Faturas encadeadas', async () => {
    await addJanuary(10000)
    await addFebruary(2000)
    await addMarch(3500)

    await summarizeOn('2027-03-15')

    expect(invoiceTotalsRepository.calls).toBe(1)
  })
})
