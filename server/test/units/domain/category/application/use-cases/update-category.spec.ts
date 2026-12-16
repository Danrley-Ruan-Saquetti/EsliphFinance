import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { CategoryDepthExceededError } from '@domain/category/application/use-cases/errors/category-depth-exceeded-error'
import { CategoryNameAlreadyInUseError } from '@domain/category/application/use-cases/errors/category-name-already-in-use-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { UpdateCategoryUseCase } from '@domain/category/application/use-cases/update-category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeCategory } from '@tests/factories/make-category'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let categoriesRepository: InMemoryCategoriesRepository
let sut: UpdateCategoryUseCase

describe('Editar categoria', () => {
  beforeEach(() => {
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new UpdateCategoryUseCase(categoriesRepository)
  })

  it('deve alterar nome, ícone e cor da categoria do próprio usuário (RN-0029)', async () => {
    const category = makeCategory({ ownerId, name: 'Alimentação', icon: 'utensils', color: '#ff8800' })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, name: 'Comida', icon: 'pizza', color: '#123456' })

    expect(result.isRight()).toBe(true)
    expect(categoriesRepository.items[0].name).toBe('Comida')
    expect(categoriesRepository.items[0].icon).toBe('pizza')
    expect(categoriesRepository.items[0].color).toBe('#123456')
  })

  it('deve manter o que não foi informado', async () => {
    const parent = makeCategory({ ownerId, name: 'Alimentação' })
    const category = makeCategory({ ownerId, name: 'Mercado', nature: CategoryNature.Expense, icon: 'cart', color: '#00ff00', parentId: parent.id })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(category)

    await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, color: '#111111' })

    expect(category.name).toBe('Mercado')
    expect(category.nature).toBe(CategoryNature.Expense)
    expect(category.icon).toBe('cart')
    expect(category.parentId?.toString()).toBe(parent.id.toString())
  })

  it('deve manter o próprio nome quando só troca a capitalização (RN-0141)', async () => {
    const category = makeCategory({ ownerId, name: 'alimentação' })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, name: 'Alimentação' })

    expect(result.isRight()).toBe(true)
    expect(category.name).toBe('Alimentação')
  })

  it('deve recusar o nome de outra categoria do mesmo nível, sem distinguir maiúsculas (RN-0141)', async () => {
    const category = makeCategory({ ownerId, name: 'Lazer' })

    await categoriesRepository.create(makeCategory({ ownerId, name: 'Alimentação' }))
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, name: 'ALIMENTAÇÃO' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryNameAlreadyInUseError)
    }

    expect(category.name).toBe('Lazer')
  })

  it('deve recusar mover a categoria para baixo de uma categoria pai que já tem subcategoria com o mesmo nome (RN-0141)', async () => {
    const parent = makeCategory({ ownerId, name: 'Alimentação' })
    const category = makeCategory({ ownerId, name: 'Mercado' })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(makeCategory({ ownerId, name: 'mercado', parentId: parent.id }))
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: parent.id.toString() })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryNameAlreadyInUseError)
    }
  })

  it('deve mover a categoria raiz sem subcategorias para baixo de outra categoria raiz (RN-0031, RN-0032)', async () => {
    const parent = makeCategory({ ownerId, name: 'Alimentação' })
    const category = makeCategory({ ownerId, name: 'Mercado' })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: parent.id.toString() })

    expect(result.isRight()).toBe(true)
    expect(category.parentId?.toString()).toBe(parent.id.toString())
  })

  it('deve tornar a subcategoria uma categoria raiz quando a categoria pai é nula (RN-0031)', async () => {
    const parent = makeCategory({ ownerId, name: 'Alimentação' })
    const category = makeCategory({ ownerId, name: 'Mercado', parentId: parent.id })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: null })

    expect(result.isRight()).toBe(true)
    expect(category.isSubcategory()).toBe(false)
  })

  it('deve recusar mover a categoria para baixo de uma subcategoria (RN-0032)', async () => {
    const root = makeCategory({ ownerId, name: 'Alimentação' })
    const subcategory = makeCategory({ ownerId, name: 'Mercado', parentId: root.id })
    const category = makeCategory({ ownerId, name: 'Hortifruti' })

    await categoriesRepository.create(root)
    await categoriesRepository.create(subcategory)
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: subcategory.id.toString() })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryDepthExceededError)
    }

    expect(category.isSubcategory()).toBe(false)
  })

  it('deve recusar mover para baixo de outra a categoria que já tem subcategorias (RN-0032)', async () => {
    const target = makeCategory({ ownerId, name: 'Despesas fixas' })
    const category = makeCategory({ ownerId, name: 'Alimentação' })

    await categoriesRepository.create(target)
    await categoriesRepository.create(category)
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Mercado', parentId: category.id }))

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: target.id.toString() })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryDepthExceededError)
    }

    expect(category.isSubcategory()).toBe(false)
  })

  it('deve recusar tornar a categoria subcategoria de si mesma (RN-0032)', async () => {
    const category = makeCategory({ ownerId, name: 'Alimentação' })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: category.id.toString() })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryDepthExceededError)
    }
  })

  it('deve recusar mover a subcategoria "Receita" para baixo de uma categoria "Despesa" (RN-0033)', async () => {
    const incomeParent = makeCategory({ ownerId, name: 'Rendas', nature: CategoryNature.Income })
    const expenseParent = makeCategory({ ownerId, name: 'Alimentação', nature: CategoryNature.Expense })
    const category = makeCategory({ ownerId, name: 'Salário', nature: CategoryNature.Income, parentId: incomeParent.id })

    await categoriesRepository.create(incomeParent)
    await categoriesRepository.create(expenseParent)
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: expenseParent.id.toString() })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    }

    expect(category.parentId?.toString()).toBe(incomeParent.id.toString())
  })

  it('deve recusar trocar a natureza da subcategoria para uma incompatível com a categoria pai (RN-0033)', async () => {
    const parent = makeCategory({ ownerId, name: 'Alimentação', nature: CategoryNature.Expense })
    const category = makeCategory({ ownerId, name: 'Mercado', nature: CategoryNature.Expense, parentId: parent.id })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, nature: CategoryNature.Both })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    }

    expect(category.nature).toBe(CategoryNature.Expense)
  })

  it('deve aceitar trocar a natureza da subcategoria quando a categoria pai é "Ambas" (RN-0033)', async () => {
    const parent = makeCategory({ ownerId, name: 'Diversos', nature: CategoryNature.Both })
    const category = makeCategory({ ownerId, name: 'Presentes', nature: CategoryNature.Expense, parentId: parent.id })

    await categoriesRepository.create(parent)
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, nature: CategoryNature.Income })

    expect(result.isRight()).toBe(true)
    expect(category.nature).toBe(CategoryNature.Income)
  })

  it('deve trocar a natureza da categoria quando as subcategorias continuam compatíveis (RN-0184)', async () => {
    const category = makeCategory({ ownerId, name: 'Diversos', nature: CategoryNature.Both })

    await categoriesRepository.create(category)
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Presentes', nature: CategoryNature.Expense, parentId: category.id }))

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, nature: CategoryNature.Expense })

    expect(result.isRight()).toBe(true)
    expect(category.nature).toBe(CategoryNature.Expense)
  })

  it('deve recusar trocar a natureza da categoria quando há subcategoria incompatível com a nova natureza (RN-0184)', async () => {
    const category = makeCategory({ ownerId, name: 'Diversos', nature: CategoryNature.Both })

    await categoriesRepository.create(category)
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Presentes', nature: CategoryNature.Expense, parentId: category.id }))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Prêmios', nature: CategoryNature.Income, parentId: category.id }))

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, nature: CategoryNature.Expense })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    }

    expect(category.nature).toBe(CategoryNature.Both)
  })

  it('deve responder ResourceNotFoundError quando a categoria não existe', async () => {
    const result = await sut.execute({ categoryId: new UniqueEntityID().toString(), ownerId: OWNER_ID, name: 'Outra' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a categoria de outro usuário, sem alterá-la (RN-0010, RN-0011)', async () => {
    const category = makeCategory({ ownerId: new UniqueEntityID('owner-b'), name: 'Alheia' })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, name: 'Minha' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(category.name).toBe('Alheia')
  })

  it('deve responder ResourceNotFoundError quando a nova categoria pai é de outro usuário (RN-0010, RN-0011)', async () => {
    const otherParent = makeCategory({ ownerId: new UniqueEntityID('owner-b'), name: 'Alheia' })
    const category = makeCategory({ ownerId, name: 'Mercado' })

    await categoriesRepository.create(otherParent)
    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: otherParent.id.toString() })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(category.isSubcategory()).toBe(false)
  })

  it('deve responder ResourceNotFoundError quando a nova categoria pai não existe', async () => {
    const category = makeCategory({ ownerId, name: 'Mercado' })

    await categoriesRepository.create(category)

    const result = await sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, parentId: new UniqueEntityID().toString() })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve lançar InvariantError quando o nome novo é vazio (RN-0029)', async () => {
    const category = makeCategory({ ownerId })

    await categoriesRepository.create(category)

    await expect(sut.execute({ categoryId: category.id.toString(), ownerId: OWNER_ID, name: ' ' })).rejects.toThrow(InvariantError)
  })
})
