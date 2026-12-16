import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetCategoryUseCase } from '@domain/category/application/use-cases/get-category'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { GetCategoryController } from '@infra/http/controllers/get-category.controller'
import { makeCategory } from '@tests/factories/make-category'

let categoriesRepository: InMemoryCategoriesRepository
let sut: GetCategoryController

describe('GetCategoryController', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new GetCategoryController(new GetCategoryUseCase(categoriesRepository))
  })

  it('deve responder a categoria do usuário do token', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

    await categoriesRepository.create(category)

    const response = await sut.handle(category.id.toString(), { id: 'owner-a' })

    expect(response.category.id).toBe(category.id.toString())
  })

  it('deve lançar o erro do caso de uso quando a categoria é de outro usuário (RN-0011)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

    await categoriesRepository.create(category)

    await expect(sut.handle(category.id.toString(), { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
