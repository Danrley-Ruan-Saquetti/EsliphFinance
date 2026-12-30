import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { GetCashFlowProjectionUseCase } from '@domain/dashboard/application/use-cases/get-cash-flow-projection'
import { GetCategorySpendingUseCase } from '@domain/dashboard/application/use-cases/get-category-spending'
import { GetConsolidatedBalanceUseCase } from '@domain/dashboard/application/use-cases/get-consolidated-balance'
import { GetMonthlyEvolutionUseCase } from '@domain/dashboard/application/use-cases/get-monthly-evolution'
import { GetMonthlyTotalsUseCase } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoiceTotalsRepository } from '@infra/database/in-memory/in-memory-invoice-totals-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { DashboardController } from '@infra/http/controllers/dashboard.controller'
import { makeAccount } from '@tests/factories/make-account'
import { makeCategory } from '@tests/factories/make-category'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')

let sut: DashboardController

describe('DashboardController', () => {
  beforeEach(async () => {
    const transactionsRepository = new InMemoryTransactionsRepository()
    const refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    const recurrencesRepository = new InMemoryRecurrencesRepository()
    const accountsRepository = new InMemoryAccountsRepository()
    const categoriesRepository = new InMemoryCategoriesRepository()
    const usersRepository = new InMemoryUsersRepository()
    const clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))
    const category = makeCategory({ ownerId })
    const invoicesRepository = new InMemoryInvoicesRepository()
    const balanceRepositories = {
      transactionsRepository,
      refundsRepository,
      balanceAdjustmentsRepository: new InMemoryBalanceAdjustmentsRepository(),
      invoicePaymentsRepository: new InMemoryInvoicePaymentsRepository(invoicesRepository),
    }

    sut = new DashboardController(
      new GetMonthlyTotalsUseCase(transactionsRepository, refundsRepository, recurrencesRepository, usersRepository, clock),
      new GetConsolidatedBalanceUseCase(accountsRepository, balanceRepositories),
      new GetCategorySpendingUseCase(transactionsRepository, refundsRepository, recurrencesRepository, categoriesRepository, usersRepository, clock),
      new GetCashFlowProjectionUseCase(
        accountsRepository,
        transactionsRepository,
        balanceRepositories,
        invoicesRepository,
        {
          invoiceTotalsRepository: new InMemoryInvoiceTotalsRepository(invoicesRepository, transactionsRepository, refundsRepository),
          invoicePaymentsRepository: balanceRepositories.invoicePaymentsRepository,
          recurrencesRepository,
        },
        usersRepository,
        clock,
      ),
      new GetMonthlyEvolutionUseCase(transactionsRepository, refundsRepository, recurrencesRepository, usersRepository, clock),
    )

    await usersRepository.create(makeUser({}, ownerId))
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(123456) }))
    await categoriesRepository.create(category)
    await transactionsRepository.create(makeTransaction({ ownerId, categoryId: category.id, amount: Money.fromCents(4590), date: LocalDate.parse('2026-11-10') }))
  })

  describe('cashFlowProjection', () => {
    it('deve responder a projeção do usuário do token a partir do saldo consolidado (RN-0010, RN-0207)', async () => {
      const response = await sut.cashFlowProjection({ id: 'owner-a' })

      expect(response.cashFlowProjection.consolidatedBalance.amountInCents).toBe(123456)
      expect(response.cashFlowProjection.months.map(({ month }) => month)).toEqual(['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'])
    })

    it('deve lançar ResourceNotFoundError quando o usuário não existe (RN-0010)', async () => {
      await expect(sut.cashFlowProjection({ id: 'owner-x' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('monthlyTotals', () => {
    it('deve responder os totais do mês selecionado do usuário do token (RN-0010, RN-0142)', async () => {
      const response = await sut.monthlyTotals({ month: LocalDate.parse('2026-11-01') }, { id: 'owner-a' })

      expect(response.monthlyTotals).toMatchObject({ month: '2026-11', expenses: { settled: { amountInCents: 4590 } } })
    })

    it('deve lançar o erro do caso de uso quando o usuário não existe', async () => {
      await expect(sut.monthlyTotals({}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('monthlyEvolution', () => {
    it('deve responder os seis meses do usuário do token (RN-0010, RN-0144, RN-0210)', async () => {
      const response = await sut.monthlyEvolution({ id: 'owner-a' })

      expect(response.monthlyEvolution.map(({ month }) => month)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
      expect(response.monthlyEvolution[4]).toMatchObject({ expenses: { settled: { amountInCents: 4590 } } })
    })

    it('deve lançar o erro do caso de uso quando o usuário não existe', async () => {
      await expect(sut.monthlyEvolution({ id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('categorySpending', () => {
    it('deve responder os gastos por categoria do mês selecionado do usuário do token (RN-0010, RN-0143)', async () => {
      const response = await sut.categorySpending({ month: LocalDate.parse('2026-11-01') }, { id: 'owner-a' })

      expect(response.categorySpending).toMatchObject({
        month: '2026-11',
        categories: [{ category: { name: 'Alimentação' }, settled: { amountInCents: 4590 } }],
      })
    })

    it('deve lançar o erro do caso de uso quando o usuário não existe', async () => {
      await expect(sut.categorySpending({}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('consolidatedBalance', () => {
    it('deve responder em centavos o saldo consolidado do usuário do token (RN-0010, RN-0078, RNF-0004)', async () => {
      const response = await sut.consolidatedBalance({ id: 'owner-a' })

      expect(response).toEqual({ consolidatedBalance: { amountInCents: 123456, formatted: '1234.56' } })
    })
  })
})
