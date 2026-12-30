import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('DashboardController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  async function authenticate(name: string, email: string): Promise<string> {
    await request(app.getHttpServer()).post('/users').send({ name, email, password: '12345678' })

    const session = await request(app.getHttpServer()).post('/sessions').send({ email, password: '12345678' })

    return session.body.accessToken
  }

  async function createResource(path: string, resource: string, body: object): Promise<string> {
    const response = await request(app.getHttpServer()).post(path).set('authorization', `Bearer ${accessToken}`).send(body)

    expect(response.statusCode).toBe(201)

    return response.body[resource].id
  }

  async function patch(path: string, body: object = {}): Promise<void> {
    const response = await request(app.getHttpServer()).patch(path).set('authorization', `Bearer ${accessToken}`).send(body)

    expect(response.statusCode).toBe(200)
  }

  function get(path: string, token = accessToken) {
    return request(app.getHttpServer()).get(path).set('authorization', `Bearer ${token}`)
  }

  async function createPlannedEntriesForNextMonth(): Promise<void> {
    const today = new Date()
    const nextMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 15)).toISOString().slice(0, 10)
    const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
    const accountId = await createResource('/accounts', 'account', { groupId, icon: 'bank', color: '#8a05be', name: 'Nubank', initialBalance: 100000 })
    const categoryId = await createResource('/categories', 'category', { name: 'Diversos', nature: 'both', icon: 'tag', color: '#ff8800' })

    await createResource('/transactions', 'transaction', { accountId, categoryId, type: 'expense', amount: 1000, date: nextMonth })
  }

  async function createEntriesAroundJanuary(): Promise<void> {
    const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
    const account = { groupId, icon: 'bank', color: '#8a05be' }
    const accountId = await createResource('/accounts', 'account', { ...account, name: 'Nubank' })
    const savingsId = await createResource('/accounts', 'account', { ...account, name: 'Poupança' })
    const categoryId = await createResource('/categories', 'category', { name: 'Diversos', nature: 'both', icon: 'tag', color: '#ff8800' })
    const expense = { accountId, categoryId, type: 'expense' }
    const income = { accountId, categoryId, type: 'income' }

    const decemberPurchaseId = await createResource('/transactions', 'transaction', { ...expense, amount: 10000, date: '2025-12-31' })
    const plannedIncomeId = await createResource('/transactions', 'transaction', { ...income, amount: 700, date: '2026-01-15' })

    await createResource('/transactions', 'transaction', { ...income, amount: 350000, date: '2026-01-01' })
    await createResource('/transactions', 'transaction', { ...expense, amount: 8000, date: '2026-01-31' })
    await createResource('/transactions', 'transaction', { ...expense, amount: 99, date: '2026-02-01' })
    await createResource('/transactions', 'transaction', {
      ...expense,
      amount: 1200,
      date: '2025-12-20',
      recurrence: { type: 'standard', frequency: 'monthly' },
    })
    await createResource('/transactions/transfers', 'transaction', { accountId, destinationAccountId: savingsId, amount: 5000, date: '2026-01-10' })
    await createResource(`/transactions/${decemberPurchaseId}/refunds`, 'refund', { amount: 500, date: '2025-12-31' })
    await createResource(`/transactions/${decemberPurchaseId}/refunds`, 'refund', { amount: 3000, date: '2026-01-05' })
    await createResource(`/transactions/${decemberPurchaseId}/refunds`, 'refund', { amount: 100, date: '2026-02-01' })
    await patch(`/transactions/${plannedIncomeId}/revert`)

    const adjustmentId = await createResource('/balance-adjustments', 'balanceAdjustment', { accountId, actualBalance: 1 })

    await patch(`/balance-adjustments/${adjustmentId}`, { date: '2026-01-10' })
  }

  async function createSpendingAroundJanuary(): Promise<void> {
    const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
    const accountId = await createResource('/accounts', 'account', { groupId, icon: 'bank', color: '#8a05be', name: 'Nubank' })
    const category = { nature: 'both', icon: 'tag', color: '#ff8800' }
    const foodId = await createResource('/categories', 'category', { ...category, name: 'Alimentação' })
    const restaurantsId = await createResource('/categories', 'category', { ...category, name: 'Restaurantes', parentId: foodId })
    const housingId = await createResource('/categories', 'category', { ...category, name: 'Moradia' })
    const expense = { accountId, type: 'expense' }

    const decemberPurchaseId = await createResource('/transactions', 'transaction', { ...expense, categoryId: restaurantsId, amount: 10000, date: '2025-12-31' })
    const plannedId = await createResource('/transactions', 'transaction', { ...expense, categoryId: foodId, amount: 70, date: '2026-01-15' })

    await createResource('/transactions', 'transaction', { ...expense, categoryId: foodId, amount: 8000, date: '2026-01-01' })
    await createResource('/transactions', 'transaction', { ...expense, categoryId: foodId, amount: 99, date: '2026-02-01' })
    await createResource('/transactions', 'transaction', { accountId, type: 'income', categoryId: foodId, amount: 5, date: '2026-01-10' })
    await createResource('/transactions', 'transaction', {
      ...expense,
      categoryId: housingId,
      amount: 1200,
      date: '2025-12-20',
      recurrence: { type: 'standard', frequency: 'monthly' },
    })
    await createResource(`/transactions/${decemberPurchaseId}/refunds`, 'refund', { amount: 500, date: '2025-12-31' })
    await createResource(`/transactions/${decemberPurchaseId}/refunds`, 'refund', { amount: 3000, date: '2026-01-31' })
    await patch(`/transactions/${plannedId}/revert`)
  }

  async function createBalancesWithArchivedAccount(): Promise<void> {
    const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
    const cardGroupId = await createResource('/account-groups', 'accountGroup', { name: 'Cartões', type: 'credit_card' })
    const account = { groupId, icon: 'bank', color: '#8a05be' }
    const checkingId = await createResource('/accounts', 'account', { ...account, name: 'Nubank', initialBalance: 100000 })
    const savingsId = await createResource('/accounts', 'account', { ...account, name: 'Poupança', initialBalance: -2000 })
    const closedId = await createResource('/accounts', 'account', { ...account, name: 'Conta antiga' })
    const cardId = await createResource('/accounts', 'account', {
      ...account,
      groupId: cardGroupId,
      name: 'Cartão',
      limit: 500000,
      closingDay: 3,
      dueDay: 10,
    })
    const categoryId = await createResource('/categories', 'category', { name: 'Diversos', nature: 'both', icon: 'tag', color: '#ff8800' })
    const expense = { categoryId, type: 'expense' }
    const income = { categoryId, type: 'income' }

    const purchaseId = await createResource('/transactions', 'transaction', { ...expense, accountId: checkingId, amount: 10000, date: '2026-01-10' })
    const plannedId = await createResource('/transactions', 'transaction', { ...expense, accountId: checkingId, amount: 77, date: '2026-01-10' })

    await createResource(`/transactions/${purchaseId}/refunds`, 'refund', { amount: 3000, date: '2026-01-12' })
    await patch(`/transactions/${plannedId}/revert`)
    await createResource('/transactions', 'transaction', { ...income, accountId: savingsId, amount: 500, date: '2026-01-10' })
    await createResource('/transactions', 'transaction', { ...expense, accountId: cardId, amount: 9999, date: '2026-01-10' })
    await createResource('/transactions/transfers', 'transaction', {
      accountId: checkingId,
      destinationAccountId: savingsId,
      amount: 4000,
      date: '2026-01-10',
    })
    await createResource('/balance-adjustments', 'balanceAdjustment', { accountId: savingsId, actualBalance: 2600 })

    await createResource('/transactions', 'transaction', { ...income, accountId: closedId, amount: 800, date: '2026-02-10' })
    await createResource('/transactions/transfers', 'transaction', {
      accountId: closedId,
      destinationAccountId: checkingId,
      amount: 800,
      date: '2026-02-10',
    })
    await patch(`/accounts/${closedId}/archive`)
  }

  async function sumActiveAccountBalances(): Promise<number> {
    const response = await get('/accounts')
    const activeAccounts = response.body.accounts.filter(({ archivedAt, initialBalance }) => archivedAt === null && initialBalance !== null)

    const balances = await Promise.all(activeAccounts.map(({ id }) => get(`/accounts/${id}/balance`)))

    return balances.reduce((sum, { body }) => sum + body.balance.amountInCents, 0)
  }

  describe('Get monthly totals', () => {
    beforeAll(async () => {
      await cleanDatabase(app)

      accessToken = await authenticate('Ana', 'ana@example.com')
      otherAccessToken = await authenticate('Bia', 'bia@example.com')

      await createEntriesAroundJanuary()
    })

    it('GET /dashboard/monthly-totals responde as receitas e as despesas do mês, sem transferência nem ajuste de saldo', async () => {
      const response = await get('/dashboard/monthly-totals?month=2026-01')

      expect(response.statusCode).toBe(200)
      expect(response.body).toEqual({
        monthlyTotals: {
          month: '2026-01',
          income: { settled: { amountInCents: 350000, formatted: '3500.00' }, planned: { amountInCents: 700, formatted: '7.00' } },
          expenses: { settled: { amountInCents: 5000, formatted: '50.00' }, planned: { amountInCents: 1200, formatted: '12.00' } },
        },
      })
    })

    it('GET /dashboard/monthly-totals não soma os lançamentos de outro usuário', async () => {
      const response = await get('/dashboard/monthly-totals?month=2026-01', otherAccessToken)

      expect(response.statusCode).toBe(200)
      expect(response.body.monthlyTotals).toMatchObject({
        income: { settled: { amountInCents: 0 }, planned: { amountInCents: 0 } },
        expenses: { settled: { amountInCents: 0 }, planned: { amountInCents: 0 } },
      })
    })

    it('GET /dashboard/monthly-totals sem o mês responde 200 com o mês corrente', async () => {
      const response = await get('/dashboard/monthly-totals')

      expect(response.statusCode).toBe(200)
      expect(response.body.monthlyTotals.month).toMatch(/^\d{4}-\d{2}$/)
    })

    it('GET /dashboard/monthly-totals responde 422 para o mês fora de AAAA-MM', async () => {
      const response = await get('/dashboard/monthly-totals?month=2026-13')

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Get monthly evolution', () => {
    let currentMonth: string
    let previousMonth: string

    beforeAll(async () => {
      await cleanDatabase(app)

      accessToken = await authenticate('Ana', 'ana@example.com')
      otherAccessToken = await authenticate('Bia', 'bia@example.com')

      const months = (await get('/dashboard/monthly-evolution')).body.monthlyEvolution.map(({ month }: { month: string }) => month)

      previousMonth = months[4]
      currentMonth = months[5]

      const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
      const accountId = await createResource('/accounts', 'account', { groupId, icon: 'bank', color: '#8a05be', name: 'Nubank' })
      const categoryId = await createResource('/categories', 'category', { name: 'Diversos', nature: 'both', icon: 'tag', color: '#ff8800' })
      const entry = { accountId, categoryId, date: `${currentMonth}-01` }

      const expenseId = await createResource('/transactions', 'transaction', { ...entry, type: 'expense', amount: 8000 })

      await createResource(`/transactions/${expenseId}/refunds`, 'refund', { amount: 3000, date: `${currentMonth}-01` })
      await createResource('/transactions', 'transaction', { ...entry, type: 'income', amount: 700, date: `${previousMonth}-01` })
    })

    it('GET /dashboard/monthly-evolution responde os totais dos seis meses, do mais antigo ao corrente', async () => {
      const response = await get('/dashboard/monthly-evolution')

      expect(response.statusCode).toBe(200)
      expect(response.body.monthlyEvolution).toHaveLength(6)
      expect(response.body.monthlyEvolution.slice(4)).toMatchObject([
        { month: previousMonth, income: { settled: { amountInCents: 700 } }, expenses: { settled: { amountInCents: 0 } } },
        { month: currentMonth, income: { settled: { amountInCents: 0 } }, expenses: { settled: { amountInCents: 5000 } } },
      ])
    })

    it('GET /dashboard/monthly-evolution não soma os lançamentos de outro usuário', async () => {
      const response = await get('/dashboard/monthly-evolution', otherAccessToken)

      expect(response.statusCode).toBe(200)
      expect(response.body.monthlyEvolution[5]).toMatchObject({ expenses: { settled: { amountInCents: 0 } } })
    })
  })

  describe('Get category spending', () => {
    beforeAll(async () => {
      await cleanDatabase(app)

      accessToken = await authenticate('Ana', 'ana@example.com')
      otherAccessToken = await authenticate('Bia', 'bia@example.com')

      await createSpendingAroundJanuary()
    })

    it('GET /dashboard/category-spending responde os gastos do mês por categoria, detalhados por subcategoria', async () => {
      const response = await get('/dashboard/category-spending?month=2026-01')

      expect(response.statusCode).toBe(200)
      expect(response.body).toEqual({
        categorySpending: {
          month: '2026-01',
          categories: [
            {
              category: expect.objectContaining({ name: 'Alimentação', parentId: null }),
              settled: { amountInCents: 5000, formatted: '50.00' },
              planned: { amountInCents: 70, formatted: '0.70' },
              subcategories: [
                {
                  category: expect.objectContaining({ name: 'Restaurantes' }),
                  settled: { amountInCents: -3000, formatted: '-30.00' },
                  planned: { amountInCents: 0, formatted: '0.00' },
                },
              ],
            },
            {
              category: expect.objectContaining({ name: 'Moradia', parentId: null }),
              settled: { amountInCents: 0, formatted: '0.00' },
              planned: { amountInCents: 1200, formatted: '12.00' },
              subcategories: [],
            },
          ],
        },
      })
    })

    it('GET /dashboard/category-spending não traz os gastos de outro usuário', async () => {
      const response = await get('/dashboard/category-spending?month=2026-01', otherAccessToken)

      expect(response.statusCode).toBe(200)
      expect(response.body).toEqual({ categorySpending: { month: '2026-01', categories: [] } })
    })

    it('GET /dashboard/category-spending responde 422 para o mês fora de AAAA-MM', async () => {
      const response = await get('/dashboard/category-spending?month=2026-13')

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Get cash flow projection', () => {
    beforeAll(async () => {
      await cleanDatabase(app)

      accessToken = await authenticate('Ana', 'ana@example.com')

      await createPlannedEntriesForNextMonth()
    })

    it('GET /dashboard/cash-flow-projection responde o saldo projetado dos 6 meses', async () => {
      const response = await get('/dashboard/cash-flow-projection')

      expect(response.statusCode).toBe(200)
      expect(response.body.cashFlowProjection.consolidatedBalance).toEqual({ amountInCents: 100000, formatted: '1000.00' })
      expect(response.body.cashFlowProjection.months).toHaveLength(6)
      expect(response.body.cashFlowProjection.months[1].projectedBalance).toEqual({ amountInCents: 99000, formatted: '990.00' })
    })

    it('GET /dashboard/cash-flow-projection responde 401 sem o token', async () => {
      const response = await request(app.getHttpServer()).get('/dashboard/cash-flow-projection')

      expect(response.statusCode).toBe(401)
    })
  })

  describe('Get consolidated balance', () => {
    beforeAll(async () => {
      await cleanDatabase(app)

      accessToken = await authenticate('Ana', 'ana@example.com')
      otherAccessToken = await authenticate('Bia', 'bia@example.com')

      await createBalancesWithArchivedAccount()
    })

    it('GET /dashboard/consolidated-balance responde a soma dos saldos das contas "Padrão" não arquivadas', async () => {
      const response = await get('/dashboard/consolidated-balance')

      expect(response.statusCode).toBe(200)
      expect(response.body).toEqual({ consolidatedBalance: { amountInCents: 92400, formatted: '924.00' } })
      expect(response.body.consolidatedBalance.amountInCents).toBe(await sumActiveAccountBalances())
    })

    it('GET /dashboard/consolidated-balance responde zero para o usuário sem contas, sem somar as de outro', async () => {
      const response = await get('/dashboard/consolidated-balance', otherAccessToken)

      expect(response.statusCode).toBe(200)
      expect(response.body).toEqual({ consolidatedBalance: { amountInCents: 0, formatted: '0.00' } })
    })

    it('GET /dashboard/monthly-totals mantém os lançamentos da conta arquivada', async () => {
      const response = await get('/dashboard/monthly-totals?month=2026-02')

      expect(response.statusCode).toBe(200)
      expect(response.body.monthlyTotals.income.settled.amountInCents).toBe(800)
    })
  })
})
