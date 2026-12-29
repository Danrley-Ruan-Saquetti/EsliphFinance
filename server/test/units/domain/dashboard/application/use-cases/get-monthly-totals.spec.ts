import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { GetMonthlyTotalsUseCase } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { RegisterBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/register-balance-adjustment'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const otherOwnerId = new UniqueEntityID('owner-b')
const DECEMBER = LocalDate.parse('2026-12-01')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')

const NO_TOTALS = { settledIncome: 0, plannedIncome: 0, settledExpenses: 0, plannedExpenses: 0 }

let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let sut: GetMonthlyTotalsUseCase

describe('Consultar receitas e despesas do mês', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    recurrencesRepository = new InMemoryRecurrencesRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    sut = new GetMonthlyTotalsUseCase(transactionsRepository, refundsRepository, recurrencesRepository, usersRepository, clock)

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
  })

  async function addTransaction(type: TransactionType, status: TransactionStatus, amountInCents: number, date = '2026-12-10'): Promise<void> {
    await transactionsRepository.create(makeTransaction({ ownerId, type, status, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) }))
  }

  async function addRefund(amountInCents: number, date: string, refundOwnerId = ownerId): Promise<void> {
    await refundsRepository.create(makeRefund({ ownerId: refundOwnerId, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) }))
  }

  async function totalsInCents(month?: LocalDate) {
    const result = await sut.execute({ ownerId: OWNER_ID, month })

    if (result.isLeft()) {
      throw result.value
    }

    const { income, expenses } = result.value

    return {
      settledIncome: income.settled.amountInCents,
      plannedIncome: income.planned.amountInCents,
      settledExpenses: expenses.settled.amountInCents,
      plannedExpenses: expenses.planned.amountInCents,
    }
  }

  it('deve devolver os totais zerados quando o mês não tem lançamentos (RN-0142)', async () => {
    expect(await totalsInCents(DECEMBER)).toEqual(NO_TOTALS)
  })

  it('deve somar as receitas e as despesas do mês, separando o efetivado do previsto (RN-0142)', async () => {
    await addTransaction(TransactionType.Income, TransactionStatus.Settled, 350000)
    await addTransaction(TransactionType.Income, TransactionStatus.Settled, 1)
    await addTransaction(TransactionType.Income, TransactionStatus.Planned, 20000)
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 4590)
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 410)
    await addTransaction(TransactionType.Expense, TransactionStatus.Planned, 120000)

    const totals = await totalsInCents(DECEMBER)

    expect(totals).toEqual({ settledIncome: 350001, plannedIncome: 20000, settledExpenses: 5000, plannedExpenses: 120000 })
  })

  it('deve considerar do primeiro ao último dia do mês selecionado, inclusive (RN-0142)', async () => {
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 1, '2028-01-31')
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 10, '2028-02-01')
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 100, '2028-02-29')
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 1000, '2028-03-01')

    const totals = await totalsInCents(LocalDate.parse('2028-02-01'))

    expect(totals.settledExpenses).toBe(110)
  })

  it('deve deixar as transferências fora dos totais, inclusive as ocorrências delas (RN-0047)', async () => {
    await transactionsRepository.create(makeTransfer({ ownerId, status: TransactionStatus.Settled }))
    await transactionsRepository.create(makeTransfer({ ownerId, status: TransactionStatus.Planned }))
    await recurrencesRepository.create(
      makeStandardRecurrence({
        ownerId,
        type: TransactionType.Transfer,
        destinationAccountId: new UniqueEntityID(),
        categoryId: null,
        startDate: LocalDate.parse('2026-11-10'),
      }),
    )

    expect(await totalsInCents(DECEMBER)).toEqual(NO_TOTALS)
  })

  it('deve deixar fora dos totais o ajuste de saldo registrado no mês (RN-0134)', async () => {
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
    await registerBalanceAdjustment.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, actualBalance: Money.fromCents(1500) })

    const totals = await totalsInCents(DECEMBER)

    expect(balanceAdjustmentsRepository.items).toHaveLength(1)
    expect(totals).toEqual(NO_TOTALS)
  })

  it('deve manter nos totais os lançamentos da conta arquivada (RN-0025, RN-0142)', async () => {
    const archivedAccount = makeAccount({ ownerId, archivedAt: SAO_PAULO_NOON })

    await transactionsRepository.create(makeTransaction({ ownerId, accountId: archivedAccount.id, amount: Money.fromCents(4590) }))

    expect(await totalsInCents(DECEMBER)).toEqual({ ...NO_TOTALS, settledExpenses: 4590 })
  })

  it('deve abater o estorno das despesas efetivadas, sem o somar às receitas (RN-0099)', async () => {
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 10000)
    await addRefund(6000, '2026-12-12')
    await addRefund(1500, '2026-12-31')

    expect(await totalsInCents(DECEMBER)).toEqual({ ...NO_TOTALS, settledExpenses: 2500 })
  })

  it('deve abater o estorno no mês da data dele, e não no da despesa, mesmo que o total fique negativo (RN-0099)', async () => {
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 10000, '2026-11-30')
    await addRefund(6000, '2026-12-01')

    const november = await totalsInCents(LocalDate.parse('2026-11-01'))
    const december = await totalsInCents(DECEMBER)

    expect(november.settledExpenses).toBe(10000)
    expect(december.settledExpenses).toBe(-6000)
  })

  it('deve somar ao previsto as ocorrências não gravadas das repetições no mês (RN-0142, RN-0204)', async () => {
    await recurrencesRepository.create(
      makeStandardRecurrence({
        ownerId,
        type: TransactionType.Expense,
        amount: Money.fromCents(1000),
        frequency: RecurrenceFrequency.Weekly,
        startDate: LocalDate.parse('2026-11-25'),
      }),
    )
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, type: TransactionType.Income, amount: Money.fromCents(350000), startDate: LocalDate.parse('2026-10-05') }),
    )

    const totals = await totalsInCents(DECEMBER)

    expect(totals).toEqual({ settledIncome: 0, plannedIncome: 350000, settledExpenses: 0, plannedExpenses: 5000 })
  })

  it('deve contar uma vez só a transação gravada que deu origem à repetição (RN-0063, RN-0204)', async () => {
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 4590, '2026-12-10')
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, amount: Money.fromCents(4590), startDate: LocalDate.parse('2026-12-10') }))

    expect(await totalsInCents(DECEMBER)).toEqual({ ...NO_TOTALS, settledExpenses: 4590 })
  })

  it('deve ignorar os lançamentos de outro usuário (RN-0010, RN-0011)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: otherOwnerId }))
    await addRefund(1000, '2026-12-12', otherOwnerId)
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId: otherOwnerId, startDate: LocalDate.parse('2026-11-10') }))

    expect(await totalsInCents(DECEMBER)).toEqual(NO_TOTALS)
  })

  it('deve usar o mês corrente no fuso do usuário quando o mês não é informado (RN-0129)', async () => {
    clock.setNow(new Date('2027-01-01T02:59:59Z'))

    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 4590, '2026-12-31')
    await addTransaction(TransactionType.Expense, TransactionStatus.Planned, 100, '2027-01-01')

    const result = await sut.execute({ ownerId: OWNER_ID })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.month.toString()).toBe('2026-12-01')
      expect(result.value.expenses.settled.amountInCents).toBe(4590)
      expect(result.value.expenses.planned.amountInCents).toBe(0)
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
