import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { ChangeBudgetLimitUseCase } from '@domain/budget/application/use-cases/change-budget-limit'
import { ChangeBudgetMonthLimitUseCase } from '@domain/budget/application/use-cases/change-budget-month-limit'
import { CreateBudgetUseCase } from '@domain/budget/application/use-cases/create-budget'
import { DeleteBudgetUseCase } from '@domain/budget/application/use-cases/delete-budget'
import { EditBudgetUseCase } from '@domain/budget/application/use-cases/edit-budget'
import { GetBudgetUseCase } from '@domain/budget/application/use-cases/get-budget'
import { ListBudgetConsumptionUseCase } from '@domain/budget/application/use-cases/list-budget-consumption'
import { ListBudgetsUseCase } from '@domain/budget/application/use-cases/list-budgets'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { BudgetController } from '@infra/http/controllers/budget.controller'
import { makeBudget } from '@tests/factories/make-budget'
import { makeCategory } from '@tests/factories/make-category'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const MID_JUNE = new Date('2026-06-15T15:00:00Z')

let budgetsRepository: InMemoryBudgetsRepository
let transactionsRepository: InMemoryTransactionsRepository
let sut: BudgetController

describe('BudgetController', () => {
  beforeEach(async () => {
    const categoriesRepository = new InMemoryCategoriesRepository()
    const usersRepository = new InMemoryUsersRepository()
    const clock = new FakeClock(MID_JUNE)
    const unitOfWork = new InMemoryUnitOfWork()

    transactionsRepository = new InMemoryTransactionsRepository()

    const expenseRepositories = {
      transactionsRepository,
      refundsRepository: new InMemoryRefundsRepository(transactionsRepository),
      recurrencesRepository: new InMemoryRecurrencesRepository(),
    }

    budgetsRepository = new InMemoryBudgetsRepository()
    sut = new BudgetController(
      new CreateBudgetUseCase(budgetsRepository, categoriesRepository, usersRepository, clock),
      new ListBudgetsUseCase(budgetsRepository, usersRepository, clock),
      new ListBudgetConsumptionUseCase(budgetsRepository, categoriesRepository, expenseRepositories, usersRepository, clock),
      new GetBudgetUseCase(budgetsRepository, usersRepository, clock),
      new EditBudgetUseCase(budgetsRepository, categoriesRepository, usersRepository, clock, unitOfWork),
      new ChangeBudgetLimitUseCase(budgetsRepository, usersRepository, clock, unitOfWork),
      new ChangeBudgetMonthLimitUseCase(budgetsRepository, unitOfWork),
      new DeleteBudgetUseCase(budgetsRepository, unitOfWork),
    )

    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-a')))
    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-b')))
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

    it('deve lançar o erro do caso de uso quando o usuário do token não existe', async () => {
      await expect(sut.list({}, { id: 'usuario-inexistente' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('listConsumption', () => {
    it('deve responder o consumo dos orçamentos do usuário do token no mês da consulta (RN-0010, RN-0070)', async () => {
      await transactionsRepository.create(
        makeTransaction({ ownerId, categoryId: new UniqueEntityID('category-1'), amount: Money.fromCents(4590), date: LocalDate.parse('2026-04-10') }),
      )

      const response = await sut.listConsumption({ month: LocalDate.parse('2026-04-01') }, { id: 'owner-a' })

      expect(response.budgetConsumption).toMatchObject({ month: '2026-04', budgets: [{ id: 'budget-1', consumedAmount: { amountInCents: 4590 } }] })
    })

    it('deve lançar o erro do caso de uso quando o usuário do token não existe', async () => {
      await expect(sut.listConsumption({}, { id: 'usuario-inexistente' })).rejects.toBeInstanceOf(ResourceNotFoundError)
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

  describe('changeLimit', () => {
    const body = { limitAmount: Money.fromCents(50000) }

    it('deve responder o orçamento com o valor limite do mês corrente (RN-0121)', async () => {
      const response = await sut.changeLimit('budget-1', body, { id: 'owner-a' })

      expect(response.budget).toMatchObject({ id: 'budget-1', limitMonth: '2026-06', limitAmount: { amountInCents: 50000 }, hasSpecificLimit: false })
    })

    it('deve lançar o erro do caso de uso quando o orçamento é de outro usuário (RN-0011)', async () => {
      await expect(sut.changeLimit('budget-1', body, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('changeMonthLimit', () => {
    const december = LocalDate.parse('2026-12-01')
    const body = { limitAmount: Money.fromCents(120000) }

    it('deve responder o orçamento com o valor limite do mês alterado (RN-0122)', async () => {
      const response = await sut.changeMonthLimit('budget-1', december, body, { id: 'owner-a' })

      expect(response.budget).toMatchObject({ id: 'budget-1', limitMonth: '2026-12', limitAmount: { amountInCents: 120000 }, hasSpecificLimit: true })
    })

    it('deve lançar o erro do caso de uso quando o orçamento é de outro usuário (RN-0011)', async () => {
      await expect(sut.changeMonthLimit('budget-1', december, body, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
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
