import { TransactionHost } from '@nestjs-cls/transactional'
import { beforeEach, describe, expect, it } from 'vitest'

import { left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleUnitOfWork } from '@infra/database/drizzle/drizzle-unit-of-work'
import { FakeTransactionHost } from '@tests/fakes/fake-transaction-host'

let transactionHost: FakeTransactionHost
let sut: DrizzleUnitOfWork

describe('DrizzleUnitOfWork', () => {
  beforeEach(() => {
    transactionHost = new FakeTransactionHost()
    sut = new DrizzleUnitOfWork(transactionHost as unknown as TransactionHost<DrizzleTransactionalAdapter>)
  })

  it('deve confirmar a transação e devolver o right do trabalho', async () => {
    const result = await sut.run(() => Promise.resolve(right({ saved: true })))

    expect(transactionHost.outcome).toBe('committed')
    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value).toEqual({ saved: true })
    }
  })

  it('deve desfazer a transação e devolver o left quando o trabalho falha por regra de negócio (RNF-0008)', async () => {
    const result = await sut.run(() => Promise.resolve(left(new ResourceNotFoundError())))

    expect(transactionHost.outcome).toBe('rolled-back')
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve desfazer a transação e relançar a exceção quando o trabalho lança (RNF-0008)', async () => {
    const failure = new Error('conexão perdida')

    const result = sut.run(() => Promise.reject(failure))

    await expect(result).rejects.toBe(failure)
    expect(transactionHost.outcome).toBe('rolled-back')
  })
})
