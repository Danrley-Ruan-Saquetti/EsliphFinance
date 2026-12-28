import { describe, expect, it } from 'vitest'

import { DrizzleInvoicePaymentMapper } from '@infra/database/drizzle/mappers/drizzle-invoice-payment-mapper'

const record = {
  id: '5e2a1c3b-4d6f-4a70-9b8c-0d1e2f3a4b5c',
  ownerId: '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f',
  creditCardAccountId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  invoiceReferenceDate: '2026-11-18',
  accountId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
  amount: 6000,
  date: '2026-12-08',
  createdAt: new Date('2026-12-08T12:00:00Z'),
}

describe('DrizzleInvoicePaymentMapper', () => {
  it('deve converter o registro em entidade', () => {
    const payment = DrizzleInvoicePaymentMapper.toDomain(record)

    expect(payment.id.toString()).toBe(record.id)
    expect(payment.ownerId.toString()).toBe(record.ownerId)
    expect(payment.creditCardAccountId.toString()).toBe(record.creditCardAccountId)
    expect(payment.invoiceReferenceDate.toString()).toBe('2026-11-18')
    expect(payment.accountId.toString()).toBe(record.accountId)
    expect(payment.amount.amountInCents).toBe(6000)
    expect(payment.date.toString()).toBe('2026-12-08')
    expect(payment.createdAt).toEqual(record.createdAt)
  })

  it('deve converter a entidade no mesmo registro', () => {
    const payment = DrizzleInvoicePaymentMapper.toDomain(record)

    expect(DrizzleInvoicePaymentMapper.toPersistence(payment)).toEqual(record)
  })
})
