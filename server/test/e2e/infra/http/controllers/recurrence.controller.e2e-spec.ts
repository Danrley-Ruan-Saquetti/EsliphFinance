import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { eq, sql } from 'drizzle-orm'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppModule } from '@app.module'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { recurrences, refunds, transactions } from '@infra/database/drizzle/schemas'
import { cleanDatabase } from '@tests/database/clean-database'

interface ListedTransaction {
  id: string | null
  date: string
  amount: { amountInCents: number }
}

describe('RecurrenceController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let accountId: string
  let categoryId: string
  let recurrenceId: string
  let markedId: string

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

  function post(path: string, body: object) {
    return request(app.getHttpServer()).post(path).set('authorization', `Bearer ${accessToken}`).send(body)
  }

  function patch(path: string, body: object, token = accessToken) {
    return request(app.getHttpServer()).patch(path).set('authorization', `Bearer ${token}`).send(body)
  }

  function remove(path: string, token = accessToken) {
    return request(app.getHttpServer()).delete(path).set('authorization', `Bearer ${token}`)
  }

  function patchOccurrence(date: string, body: object, token = accessToken) {
    return patch(`/recurrences/${recurrenceId}/occurrences/${date}`, body, token)
  }

  async function listedAmounts(): Promise<[string, number][]> {
    const response = await request(app.getHttpServer())
      .get('/transactions')
      .query({ from: '2026-01-01', to: '2026-04-30' })
      .set('authorization', `Bearer ${accessToken}`)

    return response.body.transactions.map(({ date, amount }: ListedTransaction) => [date, amount.amountInCents])
  }

  async function waitForBlockedSessions(count: number): Promise<void> {
    const { db } = app.get(DrizzleService)

    const hasBlockedSessions = async () => {
      const blocked = await db.execute(sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)

      return blocked.rows.length === count
    }

    await vi.waitUntil(hasBlockedSessions, { timeout: 2_000 })
  }

  async function changeStatusDuringSplit(transactionId: string, action: 'settle' | 'revert') {
    const { db } = app.get(DrizzleService)

    const pending = await db.transaction(async tx => {
      await tx.execute(sql`select id from ${transactions} where id = ${transactionId} for update`)

      const split = patchOccurrence('2026-02-28', { amount: 2500, scope: 'this_and_future' }).then(({ statusCode }) => statusCode)

      await waitForBlockedSessions(1)

      const statusChange = patch(`/transactions/${transactionId}/${action}`, {}).then(({ statusCode }) => statusCode)

      await waitForBlockedSessions(2)

      return [split, statusChange]
    })

    const statusCodes = await Promise.all(pending)
    const [stored] = await db.select().from(transactions).where(eq(transactions.id, transactionId))

    return { statusCodes, stored }
  }

  async function createSeries(): Promise<void> {
    await cleanDatabase(app)

    accessToken = await authenticate('Ana', 'ana@example.com')
    otherAccessToken = await authenticate('Bia', 'bia@example.com')

    const group = await post('/account-groups', { name: 'Bancos', type: 'default' })
    const account = await post('/accounts', { groupId: group.body.accountGroup.id, name: 'Nubank', icon: 'bank', color: '#8a05be' })
    const category = await post('/categories', { name: 'Moradia', nature: 'expense', icon: 'home', color: '#ff8800' })

    accountId = account.body.account.id
    categoryId = category.body.category.id

    const recurrence = { type: 'standard', frequency: 'monthly' }
    const created = await post('/transactions', { accountId, categoryId, type: 'expense', amount: 1000, date: '2026-01-31', recurrence })

    recurrenceId = created.body.transaction.recurrenceId
    markedId = created.body.transaction.id
  }

  describe('Edit occurrence', () => {
    beforeEach(createSeries)

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate grava a ocorrência, que não volta a ser calculada depois de excluída', async () => {
      const response = await patchOccurrence('2026-02-28', { amount: 2500 })
      const listed = await listedAmounts()

      await request(app.getHttpServer()).delete(`/transactions/${response.body.transaction.id}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.transaction).toMatchObject({ id: expect.any(String), recurrenceId, date: '2026-02-28', status: 'planned', isCalculatedOccurrence: false })
      expect(listed).toEqual([
        ['2026-01-31', 1000],
        ['2026-02-28', 2500],
        ['2026-03-31', 1000],
        ['2026-04-30', 1000],
      ])
      expect(await listedAmounts()).toEqual([
        ['2026-01-31', 1000],
        ['2026-03-31', 1000],
        ['2026-04-30', 1000],
      ])
    })

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate divide a série, preserva a exceção e "all" alcança os dois trechos', async () => {
      await patchOccurrence('2026-04-30', { amount: 9900 })

      const future = await patchOccurrence('2026-02-28', { amount: 2500, scope: 'this_and_future' })
      const afterFuture = await listedAmounts()
      const all = await patch(`/transactions/${markedId}`, { amount: 3000, scope: 'all' })

      expect(future.body.transaction).toMatchObject({ id: null, isCalculatedOccurrence: true, amount: { amountInCents: 2500 } })
      expect(afterFuture).toEqual([
        ['2026-01-31', 1000],
        ['2026-02-28', 2500],
        ['2026-03-31', 2500],
        ['2026-04-30', 9900],
      ])
      expect(all.statusCode).toBe(200)
      expect(await listedAmounts()).toEqual([
        ['2026-01-31', 3000],
        ['2026-02-28', 3000],
        ['2026-03-31', 3000],
        ['2026-04-30', 9900],
      ])
    })

    it('PATCH /transactions/:transactionId altera esta e as futuras parcelas, e nenhuma quando uma delas falha', async () => {
      const recurrence = { type: 'installments', installmentCount: 3 }
      const created = await post('/transactions', { accountId, categoryId, type: 'expense', amount: 300, date: '2025-01-10', recurrence })
      const ids: string[] = created.body.installments.map(({ id }: { id: string }) => id)
      const transactionsRepository = app.get(TransactionsRepository)
      const saveForReal = transactionsRepository.save.bind(transactionsRepository)

      const save = vi.spyOn(transactionsRepository, 'save').mockImplementation(transaction =>
        transaction.id.toString() === ids[2] ? Promise.reject(new Error('falha simulada')) : saveForReal(transaction),
      )

      const failed = await patch(`/transactions/${ids[1]}`, { amount: 500, scope: 'this_and_future' })

      save.mockRestore()

      const amountsOf = async () => {
        const responses = await Promise.all(ids.map(id => request(app.getHttpServer()).get(`/transactions/${id}`).set('authorization', `Bearer ${accessToken}`)))

        return responses.map(({ body }) => body.transaction.amount.amountInCents)
      }
      const afterFailure = await amountsOf()
      const edited = await patch(`/transactions/${ids[1]}`, { amount: 500, scope: 'this_and_future' })

      expect(failed.statusCode).toBe(500)
      expect(afterFailure).toEqual([100, 100, 100])
      expect(edited.statusCode).toBe(200)
      expect(await amountsOf()).toEqual([100, 500, 500])
    })

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate grava a ocorrência uma vez só em pedidos simultâneos', async () => {
      const responses = await Promise.all(Array.from({ length: 5 }, () => patchOccurrence('2026-02-28', { amount: 2500 })))

      expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([200, 404, 404, 404, 404])
      expect(await listedAmounts()).toHaveLength(4)
    })

    it('PATCH /transactions/:transactionId simultâneo à divisão da série mantém a transação no trecho novo', async () => {
      const { db } = app.get(DrizzleService)
      const saved = await patchOccurrence('2026-03-31', { amount: 9900 })
      const savedId = saved.body.transaction.id

      const pending = await db.transaction(async tx => {
        await tx.execute(sql`select id from ${transactions} where id = ${savedId} for update`)

        const split = patchOccurrence('2026-02-28', { amount: 2500, scope: 'this_and_future' }).then(({ statusCode }) => statusCode)

        await waitForBlockedSessions(1)

        const editAlone = patch(`/transactions/${savedId}`, { amount: 7700 }).then(({ statusCode }) => statusCode)

        await waitForBlockedSessions(2)

        return [split, editAlone]
      })

      const statusCodes = await Promise.all(pending)
      const [stored] = await db.select().from(transactions).where(eq(transactions.id, savedId))

      expect(statusCodes).toEqual([200, 200])
      expect(stored.amount).toBe(7700)
      expect(stored.recurrenceId).not.toBe(recurrenceId)
    })

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate responde 404 para a repetição de outro usuário', async () => {
      const response = await patchOccurrence('2026-02-28', { amount: 2500 }, otherAccessToken)

      expect(response.statusCode).toBe(404)
      expect(response.body.code).toBe('RESOURCE_NOT_FOUND')
    })

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate responde 422 para a data nova na série (DA-0040)', async () => {
      const response = await patchOccurrence('2026-02-28', { date: '2026-02-20', scope: 'all' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('SERIES_DATE_CHANGE_NOT_ALLOWED')
    })

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate responde 422 para a data inexistente ou o escopo desconhecido', async () => {
      const invalidDate = await patchOccurrence('2026-02-30', { amount: 2500 })
      const invalidScope = await patchOccurrence('2026-02-28', { amount: 2500, scope: 'future' })

      expect([invalidDate.body.code, invalidScope.body.code]).toEqual(['VALIDATION_FAILED', 'VALIDATION_FAILED'])
    })
  })

  describe('Settle occurrence', () => {
    beforeEach(createSeries)

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate/settle grava a ocorrência efetivada na data informada', async () => {
      const response = await patchOccurrence('2026-02-28/settle', { date: '2026-03-02' })

      expect(response.statusCode).toBe(200)
      expect(response.body.transaction).toMatchObject({ id: expect.any(String), recurrenceId, date: '2026-03-02', status: 'settled' })
      expect(await listedAmounts()).toEqual([
        ['2026-01-31', 1000],
        ['2026-03-02', 1000],
        ['2026-03-31', 1000],
        ['2026-04-30', 1000],
      ])
    })

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate/settle grava a ocorrência uma vez só em pedidos simultâneos, sem corpo', async () => {
      const settle = () =>
        request(app.getHttpServer()).patch(`/recurrences/${recurrenceId}/occurrences/2026-02-28/settle`).set('authorization', `Bearer ${accessToken}`)

      const responses = await Promise.all(Array.from({ length: 5 }, settle))

      expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([200, 404, 404, 404, 404])
      expect(await listedAmounts()).toHaveLength(4)
    })

    it('PATCH /transactions/:transactionId/revert simultâneo à divisão da série mantém o valor e o trecho novos', async () => {
      const saved = await patchOccurrence('2026-03-31/settle', {})

      const { statusCodes, stored } = await changeStatusDuringSplit(saved.body.transaction.id, 'revert')

      expect(statusCodes).toEqual([200, 200])
      expect(stored).toMatchObject({ amount: 2500, status: 'planned' })
      expect(stored.recurrenceId).not.toBe(recurrenceId)
    })

    it('PATCH /transactions/:transactionId/settle simultâneo à divisão da série mantém o valor e o trecho novos', async () => {
      const saved = await patchOccurrence('2026-03-31/settle', {})
      const savedId = saved.body.transaction.id

      await patch(`/transactions/${savedId}/revert`, {})

      const { statusCodes, stored } = await changeStatusDuringSplit(savedId, 'settle')

      expect(statusCodes).toEqual([200, 200])
      expect(stored).toMatchObject({ amount: 2500, status: 'settled' })
      expect(stored.recurrenceId).not.toBe(recurrenceId)
    })

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate/settle responde 404 para a repetição de outro usuário', async () => {
      const response = await patchOccurrence('2026-02-28/settle', {}, otherAccessToken)

      expect(response.statusCode).toBe(404)
      expect(response.body.code).toBe('RESOURCE_NOT_FOUND')
    })

    it('PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate/settle responde 422 para a data futura ou inexistente', async () => {
      const future = await patchOccurrence('2026-02-28/settle', { date: '2999-01-01' })
      const invalid = await patchOccurrence('2026-02-28/settle', { date: '2026-02-30' })

      expect([future.statusCode, invalid.statusCode]).toEqual([422, 422])
      expect([future.body.code, invalid.body.code]).toEqual(['SETTLED_TRANSACTION_WITH_FUTURE_DATE', 'VALIDATION_FAILED'])
    })
  })

  describe('Delete occurrence', () => {
    beforeEach(createSeries)

    it('DELETE /recurrences/:recurrenceId/occurrences/:occurrenceDate exclui só a ocorrência e, depois, esta e as futuras', async () => {
      await patchOccurrence('2026-04-30', { amount: 9900 })

      const onlyThis = await remove(`/recurrences/${recurrenceId}/occurrences/2026-02-28`)
      const afterOnlyThis = await listedAmounts()
      const future = await remove(`/recurrences/${recurrenceId}/occurrences/2026-03-31?scope=this_and_future`)

      expect([onlyThis.statusCode, future.statusCode]).toEqual([204, 204])
      expect(afterOnlyThis).toEqual([
        ['2026-01-31', 1000],
        ['2026-03-31', 1000],
        ['2026-04-30', 9900],
      ])
      expect(await listedAmounts()).toEqual([['2026-01-31', 1000]])
    })

    it('DELETE /transactions/:transactionId com "all" exclui a série dividida, com as gravadas e os estornos', async () => {
      const { db } = app.get(DrizzleService)

      await post(`/transactions/${markedId}/refunds`, { amount: 100, date: '2026-01-31' })
      await patchOccurrence('2026-04-30', { amount: 9900 })
      await patchOccurrence('2026-02-28', { amount: 2500, scope: 'this_and_future' })

      const response = await remove(`/transactions/${markedId}?scope=all`)

      expect(response.statusCode).toBe(204)
      expect(await db.select().from(recurrences)).toEqual([])
      expect(await db.select().from(transactions)).toEqual([])
      expect(await db.select().from(refunds)).toEqual([])
    })

    it('DELETE /transactions/:transactionId com "this_and_future" preserva as parcelas anteriores', async () => {
      const recurrence = { type: 'installments', installmentCount: 3 }
      const created = await post('/transactions', { accountId, categoryId, type: 'expense', amount: 300, date: '2025-01-10', recurrence })
      const ids: string[] = created.body.installments.map(({ id }: { id: string }) => id)

      const response = await remove(`/transactions/${ids[1]}?scope=this_and_future`)
      const found = await Promise.all(ids.map(id => request(app.getHttpServer()).get(`/transactions/${id}`).set('authorization', `Bearer ${accessToken}`)))

      expect(response.statusCode).toBe(204)
      expect(found.map(({ statusCode }) => statusCode)).toEqual([200, 404, 404])
    })

    it('DELETE /recurrences/:recurrenceId/occurrences/:occurrenceDate responde 404 para a repetição de outro usuário', async () => {
      const response = await remove(`/recurrences/${recurrenceId}/occurrences/2026-02-28`, otherAccessToken)

      expect(response.statusCode).toBe(404)
      expect(response.body.code).toBe('RESOURCE_NOT_FOUND')
    })

    it('DELETE /recurrences/:recurrenceId/occurrences/:occurrenceDate responde 422 para o escopo desconhecido', async () => {
      const response = await remove(`/recurrences/${recurrenceId}/occurrences/2026-02-28?scope=future`)

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('VALIDATION_FAILED')
    })
  })
})
