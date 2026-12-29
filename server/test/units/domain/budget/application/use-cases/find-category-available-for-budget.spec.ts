import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { CategoryAlreadyHasBudgetError } from '@domain/budget/application/use-cases/errors/category-already-has-budget-error'
import { findCategoryAvailableForBudget } from '@domain/budget/application/use-cases/find-category-available-for-budget'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeBudget } from '@tests/factories/make-budget'
import { makeCategory } from '@tests/factories/make-category'

const ownerId = new UniqueEntityID('owner-a')
const categoryId = new UniqueEntityID('category-1')

let budgetsRepository: InMemoryBudgetsRepository
let categoriesRepository: InMemoryCategoriesRepository

describe('findCategoryAvailableForBudget', () => {
  beforeEach(() => {
    budgetsRepository = new InMemoryBudgetsRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
  })

  function find(requesterId = 'owner-a') {
    return findCategoryAvailableForBudget(categoriesRepository, budgetsRepository, 'category-1', requesterId)
  }

  it('deve devolver a categoria do usuário que aceita despesa e não possui orçamento (RN-0123, RN-0217)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId }, categoryId))

    const result = await find()

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.id.toString()).toBe('category-1')
    }
  })

  it('deve recusar a categoria de natureza "Receita" com a mensagem do orçamento (RN-0217)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Income }, categoryId))

    const result = await find()

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
      expect(result.value.message).toBe('O orçamento não aceita categoria de natureza "Receita"')
    }
  })

  it('deve recusar a categoria que já possui orçamento (RN-0123)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId }, categoryId))
    await budgetsRepository.create(makeBudget({ ownerId, categoryId }))

    const result = await find()

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(CategoryAlreadyHasBudgetError)
  })

  it('deve responder como inexistente a categoria de outro usuário antes de olhar a natureza e o orçamento (RN-0010, RN-0011)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Income }, categoryId))
    await budgetsRepository.create(makeBudget({ ownerId, categoryId }))

    const result = await find('owner-b')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
