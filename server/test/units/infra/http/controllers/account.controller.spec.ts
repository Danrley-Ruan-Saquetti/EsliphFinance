import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { RiskyActionNotConfirmedError } from '@core/errors/risky-action-not-confirmed-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { ArchiveAccountUseCase } from '@domain/account/application/use-cases/archive-account'
import { CreateAccountUseCase } from '@domain/account/application/use-cases/create-account'
import { DeleteAccountUseCase } from '@domain/account/application/use-cases/delete-account'
import { AccountBalanceNotZeroError } from '@domain/account/application/use-cases/errors/account-balance-not-zero-error'
import { AccountHasLinkedRecordsError } from '@domain/account/application/use-cases/errors/account-has-linked-records-error'
import { AccountNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-name-already-in-use-error'
import { AccountWithoutBalanceError } from '@domain/account/application/use-cases/errors/account-without-balance-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { GetAccountUseCase } from '@domain/account/application/use-cases/get-account'
import { ListAccountsUseCase } from '@domain/account/application/use-cases/list-accounts'
import { UnarchiveAccountUseCase } from '@domain/account/application/use-cases/unarchive-account'
import { UpdateAccountUseCase } from '@domain/account/application/use-cases/update-account'
import { GetAvailableLimitUseCase } from '@domain/invoice/application/use-cases/get-available-limit'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { EndAccountRecurrencesUseCase } from '@domain/transaction/application/use-cases/end-account-recurrences'
import { GetAccountBalanceUseCase } from '@domain/transaction/application/use-cases/get-account-balance'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoiceTotalsRepository } from '@infra/database/in-memory/in-memory-invoice-totals-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { AccountController } from '@infra/http/controllers/account.controller'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeAccountGroup } from '@tests/factories/make-account-group'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerA = new UniqueEntityID('owner-a')

let accountsRepository: InMemoryAccountsRepository
let accountGroupsRepository: InMemoryAccountGroupsRepository
let transactionsRepository: InMemoryTransactionsRepository
let invoicesRepository: InMemoryInvoicesRepository
let usersRepository: InMemoryUsersRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let sut: AccountController

