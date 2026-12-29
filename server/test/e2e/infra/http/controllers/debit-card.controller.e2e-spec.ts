import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('DebitCardController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let defaultAccountId: string
  let otherDefaultAccountId: string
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

  async function createAccountGroup(name: string, type: string): Promise<string> {
    const response = await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name, type })

    return response.body.accountGroup.id
  }

  async function createAccount(groupId: string, body: object): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/accounts')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ groupId, icon: 'bank', color: '#8a05be', ...body })

    return response.body.account.id
  }

  async function resetData(): Promise<void> {
    await cleanDatabase(app)

    accessToken = await authenticate('Ana', 'ana@example.com')
    otherAccessToken = await authenticate('Bia', 'bia@example.com')

    const defaultGroupId = await createAccountGroup('Bancos', 'default')
    const creditCardGroupId = await createAccountGroup('Cartões', 'credit_card')

    defaultAccountId = await createAccount(defaultGroupId, { name: 'Nubank' })
    otherDefaultAccountId = await createAccount(defaultGroupId, { name: 'Inter' })
    creditCardAccountId = await createAccount(creditCardGroupId, { name: 'Visa', limit: 500000, closingDay: 1, dueDay: 10 })
  }

  function postDebitCard(body: object, token = accessToken) {
    return request(app.getHttpServer()).post('/debit-cards').set('authorization', `Bearer ${token}`).send(body)
  }

  async function createDebitCard(name: string): Promise<string> {
    const response = await postDebitCard({ accountId: defaultAccountId, name })

    return response.body.debitCard.id
  }

  async function createExpenseWith(debitCardId: string): Promise<void> {
    const category = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: `Categoria ${debitCardId}`, nature: 'expense', icon: 'utensils', color: '#ff8800' })

    await request(app.getHttpServer())
      .post('/transactions')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ accountId: defaultAccountId, categoryId: category.body.category.id, debitCardId, type: 'expense', amount: 4590, date: '2026-01-10' })
  }

  describe('Create debit card', () => {
    beforeAll(resetData)

    it('POST /debit-cards cadastra o cartão de débito vinculado a uma conta "Padrão"', async () => {
      const response = await postDebitCard({ accountId: defaultAccountId, name: 'Debito Nubank' })

      expect(response.statusCode).toBe(201)
      expect(response.body.debitCard).toMatchObject({
        id: expect.any(String),
        accountId: defaultAccountId,
        name: 'Debito Nubank',
        createdAt: expect.any(String),
      })
    })

    it('POST /debit-cards responde 422 quando a conta é de grupo "Cartão de Crédito"', async () => {
      const response = await postDebitCard({ accountId: creditCardAccountId, name: 'Debito Visa' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_ACCOUNT_GROUP_TYPE')
    })

    it('POST /debit-cards responde 409 quando o nome já está em uso em outra caixa', async () => {
      await createDebitCard('Debito Mercado')

      const response = await postDebitCard({ accountId: defaultAccountId, name: 'DEBITO MERCADO' })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('DEBIT_CARD_NAME_ALREADY_IN_USE')
    })

    it('POST /debit-cards responde 404 quando a conta é de outro usuário', async () => {
      const response = await postDebitCard({ accountId: defaultAccountId, name: 'Debito Alheio' }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('POST /debit-cards responde 422 sem nome ou sem conta vinculada', async () => {
      const withoutName = await postDebitCard({ accountId: defaultAccountId, name: '  ' })
      const withoutAccount = await postDebitCard({ name: 'Debito Sem Conta' })

      expect(withoutName.statusCode).toBe(422)
      expect(withoutAccount.statusCode).toBe(422)
    })

    it('POST /debit-cards responde 401 sem token', async () => {
      const response = await request(app.getHttpServer()).post('/debit-cards').send({ accountId: defaultAccountId, name: 'Debito' })

      expect(response.statusCode).toBe(401)
    })
  })

  describe('List and get debit cards', () => {
    beforeAll(resetData)

    it('GET /debit-cards lista só os cartões de débito do usuário do token', async () => {
      await createDebitCard('Debito Nubank')

      const own = await request(app.getHttpServer()).get('/debit-cards').set('authorization', `Bearer ${accessToken}`)
      const other = await request(app.getHttpServer()).get('/debit-cards').set('authorization', `Bearer ${otherAccessToken}`)

      expect(own.statusCode).toBe(200)
      expect(own.body.debitCards.map((debitCard: { name: string }) => debitCard.name)).toEqual(['Debito Nubank'])
      expect(other.body.debitCards).toEqual([])
    })

    it('GET /debit-cards/:debitCardId responde o cartão de débito e 404 para outro usuário', async () => {
      const debitCardId = await createDebitCard('Debito Consulta')

      const own = await request(app.getHttpServer()).get(`/debit-cards/${debitCardId}`).set('authorization', `Bearer ${accessToken}`)
      const other = await request(app.getHttpServer()).get(`/debit-cards/${debitCardId}`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(own.statusCode).toBe(200)
      expect(own.body.debitCard).toMatchObject({ id: debitCardId, name: 'Debito Consulta' })
      expect(other.statusCode).toBe(404)
    })

    it('GET /debit-cards/:debitCardId responde 422 para id que não é UUID', async () => {
      const response = await request(app.getHttpServer()).get('/debit-cards/abc').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })

    it('GET /debit-cards?selectable=true omite os cartões arquivados, que seguem na listagem completa', async () => {
      const activeId = await createDebitCard('Em uso')
      const archivedId = await createDebitCard('Fora de uso')

      await request(app.getHttpServer()).patch(`/debit-cards/${archivedId}/archive`).set('authorization', `Bearer ${accessToken}`)

      const selectable = await request(app.getHttpServer()).get('/debit-cards?selectable=true').set('authorization', `Bearer ${accessToken}`)
      const everything = await request(app.getHttpServer()).get('/debit-cards').set('authorization', `Bearer ${accessToken}`)

      expect(selectable.statusCode).toBe(200)
      expect(selectable.body.debitCards).not.toContainEqual(expect.objectContaining({ id: archivedId }))
      expect(selectable.body.debitCards).toContainEqual(expect.objectContaining({ id: activeId }))

      expect(everything.body.debitCards).toContainEqual(expect.objectContaining({ id: archivedId }))
    })

    it('GET /debit-cards responde 422 para o filtro de seleção inválido', async () => {
      const response = await request(app.getHttpServer()).get('/debit-cards?selectable=talvez').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Update debit card', () => {
    beforeAll(resetData)

    it('PATCH /debit-cards/:debitCardId troca o nome e a conta vinculada', async () => {
      const debitCardId = await createDebitCard('Debito Nubank')

      const response = await request(app.getHttpServer())
        .patch(`/debit-cards/${debitCardId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Debito Inter', accountId: otherDefaultAccountId })

      expect(response.statusCode).toBe(200)
      expect(response.body.debitCard).toMatchObject({ id: debitCardId, name: 'Debito Inter', accountId: otherDefaultAccountId })
    })

    it('PATCH /debit-cards/:debitCardId responde 422 ao vincular uma conta de grupo "Cartão de Crédito"', async () => {
      const debitCardId = await createDebitCard('Debito Troca')

      const response = await request(app.getHttpServer())
        .patch(`/debit-cards/${debitCardId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ accountId: creditCardAccountId })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_ACCOUNT_GROUP_TYPE')
    })

    it('PATCH /debit-cards/:debitCardId responde 404 para o cartão de débito de outro usuário', async () => {
      const debitCardId = await createDebitCard('Debito Alheio')

      const response = await request(app.getHttpServer())
        .patch(`/debit-cards/${debitCardId}`)
        .set('authorization', `Bearer ${otherAccessToken}`)
        .send({ name: 'Debito Meu' })

      expect(response.statusCode).toBe(404)
    })

    it('PATCH /debit-cards/:debitCardId responde 409 ao trocar a conta vinculada do cartão com transações', async () => {
      const debitCardId = await createDebitCard('Debito Usado')

      await createExpenseWith(debitCardId)

      const response = await request(app.getHttpServer())
        .patch(`/debit-cards/${debitCardId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ accountId: otherDefaultAccountId })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('DEBIT_CARD_HAS_TRANSACTIONS')
    })
  })

  describe('Archive and unarchive debit card', () => {
    beforeAll(resetData)

    it('PATCH /debit-cards/:debitCardId/archive arquiva o cartão de débito', async () => {
      const debitCardId = await createDebitCard('Debito Arquivar')

      const response = await request(app.getHttpServer()).patch(`/debit-cards/${debitCardId}/archive`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.debitCard).toMatchObject({ id: debitCardId, archivedAt: expect.any(String) })
    })

    it('PATCH /debit-cards/:debitCardId/unarchive desarquiva o cartão de débito', async () => {
      const debitCardId = await createDebitCard('Debito Desarquivar')

      await request(app.getHttpServer()).patch(`/debit-cards/${debitCardId}/archive`).set('authorization', `Bearer ${accessToken}`)

      const response = await request(app.getHttpServer()).patch(`/debit-cards/${debitCardId}/unarchive`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.debitCard).toMatchObject({ id: debitCardId, archivedAt: null })
    })

    it('PATCH /debit-cards/:debitCardId/archive responde 404 para o cartão de débito de outro usuário', async () => {
      const debitCardId = await createDebitCard('Debito Alheio')

      const response = await request(app.getHttpServer()).patch(`/debit-cards/${debitCardId}/archive`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Delete debit card', () => {
    beforeAll(resetData)

    it('DELETE /debit-cards/:debitCardId exclui o cartão de débito sem transações', async () => {
      const debitCardId = await createDebitCard('Debito Excluir')

      const response = await request(app.getHttpServer()).delete(`/debit-cards/${debitCardId}`).set('authorization', `Bearer ${accessToken}`)
      const lookup = await request(app.getHttpServer()).get(`/debit-cards/${debitCardId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(lookup.statusCode).toBe(404)
    })

    it('DELETE /debit-cards/:debitCardId responde 409 para o cartão de débito com transações', async () => {
      const debitCardId = await createDebitCard('Debito Com Transacao')

      await createExpenseWith(debitCardId)

      const response = await request(app.getHttpServer()).delete(`/debit-cards/${debitCardId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('DEBIT_CARD_HAS_TRANSACTIONS')
    })

    it('DELETE /debit-cards/:debitCardId responde 404 para o cartão de débito de outro usuário', async () => {
      const debitCardId = await createDebitCard('Debito Alheio')

      const response = await request(app.getHttpServer()).delete(`/debit-cards/${debitCardId}`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })
  })
})
