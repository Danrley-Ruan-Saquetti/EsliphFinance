import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnarchiveCategoryUseCase } from '@domain/category/application/use-cases/unarchive-category'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeCategory } from '@tests/factories/make-category'

const ARCHIVED_AT = new Date('2026-12-17T12:00:00Z')

let categoriesRepository: InMemoryCategoriesRepository
let sut: UnarchiveCategoryUseCase

describe('Desarquivar categoria', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new UnarchiveCategoryUseCase(categoriesRepository)
  })

  it('deve desarquivar a categoria arquivada do próprio usuário (RN-0083)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a'), archivedAt: ARCHIVED_AT })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(categoriesRepository.items[0].isArchived()).toBe(false)
  })

  it('deve responder a categoria desarquivada quando ela não estava arquivada (RN-0083)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(categoriesRepository.items[0].isArchived()).toBe(false)
  })

  it('deve responder ResourceNotFoundError quando a categoria não existe', async () => {
    const result = await sut.execute({ categoryId: new UniqueEntityID().toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a categoria de outro usuário, sem desarquivá-la (RN-0010, RN-0011)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-a'), archivedAt: ARCHIVED_AT })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(categoriesRepository.items[0].isArchived()).toBe(true)
  })
})
