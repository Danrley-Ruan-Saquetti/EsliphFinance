import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetBudgetUseCase } from '@domain/budget/application/use-cases/get-budget'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { makeBudget } from '@tests/factories/make-budget'

let budgetsRepository: InMemoryBudgetsRepository
let sut: GetBudgetUseCase

describe('Consultar orçamento', () => {
  beforeEach(async () => {
    budgetsRepository = new InMemoryBudgetsRepository()
    sut = new GetBudgetUseCase(budgetsRepository)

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
})
