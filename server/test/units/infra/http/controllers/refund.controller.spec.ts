import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RefundsExceedTransactionAmountError } from '@domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error'
import { RegisterRefundUseCase } from '@domain/transaction/application/use-cases/register-refund'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { RefundController } from '@infra/http/controllers/refund.controller'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const body = { amount: Money.fromCents(6000), date: LocalDate.parse('2026-12-12') }

let refundsRepository: InMemoryRefundsRepository
let sut: RefundController

describe('RefundController', () => {
  beforeEach(async () => {
    const transactionsRepository = new InMemoryTransactionsRepository()
    const usersRepository = new InMemoryUsersRepository()
    const clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))

    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    sut = new RefundController(
      new RegisterRefundUseCase(
        transactionsRepository,
        refundsRepository,
        usersRepository,
        clock,
        new InMemoryUnitOfWork(),
        new InMemoryAccountsRepository(),
        new InMemoryInvoicesRepository(),
      ),
    )


    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-a')))
    await transactionsRepository.create(
      makeTransaction({ ownerId: new UniqueEntityID('owner-a'), amount: Money.fromCents(10000) }, new UniqueEntityID('transaction-1')),
    )
  })

  describe('register', () => {
    it('deve responder o estorno registrado na transação do usuário do token (RN-0010, RN-0096)', async () => {
      const response = await sut.register('transaction-1', body, { id: 'owner-a' })

      expect(response.refund).toMatchObject({ transactionId: 'transaction-1', amount: { amountInCents: 6000 }, date: '2026-12-12' })
      expect(refundsRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando a transação é de outro usuário (RN-0011)', async () => {
      await expect(sut.register('transaction-1', body, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })

    it('deve lançar o erro do caso de uso quando o estorno ultrapassa o valor da transação (RN-0098)', async () => {
      await expect(sut.register('transaction-1', { ...body, amount: Money.fromCents(10001) }, { id: 'owner-a' })).rejects.toBeInstanceOf(
        RefundsExceedTransactionAmountError,
      )
    })
  })
})
