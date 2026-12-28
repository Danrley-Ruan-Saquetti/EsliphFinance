import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { AccountWithoutBalanceError } from '@domain/account/application/use-cases/errors/account-without-balance-error'
import { GetAccountBalanceUseCase } from '@domain/transaction/application/use-cases/get-account-balance'
import { RegisterBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/register-balance-adjustment'
import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeBalanceAdjustment } from '@tests/factories/make-balance-adjustment'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const OWNER_ID = 'owner-a'
const ACCOUNT_ID = 'account-1'
const ownerId = new UniqueEntityID(OWNER_ID)
const accountId = new UniqueEntityID(ACCOUNT_ID)
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')

let balanceAdjustmentsRepository: InMemoryBalanceAdjustmentsRepository
let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let accountsRepository: InMemoryAccountsRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let unitOfWork: RecordingUnitOfWork
let sut: RegisterBalanceAdjustmentUseCase

describe('Registrar ajuste de saldo', () => {
  beforeEach(async () => {
    balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository())
    recurrencesRepository = new InMemoryRecurrencesRepository()
    accountsRepository = new InMemoryAccountsRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    unitOfWork = new RecordingUnitOfWork()
    sut = new RegisterBalanceAdjustmentUseCase(
      balanceAdjustmentsRepository,
      transactionsRepository,
      refundsRepository,
      invoicePaymentsRepository,
      accountsRepository,
      usersRepository,
      clock,
      unitOfWork,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(100000) }, accountId))
  })

  async function adjustTo(actualBalanceInCents: number): Promise<BalanceAdjustment> {
    const result = await sut.execute({ accountId: ACCOUNT_ID, ownerId: OWNER_ID, actualBalance: Money.fromCents(actualBalanceInCents) })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value.balanceAdjustment
  }

  async function currentBalanceInCents(): Promise<number> {
    const getAccountBalance = new GetAccountBalanceUseCase(
      transactionsRepository,
      refundsRepository,
      balanceAdjustmentsRepository,
      invoicePaymentsRepository,
      accountsRepository,
      usersRepository,
      clock,
      recurrencesRepository,
    )

    const result = await getAccountBalance.execute({ accountId: ACCOUNT_ID, ownerId: OWNER_ID })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value.balance.amountInCents
  }

  it('deve gravar o ajuste com a data atual, a conta e a diferença entre o saldo real e o calculado (RN-0132, RN-0133)', async () => {
    const balanceAdjustment = await adjustTo(102500)

    expect(balanceAdjustment.amount.amountInCents).toBe(2500)
    expect(balanceAdjustment.accountId.toString()).toBe(ACCOUNT_ID)
    expect(balanceAdjustment.ownerId.toString()).toBe(OWNER_ID)
    expect(balanceAdjustment.date.toString()).toBe('2026-12-17')

    expect(balanceAdjustmentsRepository.items).toEqual([balanceAdjustment])
    expect(unitOfWork.runs).toBe(1)
  })

  it('deve gravar a diferença negativa quando o saldo real é menor que o calculado (RN-0132)', async () => {
    const balanceAdjustment = await adjustTo(99999)

    expect(balanceAdjustment.amount.amountInCents).toBe(-1)
  })

  it('deve calcular a diferença sobre as efetivadas, os estornos e os ajustes anteriores, sem as "Previstas" (RN-0132, RN-0021, RN-0050)', async () => {
    const expense = makeTransaction({ ownerId, accountId, amount: Money.fromCents(10000), status: TransactionStatus.Settled })

    await transactionsRepository.create(expense)
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, amount: Money.fromCents(7777), status: TransactionStatus.Planned }))
    await refundsRepository.create(makeRefund({ ownerId, transactionId: expense.id, amount: Money.fromCents(4000) }))
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId, amount: Money.fromCents(-500) }))

    const balanceAdjustment = await adjustTo(100000)

    expect(balanceAdjustment.amount.amountInCents).toBe(100000 - (100000 - 10000 + 4000 - 500))
  })

  it('deve descontar da diferença os pagamentos de Fatura da conta e igualar o saldo calculado ao informado (RN-0021, RN-0132)', async () => {
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId, amount: Money.fromCents(30000) }))

    const balanceAdjustment = await adjustTo(65000)

    expect(balanceAdjustment.amount.amountInCents).toBe(65000 - (100000 - 30000))
    expect(await currentBalanceInCents()).toBe(65000)
  })

  it('deve igualar o saldo calculado ao saldo informado, também em ajustes seguidos (RN-0021, RN-0132)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, amount: Money.fromCents(4590), status: TransactionStatus.Settled }))

    await adjustTo(123456)

    expect(await currentBalanceInCents()).toBe(123456)

    await adjustTo(98765)

    expect(await currentBalanceInCents()).toBe(98765)
  })

  it('deve igualar o saldo ao informado sem contar as ocorrências não gravadas da repetição (RN-0050, RN-0132, RN-0204)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: LocalDate.parse('2026-10-10') }))

    await adjustTo(123456)

    expect(await currentBalanceInCents()).toBe(123456)
  })

  it('deve aceitar o saldo real negativo (RN-0136)', async () => {
    const balanceAdjustment = await adjustTo(-35000)

    expect(balanceAdjustment.amount.amountInCents).toBe(-135000)
    expect(await currentBalanceInCents()).toBe(-35000)
  })

  it('deve gravar o ajuste de valor zero quando o saldo real é igual ao calculado (RN-0132)', async () => {
    const balanceAdjustment = await adjustTo(100000)

    expect(balanceAdjustment.amount.amountInCents).toBe(0)
    expect(balanceAdjustmentsRepository.items).toHaveLength(1)
  })

  it('deve manter o saldo inicial e não lançar transação, que comporia receitas, despesas e orçamento (RN-0134, RN-0135)', async () => {
    await adjustTo(150000)

    expect(transactionsRepository.items).toHaveLength(0)
    expect(accountsRepository.items[0].initialBalance?.amountInCents).toBe(100000)
  })

  it('deve usar a data atual do fuso do usuário, e não a de UTC (RN-0129, RN-0133)', async () => {
    clock.setNow(new Date('2026-12-18T01:00:00Z'))

    const balanceAdjustment = await adjustTo(100001)

    expect(balanceAdjustment.date.toString()).toBe('2026-12-17')
  })

  it('deve responder AccountWithoutBalanceError para a conta de cartão de crédito, sem gravar o ajuste (RN-0132, RN-0022)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))

    const result = await sut.execute({ accountId: 'credit-card', ownerId: OWNER_ID, actualBalance: Money.fromCents(100) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(AccountWithoutBalanceError)
    expect(balanceAdjustmentsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await sut.execute({ accountId: 'unknown', ownerId: OWNER_ID, actualBalance: Money.fromCents(100) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a conta de outro usuário, sem gravar o ajuste (RN-0010, RN-0011)', async () => {
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))

    const result = await sut.execute({ accountId: ACCOUNT_ID, ownerId: 'owner-b', actualBalance: Money.fromCents(100) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(balanceAdjustmentsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ accountId: ACCOUNT_ID, ownerId: 'unknown-owner', actualBalance: Money.fromCents(100) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder ResourceNotFoundError quando o usuário foi excluído (RN-0012)', async () => {
    const deletedOwnerId = new UniqueEntityID('deleted-owner')

    await usersRepository.create(makeUser({ email: 'bia@example.com', deletedAt: new Date() }, deletedOwnerId))
    await accountsRepository.create(makeAccount({ ownerId: deletedOwnerId, name: 'Itaú' }, new UniqueEntityID('account-b')))

    const result = await sut.execute({ accountId: 'account-b', ownerId: 'deleted-owner', actualBalance: Money.fromCents(100) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
