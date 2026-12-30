import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { SeriesEditor } from '@domain/transaction/application/services/series-editor'
import { SeriesRemover } from '@domain/transaction/application/services/series-remover'
import { TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { CreateTransactionUseCase } from '@domain/transaction/application/use-cases/create-transaction'
import { CreateTransferUseCase } from '@domain/transaction/application/use-cases/create-transfer'
import { DeleteTransactionUseCase } from '@domain/transaction/application/use-cases/delete-transaction'
import { EditTransactionUseCase } from '@domain/transaction/application/use-cases/edit-transaction'
import { TransferSameAccountError } from '@domain/transaction/application/use-cases/errors/transfer-same-account-error'
import { GetTransactionUseCase } from '@domain/transaction/application/use-cases/get-transaction'
import { ListTransactionsUseCase } from '@domain/transaction/application/use-cases/list-transactions'
import { RevertTransactionUseCase } from '@domain/transaction/application/use-cases/revert-transaction'
import { SettleTransactionUseCase } from '@domain/transaction/application/use-cases/settle-transaction'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { TransactionController } from '@infra/http/controllers/transaction.controller'
import { makeAccount } from '@tests/factories/make-account'
import { makeCategory } from '@tests/factories/make-category'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerA = new UniqueEntityID('owner-a')

let transactionsRepository: InMemoryTransactionsRepository
let sut: TransactionController

describe('TransactionController', () => {
  beforeEach(async () => {
    const accountsRepository = new InMemoryAccountsRepository()
    const categoriesRepository = new InMemoryCategoriesRepository()
    const debitCardsRepository = new InMemoryDebitCardsRepository()
    const usersRepository = new InMemoryUsersRepository()
    const clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))
    const invoicesRepository = new InMemoryInvoicesRepository()
    const unitOfWork = new InMemoryUnitOfWork()
    const tagsRepository = new InMemoryTagsRepository()
    const recurrencesRepository = new InMemoryRecurrencesRepository()

    transactionsRepository = new InMemoryTransactionsRepository()

    const refundsRepository = new InMemoryRefundsRepository(transactionsRepository)

    const transactionEditor = new TransactionEditor(accountsRepository, categoriesRepository, debitCardsRepository, usersRepository, clock, invoicesRepository, refundsRepository, tagsRepository)
    const seriesEditor = new SeriesEditor(transactionsRepository, recurrencesRepository, accountsRepository, transactionEditor)
    const seriesRemover = new SeriesRemover(transactionsRepository, recurrencesRepository, refundsRepository, accountsRepository)

    sut = new TransactionController(
      new CreateTransactionUseCase(transactionsRepository, accountsRepository, categoriesRepository, debitCardsRepository, usersRepository, clock, invoicesRepository, unitOfWork, tagsRepository, recurrencesRepository),
      new GetTransactionUseCase(transactionsRepository),
      new ListTransactionsUseCase(transactionsRepository, accountsRepository, recurrencesRepository),
      new EditTransactionUseCase(transactionsRepository, transactionEditor, seriesEditor, unitOfWork),
      new DeleteTransactionUseCase(transactionsRepository, refundsRepository, seriesRemover, unitOfWork),
      new SettleTransactionUseCase(transactionsRepository, usersRepository, clock, unitOfWork, accountsRepository, invoicesRepository),
      new RevertTransactionUseCase(transactionsRepository, refundsRepository, unitOfWork),
      new CreateTransferUseCase(transactionsRepository, accountsRepository, usersRepository, clock, unitOfWork, tagsRepository, recurrencesRepository),
    )

    await usersRepository.create(makeUser({}, ownerA))
    await accountsRepository.create(makeAccount({ ownerId: ownerA }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Poupança' }, new UniqueEntityID('account-2')))
    await categoriesRepository.create(makeCategory({ ownerId: ownerA, nature: CategoryNature.Expense }, new UniqueEntityID('category-1')))
  })

  describe('create', () => {
    const body = {
      accountId: 'account-1',
      categoryId: 'category-1',
      type: TransactionType.Expense,
      amount: Money.fromCents(4590),
      date: LocalDate.parse('2026-12-10'),
    } as const

    it('deve responder a transação criada para o usuário do token (RN-0010)', async () => {
      const response = await sut.create(body, { id: 'owner-a' })

      expect(response.transaction).toMatchObject({
        accountId: 'account-1',
        type: 'expense',
        amount: { amountInCents: 4590 },
        status: 'settled',
        origin: 'manual',
      })
      expect(transactionsRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve responder as parcelas criadas, com a primeira como a transação (RN-0064)', async () => {
      const response = await sut.create({ ...body, recurrence: { type: RecurrenceType.Installments, installmentCount: 2 } }, { id: 'owner-a' })

      expect(response.transaction).toEqual(response.installments[0])
      expect(response.installments.map(({ installment }) => installment)).toMatchObject([
        { number: 1, total: 2 },
        { number: 2, total: 2 },
      ])
    })

    it('deve lançar o erro do caso de uso quando a natureza da categoria é incompatível (RN-0042)', async () => {
      await expect(sut.create({ ...body, type: TransactionType.Income }, { id: 'owner-a' })).rejects.toBeInstanceOf(IncompatibleCategoryNatureError)
    })
  })

  describe('transfer', () => {
    const body = {
      accountId: 'account-1',
      destinationAccountId: 'account-2',
      amount: Money.fromCents(30000),
      date: LocalDate.parse('2026-12-10'),
    }

    it('deve responder a transferência criada para o usuário do token (RN-0010, RN-0044)', async () => {
      const response = await sut.transfer(body, { id: 'owner-a' })

      expect(response.transaction).toMatchObject({
        type: 'transfer',
        accountId: 'account-1',
        destinationAccountId: 'account-2',
        categoryId: null,
        amount: { amountInCents: 30000 },
        status: 'settled',
      })
      expect(transactionsRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando a origem é o destino (RN-0046)', async () => {
      await expect(sut.transfer({ ...body, destinationAccountId: 'account-1' }, { id: 'owner-a' })).rejects.toBeInstanceOf(TransferSameAccountError)
    })
  })

  describe('get', () => {
    beforeEach(async () => {
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA }, new UniqueEntityID('transaction-1')))
    })

    it('deve responder a transação do usuário do token (RN-0011)', async () => {
      const response = await sut.get('transaction-1', { id: 'owner-a' })

      expect(response.transaction).toMatchObject({ id: 'transaction-1' })
    })

    it('deve lançar o erro do caso de uso quando a transação é de outro usuário (RN-0011)', async () => {
      await expect(sut.get('transaction-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('list', () => {
    const december = { from: LocalDate.parse('2026-12-01'), to: LocalDate.parse('2026-12-31') }

    beforeEach(async () => {
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: new UniqueEntityID('account-1') }, new UniqueEntityID('transaction-1')))
      await transactionsRepository.create(makeTransaction({ ownerId: new UniqueEntityID('owner-b') }, new UniqueEntityID('transaction-2')))
    })

    it('deve responder só as transações do usuário do token no intervalo (RN-0011)', async () => {
      const response = await sut.list(december, { id: 'owner-a' })

      expect(response.transactions.map(transaction => transaction.id)).toEqual(['transaction-1'])
    })

    it('deve responder a ocorrência calculada da série criada, sem id e marcada (RN-0063, RN-0204)', async () => {
      const recurrence = { type: RecurrenceType.Standard, frequency: RecurrenceFrequency.Monthly } as const
      const january = { from: LocalDate.parse('2027-01-01'), to: LocalDate.parse('2027-01-31') }

      const created = await sut.create(
        { accountId: 'account-1', categoryId: 'category-1', type: TransactionType.Expense, amount: Money.fromCents(4590), date: LocalDate.parse('2026-12-10'), recurrence },
        { id: 'owner-a' },
      )
      const response = await sut.list(january, { id: 'owner-a' })

      expect(created.transaction.recurrenceId).toEqual(expect.any(String))
      expect(response.transactions).toMatchObject([
        { id: null, isCalculatedOccurrence: true, recurrenceId: created.transaction.recurrenceId, date: '2027-01-10', status: 'planned' },
      ])
    })

    it('deve lançar o erro do caso de uso quando a conta do filtro é de outro usuário (RN-0011)', async () => {
      await expect(sut.list({ ...december, accountId: 'account-1' }, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('edit', () => {
    beforeEach(async () => {
      await transactionsRepository.create(
        makeTransaction({ ownerId: ownerA, categoryId: new UniqueEntityID('category-1') }, new UniqueEntityID('transaction-1')),
      )
    })

    it('deve responder a transação editada do usuário do token (RN-0011)', async () => {
      const response = await sut.edit('transaction-1', { amount: Money.fromCents(100), description: null }, { id: 'owner-a' })

      expect(response.transaction).toMatchObject({ id: 'transaction-1', amount: { amountInCents: 100 }, description: null })
    })

    it('deve lançar o erro do caso de uso quando a categoria fica incompatível com o novo tipo (RN-0042)', async () => {
      await expect(sut.edit('transaction-1', { type: TransactionType.Income }, { id: 'owner-a' })).rejects.toBeInstanceOf(IncompatibleCategoryNatureError)
    })
  })

  describe('settle', () => {
    beforeEach(async () => {
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, status: TransactionStatus.Planned }, new UniqueEntityID('transaction-1')))
    })

    it('deve responder a transação efetivada com a data informada (RN-0086, RN-0088)', async () => {
      const response = await sut.settle('transaction-1', { date: LocalDate.parse('2026-12-12') }, { id: 'owner-a' })

      expect(response.transaction).toMatchObject({ id: 'transaction-1', status: 'settled', date: '2026-12-12' })
    })

    it('deve lançar o erro do caso de uso quando a transação é de outro usuário (RN-0011)', async () => {
      await expect(sut.settle('transaction-1', {}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('revert', () => {
    beforeEach(async () => {
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, status: TransactionStatus.Settled }, new UniqueEntityID('transaction-1')))
    })

    it('deve responder a transação revertida para "Prevista" (RN-0087)', async () => {
      const response = await sut.revert('transaction-1', { id: 'owner-a' })

      expect(response.transaction).toMatchObject({ id: 'transaction-1', status: 'planned' })
    })

    it('deve lançar o erro do caso de uso quando a transação é de outro usuário (RN-0011)', async () => {
      await expect(sut.revert('transaction-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    beforeEach(async () => {
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA }, new UniqueEntityID('transaction-1')))
    })

    it('deve excluir a transação do usuário do token (RN-0101)', async () => {
      await sut.delete('transaction-1', {}, { id: 'owner-a' })

      expect(transactionsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando a transação é de outro usuário (RN-0011)', async () => {
      await expect(sut.delete('transaction-1', {}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
