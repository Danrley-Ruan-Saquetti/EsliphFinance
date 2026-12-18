import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('card-1')

let invoicesRepository: InMemoryInvoicesRepository

function cardWith(closingDay: number, dueDay: number) {
  return makeCreditCardAccount({ ownerId, creditCardTerms: CreditCardTerms.create({ limit: Money.fromCents(500000), closingDay, dueDay }) }, accountId)
}

function storedInvoice(start: string, closingDate: string, dueDate: string, override: { accountId?: UniqueEntityID } = {}) {
  return makeInvoice({
    ownerId,
    accountId: override.accountId ?? accountId,
    period: InvoicePeriod.create({ start: LocalDate.parse(start), closingDate: LocalDate.parse(closingDate) }),
    dueDate: LocalDate.parse(dueDate),
  })
}

describe('Encontrar ou abrir Fatura', () => {
  beforeEach(() => {
    invoicesRepository = new InMemoryInvoicesRepository()
  })

  it('não deve atribuir Fatura ao lançamento em Conta de grupo "Padrão" (RN-0052)', async () => {
    const account = makeAccount({ ownerId })

    const invoice = await findOrOpenInvoice(invoicesRepository, account, LocalDate.parse('2026-12-10'))

    expect(invoice).toBeNull()
    expect(invoicesRepository.items).toHaveLength(0)
  })

  it('deve abrir a Fatura do período que contém a data, com o vencimento, para o dono da Conta (RN-0052, RN-0053, RN-0054, RN-0181)', async () => {
    const invoice = await findOrOpenInvoice(invoicesRepository, cardWith(3, 10), LocalDate.parse('2026-12-03'))

    expect(invoicesRepository.items).toHaveLength(1)
    expect(invoicesRepository.items[0]).toBe(invoice)
    expect(invoice?.ownerId.equals(ownerId)).toBe(true)
    expect(invoice?.accountId.equals(accountId)).toBe(true)
    expect(invoice?.period.start.toString()).toBe('2026-11-04')
    expect(invoice?.period.closingDate.toString()).toBe('2026-12-03')
    expect(invoice?.dueDate.toString()).toBe('2026-12-10')
  })

  it('deve abrir a Fatura seguinte para a data posterior ao dia de fechamento (RN-0053)', async () => {
    const account = cardWith(3, 10)

    await findOrOpenInvoice(invoicesRepository, account, LocalDate.parse('2026-12-03'))

    const next = await findOrOpenInvoice(invoicesRepository, account, LocalDate.parse('2026-12-04'))

    expect(invoicesRepository.items).toHaveLength(2)
    expect(next?.period.start.toString()).toBe('2026-12-04')
    expect(next?.period.closingDate.toString()).toBe('2027-01-03')
    expect(next?.dueDate.toString()).toBe('2027-01-10')
  })

  it('deve vencer no mês seguinte ao fechamento quando o dia de vencimento é menor que o de fechamento (RN-0181)', async () => {
    const invoice = await findOrOpenInvoice(invoicesRepository, cardWith(25, 5), LocalDate.parse('2026-12-10'))

    expect(invoice?.period.closingDate.toString()).toBe('2026-12-25')
    expect(invoice?.dueDate.toString()).toBe('2027-01-05')
  })

  it('deve reaproveitar a Fatura gravada cujo período contém a data (RN-0053)', async () => {
    const stored = storedInvoice('2026-11-04', '2026-12-03', '2026-12-10')

    await invoicesRepository.create(stored)

    const invoice = await findOrOpenInvoice(invoicesRepository, cardWith(3, 10), LocalDate.parse('2026-11-20'))

    expect(invoice).toBe(stored)
    expect(invoicesRepository.items).toHaveLength(1)
  })

  it('deve preservar o período gravado quando o dia de fechamento da Conta mudou (RN-0182)', async () => {
    const stored = storedInvoice('2026-11-11', '2026-12-10', '2026-12-15')

    await invoicesRepository.create(stored)

    const invoice = await findOrOpenInvoice(invoicesRepository, cardWith(20, 27), LocalDate.parse('2026-12-05'))

    expect(invoice).toBe(stored)
  })

  it('deve começar a Fatura seguinte no dia posterior ao fechamento da gravada quando o dia de fechamento mudou (RN-0182, RN-0213)', async () => {
    await invoicesRepository.create(storedInvoice('2026-11-11', '2026-12-10', '2026-12-15'))

    const invoice = await findOrOpenInvoice(invoicesRepository, cardWith(20, 27), LocalDate.parse('2026-12-15'))

    expect(invoice?.period.start.toString()).toBe('2026-12-11')
    expect(invoice?.period.closingDate.toString()).toBe('2026-12-20')
    expect(invoice?.dueDate.toString()).toBe('2026-12-27')
  })

  it('deve fechar a Fatura anterior no dia que precede a gravada quando o dia de fechamento mudou (RN-0182, RN-0214)', async () => {
    await invoicesRepository.create(storedInvoice('2026-12-11', '2027-01-10', '2027-01-15'))

    const invoice = await findOrOpenInvoice(invoicesRepository, cardWith(20, 27), LocalDate.parse('2026-12-01'))

    expect(invoice?.period.start.toString()).toBe('2026-11-21')
    expect(invoice?.period.closingDate.toString()).toBe('2026-12-10')
    expect(invoice?.dueDate.toString()).toBe('2026-12-27')
  })

  it('deve ignorar as Faturas de outra Conta (RN-0053)', async () => {
    await invoicesRepository.create(storedInvoice('2026-11-04', '2026-12-03', '2026-12-10', { accountId: new UniqueEntityID('card-2') }))

    const invoice = await findOrOpenInvoice(invoicesRepository, cardWith(3, 10), LocalDate.parse('2026-11-20'))

    expect(invoicesRepository.items).toHaveLength(2)
    expect(invoice?.accountId.equals(accountId)).toBe(true)
  })
})
