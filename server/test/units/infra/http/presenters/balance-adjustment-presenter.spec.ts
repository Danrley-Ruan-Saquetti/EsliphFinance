import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BalanceAdjustmentPresenter } from '@infra/http/presenters/balance-adjustment-presenter'
import { makeBalanceAdjustment } from '@tests/factories/make-balance-adjustment'

const CREATED_AT = new Date('2026-12-12T12:00:00Z')

describe('BalanceAdjustmentPresenter', () => {
  it('deve expor o ajuste sem o dono, com o valor assinado em centavos e a data sem horário (RNF-0004, RN-0133)', () => {
    const balanceAdjustment = makeBalanceAdjustment(
      { accountId: new UniqueEntityID('account-1'), amount: Money.fromCents(-2550), date: LocalDate.parse('2026-12-12'), createdAt: CREATED_AT },
      new UniqueEntityID('adjustment-1'),
    )

    const body = BalanceAdjustmentPresenter.toHTTP(balanceAdjustment)

    expect(body).toEqual({
      id: 'adjustment-1',
      accountId: 'account-1',
      amount: { amountInCents: -2550, formatted: '-25.50' },
      date: '2026-12-12',
      createdAt: '2026-12-12T12:00:00.000Z',
    })
  })
})
