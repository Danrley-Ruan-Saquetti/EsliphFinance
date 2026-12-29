import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CreateBudgetUseCase } from '@domain/budget/application/use-cases/create-budget'
import { DeleteBudgetUseCase } from '@domain/budget/application/use-cases/delete-budget'
import { EditBudgetUseCase } from '@domain/budget/application/use-cases/edit-budget'
import { GetBudgetUseCase } from '@domain/budget/application/use-cases/get-budget'
import { ListBudgetsUseCase } from '@domain/budget/application/use-cases/list-budgets'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { BudgetController } from '@infra/http/controllers/budget.controller'
import { makeBudget } from '@tests/factories/make-budget'
import { makeCategory } from '@tests/factories/make-category'

const ownerId = new UniqueEntityID('owner-a')

let budgetsRepository: InMemoryBudgetsRepository
let sut: BudgetController

describe('BudgetController', () => {
  beforeEach(async () => {
    const categoriesRepository = new InMemoryCategoriesRepository()

    budgetsRepository = new InMemoryBudgetsRepository()
    sut = new BudgetController(
      new CreateBudgetUseCase(budgetsRepository, categoriesRepository),
      new ListBudgetsUseCase(budgetsRepository),
      new GetBudgetUseCase(budgetsRepository),
      new EditBudgetUseCase(budgetsRepository, categoriesRepository),
      new DeleteBudgetUseCase(budgetsRepository),
    )

    await categoriesRepository.create(makeCategory({ ownerId }, new UniqueEntityID('category-1')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Lazer' }, new UniqueEntityID('category-2')))
    await budgetsRepository.create(
      makeBudget({ ownerId, categoryId: new UniqueEntityID('category-1'), startMonth: LocalDate.parse('2026-03-01') }, new UniqueEntityID('budget-1')),
    )
  })

  describe('create', () => {
    const body = { categoryId: 'category-2', startMonth: LocalDate.parse('2026-05-01'), limitAmount: Money.fromCents(500) }

    it('deve responder o orçamento cadastrado para o usuário do token (RN-0010, RN-0069)', async () => {
      const response = await sut.create(body, { id: 'owner-a' })

      expect(response.budget).toMatchObject({ categoryId: 'category-2', startMonth: '2026-05', limitAmount: { amountInCents: 500 } })
      expect(budgetsRepository.items[1].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando a categoria é de outro usuário (RN-0011)', async () => {
      await expect(sut.create(body, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('list', () => {
    it('deve responder só os orçamentos do usuário do token (RN-0010)', async () => {
      const ownResponse = await sut.list({}, { id: 'owner-a' })
      const otherResponse = await sut.list({}, { id: 'owner-b' })

      expect(ownResponse.budgets).toHaveLength(1)
      expect(ownResponse.budgets[0]).toMatchObject({ id: 'budget-1', startMonth: '2026-03' })

      expect(otherResponse.budgets).toEqual([])
    })

    it('deve repassar o mês da consulta (RN-0120)', async () => {
      const response = await sut.list({ month: LocalDate.parse('2026-02-01') }, { id: 'owner-a' })

      expect(response.budgets).toEqual([])
    })
  })

  describe('get', () => {
    it('deve responder o orçamento (RF-0010)', async () => {
      const response = await sut.get('budget-1', { id: 'owner-a' })

      expect(response.budget).toMatchObject({ id: 'budget-1' })
    })

    it('deve lançar o erro do caso de uso quando o orçamento é de outro usuário (RN-0011)', async () => {
      await expect(sut.get('budget-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('edit', () => {
    it('deve responder o orçamento alterado (RF-0010)', async () => {
      const response = await sut.edit('budget-1', { categoryId: 'category-2' }, { id: 'owner-a' })

      expect(response.budget).toMatchObject({ id: 'budget-1', categoryId: 'category-2' })
    })

    it('deve lançar o erro do caso de uso quando o orçamento é de outro usuário (RN-0011)', async () => {
      await expect(sut.edit('budget-1', {}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    it('deve excluir o orçamento do usuário do token (RF-0010)', async () => {
      await sut.delete('budget-1', { id: 'owner-a' })

      expect(budgetsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando o orçamento é de outro usuário (RN-0011)', async () => {
      await expect(sut.delete('budget-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
