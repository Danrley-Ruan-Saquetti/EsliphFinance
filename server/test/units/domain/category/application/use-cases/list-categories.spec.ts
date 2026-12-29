import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListCategoriesUseCase } from '@domain/category/application/use-cases/list-categories'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeCategory } from '@tests/factories/make-category'

const ARCHIVED_AT = new Date('2026-12-01T12:00:00Z')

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

  it('deve omitir as categorias arquivadas quando só os itens selecionáveis são pedidos (RN-0035)', async () => {
    const ownerId = new UniqueEntityID('owner-a')

    await categoriesRepository.create(makeCategory({ ownerId, name: 'Em uso' }))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Fora de uso', archivedAt: ARCHIVED_AT }))

    const result = await sut.execute({ ownerId: 'owner-a', selectable: true })

    expect(result.value.categories.map(category => category.name)).toEqual(['Em uso'])
  })

  it('deve trazer também as categorias arquivadas quando o filtro não é pedido (RN-0035)', async () => {
    const ownerId = new UniqueEntityID('owner-a')

    await categoriesRepository.create(makeCategory({ ownerId, name: 'Fora de uso', archivedAt: ARCHIVED_AT }))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.categories.map(category => category.name)).toEqual(['Fora de uso'])
  })

  it('deve voltar a trazer a categoria desarquivada entre os itens selecionáveis (RN-0083)', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const category = makeCategory({ ownerId, name: 'De volta', archivedAt: ARCHIVED_AT })

    category.unarchive()
    await categoriesRepository.create(category)

    const result = await sut.execute({ ownerId: 'owner-a', selectable: true })

    expect(result.value.categories.map(category => category.name)).toEqual(['De volta'])
  })

  it('deve omitir a subcategoria não arquivada de uma categoria arquivada e manter as demais (RN-0084)', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const archivedParent = makeCategory({ ownerId, name: 'Lazer', archivedAt: ARCHIVED_AT })
    const activeParent = makeCategory({ ownerId, name: 'Alimentação', createdAt: new Date('2026-12-01T10:00:00Z') })
    const activeSubcategory = makeCategory({ ownerId, name: 'Mercado', parentId: activeParent.id, createdAt: new Date('2026-12-01T11:00:00Z') })

    await categoriesRepository.create(archivedParent)
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Cinema', parentId: archivedParent.id }))
    await categoriesRepository.create(activeParent)
    await categoriesRepository.create(activeSubcategory)
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Feira', parentId: activeParent.id, archivedAt: ARCHIVED_AT }))

    const result = await sut.execute({ ownerId: 'owner-a', selectable: true })

    expect(result.value.categories.map(category => category.name)).toEqual(['Alimentação', 'Mercado'])
  })
})
