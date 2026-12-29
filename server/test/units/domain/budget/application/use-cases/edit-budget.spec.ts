import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { EditBudgetUseCase } from '@domain/budget/application/use-cases/edit-budget'
import { CategoryAlreadyHasBudgetError } from '@domain/budget/application/use-cases/errors/category-already-has-budget-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { makeBudget } from '@tests/factories/make-budget'
import { makeCategory } from '@tests/factories/make-category'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let budgetsRepository: InMemoryBudgetsRepository
let categoriesRepository: InMemoryCategoriesRepository
let sut: EditBudgetUseCase

describe('Editar orçamento', () => {
  beforeEach(async () => {
    budgetsRepository = new InMemoryBudgetsRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new EditBudgetUseCase(budgetsRepository, categoriesRepository)

    await categoriesRepository.create(makeCategory({ ownerId }, new UniqueEntityID('category-1')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Lazer' }, new UniqueEntityID('category-2')))
    await budgetsRepository.create(
      makeBudget(
        {
          ownerId,
          categoryId: new UniqueEntityID('category-1'),
          startMonth: LocalDate.parse('2026-03-01'),
          limitAmount: Money.fromCents(80000),
        },
        new UniqueEntityID('budget-1'),
      ),
    )
  })

  it('deve alterar a categoria e o mês de início e manter o valor limite (RF-0010, RN-0069)', async () => {
    const result = await sut.execute({ budgetId: 'budget-1', ownerId: OWNER_ID, categoryId: 'category-2', startMonth: LocalDate.parse('2026-05-01') })

    expect(result.isRight()).toBe(true)
    expect(budgetsRepository.items[0].categoryId.toString()).toBe('category-2')
    expect(budgetsRepository.items[0].startMonth.toString()).toBe('2026-05-01')
    expect(budgetsRepository.items[0].limitAmount.amountInCents).toBe(80000)
  })

  it('deve manter os dados que não foram informados (RN-0069)', async () => {
    await sut.execute({ budgetId: 'budget-1', ownerId: OWNER_ID })

    expect(budgetsRepository.items[0].categoryId.toString()).toBe('category-1')
    expect(budgetsRepository.items[0].startMonth.toString()).toBe('2026-03-01')
  })

  it('deve aceitar informar a própria categoria, que não é um segundo orçamento (RN-0123)', async () => {
    const result = await sut.execute({ budgetId: 'budget-1', ownerId: OWNER_ID, categoryId: 'category-1', startMonth: LocalDate.parse('2026-05-01') })

    expect(result.isRight()).toBe(true)
    expect(budgetsRepository.items[0].startMonth.toString()).toBe('2026-05-01')
  })

  it('deve recusar a categoria que já possui outro orçamento e não alterar nada (RN-0123)', async () => {
    await budgetsRepository.create(makeBudget({ ownerId, categoryId: new UniqueEntityID('category-2') }))

    const result = await sut.execute({ budgetId: 'budget-1', ownerId: OWNER_ID, categoryId: 'category-2', startMonth: LocalDate.parse('2026-05-01') })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(CategoryAlreadyHasBudgetError)
    expect(budgetsRepository.items[0].categoryId.toString()).toBe('category-1')
    expect(budgetsRepository.items[0].startMonth.toString()).toBe('2026-03-01')
  })

  it('deve recusar a mudança para a categoria de natureza "Receita" (RN-0217)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Income }, new UniqueEntityID('income-category')))

    const result = await sut.execute({ budgetId: 'budget-1', ownerId: OWNER_ID, categoryId: 'income-category' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    expect(budgetsRepository.items[0].categoryId.toString()).toBe('category-1')
  })

  it('deve responder como inexistente a categoria de outro usuário (RN-0010, RN-0011)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId: new UniqueEntityID('owner-b') }, new UniqueEntityID('other-category')))

    const result = await sut.execute({ budgetId: 'budget-1', ownerId: OWNER_ID, categoryId: 'other-category' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(budgetsRepository.items[0].categoryId.toString()).toBe('category-1')
  })

  it('deve responder como inexistente o orçamento de outro usuário e não alterá-lo (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ budgetId: 'budget-1', ownerId: 'owner-b', startMonth: LocalDate.parse('2026-05-01') })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(budgetsRepository.items[0].startMonth.toString()).toBe('2026-03-01')
  })

  it('deve responder ResourceNotFoundError quando o orçamento não existe', async () => {
    const result = await sut.execute({ budgetId: 'orcamento-inexistente', ownerId: OWNER_ID })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