describe('AccountController', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    usersRepository = new InMemoryUsersRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()

    const clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))
    const invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    const refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    const balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    const invoiceTotalsRepository = new InMemoryInvoiceTotalsRepository(invoicesRepository, transactionsRepository, refundsRepository)
    const unitOfWork = new InMemoryUnitOfWork()

    sut = new AccountController(
      new CreateAccountUseCase(accountsRepository, accountGroupsRepository),
      new ListAccountsUseCase(accountsRepository),
      new GetAccountUseCase(accountsRepository),
      new UpdateAccountUseCase(
        accountsRepository,
        accountGroupsRepository,
        usersRepository,
        clock,
        invoicesRepository,
        transactionsRepository,
        unitOfWork,
        invoicePaymentsRepository,
      ),
      new GetAccountBalanceUseCase(
        transactionsRepository,
        refundsRepository,
        balanceAdjustmentsRepository,
        invoicePaymentsRepository,
        accountsRepository,
        usersRepository,
        clock,
        recurrencesRepository,
      ),
      new GetAvailableLimitUseCase(
        invoicesRepository,
        invoiceTotalsRepository,
        accountsRepository,
        usersRepository,
        clock,
        invoicePaymentsRepository,
        recurrencesRepository,
      ),
      new ArchiveAccountUseCase(
        accountsRepository,
        usersRepository,
        clock,
        unitOfWork,
        transactionsRepository,
        recurrencesRepository,
        refundsRepository,
        balanceAdjustmentsRepository,
        invoicesRepository,
        invoiceTotalsRepository,
        invoicePaymentsRepository,
      ),
      new UnarchiveAccountUseCase(accountsRepository, unitOfWork),
      new DeleteAccountUseCase(
        accountsRepository,
        transactionsRepository,
        recurrencesRepository,
        invoicePaymentsRepository,
        balanceAdjustmentsRepository,
        new InMemoryDebitCardsRepository(),
        new InMemoryGoalsRepository(),
        invoicesRepository,
        unitOfWork,
      ),
      new EndAccountRecurrencesUseCase(recurrencesRepository, transactionsRepository, accountsRepository, usersRepository, clock, unitOfWork),
    )

    await accountGroupsRepository.create(makeAccountGroup({ ownerId: ownerA }, new UniqueEntityID('group-1')))
  })

  describe('create', () => {
    it('deve responder a conta criada para o usuário do token (RN-0010)', async () => {
      const response = await sut.create({ groupId: 'group-1', name: 'Nubank', icon: 'bank', color: '#8a05be' }, { id: 'owner-a' })

      expect(response.account).toMatchObject({ groupId: 'group-1', name: 'Nubank', initialBalance: { amountInCents: 0 } })
      expect(accountsRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando o nome já está em uso (RN-0137)', async () => {
      const body = { groupId: 'group-1', name: 'nubank', icon: 'bank', color: '#8a05be' }

      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Nubank' }))

      await expect(sut.create(body, { id: 'owner-a' })).rejects.toBeInstanceOf(AccountNameAlreadyInUseError)
    })
  })

  describe('list', () => {
    it('deve responder as contas do usuário do token (RN-0011)', async () => {
      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Nubank' }))
      await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-b'), name: 'Inter' }))

      const response = await sut.list({ selectable: false }, { id: 'owner-a' })

      expect(response.accounts.map(account => account.name)).toEqual(['Nubank'])
    })

    it('deve omitir as contas arquivadas quando o filtro de seleção é pedido (RN-0025)', async () => {
      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Em uso' }))
      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Fora de uso', archivedAt: new Date('2026-12-01T12:00:00Z') }))

      const response = await sut.list({ selectable: true }, { id: 'owner-a' })

      expect(response.accounts.map(account => account.name)).toEqual(['Em uso'])
    })
  })

  describe('get', () => {
    beforeEach(async () => {
      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Nubank' }, new UniqueEntityID('account-1')))
    })

    it('deve responder a conta do usuário do token (RN-0011)', async () => {
      const response = await sut.get('account-1', { id: 'owner-a' })

      expect(response.account).toMatchObject({ id: 'account-1', name: 'Nubank' })
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      await expect(sut.get('account-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('update', () => {
    beforeEach(async () => {
      await usersRepository.create(makeUser({}, ownerA))
      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Nubank' }, new UniqueEntityID('account-1')))
    })

    it('deve responder a conta editada do usuário do token (RN-0011)', async () => {
      const response = await sut.update('account-1', { initialBalance: Money.fromCents(2500) }, { id: 'owner-a' })

      expect(response.account).toMatchObject({ name: 'Nubank', initialBalance: { amountInCents: 2500 } })
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      await expect(sut.update('account-1', { name: 'Outra' }, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('archive', () => {
    beforeEach(async () => {
      await usersRepository.create(makeUser({}, ownerA))
      await accountsRepository.create(makeAccount({ ownerId: ownerA }, new UniqueEntityID('account-1')))
    })

    it('deve responder a conta arquivada do usuário do token (RN-0025)', async () => {
      const response = await sut.archive('account-1', { id: 'owner-a' })

      expect(response.account).toMatchObject({ id: 'account-1', archivedAt: '2026-12-17T15:00:00.000Z' })
    })

    it('deve lançar o erro do caso de uso quando o saldo não é zero (RN-0107)', async () => {
      accountsRepository.items[0].changeInitialBalance(Money.fromCents(1))

      await expect(sut.archive('account-1', { id: 'owner-a' })).rejects.toBeInstanceOf(AccountBalanceNotZeroError)
    })
  })

  describe('unarchive', () => {
    beforeEach(async () => {
      const archivedAt = new Date('2026-12-01T12:00:00Z')

      await accountsRepository.create(makeAccount({ ownerId: ownerA, archivedAt }, new UniqueEntityID('account-1')))
    })

    it('deve responder a conta desarquivada do usuário do token (RN-0106)', async () => {
      const response = await sut.unarchive('account-1', { id: 'owner-a' })

      expect(response.account).toMatchObject({ id: 'account-1', archivedAt: null })
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      await expect(sut.unarchive('account-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    beforeEach(async () => {
      await accountsRepository.create(makeAccount({ ownerId: ownerA }, new UniqueEntityID('account-1')))
    })

    it('deve remover a conta sem vínculos do usuário do token (RN-0024)', async () => {
      await sut.delete('account-1', { id: 'owner-a' })

      expect(accountsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando a conta possui transações (RN-0024)', async () => {
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: new UniqueEntityID('account-1') }))

      await expect(sut.delete('account-1', { id: 'owner-a' })).rejects.toBeInstanceOf(AccountHasLinkedRecordsError)
    })
  })

  describe('getBalance', () => {
    beforeEach(async () => {
      await usersRepository.create(makeUser({}, ownerA))
      await accountsRepository.create(makeAccount({ ownerId: ownerA, initialBalance: Money.fromCents(10000) }, new UniqueEntityID('account-1')))
      await transactionsRepository.create(
        makeTransaction({ ownerId: ownerA, accountId: new UniqueEntityID('account-1'), type: TransactionType.Expense, amount: Money.fromCents(2550) }),
      )
    })

    it('deve responder o saldo e o saldo projetado da conta do usuário do token (RN-0021, RN-0050)', async () => {
      const response = await sut.getBalance('account-1', { id: 'owner-a' })

      expect(response).toEqual({
        balance: { amountInCents: 7450, formatted: '74.50' },
        projectedBalance: { amountInCents: 7450, formatted: '74.50' },
      })
    })

    it('deve lançar o erro do caso de uso quando a conta é de cartão de crédito (RN-0022)', async () => {
      await accountsRepository.create(makeCreditCardAccount({ ownerId: ownerA }, new UniqueEntityID('credit-card')))

      await expect(sut.getBalance('credit-card', { id: 'owner-a' })).rejects.toBeInstanceOf(AccountWithoutBalanceError)
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      await expect(sut.getBalance('account-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('getAvailableLimit', () => {
    const creditCardId = new UniqueEntityID('credit-card')

    beforeEach(async () => {
      const period = InvoicePeriod.create({ start: LocalDate.parse('2026-12-04'), closingDate: LocalDate.parse('2027-01-03') })

      await usersRepository.create(makeUser({}, ownerA))
      await accountsRepository.create(makeCreditCardAccount({ ownerId: ownerA }, creditCardId))
      await invoicesRepository.create(makeInvoice({ ownerId: ownerA, accountId: creditCardId, period, dueDate: LocalDate.parse('2027-01-10') }))
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: creditCardId, amount: Money.fromCents(2550) }))
    })

    it('deve responder o limite disponível da conta de cartão do usuário do token (RN-0023)', async () => {
      const response = await sut.getAvailableLimit('credit-card', { id: 'owner-a' })

      expect(response).toEqual({ availableLimit: { amountInCents: 497450, formatted: '4974.50' } })
    })

    it('deve lançar o erro do caso de uso quando a conta é de grupo "Padrão" (RN-0022)', async () => {
      await accountsRepository.create(makeAccount({ ownerId: ownerA }, new UniqueEntityID('account-1')))

      await expect(sut.getAvailableLimit('account-1', { id: 'owner-a' })).rejects.toBeInstanceOf(IncompatibleAccountGroupTypeError)
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))

      await expect(sut.getAvailableLimit('credit-card', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('endRecurrences', () => {
    const accountId = new UniqueEntityID('account-1')

    beforeEach(async () => {
      await usersRepository.create(makeUser({}, ownerA))
      await accountsRepository.create(makeAccount({ ownerId: ownerA }, accountId))
      await recurrencesRepository.create(makeStandardRecurrence({ ownerId: ownerA, accountId }))
    })

    it('deve encerrar as repetições da conta do usuário do token quando ele confirma (RN-0110, RN-0114)', async () => {
      await sut.endRecurrences('account-1', { confirmed: true }, { id: 'owner-a' })

      expect(recurrencesRepository.items[0].series?.endDate).toEqual(LocalDate.parse('2026-12-17'))
    })

    it('deve lançar o erro do caso de uso quando falta a confirmação (RN-0113, RN-0114)', async () => {
      await expect(sut.endRecurrences('account-1', { confirmed: false }, { id: 'owner-a' })).rejects.toBeInstanceOf(RiskyActionNotConfirmedError)
    })
  })
})
