import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteBudgetUseCase } from '@domain/budget/application/use-cases/delete-budget'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { makeBudget } from '@tests/factories/make-budget'

const ownerId = new UniqueEntityID('owner-a')

let budgetsRepository: InMemoryBudgetsRepository
let sut: DeleteBudgetUseCase

describe('Excluir orçamento', () => {
  beforeEach(async () => {
    budgetsRepository = new InMemoryBudgetsRepository()
    sut = new DeleteBudgetUseCase(budgetsRepository, new InMemoryUnitOfWork())

    await budgetsRepository.create(makeBudget({ ownerId }, new UniqueEntityID('budget-1')))
    await budgetsRepository.create(makeBudget({ ownerId }, new UniqueEntityID('budget-2')))
  })

  it('deve excluir só o orçamento informado e liberar a categoria para outro (RN-0117, RN-0123)', async () => {
    const categoryId = budgetsRepository.items[0].categoryId.toString()

    const result = await sut.execute({ budgetId: 'budget-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(budgetsRepository.items.map(budget => budget.id.toString())).toEqual(['budget-2'])
    expect(await budgetsRepository.findByCategoryId(categoryId)).toBeNull()
  })

  it('deve responder como inexistente o orçamento de outro usuário e não excluí-lo (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ budgetId: 'budget-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(budgetsRepository.items).toHaveLength(2)
  })

  it('deve responder ResourceNotFoundError quando o orçamento não existe', async () => {
    const result = await sut.execute({ budgetId: 'orcamento-inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
