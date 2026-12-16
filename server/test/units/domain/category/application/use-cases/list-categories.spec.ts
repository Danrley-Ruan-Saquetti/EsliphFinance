import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListCategoriesUseCase } from '@domain/category/application/use-cases/list-categories'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeCategory } from '@tests/factories/make-category'

let categoriesRepository: InMemoryCategoriesRepository
let sut: ListCategoriesUseCase

describe('Listar categorias', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new ListCategoriesUseCase(categoriesRepository)
  })

  it('deve listar categorias e subcategorias do usuário em ordem de criação (RN-0031)', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const parent = makeCategory({ ownerId, name: 'Alimentação', createdAt: new Date('2026-12-01T10:00:00Z') })
    const subcategory = makeCategory({ ownerId, name: 'Mercado', parentId: parent.id, createdAt: new Date('2026-12-01T11:00:00Z') })

    await categoriesRepository.create(subcategory)
    await categoriesRepository.create(parent)

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.categories.map(category => category.name)).toEqual(['Alimentação', 'Mercado'])
  })

  it('deve desempatar pelo identificador as categorias criadas no mesmo instante', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const createdAt = new Date('2026-12-01T10:00:00Z')

    await categoriesRepository.create(makeCategory({ ownerId, name: 'B', createdAt }, new UniqueEntityID('b')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'A', createdAt }, new UniqueEntityID('a')))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.categories.map(category => category.id.toString())).toEqual(['a', 'b'])
  })

  it('deve listar só as categorias do próprio usuário (RN-0010, RN-0011)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Minha' }))
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-b'), name: 'Alheia' }))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.categories.map(category => category.name)).toEqual(['Minha'])
  })

  it('deve devolver a lista vazia quando o usuário não tem categorias', async () => {
    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(result.value.categories).toEqual([])
  })
})
