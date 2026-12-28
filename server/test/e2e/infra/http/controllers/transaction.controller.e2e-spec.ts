import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { AppModule } from '@app.module'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { invoices, recurrences, transactions } from '@infra/database/drizzle/schemas'
import { cleanDatabase } from '@tests/database/clean-database'

describe('TransactionController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let accountId: string
  let expenseCategoryId: string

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
    expenseCategoryId = await createResource('/categories', 'category', { name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })
  }

  async function createArchivedCategory(): Promise<string> {
    const categoryId = await createResource('/categories', 'category', { name: 'Antiga', nature: 'expense', icon: 'box', color: '#999999' })

    await request(app.getHttpServer()).patch(`/categories/${categoryId}/archive`).set('authorization', `Bearer ${accessToken}`)

    return categoryId
  }

  function postTransaction(body: object, token = accessToken) {
    return request(app.getHttpServer()).post('/transactions').set('authorization', `Bearer ${token}`).send(body)
  }

  async function createTag(name: string, token = accessToken): Promise<string> {
    const response = await request(app.getHttpServer()).post('/tags').set('authorization', `Bearer ${token}`).send({ name })

    return response.body.tag.id
  }

  function getTransaction(transactionId: string) {
    return request(app.getHttpServer()).get(`/transactions/${transactionId}`).set('authorization', `Bearer ${accessToken}`)
  }

  function postRefund(transactionId: string) {
    return request(app.getHttpServer()).post(`/transactions/${transactionId}/refunds`).set('authorization', `Bearer ${accessToken}`).send({ amount: 1000, date: '2026-01-12' })
  }

  function expenseBody() {
    return { accountId, categoryId: expenseCategoryId, type: 'expense', amount: 4590, description: 'Almoço', date: '2026-01-10' }
  }

  describe('Create transaction', () => {
    beforeAll(resetData)

    it('POST /transactions cria a transação "Manual" e ignora a origem enviada pelo cliente', async () => {
      const response = await postTransaction({ ...expenseBody(), origin: 'open_finance' })

      expect(response.statusCode).toBe(201)
      expect(response.body.transaction).toMatchObject({
        accountId,
        categoryId: expenseCategoryId,
        type: 'expense',
        amount: { amountInCents: 4590, formatted: '45.90' },
        description: 'Almoço',
        date: '2026-01-10',
        status: 'settled',
        origin: 'manual',
      })
    })

    it('POST /transactions responde 422 para o tipo "transfer"', async () => {
      const response = await postTransaction({ ...expenseBody(), type: 'transfer' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /transactions responde 422 para o valor zero', async () => {
      const response = await postTransaction({ ...expenseBody(), amount: 0 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INVARIANT_VIOLATION')
    })

    it('POST /transactions responde 422 para a receita com categoria de despesa', async () => {
      const response = await postTransaction({ ...expenseBody(), type: 'income' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_CATEGORY_NATURE')
    })

    it('POST /transactions responde 422 para a categoria arquivada', async () => {
      const categoryId = await createArchivedCategory()

      const response = await postTransaction({ ...expenseBody(), categoryId })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('ARCHIVED_CATEGORY')
    })

    it('POST /transactions responde 404 para a conta de outro usuário', async () => {
      const response = await postTransaction(expenseBody(), otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('POST /transactions cria a despesa com o cartão de débito da conta', async () => {
      const debitCardId = await createResource('/debit-cards', 'debitCard', { accountId, name: 'Débito Nubank' })

      const response = await postTransaction({ ...expenseBody(), debitCardId })

      expect(response.statusCode).toBe(201)
      expect(response.body.transaction.debitCardId).toBe(debitCardId)
    })

    it('POST /transactions grava a transação com as tags do usuário', async () => {
      const tagIds = [await createTag('Viagem'), await createTag('Trabalho')]

      const response = await postTransaction({ ...expenseBody(), tagIds })
      const stored = await getTransaction(response.body.transaction.id)

      expect(response.statusCode).toBe(201)
      expect([...stored.body.transaction.tagIds].sort()).toEqual([...tagIds].sort())
    })

    it('POST /transactions responde 404 para a tag de outro usuário', async () => {
      const tagId = await createTag('Alheia', otherAccessToken)

      const response = await postTransaction({ ...expenseBody(), tagIds: [tagId] })

      expect(response.statusCode).toBe(404)
    })

    it('POST /transactions responde 422 para a tag que não é identificador', async () => {
      const response = await postTransaction({ ...expenseBody(), tagIds: ['viagem'] })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /transactions responde 422 para o cartão de débito arquivado', async () => {
      const debitCardId = await createResource('/debit-cards', 'debitCard', { accountId, name: 'Débito Arquivado' })

      await request(app.getHttpServer()).patch(`/debit-cards/${debitCardId}/archive`).set('authorization', `Bearer ${accessToken}`)

      const response = await postTransaction({ ...expenseBody(), debitCardId })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('ARCHIVED_DEBIT_CARD')
    })

    it('POST /transactions responde 422 para o cartão de débito na receita', async () => {
      const incomeCategoryId = await createResource('/categories', 'category', { name: 'Salário', nature: 'income', icon: 'wallet', color: '#00aa00' })
      const debitCardId = await createResource('/debit-cards', 'debitCard', { accountId, name: 'Débito Receita' })

      const response = await postTransaction({ ...expenseBody(), type: 'income', categoryId: incomeCategoryId, debitCardId })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_DEBIT_CARD')
    })

    it('POST /transactions grava a Fatura do lançamento em Conta de cartão e reaproveita a do mesmo período', async () => {
      const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Cartões', type: 'credit_card' })
      const cardId = await createResource('/accounts', 'account', { groupId, name: 'Visa', icon: 'card', color: '#000000', limit: 500000, closingDay: 3, dueDay: 10 })

      await postTransaction({ ...expenseBody(), accountId: cardId, date: '2026-01-03' })
      await postTransaction({ ...expenseBody(), accountId: cardId, date: '2026-01-02' })

      const response = await postTransaction({ ...expenseBody(), accountId: cardId, date: '2026-01-04' })
      const records = await app.get(DrizzleService).db.select().from(invoices).orderBy(invoices.closingDate)

      expect(response.statusCode).toBe(201)
      expect(records).toMatchObject([
        { accountId: cardId, periodStart: '2025-12-04', closingDate: '2026-01-03', dueDate: '2026-01-10' },
        { accountId: cardId, periodStart: '2026-01-04', closingDate: '2026-02-03', dueDate: '2026-02-10' },
      ])
    })
  })

  describe('Create installments', () => {
    beforeAll(resetData)

    it('POST /transactions grava as parcelas e as devolve na consulta', async () => {
      const recurrence = { type: 'installments', installmentCount: 3 }

      const response = await postTransaction({ ...expenseBody(), amount: 10000, date: '2026-01-31', recurrence })
      const stored = await getTransaction(response.body.installments[1].id)

      expect(response.statusCode).toBe(201)
      expect(response.body.transaction).toEqual(response.body.installments[0])
      expect(response.body.installments).toMatchObject([
        { amount: { amountInCents: 3334 }, date: '2026-01-31', installment: { number: 1, total: 3 } },
        { amount: { amountInCents: 3333 }, date: '2026-02-28', installment: { number: 2, total: 3 } },
        { amount: { amountInCents: 3333 }, date: '2026-03-31', installment: { number: 3, total: 3 } },
      ])
      expect(stored.body.transaction).toEqual(response.body.installments[1])
    })

    it('POST /transactions registra o estorno e mantém o vínculo da parcela', async () => {
      const response = await postTransaction({ ...expenseBody(), recurrence: { type: 'installments', installmentCount: 2 } })
      const { id, installment } = response.body.transaction

      const refund = await postRefund(id)
      const stored = await getTransaction(id)

      expect(refund.statusCode).toBe(201)
      expect(stored.body.transaction.installment).toEqual(installment)
    })

    it('POST /transactions não grava nenhuma parcela quando uma delas falha', async () => {
      const { db } = app.get(DrizzleService)
      const recurrencesBefore = await db.$count(recurrences)
      const transactionsBefore = await db.$count(transactions)
      const transactionsRepository = app.get(TransactionsRepository)
      const createForReal = transactionsRepository.create.bind(transactionsRepository)

      const create = vi.spyOn(transactionsRepository, 'create').mockImplementation(transaction =>
        transaction.installment?.number === 3 ? Promise.reject(new Error('falha simulada')) : createForReal(transaction),
      )

      const response = await postTransaction({ ...expenseBody(), recurrence: { type: 'installments', installmentCount: 3 } })

      create.mockRestore()

      expect(response.statusCode).toBe(500)
      expect(await db.$count(recurrences)).toBe(recurrencesBefore)
      expect(await db.$count(transactions)).toBe(transactionsBefore)
    })

    it.each([
      { type: 'installments', installmentCount: 1 },
      { type: 'weekly', installmentCount: 3 },
    ])('POST /transactions responde 422 para a repetição %o', async recurrence => {
      const response = await postTransaction({ ...expenseBody(), recurrence })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })
  })

  describe('Create standard recurrence', () => {
    beforeAll(resetData)

    const february = { from: '2026-02-01', to: '2026-02-28' }

    function listTransactions(query: object, token = accessToken) {
      return request(app.getHttpServer()).get('/transactions').query(query).set('authorization', `Bearer ${token}`)
    }

    it('POST /transactions grava só a transação marcada, e a listagem de dez anos calcula as ocorrências sem gravar nada', async () => {
      const { db } = app.get(DrizzleService)
      const tagId = await createTag('Casa')

      const response = await postTransaction({ ...expenseBody(), date: '2026-01-31', tagIds: [tagId], recurrence: { type: 'standard', frequency: 'monthly' } })
      const transactionsBefore = await db.$count(transactions)
      const tenYears = await listTransactions({ from: '2026-01-01', to: '2035-12-31' })
      const { id, recurrenceId } = response.body.transaction

      expect(response.statusCode).toBe(201)
      expect(response.body.installments).toEqual([])
      expect(tenYears.statusCode).toBe(200)
      expect(tenYears.body.transactions).toHaveLength(120)
      expect(tenYears.body.transactions.slice(0, 2)).toMatchObject([
        { id, recurrenceId, date: '2026-01-31', isCalculatedOccurrence: false },
        { id: null, recurrenceId, date: '2026-02-28', isCalculatedOccurrence: true, status: 'planned', accountId, amount: { amountInCents: 4590 }, tagIds: [tagId] },
      ])
      expect(await db.$count(transactions)).toBe(transactionsBefore)
    })

    it('GET /transactions não lista as ocorrências de outro usuário', async () => {
      const response = await listTransactions(february, otherAccessToken)

      expect(response.body.transactions).toEqual([])
    })

    it('PATCH /transactions/:transactionId mantém o vínculo da transação marcada com a série', async () => {
      const response = await postTransaction({ ...expenseBody(), recurrence: { type: 'standard', frequency: 'yearly' } })
      const { id, recurrenceId } = response.body.transaction

      await request(app.getHttpServer()).patch(`/transactions/${id}`).set('authorization', `Bearer ${accessToken}`).send({ amount: 100 })

      const stored = await getTransaction(id)

      expect(stored.body.transaction).toMatchObject({ amount: { amountInCents: 100 }, recurrenceId, installment: null })
    })

    it('GET /transactions respeita a data final e o filtro pela conta de destino da série de transferência', async () => {
      const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Reservas', type: 'default' })
      const savingsId = await createResource('/accounts', 'account', { groupId, name: 'Poupança', icon: 'piggy', color: '#00aa00' })
      const recurrence = { type: 'standard', frequency: 'weekly', endDate: '2026-02-12' }

      await request(app.getHttpServer())
        .post('/transactions/transfers')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ accountId, destinationAccountId: savingsId, amount: 1000, date: '2026-01-29', recurrence })

      const response = await listTransactions({ ...february, accountId: savingsId })
      const afterEnd = await listTransactions({ from: '2026-02-13', to: '2026-03-31', accountId: savingsId })

      expect(response.body.transactions.map(({ date }: { date: string }) => date)).toEqual(['2026-02-05', '2026-02-12'])
      expect(afterEnd.body.transactions).toEqual([])
    })

    it('DELETE /tags/:tagId remove a tag das ocorrências da série', async () => {
      const tagId = await createTag('Passageira')

      await postTransaction({ ...expenseBody(), description: 'Com tag', tagIds: [tagId], recurrence: { type: 'standard', frequency: 'monthly' } })

      const deletion = await request(app.getHttpServer()).delete(`/tags/${tagId}`).set('authorization', `Bearer ${accessToken}`)
      const response = await listTransactions(february)
      const occurrence = response.body.transactions.find(({ description }: { description: string }) => description === 'Com tag')

      expect(deletion.statusCode).toBe(204)
      expect(occurrence.tagIds).toEqual([])
    })

    it('DELETE /debit-cards/:debitCardId responde 409 para o cartão usado só pela série', async () => {
      const debitCardId = await createResource('/debit-cards', 'debitCard', { accountId, name: 'Débito da série' })
      const response = await postTransaction({ ...expenseBody(), debitCardId, recurrence: { type: 'standard', frequency: 'monthly' } })

      await request(app.getHttpServer()).delete(`/transactions/${response.body.transaction.id}`).set('authorization', `Bearer ${accessToken}`)

      const deletion = await request(app.getHttpServer()).delete(`/debit-cards/${debitCardId}`).set('authorization', `Bearer ${accessToken}`)

      expect(deletion.statusCode).toBe(409)
    })

    it('POST /transactions responde 422 para a data que não pertence à frequência (DA-0014)', async () => {
      const response = await postTransaction({ ...expenseBody(), date: '2026-01-10', recurrence: { type: 'standard', frequency: 'end_of_month' } })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('RECURRENCE_START_OUTSIDE_FREQUENCY')
    })
  })

  describe('Create transfer', () => {
    let destinationAccountId: string

    beforeAll(async () => {
      await resetData()

      const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Investimentos', type: 'default' })

      destinationAccountId = await createResource('/accounts', 'account', { groupId, name: 'Poupança', icon: 'piggy-bank', color: '#00aa00' })
    })

    function postTransfer(body: object, token = accessToken) {
      return request(app.getHttpServer()).post('/transactions/transfers').set('authorization', `Bearer ${token}`).send(body)
    }

    function getBalance(id: string) {
      return request(app.getHttpServer()).get(`/accounts/${id}/balance`).set('authorization', `Bearer ${accessToken}`)
    }

    it('POST /transactions/transfers cria a transferência e move o valor da origem para o destino', async () => {
      const response = await postTransfer({ accountId, destinationAccountId, amount: 30000, date: '2026-01-10' })

      const origin = await getBalance(accountId)
      const destination = await getBalance(destinationAccountId)

      expect(response.statusCode).toBe(201)
      expect(response.body.transaction).toMatchObject({
        accountId,
        destinationAccountId,
        categoryId: null,
        debitCardId: null,
        type: 'transfer',
        amount: { amountInCents: 30000 },
        description: null,
        date: '2026-01-10',
        status: 'settled',
        origin: 'manual',
      })
      expect(origin.body.balance.amountInCents).toBe(-30000)
      expect(destination.body.balance.amountInCents).toBe(30000)
    })

    it('POST /transactions/transfers grava a transferência com tags', async () => {
      const tagId = await createTag('Reserva')

      const response = await postTransfer({ accountId, destinationAccountId, amount: 100, date: '2026-01-10', tagIds: [tagId] })

      expect(response.statusCode).toBe(201)
      expect(response.body.transaction.tagIds).toEqual([tagId])
    })

    it('POST /transactions/transfers responde 422 para a categoria informada', async () => {
      const response = await postTransfer({ accountId, destinationAccountId, categoryId: expenseCategoryId, amount: 100, date: '2026-01-10' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /transactions/transfers responde 422 quando a origem é o destino', async () => {
      const response = await postTransfer({ accountId, destinationAccountId: accountId, amount: 100, date: '2026-01-10' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('TRANSFER_SAME_ACCOUNT')
    })

    it('POST /transactions/transfers responde 404 para a conta de outro usuário', async () => {
      const response = await postTransfer({ accountId, destinationAccountId, amount: 100, date: '2026-01-10' }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Get transaction', () => {
    beforeAll(resetData)

    it('GET /transactions/:transactionId devolve a transação do usuário do token', async () => {
      const created = await postTransaction(expenseBody())

      const response = await request(app.getHttpServer()).get(`/transactions/${created.body.transaction.id}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.transaction).toEqual(created.body.transaction)
    })

    it('GET /transactions/:transactionId responde 404 para a transação de outro usuário', async () => {
      const created = await postTransaction(expenseBody())

      const response = await request(app.getHttpServer()).get(`/transactions/${created.body.transaction.id}`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })

    it('GET /transactions/:transactionId responde 422 para id que não é UUID', async () => {
      const response = await request(app.getHttpServer()).get('/transactions/nao-e-uuid').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('List transactions', () => {
    beforeAll(async () => {
      await resetData()

      const groupId = await createResource('/account-groups', 'accountGroup', { name: 'Carteiras', type: 'default' })
      const walletId = await createResource('/accounts', 'account', { groupId, name: 'Carteira', icon: 'wallet', color: '#00aa00' })

      await postTransaction({ ...expenseBody(), date: '2026-01-20', description: 'Dia 20' })
      await postTransaction({ ...expenseBody(), accountId: walletId, date: '2026-01-05', description: 'Dia 5' })
      await postTransaction({ ...expenseBody(), date: '2026-02-01', description: 'Fora do intervalo' })
    })

    function listTransactions(query: object, token = accessToken) {
      return request(app.getHttpServer()).get('/transactions').query(query).set('authorization', `Bearer ${token}`)
    }

    it('GET /transactions lista as transações do intervalo, em ordem de data, sem as de outro usuário', async () => {
      const response = await listTransactions({ from: '2026-01-01', to: '2026-01-31' })
      const otherResponse = await listTransactions({ from: '2026-01-01', to: '2026-01-31' }, otherAccessToken)

      expect(response.statusCode).toBe(200)
      expect(response.body.transactions.map((transaction: { description: string }) => transaction.description)).toEqual(['Dia 5', 'Dia 20'])
      expect(otherResponse.body.transactions).toEqual([])
    })

    it('GET /transactions filtra pela conta informada', async () => {
      const response = await listTransactions({ from: '2026-01-01', to: '2026-01-31', accountId })

      expect(response.statusCode).toBe(200)
      expect(response.body.transactions.map((transaction: { description: string }) => transaction.description)).toEqual(['Dia 20'])
    })

    it('GET /transactions responde 404 para o filtro pela conta de outro usuário', async () => {
      const response = await listTransactions({ from: '2026-01-01', to: '2026-01-31', accountId }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('GET /transactions responde 422 sem o intervalo ou com a data final anterior à inicial', async () => {
      const withoutRange = await listTransactions({})
      const invertedRange = await listTransactions({ from: '2026-01-31', to: '2026-01-01' })

      expect(withoutRange.statusCode).toBe(422)
      expect(invertedRange.statusCode).toBe(422)
      expect(invertedRange.body.details).toEqual([{ field: 'to', message: 'A data final não pode ser anterior à data inicial' }])
    })

    it('GET /transactions responde 422 para o intervalo maior que 20 anos', async () => {
      const response = await listTransactions({ from: '2026-01-01', to: '2046-02-01' })

      expect(response.statusCode).toBe(422)
      expect(response.body.details).toEqual([{ field: 'to', message: 'O intervalo deve ter no máximo 20 anos' }])
    })

    it('GET /transactions responde 422 para a data inexistente ou a conta que não é UUID', async () => {
      const invalidDate = await listTransactions({ from: '2026-02-30', to: '2026-03-31' })
      const invalidAccount = await listTransactions({ from: '2026-01-01', to: '2026-01-31', accountId: 'not-a-uuid' })

      expect(invalidDate.statusCode).toBe(422)
      expect(invalidDate.body.code).toBe('VALIDATION_FAILED')
      expect(invalidAccount.statusCode).toBe(422)
      expect(invalidAccount.body.code).toBe('VALIDATION_FAILED')
    })
  })

  describe('Edit transaction', () => {
    beforeAll(resetData)

    function patchTransaction(transactionId: string, body: object, token = accessToken) {
      return request(app.getHttpServer()).patch(`/transactions/${transactionId}`).set('authorization', `Bearer ${token}`).send(body)
    }

    it('PATCH /transactions/:transactionId altera a transação e ignora a origem enviada pelo cliente', async () => {
      const created = await postTransaction(expenseBody())

      const response = await patchTransaction(created.body.transaction.id, { amount: 9900, description: null, origin: 'open_finance' })

      expect(response.statusCode).toBe(200)
      expect(response.body.transaction).toMatchObject({ amount: { amountInCents: 9900 }, description: null, origin: 'manual' })
    })

    it('PATCH /transactions/:transactionId responde 422 para a troca do tipo para "transfer"', async () => {
      const created = await postTransaction(expenseBody())

      const response = await patchTransaction(created.body.transaction.id, { type: 'transfer' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('TRANSACTION_TYPE_CHANGE_NOT_ALLOWED')
    })

    it('PATCH /transactions/:transactionId responde 422 para a data futura na transação efetivada', async () => {
      const created = await postTransaction(expenseBody())

      const response = await patchTransaction(created.body.transaction.id, { date: '2999-01-01' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('SETTLED_TRANSACTION_WITH_FUTURE_DATE')
    })

    it('PATCH /transactions/:transactionId responde 422 para a troca para uma categoria arquivada', async () => {
      const created = await postTransaction(expenseBody())
      const categoryId = await createArchivedCategory()

      const response = await patchTransaction(created.body.transaction.id, { categoryId })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('ARCHIVED_CATEGORY')
    })

    it('PATCH /transactions/:transactionId remove o cartão de débito informado como nulo', async () => {
      const debitCardId = await createResource('/debit-cards', 'debitCard', { accountId, name: 'Débito Nubank' })
      const created = await postTransaction({ ...expenseBody(), debitCardId })

      const response = await patchTransaction(created.body.transaction.id, { debitCardId: null })

      expect(response.statusCode).toBe(200)
      expect(response.body.transaction.debitCardId).toBeNull()
    })

    it('PATCH /transactions/:transactionId substitui as tags da transação', async () => {
      const firstTagId = await createTag('Viagem')
      const secondTagId = await createTag('Trabalho')
      const created = await postTransaction({ ...expenseBody(), tagIds: [firstTagId] })

      const response = await patchTransaction(created.body.transaction.id, { tagIds: [secondTagId] })
      const stored = await getTransaction(created.body.transaction.id)

      expect(response.statusCode).toBe(200)
      expect(stored.body.transaction.tagIds).toEqual([secondTagId])
    })

    it('PATCH /transactions/:transactionId responde 404 para a transação de outro usuário', async () => {
      const created = await postTransaction(expenseBody())

      const response = await patchTransaction(created.body.transaction.id, { amount: 1 }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Settle transaction', () => {
    beforeAll(resetData)

    function settleTransaction(transactionId: string, token = accessToken) {
      return request(app.getHttpServer()).patch(`/transactions/${transactionId}/settle`).set('authorization', `Bearer ${token}`)
    }

    async function createPlannedTransaction(): Promise<string> {
      const created = await postTransaction({ ...expenseBody(), date: '2999-01-01' })

      return created.body.transaction.id
    }

    it('PATCH /transactions/:transactionId/settle efetiva a transação com a data informada', async () => {
      const transactionId = await createPlannedTransaction()

      const response = await settleTransaction(transactionId).send({ date: '2026-01-15' })

      expect(response.statusCode).toBe(200)
      expect(response.body.transaction).toMatchObject({ status: 'settled', date: '2026-01-15' })
    })

    it('PATCH /transactions/:transactionId/settle responde 409 para a transação já efetivada', async () => {
      const created = await postTransaction(expenseBody())

      const response = await settleTransaction(created.body.transaction.id)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('TRANSACTION_STATUS_CONFLICT')
    })

    it('PATCH /transactions/:transactionId/settle responde 422 para a data futura', async () => {
      const transactionId = await createPlannedTransaction()

      const response = await settleTransaction(transactionId)

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('SETTLED_TRANSACTION_WITH_FUTURE_DATE')
    })

    it('PATCH /transactions/:transactionId/settle responde 422 para a data inexistente', async () => {
      const transactionId = await createPlannedTransaction()

      const response = await settleTransaction(transactionId).send({ date: '2026-02-30' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('PATCH /transactions/:transactionId/settle responde 404 para a transação de outro usuário', async () => {
      const transactionId = await createPlannedTransaction()

      const response = await settleTransaction(transactionId, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Revert transaction', () => {
    beforeAll(resetData)

    function revertTransaction(transactionId: string, token = accessToken) {
      return request(app.getHttpServer()).patch(`/transactions/${transactionId}/revert`).set('authorization', `Bearer ${token}`)
    }

    it('PATCH /transactions/:transactionId/revert reverte a transação efetivada para prevista', async () => {
      const created = await postTransaction(expenseBody())

      const response = await revertTransaction(created.body.transaction.id)

      expect(response.statusCode).toBe(200)
      expect(response.body.transaction).toMatchObject({ status: 'planned', date: '2026-01-10' })
    })

    it('PATCH /transactions/:transactionId/revert responde 409 para a transação já prevista', async () => {
      const created = await postTransaction({ ...expenseBody(), date: '2999-01-01' })

      const response = await revertTransaction(created.body.transaction.id)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('TRANSACTION_STATUS_CONFLICT')
    })

    it('PATCH /transactions/:transactionId/revert responde 409 para a transação que possui estornos', async () => {
      const created = await postTransaction(expenseBody())

      await postRefund(created.body.transaction.id)

      const response = await revertTransaction(created.body.transaction.id)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('TRANSACTION_STATUS_CONFLICT')
    })

    it('PATCH /transactions/:transactionId/revert responde 404 para a transação de outro usuário', async () => {
      const created = await postTransaction(expenseBody())

      const response = await revertTransaction(created.body.transaction.id, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Delete transaction', () => {
    beforeAll(resetData)

    function deleteTransaction(transactionId: string, token = accessToken) {
      return request(app.getHttpServer()).delete(`/transactions/${transactionId}`).set('authorization', `Bearer ${token}`)
    }

    it('DELETE /transactions/:transactionId exclui a transação definitivamente', async () => {
      const created = await postTransaction(expenseBody())

      const response = await deleteTransaction(created.body.transaction.id)

      expect(response.statusCode).toBe(204)
      expect((await request(app.getHttpServer()).get(`/transactions/${created.body.transaction.id}`).set('authorization', `Bearer ${accessToken}`)).statusCode).toBe(404)
    })

    it('DELETE /transactions/:transactionId exclui a transação junto com os seus estornos', async () => {
      const created = await postTransaction(expenseBody())

      await postRefund(created.body.transaction.id)

      const response = await deleteTransaction(created.body.transaction.id)

      expect(response.statusCode).toBe(204)
    })

    it('DELETE /transactions/:transactionId exclui a transação que possui tags e mantém as tags', async () => {
      const tagId = await createTag('Viagem')
      const created = await postTransaction({ ...expenseBody(), tagIds: [tagId] })

      const response = await deleteTransaction(created.body.transaction.id)
      const tag = await request(app.getHttpServer()).get(`/tags/${tagId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(tag.statusCode).toBe(200)
    })

    it('DELETE /transactions/:transactionId responde 404 para a transação de outro usuário', async () => {
      const created = await postTransaction(expenseBody())

      const response = await deleteTransaction(created.body.transaction.id, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })
})
