import { describe, expect, it } from 'vitest'

import { Money } from '@core/value-objects/money'
import { GoalProgress } from '@domain/goal/enterprise/value-objects/goal-progress'

function percentageOf(balanceInCents: number, targetInCents: number): number {
  return GoalProgress.create({ balance: Money.fromCents(balanceInCents), targetAmount: Money.fromCents(targetInCents) }).percentage
}

describe('GoalProgress', () => {
  it('deve expor o saldo da conta vinculada (RN-0074)', () => {
    const progress = GoalProgress.create({ balance: Money.fromCents(2500), targetAmount: Money.fromCents(10000) })

    expect(progress.balance.amountInCents).toBe(2500)
  })

  it('deve calcular o percentual do saldo em relação ao valor alvo (RN-0074)', () => {
    expect(percentageOf(0, 10000)).toBe(0)
    expect(percentageOf(2500, 10000)).toBe(25)
    expect(percentageOf(10000, 10000)).toBe(100)
  })

  it('deve arredondar o percentual para baixo na segunda casa decimal (RN-0074)', () => {
    expect(percentageOf(1, 3)).toBe(33.33)
    expect(percentageOf(2, 3)).toBe(66.66)
  })

  it('deve ficar abaixo de 100 quando falta um centavo para o valor alvo (RN-0074)', () => {
    expect(percentageOf(99999999, 100000000)).toBe(99.99)
  })
})
