import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CreateBudgetRequest, CreateBudgetUseCase } from '@domain/budget/application/use-cases/create-budget'
import { CategoryAlreadyHasBudgetError } from '@domain/budget/application/use-cases/errors/category-already-has-budget-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeBudget } from '@tests/factories/make-budget'
import { makeCategory } from '@tests/factories/make-category'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const categoryId = new UniqueEntityID('category-1')
const MID_JUNE = new Date('2026-06-15T15:00:00Z')

let budgetsRepository: InMemoryBudgetsRepository
let categoriesRepository: InMemoryCategoriesRepository
let sut: CreateBudgetUseCase

describe('Cadastrar orçamento', () => {
  beforeEach(async () => {
    const usersRepository = new InMemoryUsersRepository()

    budgetsRepository = new InMemoryBudgetsRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
    sut = new CreateBudgetUseCase(budgetsRepository, categoriesRepository, usersRepository, new FakeClock(MID_JUNE))

    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-a')))
    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-b')))
    await categoriesRepository.create(makeCategory({ ownerId }, categoryId))
  })

  function request(override: Partial<CreateBudgetRequest> = {}): CreateBudgetRequest {
    return { ownerId: OWNER_ID, categoryId: 'category-1', startMonth: LocalDate.parse('2026-03-01'), limitAmount: Money.fromCents(80000), ...override }
  }

  it('deve cadastrar o orçamento com categoria, mês de início e valor limite em centavos para o próprio usuário (RNF-0004, RN-0010, RN-0069)', async () => {
    const result = await sut.execute(request())

    expect(result.isRight()).toBe(true)
    expect(budgetsRepository.items).toHaveLength(1)
    expect(budgetsRepository.items[0].ownerId.toString()).toBe(OWNER_ID)
    expect(budgetsRepository.items[0].categoryId.toString()).toBe('category-1')
    expect(budgetsRepository.items[0].startMonth.toString()).toBe('2026-03-01')
    expect(budgetsRepository.items[0].initialLimitAmount.amountInCents).toBe(80000)
  })

  it('deve recusar a categoria de natureza "Receita" (RN-0217)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Income }, new UniqueEntityID('income-category')))

    const result = await sut.execute(request({ categoryId: 'income-category' }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    expect(budgetsRepository.items).toHaveLength(0)
  })

  it('deve aceitar a categoria de natureza "Ambas" (RN-0217)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Both }, new UniqueEntityID('both-category')))

    const result = await sut.execute(request({ categoryId: 'both-category' }))

    expect(result.isRight()).toBe(true)
    expect(budgetsRepository.items).toHaveLength(1)
  })

  it('deve recusar o segundo orçamento na mesma categoria, ainda que comece em outro mês (RN-0123)', async () => {
    await budgetsRepository.create(makeBudget({ ownerId, categoryId }))

    const result = await sut.execute(request({ startMonth: LocalDate.parse('2030-01-01') }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(CategoryAlreadyHasBudgetError)
    expect(budgetsRepository.items).toHaveLength(1)
  })

  it('deve aceitar o orçamento da subcategoria quando a categoria dela já possui um (RN-0218)', async () => {
    await budgetsRepository.create(makeBudget({ ownerId, categoryId }))
    await categoriesRepository.create(makeCategory({ ownerId, parentId: categoryId }, new UniqueEntityID('subcategory-1')))

    const result = await sut.execute(request({ categoryId: 'subcategory-1' }))

    expect(result.isRight()).toBe(true)
    expect(budgetsRepository.items).toHaveLength(2)
  })

  it('deve responder como inexistente a categoria de outro usuário, mesmo que ela já possua orçamento (RN-0010, RN-0011)', async () => {
    await budgetsRepository.create(makeBudget({ ownerId, categoryId }))

    const result = await sut.execute(request({ ownerId: 'owner-b' }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(budgetsRepository.items).toHaveLength(1)
  })

  it('deve responder ResourceNotFoundError quando a categoria não existe', async () => {
    const result = await sut.execute(request({ categoryId: 'categoria-inexistente' }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve lançar InvariantError e não gravar quando o valor limite é zero', async () => {
    await expect(sut.execute(request({ limitAmount: Money.zero() }))).rejects.toThrow(InvariantError)
    expect(budgetsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute(request({ ownerId: 'usuario-inexistente' }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
