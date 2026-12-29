import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { GoalPresenter } from '@infra/http/presenters/goal-presenter'
import { makeGoal } from '@tests/factories/make-goal'

describe('GoalPresenter', () => {
  it('deve expor a meta sem o dono, com os valores em centavos e o progresso (RNF-0004, RN-0073, RN-0074)', () => {
    const goal = makeGoal(
      {
        accountId: new UniqueEntityID('account-1'),
        targetAmount: Money.fromCents(500000),
        targetDate: LocalDate.parse('2027-07-01'),
        createdAt: new Date('2026-12-12T12:00:00Z'),
      },
      new UniqueEntityID('goal-1'),
    )

    const body = GoalPresenter.toHTTP(goal, goal.progressFor(Money.fromCents(125050)))

    expect(body).toEqual({
      id: 'goal-1',
      accountId: 'account-1',
      name: 'Viagem',
      targetAmount: { amountInCents: 500000, formatted: '5000.00' },
      targetDate: '2027-07-01',
      progress: { balance: { amountInCents: 125050, formatted: '1250.50' }, percentage: 25.01 },
      createdAt: '2026-12-12T12:00:00.000Z',
    })
  })

  it('deve expor a data alvo ausente como nula (RN-0073)', () => {
    const goal = makeGoal({ targetDate: null })

    expect(GoalPresenter.toHTTP(goal, goal.progressFor(Money.zero())).targetDate).toBeNull()
  })
})
