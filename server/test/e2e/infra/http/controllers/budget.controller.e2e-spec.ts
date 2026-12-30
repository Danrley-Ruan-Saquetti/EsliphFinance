import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { budgetLimits, budgets } from '@infra/database/drizzle/schemas'
import { cleanDatabase } from '@tests/database/clean-database'

describe('BudgetController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let categoryId: string
  let otherCategoryId: string
  let incomeCategoryId: string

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

    return response.body[resource].id
  }

  async function resetData(): Promise<void> {
    await cleanDatabase(app)

    accessToken = await authenticate('Ana', 'ana@example.com')
    otherAccessToken = await authenticate('Bia', 'bia@example.com')

    categoryId = await createResource('/categories', 'category', { name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })
    otherCategoryId = await createResource('/categories', 'category', { name: 'Lazer', nature: 'expense', icon: 'ball', color: '#0088ff' })
    incomeCategoryId = await createResource('/categories', 'category', { name: 'Salário', nature: 'income', icon: 'cash', color: '#00aa00' })
  }

  async function resetDataWithBudget(): Promise<string> {
    await resetData()

    return createResource('/budgets', 'budget', { categoryId, startMonth: '2026-03', limitAmount: 80000 })
  }

  describe('Create budget', () => {
    beforeAll(resetData)

    function postBudget(body: object, token = accessToken) {
      return request(app.getHttpServer()).post('/budgets').set('authorization', `Bearer ${token}`).send(body)
    }

    it('POST /budgets cadastra o orçamento', async () => {
      const response = await postBudget({ categoryId, startMonth: '2026-03', limitAmount: 80000 })

      expect(response.statusCode).toBe(201)
      expect(response.body.budget).toMatchObject({
        categoryId,
        startMonth: '2026-03',
        limitAmount: { amountInCents: 80000, formatted: '800.00' },
      })
    })

    it('POST /budgets responde 409 para a categoria que já possui orçamento', async () => {
      const response = await postBudget({ categoryId, startMonth: '2026-04', limitAmount: 100 })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('CATEGORY_ALREADY_HAS_BUDGET')
    })

    it('POST /budgets responde 422 para a categoria de receita', async () => {
      const response = await postBudget({ categoryId: incomeCategoryId, startMonth: '2026-03', limitAmount: 100 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_CATEGORY_NATURE')
    })

    it('POST /budgets responde 422 para o corpo inválido', async () => {
      const response = await postBudget({ categoryId: otherCategoryId, startMonth: '2026-13', limitAmount: 100 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /budgets responde 404 para a categoria de outro usuário', async () => {
      const response = await postBudget({ categoryId: otherCategoryId, startMonth: '2026-03', limitAmount: 100 }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('o banco recusa o segundo orçamento na mesma categoria (RN-0123)', async () => {
      const { db } = app.get(DrizzleService)
      const [budget] = await db.select().from(budgets)

      const insertion = db.insert(budgets).values({ ...budget, id: randomUUID() })

      await expect(insertion).rejects.toMatchObject({ cause: { constraint: 'budgets_category_id_unique' } })
    })
  })

  describe('List budgets', () => {
    beforeAll(resetDataWithBudget)

    function listBudgets(query = '', token = accessToken) {
      return request(app.getHttpServer()).get(`/budgets${query}`).set('authorization', `Bearer ${token}`)
    }

    it('GET /budgets lista só os orçamentos do usuário do token', async () => {
      const response = await listBudgets()
      const otherResponse = await listBudgets('', otherAccessToken)

      expect(response.statusCode).toBe(200)
      expect(response.body.budgets).toHaveLength(1)
      expect(response.body.budgets[0]).toMatchObject({ categoryId, startMonth: '2026-03' })

      expect(otherResponse.body.budgets).toEqual([])
    })

    it('GET /budgets?month= traz só os orçamentos que valem no mês', async () => {
      const startMonth = await listBudgets('?month=2026-03')
      const previousMonth = await listBudgets('?month=2026-02')

      expect(startMonth.body.budgets).toHaveLength(1)
      expect(previousMonth.body.budgets).toEqual([])
    })

    it('GET /budgets?month= responde 422 para o mês inexistente', async () => {
      const response = await listBudgets('?month=2026-13')

      expect(response.statusCode).toBe(422)
    })
  })

  describe('List budget consumption', () => {
    let subcategoryId: string

    beforeAll(async () => {
      await resetDataWithBudget()

      const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
      const accountId = await createResource('/accounts', 'account', { groupId, name: 'Nubank', icon: 'bank', color: '#8a05be', initialBalance: 100000 })
      const subcategory = { name: 'Restaurantes', nature: 'expense', icon: 'utensils', color: '#ff8800', parentId: categoryId }

      subcategoryId = await createResource('/categories', 'category', subcategory)

      const expense = { type: 'expense', accountId, date: '2026-03-10' }
      const recurrence = { type: 'standard', frequency: 'monthly' }

      await createResource('/budgets', 'budget', { categoryId: subcategoryId, startMonth: '2026-03', limitAmount: 20000 })
      await createResource('/transactions', 'transaction', { ...expense, categoryId, amount: 5000 })
      await createResource('/transactions', 'transaction', { ...expense, categoryId, amount: 1200, date: '2026-02-20', recurrence })

      const purchaseId = await createResource('/transactions', 'transaction', { ...expense, categoryId: subcategoryId, amount: 3000 })

      await createResource(`/transactions/${purchaseId}/refunds`, 'refund', { amount: 700, date: '2026-03-31' })
    })

    function listConsumption(query: string, token = accessToken) {
      return request(app.getHttpServer()).get(`/budgets/consumption${query}`).set('authorization', `Bearer ${token}`)
    }

    it('GET /budgets/consumption?month= responde o valor limite e o consumo de cada orçamento no mês', async () => {
      const response = await listConsumption('?month=2026-03')

      expect(response.statusCode).toBe(200)
      expect(response.body.budgetConsumption).toMatchObject({
        month: '2026-03',
        budgets: [
          { categoryId, limitAmount: { amountInCents: 80000 }, consumedAmount: { amountInCents: 8500, formatted: '85.00' } },
          { categoryId: subcategoryId, limitAmount: { amountInCents: 20000 }, consumedAmount: { amountInCents: 2300, formatted: '23.00' } },
        ],
      })
    })

    it('GET /budgets/consumption não traz os orçamentos de outro usuário', async () => {
      const response = await listConsumption('?month=2026-03', otherAccessToken)

      expect(response.statusCode).toBe(200)
      expect(response.body).toEqual({ budgetConsumption: { month: '2026-03', budgets: [] } })
    })

    it('GET /budgets/consumption responde 422 para o mês inexistente', async () => {
      const response = await listConsumption('?month=2026-13')

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Get budget', () => {
    let budgetId: string

    beforeAll(async () => {
      budgetId = await resetDataWithBudget()
    })

    function getBudget(id: string, token = accessToken) {
      return request(app.getHttpServer()).get(`/budgets/${id}`).set('authorization', `Bearer ${token}`)
    }

    it('GET /budgets/:budgetId responde o orçamento', async () => {
      const response = await getBudget(budgetId)

      expect(response.statusCode).toBe(200)
      expect(response.body.budget).toMatchObject({ id: budgetId, categoryId, startMonth: '2026-03', limitAmount: { amountInCents: 80000 } })
    })

    it('GET /budgets/:budgetId responde 404 para o orçamento de outro usuário', async () => {
      const response = await getBudget(budgetId, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('GET /budgets/:budgetId responde 422 para o id que não é UUID', async () => {
      const response = await getBudget('not-a-uuid')

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Edit budget', () => {
    let budgetId: string

    beforeAll(async () => {
      budgetId = await resetDataWithBudget()
    })

    function patchBudget(body: object, token = accessToken) {
      return request(app.getHttpServer()).patch(`/budgets/${budgetId}`).set('authorization', `Bearer ${token}`).send(body)
    }

    it('PATCH /budgets/:budgetId altera a categoria e o mês de início', async () => {
      const response = await patchBudget({ categoryId: otherCategoryId, startMonth: '2026-05' })

      expect(response.statusCode).toBe(200)
      expect(response.body.budget).toMatchObject({
        id: budgetId,
        categoryId: otherCategoryId,
        startMonth: '2026-05',
        limitAmount: { amountInCents: 80000 },
      })
    })

    it('PATCH /budgets/:budgetId responde 422 para o mês inválido', async () => {
      const response = await patchBudget({ startMonth: '2026-05-01' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('PATCH /budgets/:budgetId responde 404 para o orçamento de outro usuário', async () => {
      const response = await patchBudget({ startMonth: '2026-06' }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Change budget limit', () => {
    let budgetId: string

    beforeAll(async () => {
      budgetId = await resetDataWithBudget()
    })

    function putLimit(path: string, body: object, token = accessToken) {
      return request(app.getHttpServer()).put(`/budgets/${budgetId}/${path}`).set('authorization', `Bearer ${token}`).send(body)
    }

    async function getLimitIn(month: string): Promise<number> {
      const response = await request(app.getHttpServer()).get(`/budgets?month=${month}`).set('authorization', `Bearer ${accessToken}`)

      return response.body.budgets[0].limitAmount.amountInCents
    }

    it('PUT /budgets/:budgetId/limit-amount/:month altera só o mês informado, também quando repetido', async () => {
      await putLimit('limit-amount/2026-04', { limitAmount: 120000 })

      const response = await putLimit('limit-amount/2026-04', { limitAmount: 120000 })

      expect(response.statusCode).toBe(200)
      expect(response.body.budget).toMatchObject({ limitMonth: '2026-04', limitAmount: { amountInCents: 120000 }, hasSpecificLimit: true })

      expect(await getLimitIn('2026-03')).toBe(80000)
      expect(await getLimitIn('2026-04')).toBe(120000)
      expect(await getLimitIn('2026-05')).toBe(80000)
    })

    it('PUT /budgets/:budgetId/limit-amount altera do mês corrente em diante e preserva os anteriores', async () => {
      const response = await putLimit('limit-amount', { limitAmount: 50000 })

      expect(response.statusCode).toBe(200)
      expect(response.body.budget).toMatchObject({ id: budgetId, limitAmount: { amountInCents: 50000 }, hasSpecificLimit: false })

      expect(await getLimitIn('2026-03')).toBe(80000)
      expect(await getLimitIn('2026-04')).toBe(120000)
      expect(await getLimitIn('9999-12')).toBe(50000)
    })

    it('alterações simultâneas de meses diferentes são todas gravadas', async () => {
      const months = ['9998-01', '9998-02', '9998-03', '9998-04']

      const responses = await Promise.all(months.map(month => putLimit(`limit-amount/${month}`, { limitAmount: 70000 })))

      expect(responses.map(response => response.statusCode)).toEqual([200, 200, 200, 200])
      expect(await Promise.all(months.map(getLimitIn))).toEqual([70000, 70000, 70000, 70000])
    })

    it('PUT /budgets/:budgetId/limit-amount/:month responde 422 para o mês anterior ao de início', async () => {
      const response = await putLimit('limit-amount/2026-02', { limitAmount: 100 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('BUDGET_NOT_IN_EFFECT')
    })

    it.each(['limit-amount', 'limit-amount/2026-04'])('PUT /budgets/:budgetId/%s responde 422 para o corpo inválido', async path => {
      const response = await putLimit(path, { limitAmount: 10.5 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it.each(['limit-amount', 'limit-amount/2026-04'])('PUT /budgets/:budgetId/%s responde 404 para o orçamento de outro usuário', async path => {
      const response = await putLimit(path, { limitAmount: 100 }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Delete budget', () => {
    let budgetId: string
    let transactionId: string

    beforeAll(async () => {
      budgetId = await resetDataWithBudget()

      const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
      const accountId = await createResource('/accounts', 'account', { groupId, name: 'Nubank', icon: 'bank', color: '#8a05be', initialBalance: 100000 })

      transactionId = await createResource('/transactions', 'transaction', { type: 'expense', accountId, categoryId, amount: 5000, date: '2026-03-10' })
    })

    function deleteBudget(token = accessToken) {
      return request(app.getHttpServer()).delete(`/budgets/${budgetId}`).set('authorization', `Bearer ${token}`)
    }

    function getTransaction() {
      return request(app.getHttpServer()).get(`/transactions/${transactionId}`).set('authorization', `Bearer ${accessToken}`)
    }

    it('DELETE /budgets/:budgetId responde 404 para o orçamento de outro usuário', async () => {
      const response = await deleteBudget(otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('DELETE /budgets/:budgetId exclui o orçamento com os seus valores limite e mantém as transações da categoria (RN-0117)', async () => {
      await request(app.getHttpServer())
        .put(`/budgets/${budgetId}/limit-amount/2026-04`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ limitAmount: 120000 })

      const transactionBefore = await getTransaction()

      const response = await deleteBudget()

      const transactionAfter = await getTransaction()

      const remainingLimits = await app.get(DrizzleService).db.select().from(budgetLimits)

      expect(response.statusCode).toBe(204)
      expect(remainingLimits).toEqual([])

      expect(transactionAfter.statusCode).toBe(200)
      expect(transactionAfter.body).toEqual(transactionBefore.body)
    })
  })
})
