import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('InvoiceController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let defaultAccountId: string
  let creditCardAccountId: string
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

  function get(path: string, token = accessToken) {
    return request(app.getHttpServer()).get(path).set('authorization', `Bearer ${token}`)
  }

  async function resetData(): Promise<void> {
    await cleanDatabase(app)

    accessToken = await authenticate('Ana', 'ana@example.com')
    otherAccessToken = await authenticate('Bia', 'bia@example.com')

    const defaultGroupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
    const creditCardGroupId = await createResource('/account-groups', 'accountGroup', { name: 'Cartões', type: 'credit_card' })
    const appearance = { icon: 'bank', color: '#8a05be' }

    defaultAccountId = await createResource('/accounts', 'account', { groupId: defaultGroupId, name: 'Nubank', ...appearance })
    creditCardAccountId = await createResource('/accounts', 'account', {
      groupId: creditCardGroupId,
      name: 'Visa',
      limit: 500000,
      closingDay: 3,
      dueDay: 10,
      ...appearance,
    })
    categoryId = await createResource('/categories', 'category', { name: 'Diversos', nature: 'both', icon: 'tag', color: '#ff8800' })

    await createEntriesInTwoInvoices()
  }

  async function createEntriesInTwoInvoices(): Promise<void> {
    const entry = { accountId: creditCardAccountId, categoryId }
    const purchaseId = await createResource('/transactions', 'transaction', { ...entry, type: 'expense', amount: 10000, date: '2026-01-02' })

    await createResource('/transactions', 'transaction', { ...entry, type: 'income', amount: 1500, date: '2026-01-03' })
    await createResource(`/transactions/${purchaseId}/refunds`, 'refund', { amount: 3000, date: '2026-01-04' })
  }

  describe('List invoices', () => {
    beforeAll(resetData)

    it('GET /invoices lista as faturas da conta de cartão com o valor total e a situação', async () => {
      const response = await get(`/invoices?accountId=${creditCardAccountId}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.invoices).toEqual([
        {
          id: expect.any(String),
          accountId: creditCardAccountId,
          periodStart: '2026-01-04',
          closingDate: '2026-02-03',
          dueDate: '2026-02-10',
          previousBalance: { amountInCents: 8500, formatted: '85.00' },
          totalAmount: { amountInCents: 5500, formatted: '55.00' },
          paidAmount: { amountInCents: 0, formatted: '0.00' },
          amountDue: { amountInCents: 5500, formatted: '55.00' },
          status: 'closed',
        },
        {
          id: expect.any(String),
          accountId: creditCardAccountId,
          periodStart: '2025-12-04',
          closingDate: '2026-01-03',
          dueDate: '2026-01-10',
          previousBalance: { amountInCents: 0, formatted: '0.00' },
          totalAmount: { amountInCents: 8500, formatted: '85.00' },
          paidAmount: { amountInCents: 0, formatted: '0.00' },
          amountDue: { amountInCents: 8500, formatted: '85.00' },
          status: 'closed',
        },
      ])
    })

    it('GET /invoices responde 422 para a conta de grupo "Padrão"', async () => {
      const response = await get(`/invoices?accountId=${defaultAccountId}`)

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_ACCOUNT_GROUP_TYPE')
    })

    it('GET /invoices responde 422 sem a conta', async () => {
      const response = await get('/invoices')

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('GET /invoices responde 404 para a conta de outro usuário', async () => {
      const response = await get(`/invoices?accountId=${creditCardAccountId}`, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Invoices of standard recurrences', () => {
    beforeAll(resetData)

    it('GET /invoices/:invoiceId soma e detalha a ocorrência não gravada que cai na fatura', async () => {
      const recurrence = { type: 'standard', frequency: 'monthly' }
      const entry = { accountId: creditCardAccountId, categoryId, type: 'expense', amount: 2000, date: '2025-12-10', recurrence }

      const recurring = await request(app.getHttpServer()).post('/transactions').set('authorization', `Bearer ${accessToken}`).send(entry)
      const listed = await get(`/invoices?accountId=${creditCardAccountId}`)
      const february = await get(`/invoices/${listed.body.invoices[0].id}`)

      expect(listed.body.invoices.map(({ totalAmount }: { totalAmount: { amountInCents: number } }) => totalAmount.amountInCents)).toEqual([9500, 10500])
      expect(february.body.invoice).toMatchObject({ previousBalance: { amountInCents: 10500 }, totalAmount: { amountInCents: 9500 } })
      expect(february.body.transactions).toMatchObject([
        { id: null, isCalculatedOccurrence: true, recurrenceId: recurring.body.transaction.recurrenceId, date: '2026-01-10' },
      ])
    })
  })

  describe('Invoices of installments', () => {
    beforeAll(resetData)

    it('GET /invoices mantém cada parcela na sua fatura depois de alterados os dias da conta', async () => {
      await createResource('/transactions', 'transaction', {
        accountId: creditCardAccountId,
        categoryId,
        type: 'expense',
        amount: 10000,
        date: '2099-01-05',
        recurrence: { type: 'installments', installmentCount: 3 },
      })
      await request(app.getHttpServer())
        .patch(`/accounts/${creditCardAccountId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ closingDay: 20, dueDay: 27 })

      const list = await get(`/invoices?accountId=${creditCardAccountId}`)
      const [thirdInvoice, secondInvoice, firstInvoice] = list.body.invoices
      const details = await get(`/invoices/${secondInvoice.id}`)

      expect(thirdInvoice).toMatchObject({ closingDate: '2099-03-20', totalAmount: { amountInCents: 3333 }, status: 'open' })
      expect(secondInvoice).toMatchObject({ closingDate: '2099-02-20', totalAmount: { amountInCents: 3333 }, status: 'open' })
      expect(firstInvoice).toMatchObject({ closingDate: '2099-01-20', totalAmount: { amountInCents: 3334 }, status: 'open' })

      expect(details.body.transactions).toMatchObject([{ date: '2099-02-05', installment: { number: 2, total: 3 } }])
    })
  })

  describe('Get invoice', () => {
    let refundInvoiceId: string
    let purchaseInvoiceId: string

    beforeAll(async () => {
      await resetData()

      const response = await get(`/invoices?accountId=${creditCardAccountId}`)

      refundInvoiceId = response.body.invoices[0].id
      purchaseInvoiceId = response.body.invoices[1].id
    })

    it('GET /invoices/:invoiceId detalha a fatura com as transações dela', async () => {
      const response = await get(`/invoices/${purchaseInvoiceId}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.invoice).toMatchObject({ id: purchaseInvoiceId, totalAmount: { amountInCents: 8500 }, status: 'closed' })
      expect(response.body.transactions.map((transaction: { date: string }) => transaction.date)).toEqual(['2026-01-02', '2026-01-03'])
      expect(response.body.refunds).toEqual([])
      expect(response.body.payments).toEqual([])
    })

    it('GET /invoices/:invoiceId detalha o estorno na fatura que contém a data dele', async () => {
      const response = await get(`/invoices/${refundInvoiceId}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.invoice).toMatchObject({ previousBalance: { amountInCents: 8500 }, totalAmount: { amountInCents: 5500 } })
      expect(response.body.transactions).toEqual([])
      expect(response.body.refunds).toMatchObject([{ amount: { amountInCents: 3000 }, date: '2026-01-04' }])
    })

    it('GET /invoices/:invoiceId responde 404 para a fatura de outro usuário', async () => {
      const response = await get(`/invoices/${purchaseInvoiceId}`, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('GET /invoices/:invoiceId responde 422 para id que não é UUID', async () => {
      const response = await get('/invoices/abc')

      expect(response.statusCode).toBe(422)
    })
  })
})
