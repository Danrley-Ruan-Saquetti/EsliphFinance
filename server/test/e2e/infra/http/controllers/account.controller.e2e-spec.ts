import { randomUUID } from 'node:crypto'

import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { asc, eq, gt, SQL, sql } from 'drizzle-orm'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppModule } from '@app.module'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { accounts, invoices, recurrences, refunds, transactions } from '@infra/database/drizzle/schemas'
import { cleanDatabase } from '@tests/database/clean-database'

describe('AccountController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let defaultGroupId: string
  let creditCardGroupId: string

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    // Sem a aplicação escutando, o supertest fecha o servidor ao fim de um pedido e derruba os simultâneos.
    await app.listen(0)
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

  async function resetData(): Promise<void> {
    await cleanDatabase(app)

    accessToken = await authenticate('Ana', 'ana@example.com')
    otherAccessToken = await authenticate('Bia', 'bia@example.com')
    defaultGroupId = await createAccountGroup('Bancos', 'default')
    creditCardGroupId = await createAccountGroup('Cartões', 'credit_card')
  }

  function postAccount(body: object, token = accessToken) {
    return request(app.getHttpServer()).post('/accounts').set('authorization', `Bearer ${token}`).send(body)
  }

  async function createAccount(name: string): Promise<string> {
    const response = await postAccount({ groupId: defaultGroupId, name, icon: 'bank', color: '#8a05be' })

    return response.body.account.id
  }

  describe('Create account', () => {
    beforeAll(resetData)

    it('POST /accounts cria a conta "Padrão" com saldo inicial 0 quando omitido', async () => {
      const response = await postAccount({ groupId: defaultGroupId, name: 'Nubank', icon: 'bank', color: '#8a05be' })

      expect(response.statusCode).toBe(201)
      expect(response.body.account).toMatchObject({ groupId: defaultGroupId, name: 'Nubank', initialBalance: { amountInCents: 0 }, creditCard: null })
    })

    it('POST /accounts cria a conta de cartão sem saldo', async () => {
      const response = await postAccount({ groupId: creditCardGroupId, name: 'Visa', icon: 'card', color: '#000000', limit: 500000, closingDay: 1, dueDay: 31 })

      expect(response.statusCode).toBe(201)
      expect(response.body.account).toMatchObject({ initialBalance: null, creditCard: { limit: { amountInCents: 500000 }, closingDay: 1, dueDay: 31 } })
    })

    it('POST /accounts responde 422 para a conta de cartão sem dia de vencimento', async () => {
      const response = await postAccount({ groupId: creditCardGroupId, name: 'Master', icon: 'card', color: '#000000', limit: 500000, closingDay: 3 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('CREDIT_CARD_TERMS_REQUIRED')
    })

    it('POST /accounts responde 422 para o saldo inicial na conta de cartão', async () => {
      const response = await postAccount({
        groupId: creditCardGroupId,
        name: 'Elo',
        icon: 'card',
        color: '#000000',
        limit: 500000,
        closingDay: 3,
        dueDay: 10,
        initialBalance: 0,
      })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_ACCOUNT_GROUP_TYPE')
    })

    it('POST /accounts responde 422 para o dia 32', async () => {
      const response = await postAccount({ groupId: creditCardGroupId, name: 'Amex', icon: 'card', color: '#000000', limit: 500000, closingDay: 32, dueDay: 10 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /accounts responde 409 para nome repetido sem distinguir maiúsculas no mesmo usuário', async () => {
      const response = await postAccount({ groupId: defaultGroupId, name: 'NUBANK', icon: 'bank', color: '#8a05be' })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('ACCOUNT_NAME_ALREADY_IN_USE')
    })

    it('POST /accounts responde 404 para o grupo de outro usuário', async () => {
      const response = await postAccount({ groupId: defaultGroupId, name: 'Inter', icon: 'bank', color: '#ff7a00' }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('List accounts', () => {
    beforeAll(resetData)

    it('GET /accounts lista só as contas do usuário do token', async () => {
      await createAccount('Nubank')

      const response = await request(app.getHttpServer()).get('/accounts').set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.accounts).toEqual([])
    })

    it('GET /accounts?selectable=true omite as contas arquivadas, que seguem na listagem completa', async () => {
      const activeId = await createAccount('Em uso')
      const archivedId = await createAccount('Fora de uso')

      await request(app.getHttpServer()).patch(`/accounts/${archivedId}/archive`).set('authorization', `Bearer ${accessToken}`)

      const selectable = await request(app.getHttpServer()).get('/accounts?selectable=true').set('authorization', `Bearer ${accessToken}`)
      const everything = await request(app.getHttpServer()).get('/accounts').set('authorization', `Bearer ${accessToken}`)

      expect(selectable.statusCode).toBe(200)
      expect(selectable.body.accounts).not.toContainEqual(expect.objectContaining({ id: archivedId }))
      expect(selectable.body.accounts).toContainEqual(expect.objectContaining({ id: activeId }))

      expect(everything.body.accounts).toContainEqual(expect.objectContaining({ id: archivedId }))
    })

    it('GET /accounts responde 422 para o filtro de seleção inválido', async () => {
      const response = await request(app.getHttpServer()).get('/accounts?selectable=talvez').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Get account', () => {
    beforeAll(resetData)

    it('GET /accounts/:accountId devolve a conta do usuário do token', async () => {
      const accountId = await createAccount('Nubank')

      const response = await request(app.getHttpServer()).get(`/accounts/${accountId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.account).toMatchObject({ id: accountId, name: 'Nubank' })
    })

    it('GET /accounts/:accountId responde 404 para a conta de outro usuário', async () => {
      const accountId = await createAccount('Inter')

      const response = await request(app.getHttpServer()).get(`/accounts/${accountId}`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })

    it('GET /accounts/:accountId responde 422 para id que não é UUID', async () => {
      const response = await request(app.getHttpServer()).get('/accounts/nao-e-uuid').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Update account', () => {
    beforeAll(resetData)

    it('PATCH /accounts/:accountId grava o nome e o saldo inicial', async () => {
      const accountId = await createAccount('Nubank')

      const response = await request(app.getHttpServer())
        .patch(`/accounts/${accountId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Inter', initialBalance: -2500 })

      const account = await request(app.getHttpServer()).get(`/accounts/${accountId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(account.body.account).toMatchObject({ name: 'Inter', initialBalance: { amountInCents: -2500 } })
    })

    it('PATCH /accounts/:accountId refaz as Faturas futuras das parcelas com os novos dias', async () => {
      const card = await postAccount({ groupId: creditCardGroupId, name: 'Visa', icon: 'card', color: '#000000', limit: 500000, closingDay: 10, dueDay: 15 })
      const accountId = card.body.account.id
      const category = await request(app.getHttpServer())
        .post('/categories')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Compras', nature: 'expense', icon: 'cart', color: '#ff8800' })

      await request(app.getHttpServer())
        .post('/transactions')
        .set('authorization', `Bearer ${accessToken}`)
        .send({
          accountId,
          categoryId: category.body.category.id,
          type: 'expense',
          amount: 10000,
          date: '2099-01-28',
          recurrence: { type: 'installments', installmentCount: 2 },
        })

      const response = await request(app.getHttpServer())
        .patch(`/accounts/${accountId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ closingDay: 20, dueDay: 27 })

      const records = await app.get(DrizzleService).db.select().from(invoices).where(gt(invoices.periodStart, '2099-01-01')).orderBy(invoices.closingDate)

      expect(response.statusCode).toBe(200)
      expect(records).toMatchObject([
        { accountId, periodStart: '2099-01-21', closingDate: '2099-02-20', dueDate: '2099-02-27' },
        { accountId, periodStart: '2099-02-21', closingDate: '2099-03-20', dueDate: '2099-03-27' },
      ])
    })

    it('PATCH /accounts/:accountId responde 422 ao mover a conta para grupo de outro tipo', async () => {
      const accountId = await createAccount('Caixa')

      const response = await request(app.getHttpServer())
        .patch(`/accounts/${accountId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ groupId: creditCardGroupId })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_ACCOUNT_GROUP_TYPE')
    })

    it('PATCH /accounts/:accountId responde 404 para a conta de outro usuário', async () => {
      const accountId = await createAccount('Itaú')

      const response = await request(app.getHttpServer())
        .patch(`/accounts/${accountId}`)
        .set('authorization', `Bearer ${otherAccessToken}`)
        .send({ name: 'Invadida' })

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Get account balance', () => {
    beforeAll(resetData)

    function getBalance(accountId: string, token = accessToken) {
      return request(app.getHttpServer()).get(`/accounts/${accountId}/balance`).set('authorization', `Bearer ${token}`)
    }

    async function postTransaction(body: object): Promise<void> {
      await request(app.getHttpServer()).post('/transactions').set('authorization', `Bearer ${accessToken}`).send(body)
    }

    it('GET /accounts/:accountId/balance responde o saldo com as "Efetivadas" e o projetado com as "Previstas" até o fim do mês, sem as de outra conta', async () => {
      const account = await postAccount({ groupId: defaultGroupId, name: 'Nubank', icon: 'bank', color: '#8a05be', initialBalance: 10000 })
      const category = await request(app.getHttpServer())
        .post('/categories')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Diversos', nature: 'both', icon: 'tag', color: '#ff8800' })
      const transaction = { accountId: account.body.account.id, categoryId: category.body.category.id }

      await postTransaction({ ...transaction, type: 'income', amount: 5000, date: '2020-01-15' })
      await postTransaction({ ...transaction, type: 'expense', amount: 1500, date: '2020-01-16' })
      await postTransaction({ ...transaction, type: 'income', amount: 99900, date: '2099-01-01' })
      await postTransaction({ ...transaction, accountId: await createAccount('Inter'), type: 'income', amount: 777, date: '2020-01-15' })
      await request(app.getHttpServer()).patch('/me').set('authorization', `Bearer ${accessToken}`).send({ createPastTransactionsAsPlanned: true })
      await postTransaction({ ...transaction, type: 'expense', amount: 700, date: '2020-01-17' })

      const response = await getBalance(account.body.account.id)

      expect(response.statusCode).toBe(200)
      expect(response.body).toEqual({
        balance: { amountInCents: 13500, formatted: '135.00' },
        projectedBalance: { amountInCents: 12800, formatted: '128.00' },
      })
    })

    it('GET /accounts/:accountId/balance soma as ocorrências não gravadas só ao saldo projetado', async () => {
      const account = await postAccount({ groupId: defaultGroupId, name: 'PicPay', icon: 'bank', color: '#11cc77', initialBalance: 10000 })
      const category = await request(app.getHttpServer())
        .post('/categories')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Assinaturas', nature: 'expense', icon: 'tv', color: '#3366ff' })
      const recurrence = { type: 'standard', frequency: 'monthly', endDate: '2020-03-31' }

      await request(app.getHttpServer()).patch('/me').set('authorization', `Bearer ${accessToken}`).send({ createPastTransactionsAsPlanned: false })
      await postTransaction({ accountId: account.body.account.id, categoryId: category.body.category.id, type: 'expense', amount: 1000, date: '2020-01-15', recurrence })

      const response = await getBalance(account.body.account.id)

      expect(response.body).toMatchObject({ balance: { amountInCents: 9000 }, projectedBalance: { amountInCents: 7000 } })
    })

    it('GET /accounts/:accountId/balance acresce ao saldo os estornos das despesas da conta', async () => {
      await request(app.getHttpServer()).patch('/me').set('authorization', `Bearer ${accessToken}`).send({ createPastTransactionsAsPlanned: false })

      const account = await postAccount({ groupId: defaultGroupId, name: 'C6', icon: 'bank', color: '#222222', initialBalance: 10000 })
      const category = await request(app.getHttpServer())
        .post('/categories')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Compras', nature: 'expense', icon: 'cart', color: '#00aa00' })
      const expense = await request(app.getHttpServer())
        .post('/transactions')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ accountId: account.body.account.id, categoryId: category.body.category.id, type: 'expense', amount: 4000, date: '2020-01-16' })

      await request(app.getHttpServer())
        .post(`/transactions/${expense.body.transaction.id}/refunds`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ amount: 1500, date: '2020-01-20' })

      const response = await getBalance(account.body.account.id)

      expect(response.statusCode).toBe(200)
      expect(response.body.balance).toEqual({ amountInCents: 7500, formatted: '75.00' })
    })

    it('GET /accounts/:accountId/balance responde 422 para a conta de cartão', async () => {
      const account = await postAccount({ groupId: creditCardGroupId, name: 'Visa', icon: 'card', color: '#000000', limit: 500000, closingDay: 1, dueDay: 10 })

      const response = await getBalance(account.body.account.id)

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('ACCOUNT_WITHOUT_BALANCE')
    })

    it('GET /accounts/:accountId/balance responde 404 para a conta de outro usuário', async () => {
      const accountId = await createAccount('Itaú')

      const response = await getBalance(accountId, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Get available limit', () => {
    let checkingId: string
    let creditCardId: string

    beforeAll(async () => {
      await resetData()

      const card = await postAccount({ groupId: creditCardGroupId, name: 'Visa', icon: 'card', color: '#000000', limit: 500000, closingDay: 3, dueDay: 10 })

      checkingId = await createAccount('Nubank')
      creditCardId = card.body.account.id
    })

    function post(path: string, body: object) {
      return request(app.getHttpServer()).post(path).set('authorization', `Bearer ${accessToken}`).send(body)
    }

    function getAvailableLimit(accountId: string, token = accessToken) {
      return request(app.getHttpServer()).get(`/accounts/${accountId}/available-limit`).set('authorization', `Bearer ${token}`)
    }

    it('GET /accounts/:accountId/available-limit desconta a compra parcelada inteira e devolve o pagamento', async () => {
      const category = await post('/categories', { name: 'Compras', nature: 'expense', icon: 'cart', color: '#ff8800' })
      const purchase = { accountId: creditCardId, categoryId: category.body.category.id, type: 'expense', date: '2099-01-28' }

      await post('/transactions', { ...purchase, amount: 7700 })
      await post('/transactions', { ...purchase, amount: 100000, recurrence: { type: 'installments', installmentCount: 10 } })

      const afterPurchase = await getAvailableLimit(creditCardId)

      const invoices = await request(app.getHttpServer()).get(`/invoices?accountId=${creditCardId}`).set('authorization', `Bearer ${accessToken}`)

      await post(`/invoices/${invoices.body.invoices[0].id}/payments`, { accountId: checkingId, amount: 4000, date: '2026-12-01' })

      const afterPayment = await getAvailableLimit(creditCardId)

      expect(afterPurchase.statusCode).toBe(200)
      expect(afterPurchase.body).toEqual({ availableLimit: { amountInCents: 400000, formatted: '4000.00' } })
      expect(afterPayment.body).toEqual({ availableLimit: { amountInCents: 404000, formatted: '4040.00' } })
    })

    it('GET /accounts/:accountId/available-limit responde 422 para a conta de grupo "Padrão"', async () => {
      const response = await getAvailableLimit(checkingId)

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_ACCOUNT_GROUP_TYPE')
    })

    it('GET /accounts/:accountId/available-limit responde 404 para a conta de outro usuário', async () => {
      const response = await getAvailableLimit(creditCardId, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('GET /accounts/:accountId/available-limit responde 422 para id que não é UUID', async () => {
      const response = await getAvailableLimit('nao-e-uuid')

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Archive account', () => {
    let categoryId: string

    beforeAll(async () => {
      await resetData()

      const category = await post('/categories', { name: 'Compras', nature: 'both', icon: 'cart', color: '#ff8800' })

      categoryId = category.body.category.id
    })

    function post(path: string, body: object) {
      return request(app.getHttpServer()).post(path).set('authorization', `Bearer ${accessToken}`).send(body)
    }

    function get(path: string) {
      return request(app.getHttpServer()).get(path).set('authorization', `Bearer ${accessToken}`)
    }

    function patch(path: string, body: object = {}, token = accessToken) {
      return request(app.getHttpServer()).patch(path).set('authorization', `Bearer ${token}`).send(body)
    }

    it('PATCH /accounts/:accountId/archive arquiva a conta, que mantém os lançamentos consultáveis e recusa um novo', async () => {
      const accountId = await createAccount('Nubank')
      const transaction = { accountId, categoryId, amount: 4590, date: '2020-01-10' }

      await post('/transactions', { ...transaction, type: 'income' })
      await post('/transactions', { ...transaction, type: 'expense' })

      const response = await patch(`/accounts/${accountId}/archive`)

      const account = await get(`/accounts/${accountId}`)
      const listed = await get(`/transactions?from=2020-01-01&to=2020-01-31&accountId=${accountId}`)
      const refused = await post('/transactions', { ...transaction, type: 'expense' })

      expect(response.statusCode).toBe(200)
      expect(account.body.account.archivedAt).toBe(response.body.account.archivedAt)
      expect(account.body.account.archivedAt).toEqual(expect.any(String))

      expect(listed.body.transactions).toHaveLength(2)

      expect(refused.statusCode).toBe(422)
      expect(refused.body.code).toBe('ARCHIVED_ACCOUNT')
    })

    it('PATCH /accounts/:accountId/unarchive desarquiva a conta', async () => {
      const accountId = await createAccount('Inter')

      await patch(`/accounts/${accountId}/archive`)

      const response = await patch(`/accounts/${accountId}/unarchive`)
      const account = await get(`/accounts/${accountId}`)

      expect(response.statusCode).toBe(200)
      expect(account.body.account.archivedAt).toBeNull()
    })

    it('PATCH /accounts/:accountId/archive responde 409 para a conta com saldo', async () => {
      const account = await postAccount({ groupId: defaultGroupId, name: 'Caixa', icon: 'bank', color: '#0066b3', initialBalance: 1 })

      const response = await patch(`/accounts/${account.body.account.id}/archive`)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('ACCOUNT_BALANCE_NOT_ZERO')
    })

    it('PATCH /accounts/:accountId/archive responde 409 para o cartão com o limite comprometido', async () => {
      const card = await postAccount({ groupId: creditCardGroupId, name: 'Visa', icon: 'card', color: '#000000', limit: 500000, closingDay: 3, dueDay: 10 })
      const accountId = card.body.account.id
      const recurrence = { type: 'installments', installmentCount: 2 }

      await post('/transactions', { accountId, categoryId, type: 'expense', amount: 1000, date: '2099-01-10', recurrence })

      const response = await patch(`/accounts/${accountId}/archive`)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('AVAILABLE_LIMIT_DIFFERS_FROM_LIMIT')
    })

    it('PATCH /accounts/:accountId/archive responde 409 para a conta de destino de transferência prevista', async () => {
      const accountId = await createAccount('Origem')
      const destinationAccountId = await createAccount('Destino')

      await post('/transactions/transfers', { accountId, destinationAccountId, amount: 1000, date: '2099-01-10' })

      const response = await patch(`/accounts/${destinationAccountId}/archive`)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('ACCOUNT_HAS_PLANNED_TRANSACTIONS')
    })

    it('PATCH /accounts/:accountId/archive responde 409 para a conta com repetição sem data final', async () => {
      const accountId = await createAccount('Assinaturas')
      const recurrence = { type: 'standard', frequency: 'monthly' }
      const transaction = { accountId, categoryId, amount: 1000, date: '2020-01-10' }

      await post('/transactions', { ...transaction, type: 'expense', recurrence })
      await post('/transactions', { ...transaction, type: 'income' })

      const response = await patch(`/accounts/${accountId}/archive`)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('ACCOUNT_HAS_ACTIVE_RECURRENCES')
    })

    it('PATCH /accounts/:accountId/archive responde 404 para a conta de outro usuário', async () => {
      const accountId = await createAccount('Itaú')

      const response = await patch(`/accounts/${accountId}/archive`, {}, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('PATCH /accounts/:accountId/unarchive responde 404 para a conta de outro usuário', async () => {
      const accountId = await createAccount('Bradesco')

      const response = await patch(`/accounts/${accountId}/unarchive`, {}, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('PATCH /accounts/:accountId/archive simultâneo ao lançamento deixa passar só um dos dois', async () => {
      const accountIds = await Promise.all(Array.from({ length: 10 }, (_, index) => createAccount(`Lançamento ${index}`)))

      const outcomes = await Promise.all(
        accountIds.map(async accountId => {
          const transaction = { accountId, categoryId, type: 'expense', amount: 1000, date: '2099-01-10' }
          const [archived, created] = await Promise.all([patch(`/accounts/${accountId}/archive`), post('/transactions', transaction)])

          return [archived.statusCode, created.statusCode].join()
        }),
      )

      expect(outcomes.filter(outcome => outcome !== '200,422' && outcome !== '409,201')).toEqual([])
    })

    it('PATCH /accounts/:accountId/archive simultâneo à edição da conta não perde o arquivamento', async () => {
      const accountIds = await Promise.all(Array.from({ length: 10 }, (_, index) => createAccount(`Edição ${index}`)))

      await Promise.all(accountIds.flatMap(accountId => [patch(`/accounts/${accountId}`, { color: '#ffffff' }), patch(`/accounts/${accountId}/archive`)]))

      const accounts = await Promise.all(accountIds.map(accountId => get(`/accounts/${accountId}`)))

      expect(accounts.map(({ body }) => body.account)).toEqual(accountIds.map(id => expect.objectContaining({ id, color: '#ffffff', archivedAt: expect.any(String) })))
    })

    it('POST /transactions/transfers em sentidos opostos entre as mesmas contas não entra em impasse', async () => {
      const first = await createAccount('Ida')
      const second = await createAccount('Volta')
      const transfer = { amount: 100, date: '2020-01-10' }

      const responses = await Promise.all(
        Array.from({ length: 10 }, (_, index) => {
          const [accountId, destinationAccountId] = index % 2 === 0 ? [first, second] : [second, first]

          return post('/transactions/transfers', { ...transfer, accountId, destinationAccountId })
        }),
      )

      expect(responses.map(({ statusCode }) => statusCode)).toEqual(Array(10).fill(201))
    })
  })

  describe('Delete account', () => {
    let categoryId: string

    beforeAll(async () => {
      await resetData()

      const category = await post('/categories', { name: 'Compras', nature: 'both', icon: 'cart', color: '#ff8800' })

      categoryId = category.body.category.id
    })

    function post(path: string, body: object) {
      return request(app.getHttpServer()).post(path).set('authorization', `Bearer ${accessToken}`).send(body)
    }

    function get(path: string) {
      return request(app.getHttpServer()).get(path).set('authorization', `Bearer ${accessToken}`)
    }

    function remove(path: string, token = accessToken) {
      return request(app.getHttpServer()).delete(path).set('authorization', `Bearer ${token}`)
    }

    async function createCardWithEmptyInvoice(name: string): Promise<{ accountId: string; invoiceId: string }> {
      const card = await postAccount({ groupId: creditCardGroupId, name, icon: 'card', color: '#000000', limit: 500000, closingDay: 3, dueDay: 10 })
      const accountId = card.body.account.id
      const purchase = await post('/transactions', { accountId, categoryId, type: 'expense', amount: 1000, date: '2020-01-10' })
      const invoices = await get(`/invoices?accountId=${accountId}`)

      await remove(`/transactions/${purchase.body.transaction.id}`)

      return { accountId, invoiceId: invoices.body.invoices[0].id }
    }

    async function distinctOutcomes(outcomes: Promise<string>[]): Promise<Set<string>> {
      return new Set(await Promise.all(outcomes))
    }

    it('DELETE /accounts/:accountId remove a conta sem vínculos', async () => {
      const accountId = await createAccount('Nubank')

      const response = await remove(`/accounts/${accountId}`)
      const account = await get(`/accounts/${accountId}`)

      expect(response.statusCode).toBe(204)
      expect(account.statusCode).toBe(404)
    })

    it('DELETE /accounts/:accountId remove o cartão junto com a fatura sem lançamento', async () => {
      const { accountId, invoiceId } = await createCardWithEmptyInvoice('Visa')

      const response = await remove(`/accounts/${accountId}`)
      const invoice = await get(`/invoices/${invoiceId}`)

      expect(response.statusCode).toBe(204)
      expect(invoice.statusCode).toBe(404)
    })

    it('DELETE /accounts/:accountId remove a conta junto com a repetição sem ocorrências e as tags dela', async () => {
      const accountId = await createAccount('Assinaturas')
      const tag = await post('/tags', { name: 'Fixas' })
      const recurrence = { type: 'standard', frequency: 'monthly', endDate: '2020-01-10' }
      const tagIds = [tag.body.tag.id]
      const marked = await post('/transactions', { accountId, categoryId, type: 'expense', amount: 1000, date: '2020-01-10', tagIds, recurrence })

      await remove(`/transactions/${marked.body.transaction.id}`)

      const response = await remove(`/accounts/${accountId}`)

      expect(marked.statusCode).toBe(201)
      expect(response.statusCode).toBe(204)
    })

    it('DELETE /accounts/:accountId responde 409 para cada vínculo, indicando o arquivamento', async () => {
      const accountIds = {
        transaction: await createAccount('Transação'),
        origin: await createAccount('Origem'),
        destination: await createAccount('Destino'),
        recurrence: await createAccount('Repetição'),
        payer: await createAccount('Pagadora'),
        adjustment: await createAccount('Ajuste'),
        debitCard: await createAccount('Débito'),
        goal: await createAccount('Meta'),
      }
      const { accountId: creditCardId, invoiceId } = await createCardWithEmptyInvoice('Master')
      const transaction = { categoryId, type: 'expense', amount: 1000, date: '2020-01-10' }
      const recurrence = { type: 'standard', frequency: 'monthly' }
      const repeated = await post('/transactions', { ...transaction, accountId: accountIds.recurrence, recurrence })

      const links = [
        await remove(`/transactions/${repeated.body.transaction.id}`),
        await post('/transactions', { ...transaction, accountId: accountIds.transaction }),
        await post('/transactions/transfers', {
          accountId: accountIds.origin,
          destinationAccountId: accountIds.destination,
          amount: 1000,
          date: '2020-01-10',
        }),
        await post(`/invoices/${invoiceId}/payments`, { accountId: accountIds.payer, amount: 1000, date: '2020-01-10' }),
        await post('/balance-adjustments', { accountId: accountIds.adjustment, actualBalance: 1000 }),
        await post('/debit-cards', { accountId: accountIds.debitCard, name: 'Débito' }),
        await post('/goals', { accountId: accountIds.goal, name: 'Viagem', targetAmount: 1000 }),
      ]

      const responses = await Promise.all([...Object.values(accountIds), creditCardId].map(accountId => remove(`/accounts/${accountId}`)))

      expect(links.map(({ statusCode }) => statusCode)).toEqual([204, 201, 201, 201, 201, 201, 201])
      expect(responses.map(({ statusCode, body }) => [statusCode, body.code, body.message])).toEqual(
        Array(9).fill([409, 'ACCOUNT_HAS_LINKED_RECORDS', expect.stringContaining('ela pode ser arquivada')]),
      )
    })

    it('DELETE /accounts/:accountId responde 404 para a conta de outro usuário', async () => {
      const accountId = await createAccount('Itaú')

      const response = await remove(`/accounts/${accountId}`, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('DELETE /accounts/:accountId responde 422 para id que não é UUID', async () => {
      const response = await remove('/accounts/nao-e-uuid')

      expect(response.statusCode).toBe(422)
    })

    it('DELETE /accounts/:accountId simultâneo ao lançamento deixa passar só um dos dois', async () => {
      const originId = await createAccount('Outra ponta')
      const accountIds = await Promise.all(Array.from({ length: 10 }, (_, index) => createAccount(`Lançamento ${index}`)))

      const outcomes = await distinctOutcomes(
        accountIds.map(async (accountId, index) => {
          const entry =
            index % 2 === 0
              ? post('/transactions', { accountId, categoryId, type: 'expense', amount: 1000, date: '2020-01-10' })
              : post('/transactions/transfers', { accountId: originId, destinationAccountId: accountId, amount: 1000, date: '2020-01-10' })
          const [deleted, created] = await Promise.all([remove(`/accounts/${accountId}`), entry])

          return [deleted.statusCode, created.statusCode].join()
        }),
      )

      expect(['204,404', '409,201']).toEqual(expect.arrayContaining([...outcomes]))
    })

    it('DELETE /accounts/:accountId simultâneo ao pagamento da fatura do cartão não entra em impasse', async () => {
      const payerId = await createAccount('Pagadora do cartão')
      const cards = await Promise.all(Array.from({ length: 10 }, (_, index) => createCardWithEmptyInvoice(`Cartão ${index}`)))

      const outcomes = await distinctOutcomes(
        cards.map(async ({ accountId, invoiceId }) => {
          const payment = post(`/invoices/${invoiceId}/payments`, { accountId: payerId, amount: 1000, date: '2020-01-10' })
          const [paid, deleted] = await Promise.all([payment, remove(`/accounts/${accountId}`)])

          return [deleted.statusCode, paid.statusCode].join()
        }),
      )

      expect(['204,404', '409,201']).toEqual(expect.arrayContaining([...outcomes]))
    })
  })

  describe('End account recurrences', () => {
    let accountId: string
    let otherAccountId: string
    let categoryId: string
    let tagId: string

    beforeEach(async () => {
      await resetData()

      const category = await post('/categories', { name: 'Compras', nature: 'expense', icon: 'cart', color: '#ff8800' })
      const tag = await post('/tags', { name: 'Casa' })

      accountId = await createAccount('Nubank')
      otherAccountId = await createAccount('Inter')
      categoryId = category.body.category.id
      tagId = tag.body.tag.id
    })

    function post(path: string, body: object) {
      return request(app.getHttpServer()).post(path).set('authorization', `Bearer ${accessToken}`).send(body)
    }

    function endRecurrences(id: string, body?: object, token = accessToken) {
      return request(app.getHttpServer()).patch(`/accounts/${id}/end-recurrences`).set('authorization', `Bearer ${token}`).send(body)
    }

    async function createSeries(): Promise<void> {
      const recurrence = { type: 'standard', frequency: 'monthly' }
      const expense = { categoryId, type: 'expense', amount: 1000, date: '2020-01-15', recurrence }

      await post('/transactions', { ...expense, accountId })
      await post('/transactions/transfers', { accountId: otherAccountId, destinationAccountId: accountId, amount: 2000, date: '2035-01-15', recurrence })
      await post('/transactions', { ...expense, accountId: otherAccountId, amount: 3000 })
    }

    function purchaseInInstallments(date: string) {
      const recurrence = { type: 'installments', installmentCount: 3 }

      return post('/transactions', { accountId, categoryId, type: 'expense', amount: 9000, date, tagIds: [tagId], recurrence })
    }

    function findEndDates() {
      return app
        .get(DrizzleService)
        .db.select({ amount: recurrences.amount, endDate: recurrences.endDate })
        .from(recurrences)
        .where(eq(recurrences.type, 'standard'))
        .orderBy(asc(recurrences.amount))
    }

    function countTransactions(): Promise<number> {
      return app.get(DrizzleService).db.$count(transactions)
    }

    async function waitForBlockedSessions(count: number): Promise<void> {
      const { db } = app.get(DrizzleService)

      const hasBlockedSessions = async () => {
        const blocked = await db.execute(sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)

        return blocked.rows.length === count
      }

      await vi.waitUntil(hasBlockedSessions, { timeout: 2_000 })
    }

    async function sendInOrderWhileLocked(lock: SQL, requests: (() => request.Test)[]): Promise<number[]> {
      const pending = await app.get(DrizzleService).db.transaction(async tx => {
        const statusCodes: Promise<number>[] = []

        await tx.execute(lock)

        for (const send of requests) {
          statusCodes.push(send().then(({ statusCode }) => statusCode))

          await waitForBlockedSessions(statusCodes.length)
        }

        return statusCodes
      })

      return Promise.all(pending)
    }

    it('PATCH /accounts/:accountId/end-recurrences grava a data final das séries das duas pontas e apaga as parcelas futuras', async () => {
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
      const endedRecurrence = { type: 'standard', frequency: 'monthly', endDate: '2020-06-30' }

      await createSeries()
      await post('/transactions', { accountId, categoryId, type: 'expense', amount: 500, date: '2020-01-15', recurrence: endedRecurrence })
      await purchaseInInstallments('2020-01-10')
      await purchaseInInstallments('2099-01-10')

      const response = await endRecurrences(accountId, { confirmed: true })

      const list = await request(app.getHttpServer())
        .get(`/transactions?from=2020-01-01&to=2039-12-31&accountId=${accountId}`)
        .set('authorization', `Bearer ${accessToken}`)
      const futureEntries = list.body.transactions.filter((transaction: { date: string }) => transaction.date > today)

      expect(response.statusCode).toBe(204)
      expect(await findEndDates()).toEqual([
        { amount: 500, endDate: '2020-06-30' },
        { amount: 1000, endDate: today },
        { amount: 2000, endDate: today },
        { amount: 3000, endDate: null },
      ])
      expect(await countTransactions()).toBe(7)

      expect(list.statusCode).toBe(200)
      expect(futureEntries).toMatchObject([{ date: '2035-01-15', type: 'transfer', isCalculatedOccurrence: false }])
    })

    it('PATCH /accounts/:accountId/end-recurrences não grava nada quando a exclusão das parcelas falha', async () => {
      await createSeries()

      const purchase = await purchaseInInstallments('2099-01-10')
      const { db } = app.get(DrizzleService)
      const [installment] = await db.select().from(transactions).where(eq(transactions.id, purchase.body.transaction.id))

      await db.insert(refunds).values({
        id: randomUUID(),
        ownerId: installment.ownerId,
        transactionId: installment.id,
        amount: 100,
        date: '2099-01-10',
        createdAt: new Date(),
      })

      const response = await endRecurrences(accountId, { confirmed: true })

      const endDates = await findEndDates()

      expect(response.statusCode).toBe(500)
      expect(endDates.map(({ endDate }) => endDate)).toEqual([null, null, null])
      expect(await countTransactions()).toBe(6)
    })

    it('PATCH /accounts/:accountId/end-recurrences simultâneo à edição que inverte as contas da parcela não entra em impasse', async () => {
      const recurrence = { type: 'installments', installmentCount: 3 }
      const transfer = { accountId, destinationAccountId: otherAccountId, amount: 9000, date: '2099-01-10', recurrence }

      const created = await post('/transactions/transfers', transfer)

      const invertAccounts = () =>
        request(app.getHttpServer())
          .patch(`/transactions/${created.body.transaction.id}`)
          .set('authorization', `Bearer ${accessToken}`)
          .send({ accountId: otherAccountId, destinationAccountId: accountId })

      const lockOtherAccount = sql`select id from ${accounts} where id = ${otherAccountId} for update`

      const statusCodes = await sendInOrderWhileLocked(lockOtherAccount, [invertAccounts, () => endRecurrences(accountId, { confirmed: true })])

      expect(statusCodes).toEqual([200, 204])
      expect(await countTransactions()).toBe(0)
    })

    it('DELETE /transactions/:transactionId simultâneo ao encerramento que exclui a parcela com tag não entra em impasse', async () => {
      const purchase = await purchaseInInstallments('2099-01-10')
      const installmentId = purchase.body.transaction.id

      const deleteInstallment = () => request(app.getHttpServer()).delete(`/transactions/${installmentId}`).set('authorization', `Bearer ${accessToken}`)

      const lockInstallment = sql`select id from ${transactions} where id = ${installmentId} for update`

      const statusCodes = await sendInOrderWhileLocked(lockInstallment, [() => endRecurrences(accountId, { confirmed: true }), deleteInstallment])

      expect(statusCodes).toEqual([204, 404])
      expect(await countTransactions()).toBe(0)
    })

    it('PATCH /accounts/:accountId/end-recurrences responde 422 sem a confirmação e não grava nada', async () => {
      await createSeries()

      const response = await endRecurrences(accountId)

      const endDates = await findEndDates()

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('RISKY_ACTION_NOT_CONFIRMED')
      expect(endDates.map(({ endDate }) => endDate)).toEqual([null, null, null])
    })

    it('PATCH /accounts/:accountId/end-recurrences responde 404 para a conta de outro usuário', async () => {
      const response = await endRecurrences(accountId, { confirmed: true }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('PATCH /accounts/:accountId/end-recurrences responde 422 para id que não é UUID', async () => {
      const response = await endRecurrences('nao-e-uuid', { confirmed: true })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })
  })
})
