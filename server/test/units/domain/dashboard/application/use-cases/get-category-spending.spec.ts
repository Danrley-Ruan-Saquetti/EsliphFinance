import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { CategoryProps } from '@domain/category/enterprise/entities/category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { GetCategorySpendingUseCase, SubcategorySpending } from '@domain/dashboard/application/use-cases/get-category-spending'
import { GetMonthlyTotalsUseCase } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { RegisterBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/register-balance-adjustment'
import { TransactionProps } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount } from '@tests/factories/make-account'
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

let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let categoriesRepository: InMemoryCategoriesRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let sut: GetCategorySpendingUseCase

describe('Consultar gastos por categoria', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    recurrencesRepository = new InMemoryRecurrencesRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    sut = new GetCategorySpendingUseCase(
      transactionsRepository,
      refundsRepository,
      recurrencesRepository,
      categoriesRepository,
      usersRepository,
      clock,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
  })

  async function addCategory(name: string, override: Partial<CategoryProps> = {}): Promise<UniqueEntityID> {
    const category = makeCategory({ ownerId, name, createdAt: new Date(categoriesRepository.items.length), ...override })

    await categoriesRepository.create(category)

    return category.id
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

  function toCents({ category, settled, planned }: SubcategorySpending) {
    return { name: category.name, settled: settled.amountInCents, planned: planned.amountInCents }
  }

  async function spendingInCents(month?: LocalDate) {
    const result = await sut.execute({ ownerId: OWNER_ID, month })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value.categories.map(({ subcategories, ...spending }) => ({ ...toCents(spending), subcategories: subcategories.map(toCents) }))
  }

  it('deve agrupar as despesas do mês por categoria, separando o efetivado do previsto (RN-0143)', async () => {
    const foodId = await addCategory('Alimentação')
    const housingId = await addCategory('Moradia')

    await addExpense(housingId, 120000, '2026-12-20', { status: TransactionStatus.Planned })
    await addExpense(foodId, 4590)
    await addExpense(foodId, 410)
    await addExpense(foodId, 700, '2026-12-20', { status: TransactionStatus.Planned })

    expect(await spendingInCents(DECEMBER)).toEqual([
      { name: 'Alimentação', settled: 5000, planned: 700, subcategories: [] },
      { name: 'Moradia', settled: 0, planned: 120000, subcategories: [] },
    ])
  })

  it('deve omitir a categoria sem gasto nem estorno no mês (RN-0143)', async () => {
    await addCategory('Alimentação')

    expect(await spendingInCents(DECEMBER)).toEqual([])
  })

  it('deve considerar do primeiro ao último dia do mês selecionado, inclusive (RN-0143)', async () => {
    const categoryId = await addCategory('Alimentação')

    await addExpense(categoryId, 1, '2028-01-31')
    await addExpense(categoryId, 10, '2028-02-01')
    await addExpense(categoryId, 100, '2028-02-29')
    await addExpense(categoryId, 1000, '2028-03-01')

    const [spending] = await spendingInCents(LocalDate.parse('2028-02-01'))

    expect(spending.settled).toBe(110)
  })

  it('deve somar à categoria os gastos das subcategorias e detalhar cada uma (RN-0211)', async () => {
    const foodId = await addCategory('Alimentação')
    const restaurantsId = await addCategory('Restaurantes', { parentId: foodId })
    const groceriesId = await addCategory('Mercado', { parentId: foodId })

    await addCategory('Padaria', { parentId: foodId })
    await addExpense(foodId, 1)
    await addExpense(restaurantsId, 20)
    await addExpense(groceriesId, 300)
    await addExpense(groceriesId, 4000, '2026-12-20', { status: TransactionStatus.Planned })

    expect(await spendingInCents(DECEMBER)).toEqual([
      {
        name: 'Alimentação',
        settled: 321,
        planned: 4000,
        subcategories: [
          { name: 'Restaurantes', settled: 20, planned: 0 },
          { name: 'Mercado', settled: 300, planned: 4000 },
        ],
      },
    ])
  })

  it('deve apresentar a categoria que só tem gasto nas subcategorias (RN-0211)', async () => {
    const foodId = await addCategory('Alimentação')
    const restaurantsId = await addCategory('Restaurantes', { parentId: foodId })

    await addExpense(restaurantsId, 20)

    expect(await spendingInCents(DECEMBER)).toEqual([
      { name: 'Alimentação', settled: 20, planned: 0, subcategories: [{ name: 'Restaurantes', settled: 20, planned: 0 }] },
    ])
  })

  it('deve abater o estorno da categoria da despesa estornada e da categoria acima dela (RN-0099, RN-0211)', async () => {
    const foodId = await addCategory('Alimentação')
    const restaurantsId = await addCategory('Restaurantes', { parentId: foodId })
    const housingId = await addCategory('Moradia')
    const dinnerId = await addExpense(restaurantsId, 10000)

    await addExpense(housingId, 500)
    await addRefund(dinnerId, 6000, '2026-12-12')
    await addRefund(dinnerId, 1500, '2026-12-31')

    expect(await spendingInCents(DECEMBER)).toEqual([
      { name: 'Alimentação', settled: 2500, planned: 0, subcategories: [{ name: 'Restaurantes', settled: 2500, planned: 0 }] },
      { name: 'Moradia', settled: 500, planned: 0, subcategories: [] },
    ])
  })

  it('deve abater o estorno no mês da data dele, e não no da despesa, mesmo que o gasto fique negativo (RN-0099)', async () => {
    const categoryId = await addCategory('Alimentação')
    const expenseId = await addExpense(categoryId, 10000, '2026-11-30')

    await addRefund(expenseId, 6000, '2026-12-01')

    const [november] = await spendingInCents(NOVEMBER)
    const [december] = await spendingInCents(DECEMBER)

    expect(november.settled).toBe(10000)
    expect(december.settled).toBe(-6000)
  })

  it('deve manter a categoria com gasto zero quando a despesa foi toda estornada (RN-0099, RN-0143)', async () => {
    const categoryId = await addCategory('Alimentação')
    const expenseId = await addExpense(categoryId, 10000)

    await addRefund(expenseId, 10000, '2026-12-12')

    expect(await spendingInCents(DECEMBER)).toEqual([{ name: 'Alimentação', settled: 0, planned: 0, subcategories: [] }])
  })

  it('deve somar ao previsto as ocorrências não gravadas das despesas que se repetem (RN-0143, RN-0204)', async () => {
    const categoryId = await addCategory('Moradia')

    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, categoryId, amount: Money.fromCents(1000), startDate: LocalDate.parse('2026-11-10') }),
    )

    expect(await spendingInCents(DECEMBER)).toEqual([{ name: 'Moradia', settled: 0, planned: 1000, subcategories: [] }])
  })

  it('deve contar uma vez só a despesa gravada que deu origem à repetição (RN-0063, RN-0204)', async () => {
    const categoryId = await addCategory('Moradia')

    await addExpense(categoryId, 4590, '2026-12-10')
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, categoryId, startDate: LocalDate.parse('2026-12-10') }))

    expect(await spendingInCents(DECEMBER)).toEqual([{ name: 'Moradia', settled: 4590, planned: 0, subcategories: [] }])
  })

  it('deve deixar as receitas fora dos gastos da categoria "Ambas", inclusive as ocorrências delas (RN-0143)', async () => {
    const categoryId = await addCategory('Diversos', { nature: CategoryNature.Both })

    await addExpense(categoryId, 4590)
    await transactionsRepository.create(makeTransaction({ ownerId, categoryId, type: TransactionType.Income }))
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, categoryId, type: TransactionType.Income, startDate: LocalDate.parse('2026-11-10') }),
    )

    expect(await spendingInCents(DECEMBER)).toEqual([{ name: 'Diversos', settled: 4590, planned: 0, subcategories: [] }])
  })

  it('deve deixar as transferências fora dos gastos, inclusive as ocorrências delas (RN-0047)', async () => {
    await transactionsRepository.create(makeTransfer({ ownerId }))
    await recurrencesRepository.create(
      makeStandardRecurrence({
        ownerId,
        type: TransactionType.Transfer,
        destinationAccountId: new UniqueEntityID(),
        categoryId: null,
        startDate: LocalDate.parse('2026-11-10'),
      }),
    )

    expect(await spendingInCents(DECEMBER)).toEqual([])
  })

  it('deve deixar fora dos gastos o ajuste de saldo registrado no mês (RN-0134)', async () => {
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

    await accountsRepository.create(account)
    await registerBalanceAdjustment.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, actualBalance: Money.fromCents(500) })

    const spending = await spendingInCents(DECEMBER)

    expect(balanceAdjustmentsRepository.items).toHaveLength(1)
    expect(spending).toEqual([])
  })

  it('deve manter os gastos da categoria, da subcategoria e da conta arquivadas (RN-0025, RN-0035)', async () => {
    const archivedAccount = makeAccount({ ownerId, archivedAt: SAO_PAULO_NOON })
    const foodId = await addCategory('Alimentação', { archivedAt: SAO_PAULO_NOON })
    const restaurantsId = await addCategory('Restaurantes', { parentId: foodId, archivedAt: SAO_PAULO_NOON })

    await addExpense(foodId, 100, '2026-12-10', { accountId: archivedAccount.id })
    await addExpense(restaurantsId, 20)

    expect(await spendingInCents(DECEMBER)).toEqual([
      { name: 'Alimentação', settled: 120, planned: 0, subcategories: [{ name: 'Restaurantes', settled: 20, planned: 0 }] },
    ])
  })

  it('deve somar o mesmo que o total de despesas do mês (RN-0142, RN-0143)', async () => {
    const getMonthlyTotals = new GetMonthlyTotalsUseCase(transactionsRepository, refundsRepository, recurrencesRepository, usersRepository, clock)
    const foodId = await addCategory('Alimentação')
    const restaurantsId = await addCategory('Restaurantes', { parentId: foodId })
    const housingId = await addCategory('Moradia')
    const novemberExpenseId = await addExpense(housingId, 9000, '2026-11-30')

    await addExpense(foodId, 4590)
    await addExpense(restaurantsId, 333)
    await addExpense(restaurantsId, 50, '2026-12-20', { status: TransactionStatus.Planned })
    await addRefund(novemberExpenseId, 7000, '2026-12-05')
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, categoryId: housingId, startDate: LocalDate.parse('2026-11-10') }))

    const spending = await spendingInCents(DECEMBER)
    const monthlyTotals = await getMonthlyTotals.execute({ ownerId: OWNER_ID, month: DECEMBER })

    expect(monthlyTotals.isRight()).toBe(true)
    if (monthlyTotals.isRight()) {
      const { expenses } = monthlyTotals.value

      expect(spending.reduce((sum, { settled }) => sum + settled, 0)).toBe(expenses.settled.amountInCents)
      expect(spending.reduce((sum, { planned }) => sum + planned, 0)).toBe(expenses.planned.amountInCents)
    }
  })

  it('deve ignorar as categorias e os lançamentos de outro usuário (RN-0010, RN-0011)', async () => {
    const otherCategoryId = await addCategory('Alimentação', { ownerId: otherOwnerId })
    const otherExpense = makeTransaction({ ownerId: otherOwnerId, categoryId: otherCategoryId })

    await transactionsRepository.create(otherExpense)
    await refundsRepository.create(makeRefund({ ownerId: otherOwnerId, transactionId: otherExpense.id }))
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId: otherOwnerId, categoryId: otherCategoryId, startDate: LocalDate.parse('2026-11-10') }),
    )

    expect(await spendingInCents(DECEMBER)).toEqual([])
  })

  it('deve usar o mês corrente no fuso do usuário quando o mês não é informado (RN-0129)', async () => {
    const categoryId = await addCategory('Alimentação')

    clock.setNow(new Date('2027-01-01T02:59:59Z'))

    await addExpense(categoryId, 4590, '2026-12-31')
    await addExpense(categoryId, 100, '2027-01-01')

    const result = await sut.execute({ ownerId: OWNER_ID })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.month.toString()).toBe('2026-12-01')
      expect(result.value.categories[0].settled.amountInCents).toBe(4590)
    }
  })

  it('deve retornar ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ ownerId: 'owner-b', month: DECEMBER })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve retornar ResourceNotFoundError quando o usuário foi excluído (RN-0012)', async () => {
    await usersRepository.create(makeUser({ deletedAt: SAO_PAULO_NOON }, otherOwnerId))

    const result = await sut.execute({ ownerId: 'owner-b', month: DECEMBER })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
