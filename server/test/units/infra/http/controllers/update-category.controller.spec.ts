import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UpdateCategoryUseCase } from '@domain/category/application/use-cases/update-category'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { UpdateCategoryController } from '@infra/http/controllers/update-category.controller'
import { makeCategory } from '@tests/factories/make-category'

let categoriesRepository: InMemoryCategoriesRepository
let sut: UpdateCategoryController

describe('UpdateCategoryController', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new UpdateCategoryController(new UpdateCategoryUseCase(categoriesRepository))
  })

  it('deve responder a categoria alterada do usuário do token', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Alimentação' })

    await categoriesRepository.create(category)

    const response = await sut.handle(category.id.toString(), { name: 'Comida' }, { id: 'owner-a' })

    expect(response.category.name).toBe('Comida')
  })

  it('deve lançar o erro do caso de uso quando a categoria é de outro usuário (RN-0011)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

    await categoriesRepository.create(category)

    await expect(sut.handle(category.id.toString(), { name: 'Comida' }, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
