import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { ArchiveCategoryUseCase } from '@domain/category/application/use-cases/archive-category'
import { CreateCategoryUseCase } from '@domain/category/application/use-cases/create-category'
import { GetCategoryUseCase } from '@domain/category/application/use-cases/get-category'
import { ListCategoriesUseCase } from '@domain/category/application/use-cases/list-categories'
import { UnarchiveCategoryUseCase } from '@domain/category/application/use-cases/unarchive-category'
import { UpdateCategoryUseCase } from '@domain/category/application/use-cases/update-category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { CategoryController } from '@infra/http/controllers/category.controller'
import { makeCategory } from '@tests/factories/make-category'
import { FakeClock } from '@tests/fakes/fake-clock'

let categoriesRepository: InMemoryCategoriesRepository
let sut: CategoryController

describe('CategoryController', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new CategoryController(
      new CreateCategoryUseCase(categoriesRepository),
      new ListCategoriesUseCase(categoriesRepository),
      new GetCategoryUseCase(categoriesRepository),
      new UpdateCategoryUseCase(categoriesRepository),
      new ArchiveCategoryUseCase(categoriesRepository, new FakeClock(new Date('2026-12-17T12:00:00Z'))),
      new UnarchiveCategoryUseCase(categoriesRepository),
    )
  })

  describe('create', () => {
    it('deve responder a categoria criada para o usuário do token (RN-0010)', async () => {
      const response = await sut.create({ name: 'Alimentação', nature: CategoryNature.Expense, icon: 'utensils', color: '#ff8800' }, { id: 'owner-a' })

      expect(response.category.name).toBe('Alimentação')
      expect(categoriesRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando a categoria pai não existe', async () => {
      const body = { name: 'Mercado', nature: CategoryNature.Expense, icon: 'cart', color: '#00ff00', parentId: '2d6f8e3a-9b4c-4e5d-9f0a-3c4d5e6f7081' }

      await expect(sut.create(body, { id: 'owner-a' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('list', () => {
    it('deve responder só as categorias do usuário do token (RN-0011)', async () => {
      await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Minha' }))
      await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-b'), name: 'Alheia' }))

      const response = await sut.list({ selectable: false }, { id: 'owner-a' })

      expect(response.categories.map(category => category.name)).toEqual(['Minha'])
    })

    it('deve omitir as categorias arquivadas quando o filtro de seleção é pedido (RN-0035)', async () => {
      await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Em uso' }))
      await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Fora de uso', archivedAt: new Date('2026-12-01T12:00:00Z') }))

      const response = await sut.list({ selectable: true }, { id: 'owner-a' })

      expect(response.categories.map(category => category.name)).toEqual(['Em uso'])
    })
  })

  describe('get', () => {
    it('deve responder a categoria do usuário do token', async () => {
      const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

      await categoriesRepository.create(category)

      const response = await sut.get(category.id.toString(), { id: 'owner-a' })

      expect(response.category.id).toBe(category.id.toString())
    })

    it('deve lançar o erro do caso de uso quando a categoria é de outro usuário (RN-0011)', async () => {
      const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

      await categoriesRepository.create(category)

      await expect(sut.get(category.id.toString(), { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('update', () => {
    it('deve responder a categoria alterada do usuário do token', async () => {
      const category = makeCategory({ ownerId: new UniqueEntityID('owner-a'), name: 'Alimentação' })

      await categoriesRepository.create(category)

      const response = await sut.update(category.id.toString(), { name: 'Comida' }, { id: 'owner-a' })

      expect(response.category.name).toBe('Comida')
    })

    it('deve lançar o erro do caso de uso quando a categoria é de outro usuário (RN-0011)', async () => {
      const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

      await categoriesRepository.create(category)

      await expect(sut.update(category.id.toString(), { name: 'Comida' }, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('archive', () => {
    it('deve responder a categoria arquivada do usuário do token (RN-0035)', async () => {
      const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

      await categoriesRepository.create(category)

      const response = await sut.archive(category.id.toString(), { id: 'owner-a' })

      expect(response.category.archivedAt).toBe('2026-12-17T12:00:00.000Z')
    })

    it('deve lançar o erro do caso de uso quando a categoria é de outro usuário (RN-0011)', async () => {
      const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

      await categoriesRepository.create(category)

      await expect(sut.archive(category.id.toString(), { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('unarchive', () => {
    it('deve responder a categoria desarquivada do usuário do token (RN-0083)', async () => {
      const category = makeCategory({ ownerId: new UniqueEntityID('owner-a'), archivedAt: new Date('2026-12-17T12:00:00Z') })

      await categoriesRepository.create(category)

      const response = await sut.unarchive(category.id.toString(), { id: 'owner-a' })

      expect(response.category.archivedAt).toBeNull()
    })

    it('deve lançar o erro do caso de uso quando a categoria é de outro usuário (RN-0011)', async () => {
      const category = makeCategory({ ownerId: new UniqueEntityID('owner-a') })

      await categoriesRepository.create(category)

      await expect(sut.unarchive(category.id.toString(), { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
