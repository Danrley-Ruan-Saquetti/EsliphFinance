import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Refund } from '@domain/transaction/enterprise/entities/refund'

const ownerId = new UniqueEntityID('owner-a')
const transactionId = new UniqueEntityID('transaction-1')
const CREATED_AT = new Date('2026-12-12T12:00:00Z')

describe('Refund', () => {
  it('deve criar o estorno com a data, o valor e a transação estornada (RN-0096, RN-0128)', () => {
    const refund = Refund.create({ ownerId, transactionId, amount: Money.fromCents(6000), date: LocalDate.parse('2026-12-12'), createdAt: CREATED_AT })

    expect(refund.ownerId).toBe(ownerId)
    expect(refund.transactionId).toBe(transactionId)
    expect(refund.amount.amountInCents).toBe(6000)
    expect(refund.date.toString()).toBe('2026-12-12')
    expect(refund.createdAt).toBe(CREATED_AT)
  })

  it('deve preencher o instante de criação quando ele não é informado', () => {
    const refund = Refund.create({ ownerId, transactionId, amount: Money.fromCents(1), date: LocalDate.parse('2026-12-12') })

    expect(refund.createdAt).toBeInstanceOf(Date)
  })

  it('deve lançar InvariantError quando o valor é zero', () => {
    expect(() => Refund.create({ ownerId, transactionId, amount: Money.zero(), date: LocalDate.parse('2026-12-12') })).toThrow(InvariantError)
  })

  it('deve lançar InvariantError quando o valor é negativo', () => {
    expect(() => Refund.create({ ownerId, transactionId, amount: Money.fromCents(-1), date: LocalDate.parse('2026-12-12') })).toThrow(InvariantError)
  })
})
