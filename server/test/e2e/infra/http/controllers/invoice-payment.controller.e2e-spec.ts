import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('InvoicePaymentController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let checkingAccountId: string
  let creditCardAccountId: string
  let categoryId: string
  let invoiceId: string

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

  function send(method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: object, token = accessToken) {
    return request(app.getHttpServer())[method](path).set('authorization', `Bearer ${token}`).send(body)
  }

  async function createResource(path: string, resource: string, body: object): Promise<string> {
    const response = await send('post', path, body)

    return response.body[resource].id
  }

  async function resetData(): Promise<void> {
    await cleanDatabase(app)

    accessToken = await authenticate('Ana', 'ana@example.com')
    otherAccessToken = await authenticate('Bia', 'bia@example.com')

    const defaultGroupId = await createResource('/account-groups', 'accountGroup', { name: 'Bancos', type: 'default' })
    const creditCardGroupId = await createResource('/account-groups', 'accountGroup', { name: 'Cartões', type: 'credit_card' })
    const appearance = { icon: 'bank', color: '#8a05be' }

    checkingAccountId = await createResource('/accounts', 'account', { groupId: defaultGroupId, name: 'Nubank', initialBalance: 20000, ...appearance })
    creditCardAccountId = await createResource('/accounts', 'account', {
      groupId: creditCardGroupId,
      name: 'Visa',
      limit: 500000,
      closingDay: 3,
      dueDay: 10,
      ...appearance,
    })
    categoryId = await createResource('/categories', 'category', { name: 'Diversos', nature: 'both', icon: 'tag', color: '#ff8800' })
    invoiceId = await openInvoiceWithPurchase('2026-01-02')
  }

  async function openInvoiceWithPurchase(date: string): Promise<string> {
    await createResource('/transactions', 'transaction', { accountId: creditCardAccountId, categoryId, type: 'expense', amount: 10000, date })

    const response = await send('get', `/invoices?accountId=${creditCardAccountId}`)

    return response.body.invoices[0].id
  }

  function payment(amount: number, accountId = checkingAccountId): object {
    return { accountId, amount, date: '2026-01-08' }
  }

  async function balanceInCents(): Promise<number> {
    const response = await send('get', `/accounts/${checkingAccountId}/balance`)

    return response.body.balance.amountInCents
  }

  describe('Register invoice payment', () => {
    beforeAll(resetData)

    it('POST /invoices/:invoiceId/payments debita a conta e abate o saldo devedor', async () => {
      const response = await send('post', `/invoices/${invoiceId}/payments`, payment(4000))
      const details = await send('get', `/invoices/${invoiceId}`)

      expect(response.statusCode).toBe(201)
      expect(response.body.payment).toEqual({
        id: expect.any(String),
        creditCardAccountId,
        accountId: checkingAccountId,
        amount: { amountInCents: 4000, formatted: '40.00' },
        date: '2026-01-08',
        createdAt: expect.any(String),
      })

      expect(details.body.invoice).toMatchObject({ paidAmount: { amountInCents: 4000 }, amountDue: { amountInCents: 6000 }, status: 'partially_paid' })
      expect(details.body.payments).toEqual([response.body.payment])
      expect(await balanceInCents()).toBe(16000)
    })

    it('POST /invoices/:invoiceId/payments responde 422 para a conta de cartão como pagadora', async () => {
      const response = await send('post', `/invoices/${invoiceId}/payments`, payment(4000, creditCardAccountId))

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_ACCOUNT_GROUP_TYPE')
    })

    it('POST /invoices/:invoiceId/payments responde 422 para a data futura', async () => {
      const response = await send('post', `/invoices/${invoiceId}/payments`, { ...payment(4000), date: '2099-01-01' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INVOICE_PAYMENT_WITH_FUTURE_DATE')
    })

    it('POST /invoices/:invoiceId/payments responde 422 para corpo inválido', async () => {
      const response = await send('post', `/invoices/${invoiceId}/payments`, { amount: 10.5 })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })

    it('POST /invoices/:invoiceId/payments responde 404 para a fatura de outro usuário', async () => {
      const response = await send('post', `/invoices/${invoiceId}/payments`, payment(4000), otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Payment of a rescheduled invoice', () => {
    beforeAll(resetData)

    it('PATCH /accounts/:accountId mantém o pagamento antecipado na fatura refeita e o saldo da conta pagadora', async () => {
      const futureInvoiceId = await openInvoiceWithPurchase('2099-01-20')

      await send('post', `/invoices/${futureInvoiceId}/payments`, payment(4000))
      const update = await send('patch', `/accounts/${creditCardAccountId}`, { closingDay: 10, dueDay: 17 })

      const list = await send('get', `/invoices?accountId=${creditCardAccountId}`)
      const [rescheduledInvoice] = list.body.invoices
      const details = await send('get', `/invoices/${rescheduledInvoice.id}`)

      expect(update.statusCode).toBe(200)
      expect(rescheduledInvoice).toMatchObject({ closingDate: '2099-02-10', totalAmount: { amountInCents: 10000 }, paidAmount: { amountInCents: 4000 } })
      expect(rescheduledInvoice.id).not.toBe(futureInvoiceId)

      expect(details.body.payments).toHaveLength(1)
      expect(await balanceInCents()).toBe(16000)
    })
  })

  describe('Edit invoice payment', () => {
    let paymentId: string

    beforeAll(async () => {
      await resetData()

      paymentId = await createResource(`/invoices/${invoiceId}/payments`, 'payment', payment(4000))
    })

    it('PATCH /invoice-payments/:paymentId altera o pagamento e recalcula o saldo', async () => {
      const response = await send('patch', `/invoice-payments/${paymentId}`, { amount: 10000 })
      const details = await send('get', `/invoices/${invoiceId}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.payment).toMatchObject({ id: paymentId, amount: { amountInCents: 10000 }, date: '2026-01-08' })
      expect(details.body.invoice).toMatchObject({ amountDue: { amountInCents: 0 }, status: 'paid' })
      expect(await balanceInCents()).toBe(10000)
    })

    it('PATCH /invoice-payments/:paymentId responde 422 para corpo inválido', async () => {
      const response = await send('patch', `/invoice-payments/${paymentId}`, { date: '2026-02-30' })

      expect(response.statusCode).toBe(422)
    })

    it('PATCH /invoice-payments/:paymentId responde 404 para o pagamento de outro usuário', async () => {
      const response = await send('patch', `/invoice-payments/${paymentId}`, { amount: 1 }, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Delete invoice payment', () => {
    let paymentId: string

    beforeAll(async () => {
      await resetData()

      paymentId = await createResource(`/invoices/${invoiceId}/payments`, 'payment', payment(4000))
    })

    it('DELETE /invoice-payments/:paymentId responde 404 para o pagamento de outro usuário', async () => {
      const response = await send('delete', `/invoice-payments/${paymentId}`, undefined, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('DELETE /invoice-payments/:paymentId exclui o pagamento e devolve o valor ao saldo', async () => {
      const response = await send('delete', `/invoice-payments/${paymentId}`)
      const details = await send('get', `/invoices/${invoiceId}`)

      expect(response.statusCode).toBe(204)
      expect(details.body.invoice).toMatchObject({ amountDue: { amountInCents: 10000 }, status: 'closed' })
      expect(details.body.payments).toEqual([])
      expect(await balanceInCents()).toBe(20000)
    })

    it('DELETE /invoice-payments/:paymentId responde 422 para id que não é UUID', async () => {
      const response = await send('delete', '/invoice-payments/abc')

      expect(response.statusCode).toBe(422)
    })
  })
})
