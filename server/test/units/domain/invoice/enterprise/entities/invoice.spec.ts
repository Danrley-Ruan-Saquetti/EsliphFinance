import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const period = InvoicePeriod.create({ start: LocalDate.parse('2026-11-04'), closingDate: LocalDate.parse('2026-12-03') })

describe('Invoice', () => {
  it('deve criar a Fatura com o período e a data de vencimento (RN-0054)', () => {
    const invoice = Invoice.create({ ownerId, accountId, period, dueDate: LocalDate.parse('2026-12-10') })

    expect(invoice.ownerId.equals(ownerId)).toBe(true)
    expect(invoice.accountId.equals(accountId)).toBe(true)
    expect(invoice.period.equals(period)).toBe(true)
    expect(invoice.dueDate.toString()).toBe('2026-12-10')
    expect(invoice.createdAt).toBeInstanceOf(Date)
  })

  it('deve manter o instante de criação informado', () => {
    const createdAt = new Date('2026-12-01T12:00:00Z')

    const invoice = Invoice.create({ ownerId, accountId, period, dueDate: LocalDate.parse('2026-12-10'), createdAt })

    expect(invoice.createdAt).toEqual(createdAt)
  })

  it.each(['2026-12-03', '2026-12-02'])('deve recusar o vencimento em %s, que não é posterior ao fechamento (RN-0181)', dueDate => {
    expect(() => Invoice.create({ ownerId, accountId, period, dueDate: LocalDate.parse(dueDate) })).toThrow(InvariantError)
  })

  it.each([
    ['2026-11-03', 1, 0, InvoiceStatus.Open],
    ['2026-12-03', 1, 0, InvoiceStatus.Open],
    ['2026-12-03', 0, 0, InvoiceStatus.Open],
    ['2026-12-03', 1, 1, InvoiceStatus.Open],
    ['2026-12-03', 0, 1, InvoiceStatus.Open],
    ['2026-12-04', 1, 0, InvoiceStatus.Closed],
    ['2026-12-04', 1, 1, InvoiceStatus.PartiallyPaid],
    ['2026-12-04', 0, 1, InvoiceStatus.Paid],
    ['2026-12-04', -1, 1, InvoiceStatus.Paid],
    ['2026-12-04', 0, 0, InvoiceStatus.Paid],
    ['2026-12-04', -1, 0, InvoiceStatus.Paid],
  ])('deve ter em %s, com saldo devedor de %i e %i centavos pagos, a situação %s quando fecha em 2026-12-03 (RN-0055, RN-0090, RN-0092)', (today, amountDue, paidAmount, status) => {
    const invoice = Invoice.create({ ownerId, accountId, period, dueDate: LocalDate.parse('2026-12-10') })

    expect(invoice.statusOn(LocalDate.parse(today), Money.fromCents(amountDue), Money.fromCents(paidAmount))).toBe(status)
  })

  it.each([
    ['2026-12-04', false],
    ['2026-12-10', false],
    ['2026-12-11', true],
  ])('deve responder em %s se está vencida com %s quando vence em 2026-12-10 (RN-0094)', (today, isOverdue) => {
    const invoice = Invoice.create({ ownerId, accountId, period, dueDate: LocalDate.parse('2026-12-10') })

    expect(invoice.isOverdueOn(LocalDate.parse(today))).toBe(isOverdue)
  })

  it('deve ser futura só até a véspera do início do período (RN-0090)', () => {
    const invoice = Invoice.create({ ownerId, accountId, period, dueDate: LocalDate.parse('2026-12-10') })

    expect(invoice.isFutureOn(LocalDate.parse('2026-11-03'))).toBe(true)
    expect(invoice.isFutureOn(LocalDate.parse('2026-11-04'))).toBe(false)
  })

  it('deve reconhecer só o próprio dono (RN-0010)', () => {
    const invoice = Invoice.create({ ownerId, accountId, period, dueDate: LocalDate.parse('2026-12-10') })

    expect(invoice.isOwnedBy('owner-a')).toBe(true)
    expect(invoice.isOwnedBy('owner-b')).toBe(false)
  })
})
