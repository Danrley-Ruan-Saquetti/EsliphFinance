import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { AccountWithoutBalanceError } from '@domain/account/application/use-cases/errors/account-without-balance-error'
import { GetAccountBalanceUseCase } from '@domain/transaction/application/use-cases/get-account-balance'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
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
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ACCOUNT_ID = 'account-1'
const ownerId = new UniqueEntityID(OWNER_ID)
const accountId = new UniqueEntityID(ACCOUNT_ID)
const savingsId = new UniqueEntityID('account-2')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let refundsRepository: InMemoryRefundsRepository
let balanceAdjustmentsRepository: InMemoryBalanceAdjustmentsRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let accountsRepository: InMemoryAccountsRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let sut: GetAccountBalanceUseCase

describe('Consultar saldo da conta', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    accountsRepository = new InMemoryAccountsRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository())
    sut = new GetAccountBalanceUseCase(
      transactionsRepository,
      refundsRepository,
      balanceAdjustmentsRepository,
      invoicePaymentsRepository,
      accountsRepository,
      usersRepository,
      clock,
      recurrencesRepository,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(100000) }, accountId))
    await accountsRepository.create(makeAccount({ ownerId, name: 'Poupança', initialBalance: Money.fromCents(50000) }, savingsId))
  })

  async function addTransaction(type: TransactionType, amountInCents: number, status: TransactionStatus, date = '2026-12-10'): Promise<void> {
    await transactionsRepository.create(
      makeTransaction({ ownerId, accountId, type, amount: Money.fromCents(amountInCents), status, date: LocalDate.parse(date) }),
    )
  }

  async function balanceInCents(ofAccountId = ACCOUNT_ID): Promise<{ balance: number; projectedBalance: number }> {
    const result = await sut.execute({ accountId: ofAccountId, ownerId: OWNER_ID })

    if (result.isLeft()) {
      throw result.value
    }

    return { balance: result.value.balance.amountInCents, projectedBalance: result.value.projectedBalance.amountInCents }
  }

  it('deve devolver o saldo inicial quando a conta não tem transações (RN-0021)', async () => {
    const result = await balanceInCents()

    expect(result).toEqual({ balance: 100000, projectedBalance: 100000 })
  })

  it('deve somar as receitas e subtrair as despesas "Efetivadas" do saldo inicial (RN-0021, RN-0050)', async () => {
    await addTransaction(TransactionType.Income, 350000, TransactionStatus.Settled)
    await addTransaction(TransactionType.Expense, 4590, TransactionStatus.Settled)
    await addTransaction(TransactionType.Expense, 120000, TransactionStatus.Settled)

    const result = await balanceInCents()

    expect(result.balance).toBe(100000 + 350000 - 4590 - 120000)
  })

  it('deve subtrair do saldo da conta vinculada a despesa feita com o cartão de débito (RN-0028)', async () => {
    await transactionsRepository.create(
      makeTransaction({ ownerId, accountId, debitCardId: new UniqueEntityID('debit-card-1'), amount: Money.fromCents(4590), status: TransactionStatus.Settled }),
    )

    const result = await balanceInCents()

    expect(result.balance).toBe(100000 - 4590)
  })

  it('deve acrescer ao saldo e ao saldo projetado os estornos das despesas da conta (RN-0021)', async () => {
    const expense = makeTransaction({ ownerId, accountId, amount: Money.fromCents(10000), status: TransactionStatus.Settled })

    await transactionsRepository.create(expense)
    await refundsRepository.create(makeRefund({ ownerId, transactionId: expense.id, amount: Money.fromCents(6000) }))
    await refundsRepository.create(makeRefund({ ownerId, transactionId: expense.id, amount: Money.fromCents(1500) }))

    const result = await balanceInCents()

    expect(result).toEqual({ balance: 100000 - 10000 + 6000 + 1500, projectedBalance: 100000 - 10000 + 6000 + 1500 })
  })

  it('deve ignorar os estornos das despesas de outras contas (RN-0021, RN-0095)', async () => {
    const otherAccountExpense = makeTransaction({ ownerId, accountId: new UniqueEntityID('account-2'), amount: Money.fromCents(10000) })

    await transactionsRepository.create(otherAccountExpense)
    await refundsRepository.create(makeRefund({ ownerId, transactionId: otherAccountExpense.id, amount: Money.fromCents(6000) }))

    const result = await balanceInCents()

    expect(result.balance).toBe(100000)
  })

  it('deve acrescer ao saldo e ao saldo projetado os ajustes de saldo da conta, positivos e negativos (RN-0021)', async () => {
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId, amount: Money.fromCents(5000) }))
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId, amount: Money.fromCents(-1200) }))

    const result = await balanceInCents()

    expect(result).toEqual({ balance: 100000 + 5000 - 1200, projectedBalance: 100000 + 5000 - 1200 })
  })

  it('deve ignorar os ajustes de saldo de outras contas (RN-0021)', async () => {
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId: savingsId, amount: Money.fromCents(5000) }))

    const result = await balanceInCents()

    expect(result.balance).toBe(100000)
  })

  it('deve subtrair do saldo e do saldo projetado os pagamentos de Fatura debitados na conta (RN-0021, RN-0056)', async () => {
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId, amount: Money.fromCents(30000) }))
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId, amount: Money.fromCents(1) }))
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId: savingsId, amount: Money.fromCents(500) }))

    const result = await balanceInCents()
    const savings = await balanceInCents('account-2')

    expect(result).toEqual({ balance: 100000 - 30001, projectedBalance: 100000 - 30001 })
    expect(savings.balance).toBe(50000 - 500)
  })

  it('deve deixar as "Previstas" fora do saldo e somá-las ao saldo projetado (RN-0050)', async () => {
    await addTransaction(TransactionType.Income, 20000, TransactionStatus.Settled)
    await addTransaction(TransactionType.Income, 50000, TransactionStatus.Planned, '2026-12-20')
    await addTransaction(TransactionType.Expense, 7000, TransactionStatus.Planned, '2026-12-28')

    const result = await balanceInCents()

    expect(result).toEqual({ balance: 120000, projectedBalance: 120000 + 50000 - 7000 })
  })

  it('deve debitar a origem e creditar o destino pela "Transferência" "Efetivada", sem mudar a soma dos saldos (RN-0021, RN-0044)', async () => {
    await transactionsRepository.create(makeTransfer({ ownerId, accountId, destinationAccountId: savingsId, amount: Money.fromCents(30000) }))

    const origin = await balanceInCents()
    const destination = await balanceInCents('account-2')

    expect(origin.balance).toBe(100000 - 30000)
    expect(destination.balance).toBe(50000 + 30000)
    expect(origin.balance + destination.balance).toBe(100000 + 50000)
  })

  it('deve levar a "Transferência" "Prevista" só ao saldo projetado das duas contas (RN-0050)', async () => {
    await transactionsRepository.create(
      makeTransfer({ ownerId, accountId, destinationAccountId: savingsId, amount: Money.fromCents(5000), status: TransactionStatus.Planned }),
    )

    const origin = await balanceInCents()
    const destination = await balanceInCents('account-2')

    expect(origin).toEqual({ balance: 100000, projectedBalance: 100000 - 5000 })
    expect(destination).toEqual({ balance: 50000, projectedBalance: 50000 + 5000 })
  })

  it('deve considerar no saldo projetado as "Previstas" com data até o fim do mês corrente (RN-0205)', async () => {
    await addTransaction(TransactionType.Expense, 1000, TransactionStatus.Planned, '2026-11-05')
    await addTransaction(TransactionType.Expense, 2000, TransactionStatus.Planned, '2026-12-31')
    await addTransaction(TransactionType.Expense, 4000, TransactionStatus.Planned, '2027-01-01')

    const result = await balanceInCents()

    expect(result).toEqual({ balance: 100000, projectedBalance: 100000 - 1000 - 2000 })
  })

  it('deve somar só ao saldo projetado as ocorrências não gravadas até o fim do mês corrente, inclusive as passadas (RN-0204, RN-0205)', async () => {
    const amount = Money.fromCents(1000)

    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, amount, startDate: LocalDate.parse('2026-10-31') }))
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, accountId, amount: Money.fromCents(7), type: TransactionType.Income, startDate: LocalDate.parse('2026-12-28'), frequency: RecurrenceFrequency.Daily }),
    )
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId: savingsId, amount: Money.fromCents(9999), startDate: LocalDate.parse('2026-10-31') }))

    const result = await balanceInCents()

    expect(result).toEqual({ balance: 100000, projectedBalance: 100000 - 2 * 1000 + 3 * 7 })
  })

  it('deve levar as ocorrências da "Transferência" ao saldo projetado das duas contas (RN-0044, RN-0204)', async () => {
    await recurrencesRepository.create(
      makeStandardRecurrence({
        ownerId,
        type: TransactionType.Transfer,
        categoryId: null,
        accountId,
        destinationAccountId: savingsId,
        amount: Money.fromCents(5000),
        startDate: LocalDate.parse('2026-11-20'),
      }),
    )

    const origin = await balanceInCents()
    const destination = await balanceInCents('account-2')

    expect(origin).toEqual({ balance: 100000, projectedBalance: 100000 - 5000 })
    expect(destination).toEqual({ balance: 50000, projectedBalance: 50000 + 5000 })
  })

  it('deve fixar o mês corrente pela data atual no fuso do usuário, e não em UTC (RN-0205, RN-0129)', async () => {
    clock.setNow(new Date('2027-01-01T01:00:00Z'))
    await addTransaction(TransactionType.Expense, 4000, TransactionStatus.Planned, '2027-01-01')

    const result = await balanceInCents()

    expect(result.projectedBalance).toBe(100000)
  })

  it('deve permitir o saldo negativo na conta "Padrão" (RN-0136)', async () => {
    await addTransaction(TransactionType.Expense, 150000, TransactionStatus.Settled)
    await addTransaction(TransactionType.Expense, 1, TransactionStatus.Planned)

    const result = await balanceInCents()

    expect(result).toEqual({ balance: -50000, projectedBalance: -50001 })
  })

  it('deve ignorar as transações de outras contas (RN-0021)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: new UniqueEntityID('account-2'), amount: Money.fromCents(9999) }))

    const result = await balanceInCents()

    expect(result).toEqual({ balance: 100000, projectedBalance: 100000 })
  })

  it('deve igualar o saldo ao saldo inicial mais a soma assinada das "Efetivadas", sem as "Previstas" (RN-0021, RN-0050)', async () => {
    await addTransaction(TransactionType.Income, 12345, TransactionStatus.Settled)
    await addTransaction(TransactionType.Expense, 678, TransactionStatus.Settled)
    await addTransaction(TransactionType.Income, 1, TransactionStatus.Settled)
    await addTransaction(TransactionType.Expense, 99999, TransactionStatus.Settled)
    await addTransaction(TransactionType.Income, 80000, TransactionStatus.Planned)
    await addTransaction(TransactionType.Expense, 3000, TransactionStatus.Planned)

    const result = await balanceInCents()

    expect(result.balance).toBe(100000 + 12345 - 678 + 1 - 99999)
  })

  it('deve responder AccountWithoutBalanceError para a conta de cartão de crédito (RN-0022)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))

    const result = await sut.execute({ accountId: 'credit-card', ownerId: OWNER_ID })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(AccountWithoutBalanceError)
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await sut.execute({ accountId: new UniqueEntityID().toString(), ownerId: OWNER_ID })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a conta de outro usuário (RN-0010, RN-0011)', async () => {
    const otherOwnerId = new UniqueEntityID('owner-b')

    await usersRepository.create(makeUser({ email: 'bia@example.com' }, otherOwnerId))
    await accountsRepository.create(makeAccount({ ownerId: otherOwnerId, name: 'Itaú' }, new UniqueEntityID('account-b')))

    const result = await sut.execute({ accountId: 'account-b', ownerId: OWNER_ID })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder ResourceNotFoundError quando o usuário foi excluído (RN-0012)', async () => {
    const deletedOwnerId = new UniqueEntityID('deleted-owner')

    await usersRepository.create(makeUser({ email: 'bia@example.com', deletedAt: new Date() }, deletedOwnerId))
    await accountsRepository.create(makeAccount({ ownerId: deletedOwnerId, name: 'Itaú' }, new UniqueEntityID('account-b')))

    const result = await sut.execute({ accountId: 'account-b', ownerId: 'deleted-owner' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ accountId: ACCOUNT_ID, ownerId: 'unknown-owner' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
