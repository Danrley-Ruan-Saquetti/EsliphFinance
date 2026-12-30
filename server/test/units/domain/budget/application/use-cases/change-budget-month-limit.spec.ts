import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { ChangeBudgetMonthLimitUseCase } from '@domain/budget/application/use-cases/change-budget-month-limit'
import { BudgetNotInEffectError } from '@domain/budget/application/use-cases/errors/budget-not-in-effect-error'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { makeBudget } from '@tests/factories/make-budget'

const OWNER_ID = 'owner-a'

let budgetsRepository: InMemoryBudgetsRepository
let sut: ChangeBudgetMonthLimitUseCase

describe('Alterar o valor limite de um mês do orçamento', () => {
  beforeEach(async () => {
    budgetsRepository = new InMemoryBudgetsRepository()
    sut = new ChangeBudgetMonthLimitUseCase(budgetsRepository, new InMemoryUnitOfWork())

    await budgetsRepository.create(
      makeBudget(
        { ownerId: new UniqueEntityID(OWNER_ID), startMonth: LocalDate.parse('2026-03-01'), initialLimitAmount: Money.fromCents(80000) },
        new UniqueEntityID('budget-1'),
      ),
    )
  })

  function changeMonth(month: string, amountInCents = 120000, budgetId = 'budget-1', ownerId = OWNER_ID) {
    return sut.execute({ budgetId, ownerId, month: LocalDate.parse(month), limitAmount: Money.fromCents(amountInCents) })
  }

  function savedLimitIn(month: string): number {
    return budgetsRepository.items[0].limitAmountIn(LocalDate.parse(month)).amountInCents
  }

  it('deve alterar só o mês informado e devolvê-lo (RN-0122)', async () => {
    const result = await changeMonth('2026-12-25')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.month.toString()).toBe('2026-12-01')
    }

    expect(savedLimitIn('2026-11-01')).toBe(80000)
    expect(savedLimitIn('2026-12-01')).toBe(120000)
    expect(savedLimitIn('2027-01-01')).toBe(80000)
  })

  it('deve aceitar o próprio mês de início (RN-0120, RN-0122)', async () => {
    await changeMonth('2026-03-01')

    expect(savedLimitIn('2026-03-01')).toBe(120000)
    expect(savedLimitIn('2026-04-01')).toBe(80000)
  })

  it('deve chegar ao mesmo resultado quando a alteração é repetida (RN-0122)', async () => {
    await changeMonth('2026-12-01')
    await changeMonth('2026-12-01')

    expect(budgetsRepository.items[0].specificLimits).toHaveLength(1)
    expect(savedLimitIn('2026-12-01')).toBe(120000)
  })

  it('deve recusar o mês anterior ao de início (RN-0120)', async () => {
    const result = await changeMonth('2026-02-28')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(BudgetNotInEffectError)
    expect(budgetsRepository.items[0].specificLimits).toHaveLength(0)
  })

  it('deve lançar InvariantError quando o valor limite não é maior que zero', async () => {
    await expect(changeMonth('2026-12-01', 0)).rejects.toBeInstanceOf(InvariantError)
    expect(savedLimitIn('2026-12-01')).toBe(80000)
  })

  it('deve responder como inexistente o orçamento de outro usuário e não alterá-lo (RN-0010, RN-0011)', async () => {
    const result = await changeMonth('2026-12-01', 120000, 'budget-1', 'owner-b')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(savedLimitIn('2026-12-01')).toBe(80000)
  })

  it('deve responder ResourceNotFoundError quando o orçamento não existe', async () => {
    const result = await changeMonth('2026-12-01', 120000, 'orcamento-inexistente')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
