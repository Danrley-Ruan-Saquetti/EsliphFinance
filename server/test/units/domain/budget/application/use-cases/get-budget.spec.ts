import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { GetBudgetUseCase } from '@domain/budget/application/use-cases/get-budget'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeBudget } from '@tests/factories/make-budget'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const MID_JUNE = new Date('2026-06-15T15:00:00Z')

let budgetsRepository: InMemoryBudgetsRepository
let sut: GetBudgetUseCase

describe('Consultar orçamento', () => {
  beforeEach(async () => {
    const usersRepository = new InMemoryUsersRepository()

    budgetsRepository = new InMemoryBudgetsRepository()
    sut = new GetBudgetUseCase(budgetsRepository, usersRepository, new FakeClock(MID_JUNE))

    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-a')))
    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-b')))
    await budgetsRepository.create(makeBudget({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('budget-1')))
  })

  it('deve devolver o orçamento do próprio usuário (RN-0010)', async () => {
    const result = await sut.execute({ budgetId: 'budget-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.budget.id.toString()).toBe('budget-1')
    }
  })

  it('deve responder como inexistente o orçamento de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ budgetId: 'budget-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder ResourceNotFoundError quando o orçamento não existe', async () => {
    const result = await sut.execute({ budgetId: 'orcamento-inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve devolver o mês corrente, com o valor limite que vale nele (RN-0121)', async () => {
    const limitChanges = [{ month: LocalDate.parse('2026-06-01'), amount: Money.fromCents(50000) }]

    await budgetsRepository.create(makeBudget({ ownerId: new UniqueEntityID('owner-a'), limitChanges }, new UniqueEntityID('changed')))

    const result = await sut.execute({ budgetId: 'changed', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      const { budget, month } = result.value

      expect(month.toString()).toBe('2026-06-01')
      expect(budget.limitAmountIn(month).amountInCents).toBe(50000)
    }
  })

  it('deve devolver o mês de início quando o orçamento ainda não começou (RN-0120)', async () => {
    await budgetsRepository.create(makeBudget({ ownerId: new UniqueEntityID('owner-a'), startMonth: LocalDate.parse('2026-09-01') }, new UniqueEntityID('future')))

    const result = await sut.execute({ budgetId: 'future', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.month.toString()).toBe('2026-09-01')
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ budgetId: 'budget-1', ownerId: 'usuario-inexistente' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
