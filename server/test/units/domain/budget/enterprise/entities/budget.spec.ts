import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Budget } from '@domain/budget/enterprise/entities/budget'

const ownerId = new UniqueEntityID('owner-a')
const categoryId = new UniqueEntityID('category-1')

function createBudget(startMonth: string, amountInCents = 80000): Budget {
  return Budget.create({ ownerId, categoryId, startMonth: LocalDate.parse(startMonth), limitAmount: Money.fromCents(amountInCents) })
}

describe('Budget', () => {
  it('deve guardar a categoria, o mês de início e o valor limite (RN-0069)', () => {
    const budget = createBudget('2026-03-01')

    expect(budget.categoryId.toString()).toBe('category-1')
    expect(budget.startMonth.toString()).toBe('2026-03-01')
    expect(budget.limitAmount.amountInCents).toBe(80000)
    expect(budget.createdAt).toBeInstanceOf(Date)
  })

  it('deve reduzir o mês de início ao primeiro dia do mês do calendário (RN-0119)', () => {
    const budget = createBudget('2026-03-17')

    expect(budget.startMonth.toString()).toBe('2026-03-01')

    budget.changeStartMonth(LocalDate.parse('2026-05-31'))

    expect(budget.startMonth.toString()).toBe('2026-05-01')
  })

  it('deve aceitar o valor limite de um centavo', () => {
    expect(createBudget('2026-03-01', 1).limitAmount.amountInCents).toBe(1)
  })

  it.each([0, -1])('deve lançar InvariantError quando o valor limite é %i', amountInCents => {
    expect(() => createBudget('2026-03-01', amountInCents)).toThrow(InvariantError)
  })

  it.each(['2026-03-01', '2026-03-31', '2026-04-01', '2027-01-15'])('deve valer em %s quando o mês de início é março de 2026 (RN-0119, RN-0120)', date => {
    expect(createBudget('2026-03-01').isInEffectIn(LocalDate.parse(date))).toBe(true)
  })

  it.each(['2026-02-28', '2025-12-01'])('não deve valer em %s quando o mês de início é março de 2026 (RN-0119, RN-0120)', date => {
    expect(createBudget('2026-03-01').isInEffectIn(LocalDate.parse(date))).toBe(false)
  })

  it('deve reconhecer só o próprio dono (RN-0010)', () => {
    const budget = createBudget('2026-03-01')

    expect(budget.isOwnedBy('owner-a')).toBe(true)
    expect(budget.isOwnedBy('owner-b')).toBe(false)
  })
})
