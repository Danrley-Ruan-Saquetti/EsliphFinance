import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { CreateCategoryUseCase } from '@domain/category/application/use-cases/create-category'
import { CategoryDepthExceededError } from '@domain/category/application/use-cases/errors/category-depth-exceeded-error'
import { CategoryNameAlreadyInUseError } from '@domain/category/application/use-cases/errors/category-name-already-in-use-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeCategory } from '@tests/factories/make-category'

const OWNER_ID = 'owner-a'
const OTHER_OWNER_ID = 'owner-b'

let categoriesRepository: InMemoryCategoriesRepository
let sut: CreateCategoryUseCase

describe('Cadastrar categoria', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new CreateCategoryUseCase(categoriesRepository)
  })

  it('deve cadastrar a categoria raiz com nome, natureza, ícone e cor do dono (RN-0029, RN-0030, RN-0010)', async () => {
    const result = await sut.execute({ ownerId: OWNER_ID, name: 'Alimentação', nature: CategoryNature.Expense, icon: 'utensils', color: '#ff8800' })

    expect(result.isRight()).toBe(true)
    expect(categoriesRepository.items).toHaveLength(1)
    expect(categoriesRepository.items[0].ownerId.toString()).toBe(OWNER_ID)
    expect(categoriesRepository.items[0].nature).toBe(CategoryNature.Expense)
    expect(categoriesRepository.items[0].isSubcategory()).toBe(false)
  })

  it('deve cadastrar a subcategoria vinculada à categoria pai (RN-0031)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), nature: CategoryNature.Expense })

    await categoriesRepository.create(parent)

    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'Mercado',
      nature: CategoryNature.Expense,
      icon: 'cart',
      color: '#00ff00',
      parentId: parent.id.toString(),
    })

    expect(result.isRight()).toBe(true)
    expect(categoriesRepository.items[1].parentId?.toString()).toBe(parent.id.toString())
  })

  it('deve aceitar subcategoria de qualquer natureza quando a categoria pai é "Ambas" (RN-0033)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), nature: CategoryNature.Both })

    await categoriesRepository.create(parent)

    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'Salário',
      nature: CategoryNature.Income,
      icon: 'cash',
      color: '#0000ff',
      parentId: parent.id.toString(),
    })

    expect(result.isRight()).toBe(true)
  })

  it('deve recusar subcategoria "Receita" sob categoria pai "Despesa" (RN-0033)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), nature: CategoryNature.Expense })

    await categoriesRepository.create(parent)

    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'Reembolso',
      nature: CategoryNature.Income,
      icon: 'cash',
      color: '#0000ff',
      parentId: parent.id.toString(),
    })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    }

    expect(categoriesRepository.items).toHaveLength(1)
  })

  it('deve recusar subcategoria "Ambas" sob categoria pai "Despesa" (RN-0033)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), nature: CategoryNature.Expense })

    await categoriesRepository.create(parent)

    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'Diversos',
      nature: CategoryNature.Both,
      icon: 'box',
      color: '#0000ff',
      parentId: parent.id.toString(),
    })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    }
  })

  it('deve recusar subcategoria de subcategoria (RN-0032)', async () => {
    const root = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID) })
    const subcategory = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), name: 'Mercado', parentId: root.id })

    await categoriesRepository.create(root)
    await categoriesRepository.create(subcategory)

    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'Hortifruti',
      nature: CategoryNature.Expense,
      icon: 'leaf',
      color: '#00ff00',
      parentId: subcategory.id.toString(),
    })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryDepthExceededError)
    }

    expect(categoriesRepository.items).toHaveLength(2)
  })

  it('deve responder ResourceNotFoundError quando a categoria pai não existe', async () => {
    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'Mercado',
      nature: CategoryNature.Expense,
      icon: 'cart',
      color: '#00ff00',
      parentId: new UniqueEntityID().toString(),
    })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando a categoria pai é de outro usuário (RN-0010, RN-0011)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID(OTHER_OWNER_ID) })

    await categoriesRepository.create(parent)

    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'Mercado',
      nature: CategoryNature.Expense,
      icon: 'cart',
      color: '#00ff00',
      parentId: parent.id.toString(),
    })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(categoriesRepository.items).toHaveLength(1)
  })

  it('deve recusar nome repetido entre as categorias raiz do usuário, sem distinguir maiúsculas (RN-0141)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), name: 'Alimentação' }))

    const result = await sut.execute({ ownerId: OWNER_ID, name: 'ALIMENTAÇÃO', nature: CategoryNature.Expense, icon: 'utensils', color: '#ff8800' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryNameAlreadyInUseError)
    }
  })

  it('deve recusar nome repetido entre as subcategorias da mesma categoria pai (RN-0141)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID) })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), name: 'Mercado', parentId: parent.id }))

    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'mercado',
      nature: CategoryNature.Expense,
      icon: 'cart',
      color: '#00ff00',
      parentId: parent.id.toString(),
    })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryNameAlreadyInUseError)
    }
  })

  it('deve aceitar o mesmo nome sob categorias pai diferentes (RN-0141)', async () => {
    const food = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), name: 'Alimentação' })
    const leisure = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), name: 'Lazer' })

    await categoriesRepository.create(food)
    await categoriesRepository.create(leisure)
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), name: 'Outros', parentId: food.id }))

    const result = await sut.execute({
      ownerId: OWNER_ID,
      name: 'Outros',
      nature: CategoryNature.Expense,
      icon: 'box',
      color: '#cccccc',
      parentId: leisure.id.toString(),
    })

    expect(result.isRight()).toBe(true)
  })

  it('deve aceitar como raiz o nome de uma subcategoria (RN-0141)', async () => {
    const parent = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID) })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), name: 'Mercado', parentId: parent.id }))

    const result = await sut.execute({ ownerId: OWNER_ID, name: 'Mercado', nature: CategoryNature.Expense, icon: 'cart', color: '#00ff00' })

    expect(result.isRight()).toBe(true)
  })

  it('deve aceitar o nome já usado por outro usuário (RN-0010, RN-0141)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID(OTHER_OWNER_ID), name: 'Alimentação' }))

    const result = await sut.execute({ ownerId: OWNER_ID, name: 'Alimentação', nature: CategoryNature.Expense, icon: 'utensils', color: '#ff8800' })

    expect(result.isRight()).toBe(true)
  })

  it('deve lançar InvariantError quando o ícone é vazio (RN-0029)', async () => {
    await expect(sut.execute({ ownerId: OWNER_ID, name: 'Alimentação', nature: CategoryNature.Expense, icon: ' ', color: '#ff8800' })).rejects.toThrow(
      InvariantError,
    )
  })
})
