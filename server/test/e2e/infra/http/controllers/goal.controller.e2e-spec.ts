import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { goals } from '@infra/database/drizzle/schemas'
import { cleanDatabase } from '@tests/database/clean-database'

describe('GoalController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let accountId: string
  let otherAccountId: string
  let creditCardAccountId: string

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

    const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
    const cardGroupId = await createResource('/account-groups', 'accountGroup', { name: 'Cartões', type: 'credit_card' })

    accountId = await createResource('/accounts', 'account', { groupId, name: 'Nubank', icon: 'bank', color: '#8a05be', initialBalance: 100000 })
    otherAccountId = await createResource('/accounts', 'account', { groupId, name: 'Inter', icon: 'bank', color: '#ff7a00', initialBalance: 25000 })
    creditCardAccountId = await createResource('/accounts', 'account', {
      groupId: cardGroupId,
      name: 'Nubank Cartão',
      icon: 'card',
      color: '#8a05be',
      limit: 500000,
      closingDay: 3,
      dueDay: 10,
    })
  }

  async function resetDataWithGoal(): Promise<string> {
    await resetData()

    return createResource('/goals', 'goal', { accountId, name: 'Viagem', targetAmount: 400000, targetDate: '2027-07-01' })
  }

  describe('Create goal', () => {
    beforeAll(resetData)

    function postGoal(body: object, token = accessToken) {
      return request(app.getHttpServer()).post('/goals').set('authorization', `Bearer ${token}`).send(body)
    }

    it('POST /goals cadastra a meta e responde com o progresso', async () => {
      const response = await postGoal({ accountId, name: 'Viagem', targetAmount: 400000, targetDate: '2027-07-01' })

      expect(response.statusCode).toBe(201)
      expect(response.body.goal).toMatchObject({
        accountId,
        name: 'Viagem',
        targetAmount: { amountInCents: 400000, formatted: '4000.00' },
        targetDate: '2027-07-01',
        progress: { balance: { amountInCents: 100000 }, percentage: 25 },
      })
    })

    it('POST /goals responde 409 para a conta que já tem meta', async () => {
      const response = await postGoal({ accountId, name: 'Casa', targetAmount: 100 })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('ACCOUNT_ALREADY_HAS_GOAL')
    })

    it('POST /goals responde 422 para a conta de cartão de crédito', async () => {
      const response = await postGoal({ accountId: creditCardAccountId, name: 'Casa', targetAmount: 100 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_ACCOUNT_GROUP_TYPE')
    })

    it('POST /goals responde 422 para o corpo inválido', async () => {
      const response = await postGoal({ accountId: otherAccountId, targetAmount: 100 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /goals responde 404 para a conta de outro usuário', async () => {
      const response = await postGoal({ accountId: otherAccountId, name: 'Casa', targetAmount: 100 }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('o banco recusa a segunda meta na mesma conta (RN-0126)', async () => {
      const { db } = app.get(DrizzleService)
      const [goal] = await db.select().from(goals)

      const insertion = db.insert(goals).values({ ...goal, id: randomUUID() })

      await expect(insertion).rejects.toMatchObject({ cause: { constraint: 'goals_account_id_unique' } })
    })
  })

  describe('List goals', () => {
    beforeAll(resetDataWithGoal)

    function listGoals(token: string) {
      return request(app.getHttpServer()).get('/goals').set('authorization', `Bearer ${token}`)
    }

    it('GET /goals lista só as metas do usuário do token', async () => {
      const response = await listGoals(accessToken)
      const otherResponse = await listGoals(otherAccessToken)

      expect(response.statusCode).toBe(200)
      expect(response.body.goals).toHaveLength(1)
      expect(response.body.goals[0]).toMatchObject({ name: 'Viagem', progress: { percentage: 25 } })

      expect(otherResponse.body.goals).toEqual([])
    })
  })

  describe('Get goal', () => {
    let goalId: string

    beforeAll(async () => {
      goalId = await resetDataWithGoal()
    })

    function getGoal(id: string, token = accessToken) {
      return request(app.getHttpServer()).get(`/goals/${id}`).set('authorization', `Bearer ${token}`)
    }

    it('GET /goals/:goalId acompanha o saldo da conta vinculada, sem as transações previstas', async () => {
      const categoryId = await createResource('/categories', 'category', { name: 'Salário', nature: 'income', icon: 'cash', color: '#00aa00' })

      await createResource('/transactions', 'transaction', { type: 'income', accountId, categoryId, amount: 100000, date: '2026-01-10' })
      await createResource('/transactions', 'transaction', { type: 'income', accountId, categoryId, amount: 7000, date: '2099-01-10' })

      const response = await getGoal(goalId)

      expect(response.statusCode).toBe(200)
      expect(response.body.goal.progress).toEqual({ balance: { amountInCents: 200000, formatted: '2000.00' }, percentage: 50 })
    })

    it('GET /goals/:goalId responde 404 para a meta de outro usuário', async () => {
      const response = await getGoal(goalId, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('GET /goals/:goalId responde 422 para o id que não é UUID', async () => {
      const response = await getGoal('not-a-uuid')

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Edit goal', () => {
    let goalId: string

    beforeAll(async () => {
      goalId = await resetDataWithGoal()
    })

    function patchGoal(body: object, token = accessToken) {
      return request(app.getHttpServer()).patch(`/goals/${goalId}`).set('authorization', `Bearer ${token}`).send(body)
    }

    it('PATCH /goals/:goalId altera os dados, remove a data alvo e troca a conta vinculada', async () => {
      const response = await patchGoal({ accountId: otherAccountId, name: 'Casa', targetAmount: 50000, targetDate: null })

      expect(response.statusCode).toBe(200)
      expect(response.body.goal).toMatchObject({
        id: goalId,
        accountId: otherAccountId,
        name: 'Casa',
        targetDate: null,
        progress: { balance: { amountInCents: 25000 }, percentage: 50 },
      })
    })

    it('PATCH /goals/:goalId responde 422 para a data inexistente', async () => {
      const response = await patchGoal({ targetDate: '2027-02-30' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('PATCH /goals/:goalId responde 404 para a meta de outro usuário', async () => {
      const response = await patchGoal({ name: 'Alheia' }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Delete goal', () => {
    let goalId: string

    beforeAll(async () => {
      goalId = await resetDataWithGoal()
    })

    function deleteGoal(token = accessToken) {
      return request(app.getHttpServer()).delete(`/goals/${goalId}`).set('authorization', `Bearer ${token}`)
    }

    function getFromAccount(path: string) {
      return request(app.getHttpServer()).get(`/accounts/${accountId}${path}`).set('authorization', `Bearer ${accessToken}`)
    }

    it('DELETE /goals/:goalId responde 404 para a meta de outro usuário', async () => {
      const response = await deleteGoal(otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('DELETE /goals/:goalId exclui a meta e mantém a conta vinculada e o saldo (RN-0116)', async () => {
      const accountBefore = await getFromAccount('')
      const balanceBefore = await getFromAccount('/balance')

      const response = await deleteGoal()

      const accountAfter = await getFromAccount('')
      const balanceAfter = await getFromAccount('/balance')

      expect(response.statusCode).toBe(204)

      expect(accountAfter.statusCode).toBe(200)
      expect(accountAfter.body).toEqual(accountBefore.body)

      expect(balanceAfter.body).toEqual(balanceBefore.body)
    })
  })
})
