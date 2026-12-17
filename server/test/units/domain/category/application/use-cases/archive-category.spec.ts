import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { ArchiveCategoryUseCase } from '@domain/category/application/use-cases/archive-category'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeCategory } from '@tests/factories/make-category'
import { FakeClock } from '@tests/fakes/fake-clock'

const NOW = new Date('2026-12-17T12:00:00Z')

let categoriesRepository: InMemoryCategoriesRepository
let sut: ArchiveCategoryUseCase

describe('Arquivar categoria', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new ArchiveCategoryUseCase(categoriesRepository, new FakeClock(NOW))
  })

  it('deve arquivar a categoria do próprio usuário no instante atual (RN-0035)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(categoriesRepository.items[0].isArchived()).toBe(true)
    expect(categoriesRepository.items[0].archivedAt).toEqual(NOW)
  })

  it('deve preservar os dados e a hierarquia da categoria arquivada (RN-0035)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Alimentação' })
    const subcategory = makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Mercado', parentId: parent.id })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(subcategory)

    await sut.execute({ categoryId: parent.id.toString(), ownerId: 'owner-a' })

    expect(categoriesRepository.items).toHaveLength(2)
    expect(categoriesRepository.items[0].name).toBe('Alimentação')
    expect(categoriesRepository.items[1].parentId).toEqual(parent.id)
  })

  it('não deve arquivar as subcategorias junto com a categoria pai (RN-0035, RN-0084)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Alimentação' })
    const subcategory = makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Mercado', parentId: parent.id })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(subcategory)

    await sut.execute({ categoryId: parent.id.toString(), ownerId: 'owner-a' })

    expect(categoriesRepository.items[1].isArchived()).toBe(false)
  })

  it('deve manter o instante original quando a categoria já está arquivada (RN-0035)', async () => {
    const archivedAt = new Date('2026-12-01T12:00:00Z')
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a'), archivedAt })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(categoriesRepository.items[0].archivedAt).toEqual(archivedAt)
  })

  it('deve responder ResourceNotFoundError quando a categoria não existe', async () => {
    const result = await sut.execute({ categoryId: new UniqueEntityID().toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a categoria de outro usuário, sem arquivá-la (RN-0010, RN-0011)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(categoriesRepository.items[0].isArchived()).toBe(false)
  })
})
