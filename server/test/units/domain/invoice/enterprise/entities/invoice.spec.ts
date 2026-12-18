import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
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
})
