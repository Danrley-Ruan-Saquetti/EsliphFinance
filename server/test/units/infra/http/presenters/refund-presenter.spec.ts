import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RefundPresenter } from '@infra/http/presenters/refund-presenter'
import { makeRefund } from '@tests/factories/make-refund'

const CREATED_AT = new Date('2026-12-12T12:00:00Z')

describe('RefundPresenter', () => {
  it('deve expor o estorno sem o dono, com o valor em centavos e a data sem horário (RNF-0004, RN-0128)', () => {
    const refund = makeRefund(
      { transactionId: new UniqueEntityID('transaction-1'), amount: Money.fromCents(6000), date: LocalDate.parse('2026-12-12'), createdAt: CREATED_AT },
      new UniqueEntityID('refund-1'),
    )

    const body = RefundPresenter.toHTTP(refund)

    expect(body).toEqual({
      id: 'refund-1',
      transactionId: 'transaction-1',
      amount: { amountInCents: 6000, formatted: '60.00' },
      date: '2026-12-12',
      createdAt: '2026-12-12T12:00:00.000Z',
    })
  })
})
