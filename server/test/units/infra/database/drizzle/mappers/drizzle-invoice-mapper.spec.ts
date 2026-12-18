import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { DrizzleInvoiceMapper } from '@infra/database/drizzle/mappers/drizzle-invoice-mapper'
import { makeInvoice } from '@tests/factories/make-invoice'

const INVOICE_ID = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b'
const OWNER_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const ACCOUNT_ID = '7c9e2d1a-3b4f-4e5d-8a6b-9c0d1e2f3a4b'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('DrizzleInvoiceMapper', () => {
  it('deve converter o registro em entidade', () => {
    const record = {
      id: INVOICE_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      periodStart: '2026-11-04',
      closingDate: '2026-12-03',
      dueDate: '2026-12-10',
      createdAt: CREATED_AT,
    }

    const invoice = DrizzleInvoiceMapper.toDomain(record)

    expect(invoice.id.toString()).toBe(INVOICE_ID)
    expect(invoice.ownerId.toString()).toBe(OWNER_ID)
    expect(invoice.accountId.toString()).toBe(ACCOUNT_ID)
    expect(invoice.period.start.toString()).toBe('2026-11-04')
    expect(invoice.period.closingDate.toString()).toBe('2026-12-03')
    expect(invoice.dueDate.toString()).toBe('2026-12-10')
    expect(invoice.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter a entidade em registro', () => {
    const invoice = makeInvoice(
      {
        ownerId: new UniqueEntityID(OWNER_ID),
        accountId: new UniqueEntityID(ACCOUNT_ID),
        period: InvoicePeriod.create({ start: LocalDate.parse('2026-11-04'), closingDate: LocalDate.parse('2026-12-03') }),
        dueDate: LocalDate.parse('2026-12-10'),
        createdAt: CREATED_AT,
      },
      new UniqueEntityID(INVOICE_ID),
    )

    const record = DrizzleInvoiceMapper.toPersistence(invoice)

    expect(record).toEqual({
      id: INVOICE_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      periodStart: '2026-11-04',
      closingDate: '2026-12-03',
      dueDate: '2026-12-10',
      createdAt: CREATED_AT,
    })
  })
})
