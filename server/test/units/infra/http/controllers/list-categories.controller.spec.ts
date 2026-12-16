import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListCategoriesUseCase } from '@domain/category/application/use-cases/list-categories'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { ListCategoriesController } from '@infra/http/controllers/list-categories.controller'
import { makeCategory } from '@tests/factories/make-category'

let categoriesRepository: InMemoryCategoriesRepository
let sut: ListCategoriesController

describe('ListCategoriesController', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new ListCategoriesController(new ListCategoriesUseCase(categoriesRepository))
  })

  it('deve responder só as categorias do usuário do token (RN-0011)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Minha' }))
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-b'), name: 'Alheia' }))

    const response = await sut.handle({ id: 'owner-a' })

    expect(response.categories.map(category => category.name)).toEqual(['Minha'])
  })
})
