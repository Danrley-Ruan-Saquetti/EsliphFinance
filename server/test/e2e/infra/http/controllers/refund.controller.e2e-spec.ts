import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('RefundController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let accountId: string
  let categoryId: string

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

    accountId = await createResource('/accounts', 'account', { groupId, name: 'Nubank', icon: 'bank', color: '#8a05be' })
    categoryId = await createResource('/categories', 'category', { name: 'Diversos', nature: 'both', icon: 'tag', color: '#ff8800' })
  }

  function createTransaction(override: object = {}): Promise<string> {
    return createResource('/transactions', 'transaction', { accountId, categoryId, type: 'expense', amount: 10000, date: '2026-01-10', ...override })
  }

  function postRefund(transactionId: string, body: object, token = accessToken) {
    return request(app.getHttpServer()).post(`/transactions/${transactionId}/refunds`).set('authorization', `Bearer ${token}`).send(body)
  }

  describe('Register refund', () => {
    beforeAll(resetData)

    it('POST /transactions/:transactionId/refunds registra o estorno da despesa efetivada', async () => {
      const transactionId = await createTransaction()

      const response = await postRefund(transactionId, { amount: 6000, date: '2026-01-12' })

      expect(response.statusCode).toBe(201)
      expect(response.body.refund).toMatchObject({ transactionId, amount: { amountInCents: 6000, formatted: '60.00' }, date: '2026-01-12' })
    })

    it('POST /transactions/:transactionId/refunds responde 422 quando a soma dos estornos ultrapassa o valor da despesa', async () => {
      const transactionId = await createTransaction()

      await postRefund(transactionId, { amount: 6000, date: '2026-01-12' })
      await postRefund(transactionId, { amount: 4000, date: '2026-01-12' })

      const response = await postRefund(transactionId, { amount: 1, date: '2026-01-12' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('REFUNDS_EXCEED_TRANSACTION_AMOUNT')
    })

    it('POST /transactions/:transactionId/refunds aceita só os estornos simultâneos que cabem no valor da despesa (RN-0098)', async () => {
      const transactionId = await createTransaction()

      const responses = await Promise.all(Array.from({ length: 10 }, () => postRefund(transactionId, { amount: 2000, date: '2026-01-12' })))

      const created = responses.filter(response => response.statusCode === 201)

      expect(created).toHaveLength(5)
    })

    it('POST /transactions/:transactionId/refunds responde 422 para a data anterior à da despesa (RN-0215)', async () => {
      const transactionId = await createTransaction()

      const response = await postRefund(transactionId, { amount: 100, date: '2026-01-09' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('REFUND_DATE_OUT_OF_RANGE')
    })

    it('POST /transactions/:transactionId/refunds responde 422 para a receita', async () => {
      const transactionId = await createTransaction({ type: 'income' })

      const response = await postRefund(transactionId, { amount: 100, date: '2026-01-12' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('TRANSACTION_NOT_REFUNDABLE')
    })

    it('POST /transactions/:transactionId/refunds responde 409 para a despesa prevista', async () => {
      const transactionId = await createTransaction({ date: '2999-01-01' })

      const response = await postRefund(transactionId, { amount: 100, date: '2026-01-12' })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('TRANSACTION_STATUS_CONFLICT')
    })

    it('POST /transactions/:transactionId/refunds responde 422 para a data inexistente', async () => {
      const transactionId = await createTransaction()

      const response = await postRefund(transactionId, { amount: 100, date: '2026-02-30' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /transactions/:transactionId/refunds responde 404 para a transação de outro usuário', async () => {
      const transactionId = await createTransaction()

      const response = await postRefund(transactionId, { amount: 100, date: '2026-01-12' }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })
})
