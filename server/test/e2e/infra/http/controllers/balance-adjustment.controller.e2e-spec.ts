import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('BalanceAdjustmentController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let accountId: string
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

  function postAdjustment(body: object, token = accessToken) {
    return request(app.getHttpServer()).post('/balance-adjustments').set('authorization', `Bearer ${token}`).send(body)
  }

  async function createAdjustment(actualBalance: number): Promise<string> {
    const response = await postAdjustment({ accountId, actualBalance })

    return response.body.balanceAdjustment.id
  }

  async function balanceInCents(): Promise<number> {
    const response = await request(app.getHttpServer()).get(`/accounts/${accountId}/balance`).set('authorization', `Bearer ${accessToken}`)

    return response.body.balance.amountInCents
  }

  describe('Register balance adjustment', () => {
    beforeAll(resetData)

    it('POST /balance-adjustments registra a diferença e iguala o saldo ao informado', async () => {
      const response = await postAdjustment({ accountId, actualBalance: -2550 })

      expect(response.statusCode).toBe(201)
      expect(response.body.balanceAdjustment).toMatchObject({ accountId, amount: { amountInCents: -102550, formatted: '-1025.50' } })
      expect(await balanceInCents()).toBe(-2550)
    })

    it('POST /balance-adjustments mantém o saldo informado quando o mesmo pedido chega várias vezes ao mesmo tempo (RN-0132)', async () => {
      const responses = await Promise.all(Array.from({ length: 10 }, () => postAdjustment({ accountId, actualBalance: 77700 })))

      expect(responses.every(response => response.statusCode === 201)).toBe(true)
      expect(await balanceInCents()).toBe(77700)
    })

    it('POST /balance-adjustments responde 422 para a conta de cartão de crédito', async () => {
      const response = await postAdjustment({ accountId: creditCardAccountId, actualBalance: 100 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('ACCOUNT_WITHOUT_BALANCE')
    })

    it('POST /balance-adjustments responde 422 para o corpo inválido', async () => {
      const response = await postAdjustment({ accountId, actualBalance: 10.5 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /balance-adjustments responde 404 para a conta de outro usuário', async () => {
      const response = await postAdjustment({ accountId, actualBalance: 100 }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Edit balance adjustment', () => {
    beforeAll(resetData)

    function patchAdjustment(id: string, body: object, token = accessToken) {
      return request(app.getHttpServer()).patch(`/balance-adjustments/${id}`).set('authorization', `Bearer ${token}`).send(body)
    }

    it('PATCH /balance-adjustments/:balanceAdjustmentId altera o valor e a data, e o saldo acompanha', async () => {
      const id = await createAdjustment(100500)

      const response = await patchAdjustment(id, { amount: -300, date: '2026-01-10' })

      expect(response.statusCode).toBe(200)
      expect(response.body.balanceAdjustment).toMatchObject({ id, amount: { amountInCents: -300 }, date: '2026-01-10' })
      expect(await balanceInCents()).toBe(99700)
    })

    it('PATCH /balance-adjustments/:balanceAdjustmentId responde 422 para a data inexistente', async () => {
      const id = await createAdjustment(100500)

      const response = await patchAdjustment(id, { date: '2026-02-30' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('PATCH /balance-adjustments/:balanceAdjustmentId responde 404 para o ajuste de outro usuário', async () => {
      const id = await createAdjustment(100500)

      const response = await patchAdjustment(id, { amount: 1 }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Delete balance adjustment', () => {
    beforeAll(resetData)

    function deleteAdjustment(id: string, token = accessToken) {
      return request(app.getHttpServer()).delete(`/balance-adjustments/${id}`).set('authorization', `Bearer ${token}`)
    }

    it('DELETE /balance-adjustments/:balanceAdjustmentId exclui o ajuste, e o saldo volta ao calculado sem ele', async () => {
      const id = await createAdjustment(150000)

      const response = await deleteAdjustment(id)

      expect(response.statusCode).toBe(204)
      expect(await balanceInCents()).toBe(100000)
    })

    it('DELETE /balance-adjustments/:balanceAdjustmentId responde 404 para o ajuste de outro usuário', async () => {
      const id = await createAdjustment(150000)

      const response = await deleteAdjustment(id, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('DELETE /balance-adjustments/:balanceAdjustmentId responde 422 para o id que não é UUID', async () => {
      const response = await deleteAdjustment('not-a-uuid')

      expect(response.statusCode).toBe(422)
    })
  })
})
