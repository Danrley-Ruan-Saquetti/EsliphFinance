import { beforeEach, describe, expect, it } from 'vitest'

import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { CreateCategoryUseCase } from '@domain/category/application/use-cases/create-category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { CreateCategoryController } from '@infra/http/controllers/create-category.controller'

let categoriesRepository: InMemoryCategoriesRepository
let sut: CreateCategoryController

describe('CreateCategoryController', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new CreateCategoryController(new CreateCategoryUseCase(categoriesRepository))
  })

  it('deve responder a categoria criada para o usuário do token (RN-0010)', async () => {
    const response = await sut.handle({ name: 'Alimentação', nature: CategoryNature.Expense, icon: 'utensils', color: '#ff8800' }, { id: 'owner-a' })

    expect(response.category.name).toBe('Alimentação')
    expect(categoriesRepository.items[0].ownerId.toString()).toBe('owner-a')
  })

  it('deve lançar o erro do caso de uso quando a categoria pai não existe', async () => {
    const body = { name: 'Mercado', nature: CategoryNature.Expense, icon: 'cart', color: '#00ff00', parentId: '2d6f8e3a-9b4c-4e5d-9f0a-3c4d5e6f7081' }

    await expect(sut.handle(body, { id: 'owner-a' })).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
