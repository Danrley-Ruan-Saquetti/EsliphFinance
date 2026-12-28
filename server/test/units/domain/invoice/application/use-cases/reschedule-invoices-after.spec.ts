import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'
import { rescheduleInvoicesAfter } from '@domain/invoice/application/use-cases/reschedule-invoices-after'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'

const accountId = new UniqueEntityID('card-1')
const creditCardTerms = CreditCardTerms.create({ limit: Money.fromCents(500000), closingDay: 20, dueDay: 27 })
const account = makeCreditCardAccount({ creditCardTerms }, accountId)

let invoicesRepository: InMemoryInvoicesRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let openInvoice: Invoice

function invoiceOf(start: string, closingDate: string, dueDate: string): Invoice {
  const period = InvoicePeriod.create({ start: LocalDate.parse(start), closingDate: LocalDate.parse(closingDate) })

  return makeInvoice({ accountId, period, dueDate: LocalDate.parse(dueDate) })
}

describe('Refazer as Faturas posteriores à "Aberta"', () => {
  beforeEach(async () => {
    invoicesRepository = new InMemoryInvoicesRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    openInvoice = invoiceOf('2026-12-11', '2027-01-10', '2027-01-15')

    await invoicesRepository.create(openInvoice)
    await invoicesRepository.create(invoiceOf('2027-01-11', '2027-02-10', '2027-02-15'))
  })

  it('deve abrir uma Fatura por período novo, sem repetir a de lançamentos do mesmo período (RN-0053, RN-0182, RN-0213)', async () => {
    const dates = ['2027-01-15', '2027-01-28', '2027-02-05'].map(date => LocalDate.parse(date))

    await rescheduleInvoicesAfter(invoicesRepository, invoicePaymentsRepository, account, openInvoice, dates)

    expect(invoicesRepository.items[0]).toBe(openInvoice)
    const rescheduled = invoicesRepository.items.slice(1).map(({ period, dueDate }) => {
      return [period.start, period.closingDate, dueDate].map(date => date.toString())
    })

    expect(rescheduled).toEqual([
      ['2027-01-11', '2027-01-20', '2027-01-27'],
      ['2027-01-21', '2027-02-20', '2027-02-27'],
    ])
  })

  it('deve manter só a "Aberta" quando não há lançamento posterior a ela (RN-0182)', async () => {
    await rescheduleInvoicesAfter(invoicesRepository, invoicePaymentsRepository, account, openInvoice, [])

    expect(invoicesRepository.items).toEqual([openInvoice])
  })

  it('deve reabrir a Fatura futura que só tem pagamento, sem repetir a que já tem lançamento (RN-0057, RN-0182)', async () => {
    for (const referenceDate of ['2027-01-26', '2027-02-24']) {
      await invoicePaymentsRepository.create(makeInvoicePayment({ creditCardAccountId: accountId, invoiceReferenceDate: LocalDate.parse(referenceDate) }))
    }

    await rescheduleInvoicesAfter(invoicesRepository, invoicePaymentsRepository, account, openInvoice, [LocalDate.parse('2027-01-28')])

    expect(invoicesRepository.items.map(({ period }) => period.closingDate.toString())).toEqual(['2027-01-10', '2027-02-20', '2027-03-20'])
  })
})
