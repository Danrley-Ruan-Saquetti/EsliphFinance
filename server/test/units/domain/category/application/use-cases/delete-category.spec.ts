import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { DeleteCategoryResponse, DeleteCategoryUseCase } from '@domain/category/application/use-cases/delete-category'
import { CategoryHasLinkedRecordsError } from '@domain/category/application/use-cases/errors/category-has-linked-records-error'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeBudget } from '@tests/factories/make-budget'
import { makeCategory } from '@tests/factories/make-category'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction } from '@tests/factories/make-transaction'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const START_DATE = LocalDate.parse('2026-12-10')

const ownerId = new UniqueEntityID('owner-a')
const categoryId = new UniqueEntityID('category-1')
const otherCategoryId = new UniqueEntityID('category-2')
const recurrenceId = new UniqueEntityID('recurrence-1')

let categoriesRepository: InMemoryCategoriesRepository
let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let budgetsRepository: InMemoryBudgetsRepository
let unitOfWork: RecordingUnitOfWork
let sut: DeleteCategoryUseCase

describe('Excluir categoria', () => {
  beforeEach(async () => {
    categoriesRepository = new InMemoryCategoriesRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    budgetsRepository = new InMemoryBudgetsRepository()
    unitOfWork = new RecordingUnitOfWork()

    sut = new DeleteCategoryUseCase(categoriesRepository, transactionsRepository, recurrencesRepository, budgetsRepository, unitOfWork)

    await categoriesRepository.create(makeCategory({ ownerId }, categoryId))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Lazer' }, otherCategoryId))
  })

  function deleteCategory(id = 'category-1', owner = 'owner-a'): Promise<DeleteCategoryResponse> {
    return sut.execute({ categoryId: id, ownerId: owner })
  }

  function storedIds(): string[] {
    return categoriesRepository.items.map(({ id }) => id.toString())
  }

  function expectRefusal(result: DeleteCategoryResponse, reason: string): void {
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(CategoryHasLinkedRecordsError)
      expect(result.value.message).toContain(reason)
      expect(result.value.message).toContain('ela pode ser arquivada')
    }

    expect(storedIds()).toContain('category-1')
  }

  it('deve remover só a categoria sem vínculos do próprio usuário (RN-0010, RN-0034)', async () => {
    const result = await deleteCategory()

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['category-2'])
    expect(unitOfWork.runs).toBe(1)
  })

  it('deve remover a categoria arquivada sem vínculos (RN-0034)', async () => {
    categoriesRepository.items[0].archive(new Date('2026-12-01T12:00:00Z'))

    const result = await deleteCategory()

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['category-2'])
  })

  it('deve remover a categoria quando os vínculos são todos de outra categoria (RN-0034)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Cinema', parentId: otherCategoryId }, new UniqueEntityID('category-3')))
    await transactionsRepository.create(makeTransaction({ ownerId, categoryId: otherCategoryId }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, categoryId: otherCategoryId }))
    await budgetsRepository.create(makeBudget({ ownerId, categoryId: otherCategoryId }))

    const result = await deleteCategory()

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['category-2', 'category-3'])
    expect(recurrencesRepository.items).toHaveLength(1)
  })

  it('deve remover a subcategoria sem vínculos, mantendo a categoria pai (RN-0034)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Mercado', parentId: categoryId }, new UniqueEntityID('subcategory')))

    const result = await deleteCategory('subcategory')

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['category-1', 'category-2'])
  })

  it.each([TransactionStatus.Settled, TransactionStatus.Planned])('deve recusar a categoria com transação na situação "%s" (RN-0034)', async status => {
    await transactionsRepository.create(makeTransaction({ ownerId, categoryId, status }))

    expectRefusal(await deleteCategory(), 'transações vinculadas')
  })

  it('deve recusar a categoria usada só pelas ocorrências não gravadas de uma repetição (RN-0034, RN-0204)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, categoryId }))

    expectRefusal(await deleteCategory(), 'transações vinculadas')
    expect(recurrencesRepository.items).toHaveLength(1)
  })

  it.each([undefined, new Date('2026-12-01T12:00:00Z')])('deve recusar a categoria com subcategoria, arquivada em %s (RN-0034)', async archivedAt => {
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Mercado', parentId: categoryId, archivedAt }))

    expectRefusal(await deleteCategory(), 'subcategorias vinculadas')
  })

  it('deve recusar a categoria com orçamento e mantê-lo (RN-0034)', async () => {
    await budgetsRepository.create(makeBudget({ ownerId, categoryId }))

    expectRefusal(await deleteCategory(), 'um orçamento vinculado')
    expect(budgetsRepository.items).toHaveLength(1)
  })

  it('deve remover junto a repetição sem nenhuma ocorrência nem transação (RN-0034)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, categoryId, startDate: START_DATE, endDate: START_DATE }))

    const result = await deleteCategory()

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['category-2'])
    expect(recurrencesRepository.items).toHaveLength(0)
  })

  it('deve recusar, de forma provisória, a categoria cuja repetição sem ocorrências é a de uma transação de outra categoria (DA-0043)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, categoryId, startDate: START_DATE, endDate: START_DATE }, recurrenceId))
    await transactionsRepository.create(makeTransaction({ ownerId, categoryId: otherCategoryId, recurrenceId }))

    expectRefusal(await deleteCategory(), 'transação de outra categoria')
    expect(recurrencesRepository.items).toHaveLength(1)
  })

  it('deve responder ResourceNotFoundError quando a categoria não existe', async () => {
    const result = await deleteCategory('categoria-inexistente')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a categoria de outro usuário e mantê-la, ainda que tenha vínculos (RN-0010, RN-0011)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, categoryId }))

    const result = await deleteCategory('category-1', 'owner-b')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(storedIds()).toContain('category-1')
  })
})
