import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { ListBudgetConsumptionUseCase, MonthlyBudgetConsumption } from '@domain/budget/application/use-cases/list-budget-consumption'
import { BudgetProps } from '@domain/budget/enterprise/entities/budget'
import { CategoryProps } from '@domain/category/enterprise/entities/category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { RegisterBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/register-balance-adjustment'
import { TransactionProps } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeBudget } from '@tests/factories/make-budget'
import { makeCategory } from '@tests/factories/make-category'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const otherOwnerId = new UniqueEntityID('owner-b')
const NOVEMBER = LocalDate.parse('2026-11-01')
const DECEMBER = LocalDate.parse('2026-12-01')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')

let budgetsRepository: InMemoryBudgetsRepository
let categoriesRepository: InMemoryCategoriesRepository
let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let sut: ListBudgetConsumptionUseCase

describe('Listar consumo dos orçamentos', () => {
  beforeEach(async () => {
    budgetsRepository = new InMemoryBudgetsRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    recurrencesRepository = new InMemoryRecurrencesRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    sut = new ListBudgetConsumptionUseCase(
      budgetsRepository,
      categoriesRepository,
      { transactionsRepository, refundsRepository, recurrencesRepository },
      usersRepository,
      clock,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
  })

  async function addCategory(override: Partial<CategoryProps> = {}): Promise<UniqueEntityID> {
    const category = makeCategory({ ownerId, ...override })

    await categoriesRepository.create(category)

    return category.id
  }

  async function addBudget(categoryId: UniqueEntityID, override: Partial<BudgetProps> = {}): Promise<void> {
    const createdAt = new Date(budgetsRepository.items.length)

    await budgetsRepository.create(makeBudget({ ownerId, categoryId, createdAt, ...override }))
  }

  async function addBudgetedCategory(override: Partial<CategoryProps> = {}): Promise<UniqueEntityID> {
    const categoryId = await addCategory(override)

    await addBudget(categoryId)

    return categoryId
  }

  async function addExpense(
    categoryId: UniqueEntityID,
    amountInCents: number,
    date = '2026-12-10',
    override: Partial<TransactionProps> = {},
  ): Promise<UniqueEntityID> {
    const expense = makeTransaction({ ownerId, categoryId, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date), ...override })

    await transactionsRepository.create(expense)

    return expense.id
  }

  async function addRefund(transactionId: UniqueEntityID, amountInCents: number, date: string): Promise<void> {
    await refundsRepository.create(makeRefund({ ownerId, transactionId, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) }))
  }

  async function listConsumption(month?: LocalDate): Promise<MonthlyBudgetConsumption> {
    const result = await sut.execute({ ownerId: OWNER_ID, month })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value
  }

  async function consumedInCents(month: LocalDate): Promise<number[]> {
    const { budgets } = await listConsumption(month)

    return budgets.map(({ consumedAmount }) => consumedAmount.amountInCents)
  }

  it('deve somar as despesas efetivadas e as previstas da categoria no mês (RN-0070)', async () => {
    const categoryId = await addBudgetedCategory()

    await addExpense(categoryId, 5000)
    await addExpense(categoryId, 700, '2026-12-20', { status: TransactionStatus.Planned })

    expect(await consumedInCents(DECEMBER)).toEqual([5700])
  })

  it('deve considerar do primeiro ao último dia do mês, inclusive (RN-0070, RN-0119)', async () => {
    const categoryId = await addBudgetedCategory()

    await addExpense(categoryId, 1, '2028-01-31')
    await addExpense(categoryId, 10, '2028-02-01')
    await addExpense(categoryId, 100, '2028-02-29')
    await addExpense(categoryId, 1000, '2028-03-01')

    expect(await consumedInCents(LocalDate.parse('2028-02-15'))).toEqual([110])
  })

  it('deve somar ao consumo da categoria as despesas das subcategorias, e só as dela (RN-0070)', async () => {
    const foodId = await addBudgetedCategory()
    const restaurantsId = await addCategory({ parentId: foodId })
    const groceriesId = await addCategory({ parentId: foodId })
    const housingId = await addCategory()

    await addExpense(foodId, 1)
    await addExpense(restaurantsId, 20)
    await addExpense(groceriesId, 300)
    await addExpense(housingId, 4000)

    expect(await consumedInCents(DECEMBER)).toEqual([321])
  })

  it('deve consumir os dois orçamentos quando a subcategoria também possui um (RN-0070, RN-0218)', async () => {
    const foodId = await addBudgetedCategory()
    const restaurantsId = await addBudgetedCategory({ parentId: foodId })

    await addExpense(foodId, 100)
    await addExpense(restaurantsId, 20)

    expect(await consumedInCents(DECEMBER)).toEqual([120, 20])
  })

  it('deve somar as ocorrências não gravadas das repetições, sem contar de novo a despesa que as originou (RN-0070, RN-0204)', async () => {
    const foodId = await addBudgetedCategory()
    const restaurantsId = await addCategory({ parentId: foodId })
    const recurrence = makeStandardRecurrence({ ownerId, categoryId: restaurantsId, amount: Money.fromCents(1200), startDate: LocalDate.parse('2026-11-10') })

    await recurrencesRepository.create(recurrence)
    await addExpense(restaurantsId, 1200, '2026-11-10', { recurrenceId: recurrence.id })

    expect(await consumedInCents(NOVEMBER)).toEqual([1200])
    expect(await consumedInCents(DECEMBER)).toEqual([1200])
  })

  it('não deve consumir com as receitas da categoria "Ambas", nem com as ocorrências delas (RN-0070)', async () => {
    const categoryId = await addBudgetedCategory({ nature: CategoryNature.Both })

    await addExpense(categoryId, 900, '2026-12-10', { type: TransactionType.Income })
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, categoryId, type: TransactionType.Income, startDate: LocalDate.parse('2026-11-10') }),
    )

    expect(await consumedInCents(DECEMBER)).toEqual([0])
  })

  it('não deve consumir com as transferências, nem com as ocorrências delas (RN-0071)', async () => {
    await addBudgetedCategory()
    await transactionsRepository.create(makeTransfer({ ownerId, date: LocalDate.parse('2026-12-10') }))
    await recurrencesRepository.create(
      makeStandardRecurrence({
        ownerId,
        categoryId: null,
        destinationAccountId: new UniqueEntityID(),
        type: TransactionType.Transfer,
        startDate: LocalDate.parse('2026-11-10'),
      }),
    )

    expect(await consumedInCents(DECEMBER)).toEqual([0])
  })

  it('não deve consumir com o ajuste de saldo registrado no mês (RN-0135)', async () => {
    const accountsRepository = new InMemoryAccountsRepository()
    const balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    const account = makeAccount({ ownerId, initialBalance: Money.fromCents(1000) })

    const registerBalanceAdjustment = new RegisterBalanceAdjustmentUseCase(
      balanceAdjustmentsRepository,
      transactionsRepository,
      refundsRepository,
      new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository()),
      accountsRepository,
      usersRepository,
      clock,
      new InMemoryUnitOfWork(),
    )

    await addBudgetedCategory()
    await accountsRepository.create(account)
    await registerBalanceAdjustment.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, actualBalance: Money.fromCents(500) })

    const consumed = await consumedInCents(DECEMBER)

    expect(balanceAdjustmentsRepository.items).toHaveLength(1)
    expect(consumed).toEqual([0])
  })

  it('deve abater o estorno no mês da data dele, no orçamento da categoria e no da subcategoria (RN-0100, RN-0218)', async () => {
    const foodId = await addBudgetedCategory()
    const restaurantsId = await addBudgetedCategory({ parentId: foodId })
    const purchaseId = await addExpense(restaurantsId, 5000, '2026-11-20')

    await addExpense(restaurantsId, 4000)
    await addRefund(purchaseId, 1500, '2026-12-05')

    expect(await consumedInCents(NOVEMBER)).toEqual([5000, 5000])
    expect(await consumedInCents(DECEMBER)).toEqual([2500, 2500])
  })

  it('deve deixar o consumo negativo quando o estorno supera as despesas do mês (RN-0100, DA-0042)', async () => {
    const foodId = await addBudgetedCategory()
    const restaurantsId = await addBudgetedCategory({ parentId: foodId })
    const purchaseId = await addExpense(restaurantsId, 30000, '2026-11-20')

    await addExpense(restaurantsId, 10000)
    await addRefund(purchaseId, 30000, '2026-12-05')

    expect(await consumedInCents(DECEMBER)).toEqual([-20000, -20000])
  })

  it('não deve transferir a sobra nem o excesso de um mês para o seguinte (RN-0124)', async () => {
    const exceededId = await addBudgetedCategory()
    const unusedId = await addBudgetedCategory()

    await addExpense(exceededId, 90000, '2026-11-10')
    await addExpense(exceededId, 100)
    await addExpense(unusedId, 200)

    const { budgets } = await listConsumption(DECEMBER)

    expect(budgets.map(({ consumedAmount }) => consumedAmount.amountInCents)).toEqual([100, 200])
    expect(budgets.map(({ budget, month }) => budget.limitAmountIn(month).amountInCents)).toEqual([80000, 80000])
  })

  it('deve trazer só os orçamentos que valem no mês, com zero no que não tem despesa (RN-0120)', async () => {
    const startedId = await addBudgetedCategory()
    const futureId = await addCategory()

    await addBudget(futureId, { startMonth: DECEMBER })
    await addExpense(futureId, 500, '2026-11-10')

    const { budgets } = await listConsumption(NOVEMBER)

    expect(budgets.map(({ budget }) => budget.categoryId)).toEqual([startedId])
    expect(budgets[0].consumedAmount.amountInCents).toBe(0)
  })

  it('deve manter o consumo das despesas de categoria e subcategoria arquivadas (RN-0035, RN-0070)', async () => {
    const archivedAt = new Date('2026-12-15T12:00:00Z')
    const foodId = await addBudgetedCategory({ archivedAt })
    const restaurantsId = await addCategory({ parentId: foodId, archivedAt })

    await addExpense(foodId, 100)
    await addExpense(restaurantsId, 20)

    expect(await consumedInCents(DECEMBER)).toEqual([120])
  })

  it('deve ignorar os orçamentos e os lançamentos de outro usuário (RN-0010, RN-0011)', async () => {
    const categoryId = await addBudgetedCategory()
    const otherCategoryId = await addCategory({ ownerId: otherOwnerId })

    await addBudget(otherCategoryId, { ownerId: otherOwnerId })
    await addExpense(categoryId, 100)
    await addExpense(categoryId, 9000, '2026-12-10', { ownerId: otherOwnerId })

    expect(await consumedInCents(DECEMBER)).toEqual([100])
  })

  it('deve usar o mês corrente no fuso do usuário quando o mês não é informado (RN-0129)', async () => {
    const categoryId = await addBudgetedCategory()

    await addExpense(categoryId, 100, '2026-12-31')
    await addExpense(categoryId, 9000, '2027-01-01')

    clock.setNow(new Date('2027-01-01T02:59:00Z'))

    const { month, budgets } = await listConsumption()

    expect(month.toString()).toBe('2026-12-01')
    expect(budgets[0].month.toString()).toBe('2026-12-01')
    expect(budgets[0].consumedAmount.amountInCents).toBe(100)
  })

  it('deve devolver a lista vazia quando o usuário não tem orçamentos', async () => {
    const categoryId = await addCategory()

    await addExpense(categoryId, 100)

    expect(await consumedInCents(DECEMBER)).toEqual([])
  })

  it('deve retornar ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ ownerId: 'usuario-inexistente' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
