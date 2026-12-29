import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Goal, GoalProps } from '@domain/goal/enterprise/entities/goal'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const CREATED_AT = new Date('2026-12-12T12:00:00Z')

function createGoal(override: Partial<GoalProps> = {}): Goal {
  return Goal.create({ ownerId, accountId, name: 'Viagem', targetAmount: Money.fromCents(500000), targetDate: LocalDate.parse('2027-07-01'), ...override })
}

describe('Goal', () => {
  it('deve criar a meta com o nome, o valor alvo, a data alvo e a conta vinculada (RN-0073)', () => {
    const goal = createGoal({ createdAt: CREATED_AT })

    expect(goal.ownerId).toBe(ownerId)
    expect(goal.accountId).toBe(accountId)
    expect(goal.name).toBe('Viagem')
    expect(goal.targetAmount.amountInCents).toBe(500000)
    expect(goal.targetDate?.toString()).toBe('2027-07-01')
    expect(goal.createdAt).toBe(CREATED_AT)
  })

  it('deve criar a meta sem data alvo (RN-0073)', () => {
    expect(createGoal({ targetDate: null }).targetDate).toBeNull()
  })

  it('deve preencher o instante de criação quando ele não é informado', () => {
    expect(createGoal().createdAt).toBeInstanceOf(Date)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0073)', () => {
    expect(() => createGoal({ name: '  ' })).toThrow(InvariantError)
  })

  it('deve lançar InvariantError ao renomear para um nome vazio e manter o nome (RN-0073)', () => {
    const goal = createGoal()

    expect(() => goal.rename(' ')).toThrow(InvariantError)
    expect(goal.name).toBe('Viagem')
  })

  it('deve recusar o valor alvo que não é maior que zero, no cadastro e na alteração', () => {
    const goal = createGoal()

    expect(() => createGoal({ targetAmount: Money.zero() })).toThrow(InvariantError)
    expect(() => createGoal({ targetAmount: Money.fromCents(-1) })).toThrow(InvariantError)
    expect(() => goal.changeTargetAmount(Money.zero())).toThrow(InvariantError)
    expect(goal.targetAmount.amountInCents).toBe(500000)
  })

  it('deve aceitar o valor alvo de um centavo', () => {
    expect(createGoal({ targetAmount: Money.fromCents(1) }).targetAmount.amountInCents).toBe(1)
  })

  it('deve alterar o nome, o valor alvo, a data alvo e a conta vinculada (RF-0011)', () => {
    const goal = createGoal()
    const otherAccountId = new UniqueEntityID('account-2')

    goal.rename('Casa')
    goal.changeTargetAmount(Money.fromCents(900))
    goal.changeTargetDate(null)
    goal.linkTo(otherAccountId)

    expect(goal.name).toBe('Casa')
    expect(goal.targetAmount.amountInCents).toBe(900)
    expect(goal.targetDate).toBeNull()
    expect(goal.accountId).toBe(otherAccountId)
  })

  it('deve reconhecer só o próprio dono (RN-0010)', () => {
    const goal = createGoal()

    expect(goal.isOwnedBy('owner-a')).toBe(true)
    expect(goal.isOwnedBy('owner-b')).toBe(false)
  })

  it('deve medir o progresso do saldo em relação ao valor alvo (RN-0074)', () => {
    const progress = createGoal().progressFor(Money.fromCents(125000))

    expect(progress.balance.amountInCents).toBe(125000)
    expect(progress.percentage).toBe(25)
  })
})
