import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetCategoryUseCase } from '@domain/category/application/use-cases/get-category'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeCategory } from '@tests/factories/make-category'

let categoriesRepository: InMemoryCategoriesRepository
let sut: GetCategoryUseCase

describe('Consultar categoria', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new GetCategoryUseCase(categoriesRepository)
  })

  it('deve devolver a categoria do próprio usuário (RN-0010)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.category).toBe(category)
    }
  })

  it('deve responder ResourceNotFoundError quando a categoria não existe', async () => {
    const result = await sut.execute({ categoryId: new UniqueEntityID().toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a categoria de outro usuário (RN-0010, RN-0011)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
