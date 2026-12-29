import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { ArchiveAccountUseCase } from '@domain/account/application/use-cases/archive-account'
import { AccountBalanceNotZeroError } from '@domain/account/application/use-cases/errors/account-balance-not-zero-error'
import { AccountHasActiveRecurrencesError } from '@domain/account/application/use-cases/errors/account-has-active-recurrences-error'
import { AccountHasPlannedTransactionsError } from '@domain/account/application/use-cases/errors/account-has-planned-transactions-error'
import { AvailableLimitDiffersFromLimitError } from '@domain/account/application/use-cases/errors/available-limit-differs-from-limit-error'
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoiceTotalsRepository } from '@infra/database/in-memory/in-memory-invoice-totals-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const NOW = new Date('2026-12-28T15:00:00Z')
const YESTERDAY = LocalDate.parse('2026-12-27')
const TODAY = LocalDate.parse('2026-12-28')
const TOMORROW = LocalDate.parse('2026-12-29')

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const otherAccountId = new UniqueEntityID('account-2')
const creditCardId = new UniqueEntityID('credit-card')

let accountsRepository: InMemoryAccountsRepository
let usersRepository: InMemoryUsersRepository
let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let invoicesRepository: InMemoryInvoicesRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let clock: FakeClock
let unitOfWork: RecordingUnitOfWork
let sut: ArchiveAccountUseCase

