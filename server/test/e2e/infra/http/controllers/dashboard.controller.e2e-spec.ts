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
})
