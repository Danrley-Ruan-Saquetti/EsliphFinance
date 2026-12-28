import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { Money } from '@core/value-objects/money'
import { DeleteBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/delete-balance-adjustment'
import { EditBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/edit-balance-adjustment'
import { RegisterBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/register-balance-adjustment'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { BalanceAdjustmentController } from '@infra/http/controllers/balance-adjustment.controller'
import { makeAccount } from '@tests/factories/make-account'
import { makeBalanceAdjustment } from '@tests/factories/make-balance-adjustment'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')

let balanceAdjustmentsRepository: InMemoryBalanceAdjustmentsRepository
let sut: BalanceAdjustmentController

describe('BalanceAdjustmentController', () => {
  beforeEach(async () => {
    const transactionsRepository = new InMemoryTransactionsRepository()
    const accountsRepository = new InMemoryAccountsRepository()
    const usersRepository = new InMemoryUsersRepository()

    balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    sut = new BalanceAdjustmentController(
      new RegisterBalanceAdjustmentUseCase(
        balanceAdjustmentsRepository,
        transactionsRepository,
        new InMemoryRefundsRepository(transactionsRepository),
        new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository()),
        accountsRepository,
        usersRepository,
        new FakeClock(new Date('2026-12-17T15:00:00Z')),
        new InMemoryUnitOfWork(),
      ),
      new EditBalanceAdjustmentUseCase(balanceAdjustmentsRepository),
      new DeleteBalanceAdjustmentUseCase(balanceAdjustmentsRepository),
    )

    await usersRepository.create(makeUser({}, ownerId))
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(1000) }, new UniqueEntityID('account-1')))
  })

  describe('register', () => {
    it('deve responder o ajuste registrado para o usuário do token (RN-0010, RN-0132)', async () => {
      const response = await sut.register({ accountId: 'account-1', actualBalance: Money.fromCents(1500) }, { id: 'owner-a' })

      expect(response.balanceAdjustment).toMatchObject({ accountId: 'account-1', amount: { amountInCents: 500 }, date: '2026-12-17' })
      expect(balanceAdjustmentsRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      await expect(sut.register({ accountId: 'account-1', actualBalance: Money.fromCents(1500) }, { id: 'owner-b' })).rejects.toBeInstanceOf(
        ResourceNotFoundError,
      )
    })
  })

  describe('edit', () => {
    it('deve responder o ajuste alterado (RN-0194)', async () => {
      await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId }, new UniqueEntityID('adjustment-1')))

      const response = await sut.edit('adjustment-1', { amount: Money.fromCents(-70) }, { id: 'owner-a' })

      expect(response.balanceAdjustment).toMatchObject({ id: 'adjustment-1', amount: { amountInCents: -70 } })
    })

    it('deve lançar o erro do caso de uso quando o ajuste é de outro usuário (RN-0011)', async () => {
      await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId }, new UniqueEntityID('adjustment-1')))

      await expect(sut.edit('adjustment-1', {}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    it('deve excluir o ajuste do usuário do token (RN-0194)', async () => {
      await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId }, new UniqueEntityID('adjustment-1')))

      await sut.delete('adjustment-1', { id: 'owner-a' })

      expect(balanceAdjustmentsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando o ajuste é de outro usuário (RN-0011)', async () => {
      await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId }, new UniqueEntityID('adjustment-1')))

      await expect(sut.delete('adjustment-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