describe('Arquivar conta', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    usersRepository = new InMemoryUsersRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    clock = new FakeClock(NOW)
    unitOfWork = new RecordingUnitOfWork()

    const refundsRepository = new InMemoryRefundsRepository(transactionsRepository)

    sut = new ArchiveAccountUseCase(
      accountsRepository,
      usersRepository,
      clock,
      unitOfWork,
      transactionsRepository,
      recurrencesRepository,
      refundsRepository,
      new InMemoryBalanceAdjustmentsRepository(),
      invoicesRepository,
      new InMemoryInvoiceTotalsRepository(invoicesRepository, transactionsRepository, refundsRepository),
      invoicePaymentsRepository,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeAccount({ ownerId }, accountId))
    await accountsRepository.create(makeCreditCardAccount({ ownerId, name: 'Visa' }, creditCardId))
  })

  function archive(id = 'account-1', owner = 'owner-a') {
    return sut.execute({ accountId: id, ownerId: owner })
  }

  async function addCardPurchase(date: string, amountInCents: number): Promise<void> {
    const purchase = makeTransaction({ ownerId, accountId: creditCardId, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) })

    await findOrOpenInvoice(invoicesRepository, accountsRepository.items[1], purchase.date)
    await transactionsRepository.create(purchase)
  }

  async function payCard(date: string, amountInCents: number): Promise<void> {
    const invoice = await invoicesRepository.findByAccountIdAndDate('credit-card', LocalDate.parse(date))
    const invoiceReferenceDate = invoice?.period.middleDate

    await invoicePaymentsRepository.create(
      makeInvoicePayment({ ownerId, creditCardAccountId: creditCardId, accountId: otherAccountId, invoiceReferenceDate, amount: Money.fromCents(amountInCents) }),
    )
  }

  it('deve arquivar no instante atual a conta "Padrão" com saldo zero (RN-0025, RN-0107)', async () => {
    const result = await archive()

    expect(result.isRight()).toBe(true)
    expect(accountsRepository.items[0].archivedAt).toEqual(NOW)
    expect(unitOfWork.runs).toBe(1)
  })

  it('deve arquivar a conta cujas transações "Efetivadas" zeram o saldo, preservando-as (RN-0025, RN-0107)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, type: TransactionType.Income, amount: Money.fromCents(4590) }))
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, type: TransactionType.Expense, amount: Money.fromCents(4590) }))

    const result = await archive()

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items).toHaveLength(2)
  })

  it.each([1, -1])('deve recusar a conta "Padrão" com saldo de %d centavo, sem arquivá-la (RN-0107)', async cents => {
    accountsRepository.items[0].changeInitialBalance(Money.fromCents(cents))

    const result = await archive()

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountBalanceNotZeroError)
    }

    expect(accountsRepository.items[0].isArchived()).toBe(false)
  })

  it('deve arquivar a conta de cartão com o limite disponível igual ao limite (RN-0108)', async () => {
    const result = await archive('credit-card')

    expect(result.isRight()).toBe(true)
    expect(accountsRepository.items[1].archivedAt).toEqual(NOW)
  })

  it('deve recusar a conta de cartão com limite disponível menor que o limite, sem arquivá-la (RN-0108)', async () => {
    await addCardPurchase('2026-12-10', 1)

    const result = await archive('credit-card')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AvailableLimitDiffersFromLimitError)
    }

    expect(accountsRepository.items[1].isArchived()).toBe(false)
  })

  it('deve arquivar a conta de cartão quando o pagamento devolve todo o limite (RN-0108)', async () => {
    await addCardPurchase('2026-12-10', 2000)
    await payCard('2026-12-10', 2000)

    const result = await archive('credit-card')

    expect(result.isRight()).toBe(true)
  })

  it('deve recusar a conta de cartão com limite disponível maior que o limite (RN-0108)', async () => {
    await addCardPurchase('2026-12-10', 2000)
    await payCard('2026-12-10', 2001)

    const result = await archive('credit-card')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AvailableLimitDiffersFromLimitError)
    }
  })

  it('deve recusar a conta com transação "Prevista", sem arquivá-la (RN-0109)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, status: TransactionStatus.Planned }))

    const result = await archive()

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountHasPlannedTransactionsError)
    }

    expect(accountsRepository.items[0].isArchived()).toBe(false)
  })

  it('deve recusar a conta que é o destino de uma transferência "Prevista" (RN-0044, RN-0109)', async () => {
    const transfer = makeTransfer({ ownerId, accountId: otherAccountId, destinationAccountId: accountId, status: TransactionStatus.Planned })

    await transactionsRepository.create(transfer)

    const result = await archive()

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountHasPlannedTransactionsError)
    }
  })

  it('deve ignorar a transação "Prevista" e a repetição de outra conta (RN-0109)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: otherAccountId, status: TransactionStatus.Planned }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId: otherAccountId }))

    const result = await archive()

    expect(result.isRight()).toBe(true)
  })

  it.each([
    ['sem data final', null],
    ['com data final futura', TOMORROW],
  ])('deve recusar a conta com repetição "Padrão" %s, sem arquivá-la (RN-0109)', async (_, endDate) => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: TODAY, endDate }))

    const result = await archive()

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountHasActiveRecurrencesError)
    }

    expect(accountsRepository.items[0].isArchived()).toBe(false)
  })

  it('deve recusar a conta com repetição "Padrão" que ainda vai começar (RN-0109)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: TOMORROW }))

    const result = await archive()

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountHasActiveRecurrencesError)
    }
  })

  it.each([YESTERDAY, TODAY])('deve arquivar a conta com repetição "Padrão" encerrada em %s e sem ocorrências pendentes (RN-0109)', async endDate => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: LocalDate.parse('2026-12-10'), endDate }))

    const result = await archive()

    expect(result.isRight()).toBe(true)
  })

  it('deve recusar a conta com ocorrência não gravada de repetição encerrada, que é transação "Prevista" (RN-0109, RN-0204)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: LocalDate.parse('2026-11-10'), endDate: YESTERDAY }))

    const result = await archive()

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountHasPlannedTransactionsError)
    }
  })

  it('deve considerar a data atual no fuso do usuário, e não em UTC (RN-0109, RN-0129)', async () => {
    clock.setNow(new Date('2026-12-29T01:00:00Z'))

    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: TODAY, endDate: TOMORROW }))

    const result = await archive()

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountHasActiveRecurrencesError)
    }
  })

  it('deve manter o instante original ao arquivar a conta já arquivada (RN-0025)', async () => {
    const archivedAt = new Date('2026-12-01T12:00:00Z')

    accountsRepository.items[0].archive(archivedAt)

    const result = await archive()

    expect(result.isRight()).toBe(true)
    expect(accountsRepository.items[0].archivedAt).toEqual(archivedAt)
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await archive('missing-account')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await archive('account-1', 'missing-owner')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a conta de outro usuário, sem arquivá-la (RN-0010, RN-0011)', async () => {
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))

    const result = await archive('account-1', 'owner-b')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(accountsRepository.items[0].isArchived()).toBe(false)
  })
})
