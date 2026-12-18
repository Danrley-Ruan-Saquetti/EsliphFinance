import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { isCategorySelectable } from '@domain/category/application/use-cases/is-category-selectable'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeCategory } from '@tests/factories/make-category'

const ARCHIVED_AT = new Date('2026-12-01T12:00:00Z')

let categoriesRepository: InMemoryCategoriesRepository

describe('isCategorySelectable', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
  })

  it('deve aceitar a categoria não arquivada sem categoria pai (RN-0188)', async () => {
    const category = makeCategory()

    const result = await isCategorySelectable(categoriesRepository, category)

    expect(result).toBe(true)
  })

  it('deve recusar a categoria arquivada (RN-0188)', async () => {
    const category = makeCategory({ archivedAt: ARCHIVED_AT })

    const result = await isCategorySelectable(categoriesRepository, category)

    expect(result).toBe(false)
  })

  it('deve aceitar a subcategoria cuja categoria pai não está arquivada (RN-0189)', async () => {
    const parentId = new UniqueEntityID()
    const subcategory = makeCategory({ parentId })

    await categoriesRepository.create(makeCategory({}, parentId))

    const result = await isCategorySelectable(categoriesRepository, subcategory)

    expect(result).toBe(true)
  })

  it('deve recusar a subcategoria não arquivada de uma categoria pai arquivada (RN-0189)', async () => {
    const parentId = new UniqueEntityID()
    const subcategory = makeCategory({ parentId })

    await categoriesRepository.create(makeCategory({ archivedAt: ARCHIVED_AT }, parentId))

    const result = await isCategorySelectable(categoriesRepository, subcategory)

    expect(result).toBe(false)
  })

  it('deve aceitar a subcategoria cuja categoria pai não é encontrada', async () => {
    const subcategory = makeCategory({ parentId: new UniqueEntityID() })

    const result = await isCategorySelectable(categoriesRepository, subcategory)

    expect(result).toBe(true)
  })
})
